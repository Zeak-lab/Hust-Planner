const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const QRCode = require('qrcode');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { createInitialState } = require('./data/seed');

const PORT = process.env.PORT || 3456;
const DATA_DIR = path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

// Whitelisted local roots for direct PDF/document viewing
const ALLOWED_ROOTS = [
  path.resolve('D:\\2026.1'),
  path.resolve('C:\\Users\\HP\\Downloads\\20261 - IT4172E.pdf')
];

function isPathAllowed(targetPath) {
  const resolved = path.resolve(targetPath);
  return ALLOWED_ROOTS.some(root => {
    if (resolved.toLowerCase() === root.toLowerCase()) return true;
    const prefix = root.endsWith(path.sep) ? root : root + path.sep;
    return resolved.toLowerCase().startsWith(prefix.toLowerCase());
  });
}

function getLanIPv4() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        const isPreferred = /^(wi-fi|wifi|wlan|ethernet)/i.test(name);
        candidates.push({ address: net.address, isPreferred });
      }
    }
  }
  candidates.sort((a, b) => Number(b.isPreferred) - Number(a.isPreferred));
  return candidates[0]?.address || '127.0.0.1';
}

// State management
function loadState() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(STATE_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      if ((parsed.version || 1) >= 2) return parsed;
      console.log('Upgrading state.json to v2 (full 39-day exam schedule)...');
    } catch (e) {
      console.error('Failed to parse state.json, regenerating:', e.message);
    }
  }
  const initial = createInitialState();
  saveState(initial);
  return initial;
}

function saveState(state) {
  state.updatedAt = new Date().toISOString();
  const tmp = STATE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, STATE_FILE);
}

let state = loadState();

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

function getConnectedCount() {
  let count = 0;
  wss.clients.forEach(c => {
    if (c.readyState === WebSocket.OPEN) count++;
  });
  return count;
}

function broadcastState(event = 'state_update', meta = {}) {
  const payload = JSON.stringify({
    type: event,
    meta,
    connectedDevices: getConnectedCount(),
    state
  });
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

wss.on('connection', ws => {
  broadcastState('devices_changed');
  ws.on('close', () => broadcastState('devices_changed'));
});

// Helper: recalculate subject progress from study blocks + baseline
function recomputeSubjectProgress() {
  const counts = {};
  for (const date of Object.keys(state.studyBlocks)) {
    for (const block of state.studyBlocks[date]) {
      if (!counts[block.subjectId]) counts[block.subjectId] = { total: 0, done: 0 };
      counts[block.subjectId].total++;
      if (block.done) counts[block.subjectId].done++;
    }
  }
  for (const subj of state.subjects) {
    if (subj.id === 'triet') {
      const mastered = state.trietQuestions.filter(q => q.isCore && (q.sm2?.reps || 0) >= 1).length;
      const totalCore = state.trietQuestions.filter(q => q.isCore).length || 15;
      subj.progress = Math.round((mastered / totalCore) * 100);
    } else {
      const c = counts[subj.id];
      if (c && c.total > 0) {
        const remainShare = 100 - subj.baseProgress;
        subj.progress = Math.min(100, Math.round(subj.baseProgress + (c.done / c.total) * remainShare));
      }
    }
  }
}

// API: Get full state + QR pairing info
app.get('/api/state', async (req, res) => {
  const lanIp = getLanIPv4();
  const mobileUrl = `http://${lanIp}:${PORT}`;
  let qrDataUrl = '';
  try {
    qrDataUrl = await QRCode.toDataURL(mobileUrl, {
      margin: 1,
      width: 220,
      color: { dark: '#1E211E', light: '#FFFDF9' }
    });
  } catch (e) {
    console.error('QR error:', e.message);
  }
  res.json({
    state,
    connectedDevices: getConnectedCount(),
    network: { lanIp, port: PORT, mobileUrl, qrDataUrl }
  });
});

// API: Toggle study block
app.post('/api/block/toggle', (req, res) => {
  const { date, id } = req.body;
  const list = state.studyBlocks[date];
  if (!list) return res.status(404).json({ error: 'Date not found' });
  const item = list.find(b => b.id === id);
  if (!item) return res.status(404).json({ error: 'Block not found' });
  item.done = !item.done;
  recomputeSubjectProgress();
  saveState(state);
  broadcastState('block_toggled', { date, id, done: item.done });
  res.json({ ok: true, item });
});

// API: Add custom study block
app.post('/api/block/add', (req, res) => {
  const { date, subjectId, time, title, file, webUrl, webLabel } = req.body;
  if (!date || !title) return res.status(400).json({ error: 'Missing date or title' });
  if (!state.studyBlocks[date]) state.studyBlocks[date] = [];
  const block = {
    id: 'blk_' + Date.now(),
    subjectId: subjectId || 'physics2',
    time: time || '20:00 – 21:30',
    title: title.trim(),
    file: file || '',
    webUrl: webUrl || '',
    webLabel: webLabel || '',
    done: false
  };
  state.studyBlocks[date].push(block);
  recomputeSubjectProgress();
  saveState(state);
  broadcastState('block_added', { date, block });
  res.json({ ok: true, block });
});

// API: Delete study block
app.post('/api/block/delete', (req, res) => {
  const { date, id } = req.body;
  if (!state.studyBlocks[date]) return res.status(404).json({ error: 'Date not found' });
  state.studyBlocks[date] = state.studyBlocks[date].filter(b => b.id !== id);
  recomputeSubjectProgress();
  saveState(state);
  broadcastState('block_deleted', { date, id });
  res.json({ ok: true });
});

// API: 1-Click Rebalance ("Hôm nay mệt / Bận đột xuất")
app.post('/api/rebalance', (req, res) => {
  const { fromDate } = req.body;
  const sourceList = state.studyBlocks[fromDate] || [];
  const unfinished = sourceList.filter(b => !b.done);
  if (unfinished.length === 0) {
    return res.json({ ok: true, movedCount: 0, message: 'Ngày này không còn ca học nào chưa hoàn thành!' });
  }

  // Keep done blocks on fromDate
  state.studyBlocks[fromDate] = sourceList.filter(b => b.done);

  const subjectExamMap = {};
  for (const s of state.subjects) {
    subjectExamMap[s.id] = s.nextExamDate || s.examDate;
  }

  // Helper to iterate dates from fromDate + 1 up to 2027-01-19
  function getFutureDates(startStr, maxBeforeStr) {
    const resDates = [];
    const cur = new Date(startStr + 'T00:00:00');
    const limit = new Date(maxBeforeStr + 'T00:00:00');
    cur.setDate(cur.getDate() + 1);
    while (cur < limit) {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, '0');
      const d = String(cur.getDate()).padStart(2, '0');
      const ds = `${y}-${m}-${d}`;
      const dow = cur.getDay(); // 0=Sun, 5=Fri, 6=Sat
      const existingCount = (state.studyBlocks[ds] || []).length;
      const hustCount = (state.hustTimetable[ds] || []).length;
      // Priority score: prefer free days (Fri=5, Sun=0, or zero HUST classes) and fewer existing blocks
      const isFreeDay = hustCount === 0 || dow === 0 || dow === 5;
      const score = (isFreeDay ? 0 : 2) + existingCount;
      resDates.push({ date: ds, score, existingCount, isFreeDay });
      cur.setDate(cur.getDate() + 1);
    }
    resDates.sort((a, b) => a.score - b.score || a.date.localeCompare(b.date));
    return resDates;
  }

  const movedSummary = [];
  for (const blk of unfinished) {
    const deadline = blk.deadlineDate || subjectExamMap[blk.subjectId] || '2027-01-20';
    const candidates = getFutureDates(fromDate, deadline);
    let targetDate = candidates[0]?.date;
    if (!targetDate) {
      // Fallback: keep on fromDate if exam is tomorrow
      state.studyBlocks[fromDate].push(blk);
      continue;
    }
    if (!state.studyBlocks[targetDate]) state.studyBlocks[targetDate] = [];
    const movedBlock = {
      ...blk,
      rebalancedFrom: fromDate,
      time: blk.time.includes('(Dời') ? blk.time : `${blk.time} (Dời từ ${fromDate.slice(8)}/${fromDate.slice(5, 7)})`
    };
    state.studyBlocks[targetDate].push(movedBlock);
    movedSummary.push({ title: blk.title, to: targetDate });
  }

  saveState(state);
  const summaryText = movedSummary.length > 0
    ? `Đã dời ${movedSummary.length} ca chưa học sang các ngày trống gần nhất (${[...new Set(movedSummary.map(x => `${x.to.slice(8)}/${x.to.slice(5, 7)}`))].join(', ')}), đảm bảo trước ngày thi!`
    : 'Các ca này sát ngày thi nên được giữ nguyên để không lỡ lịch.';

  broadcastState('rebalanced', { fromDate, movedSummary, message: summaryText });
  res.json({ ok: true, movedCount: movedSummary.length, movedSummary, message: summaryText });
});

// API: Daily To-Dos
app.post('/api/todo/add', (req, res) => {
  const { date, text, tag } = req.body;
  if (!date || !text?.trim()) return res.status(400).json({ error: 'Missing date or text' });
  if (!state.todos[date]) state.todos[date] = [];
  const todo = {
    id: 'td_' + Date.now(),
    text: text.trim(),
    tag: tag || 'Tự thêm',
    done: false
  };
  state.todos[date].unshift(todo);
  saveState(state);
  broadcastState('todo_added', { date, todo });
  res.json({ ok: true, todo });
});

app.post('/api/todo/toggle', (req, res) => {
  const { date, id } = req.body;
  const list = state.todos[date];
  if (!list) return res.status(404).json({ error: 'Date not found' });
  const item = list.find(t => t.id === id);
  if (!item) return res.status(404).json({ error: 'Todo not found' });
  item.done = !item.done;
  saveState(state);
  broadcastState('todo_toggled', { date, id, done: item.done });
  res.json({ ok: true, item });
});

app.post('/api/todo/delete', (req, res) => {
  const { date, id } = req.body;
  if (!state.todos[date]) return res.status(404).json({ error: 'Date not found' });
  state.todos[date] = state.todos[date].filter(t => t.id !== id);
  saveState(state);
  broadcastState('todo_deleted', { date, id });
  res.json({ ok: true });
});

// API: SM-2 Rating for Triết Flashcards & Questions
app.post('/api/triet/rate', (req, res) => {
  const { kind, id, rating } = req.body; // kind: 'flashcard' | 'question', rating: 'again' | 'good' | 'easy'
  const collection = kind === 'question' ? state.trietQuestions : state.flashcards;
  const item = collection.find(x => x.id === id);
  if (!item) return res.status(404).json({ error: 'Item not found' });

  const sm2 = item.sm2 || { reps: 0, intervalDays: 0, ease: 2.5, nextReview: null };
  const now = new Date();
  if (rating === 'again') {
    sm2.reps = 0;
    sm2.intervalDays = 0;
    sm2.ease = Math.max(1.3, sm2.ease - 0.2);
    sm2.nextReview = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
  } else if (rating === 'good') {
    sm2.reps += 1;
    sm2.intervalDays = sm2.reps === 1 ? 1 : sm2.reps === 2 ? 3 : Math.round(sm2.intervalDays * sm2.ease);
    sm2.nextReview = new Date(now.getTime() + sm2.intervalDays * 24 * 60 * 60 * 1000).toISOString();
  } else {
    sm2.reps += 1;
    sm2.ease = Math.min(3.0, sm2.ease + 0.15);
    sm2.intervalDays = sm2.reps === 1 ? 4 : Math.round(sm2.intervalDays * sm2.ease * 1.25);
    sm2.nextReview = new Date(now.getTime() + sm2.intervalDays * 24 * 60 * 60 * 1000).toISOString();
  }
  sm2.lastRating = rating;
  sm2.lastReviewedAt = now.toISOString();
  item.sm2 = sm2;

  recomputeSubjectProgress();
  saveState(state);
  broadcastState('triet_rated', { kind, id, rating, sm2 });
  res.json({ ok: true, sm2 });
});

// API: Synchronized Pomodoro Timer
app.post('/api/pomodoro', (req, res) => {
  const { action, presetMinutes, subjectId, taskTitle } = req.body;
  const p = state.pomodoro;
  const now = Date.now();

  if (action === 'select_task') {
    p.subjectId = subjectId || p.subjectId;
    p.taskTitle = taskTitle || p.taskTitle;
  } else if (action === 'set_preset') {
    const mins = Number(presetMinutes) || 50;
    p.presetMinutes = mins;
    p.remainingSec = mins * 60;
    p.running = false;
    p.startedAt = null;
  } else if (action === 'start') {
    if (!p.running) {
      p.running = true;
      p.startedAt = now;
    }
  } else if (action === 'pause') {
    if (p.running && p.startedAt) {
      const elapsed = Math.floor((now - p.startedAt) / 1000);
      p.remainingSec = Math.max(0, p.remainingSec - elapsed);
    }
    p.running = false;
    p.startedAt = null;
  } else if (action === 'reset') {
    p.running = false;
    p.startedAt = null;
    p.remainingSec = p.presetMinutes * 60;
  } else if (action === 'complete') {
    p.running = false;
    p.startedAt = null;
    p.sessionsCompleted = (p.sessionsCompleted || 0) + 1;
    p.totalFocusedMinutes = (p.totalFocusedMinutes || 0) + p.presetMinutes;
    p.remainingSec = p.presetMinutes * 60;
  }

  saveState(state);
  broadcastState('pomodoro_updated', { pomodoro: p });
  res.json({ ok: true, pomodoro: p });
});

// API: Serve local PDF/Docx files safely
app.get('/api/local-file', (req, res) => {
  const filePath = req.query.path;
  if (!filePath || !isPathAllowed(filePath)) {
    return res.status(403).send('Access denied: path is outside whitelisted study folders.');
  }
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    return res.status(404).send('File not found: ' + resolved);
  }
  res.sendFile(resolved);
});

// API: Reset state to fresh seed
app.post('/api/reset', (req, res) => {
  state = createInitialState();
  saveState(state);
  broadcastState('state_reset');
  res.json({ ok: true });
});

server.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLanIPv4();
  console.log(`\n=======================================================`);
  console.log(`  HUST Planner — 2026.1 Final Exam Planner`);
  console.log(`  PC URL    : http://localhost:${PORT}`);
  console.log(`  Mobile URL: http://${lanIp}:${PORT} (Scan QR in app)`);
  console.log(`=======================================================\n`);
});
