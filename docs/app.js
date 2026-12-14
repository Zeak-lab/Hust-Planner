let appState = null;
let networkInfo = null;
let connectedDevices = 1;
let ws = null;

function getTodayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

// UI State (automatically initialized to real current local date)
let activeTab = 'calendar'; // calendar | todo | triet | subjects | focus
let lastAutoToday = getTodayIso();
let selectedDate = lastAutoToday;
let calYear = Number(lastAutoToday.slice(0, 4));
let calMonth = Number(lastAutoToday.slice(5, 7));

function syncToCurrentDayIfChanged(force = false) {
  const today = getTodayIso();
  if (force || today !== lastAutoToday) {
    lastAutoToday = today;
    selectedDate = today;
    calYear = Number(today.slice(0, 4));
    calMonth = Number(today.slice(5, 7));
    if (appState) render();
  }
}

window.goToToday = () => {
  syncToCurrentDayIfChanged(true);
  showToast(`Đã chuyển về hôm nay (${selectedDate.slice(8)}/${selectedDate.slice(5, 7)})`);
};

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') syncToCurrentDayIfChanged(false);
});
setInterval(() => syncToCurrentDayIfChanged(false), 60000);

// Triết UI State
let trietSubMode = 'flashcard'; // flashcard | layers
let fcDeckFilter = 'ALL';
let fcIndex = 0;
let fcFlipped = false;
let qFilter = 'CORE'; // CORE (15) | ALL (17)
let selectedQuestionId = 'q6_1';
let recallLayer = 2; // 1 | 2 | 3
let revealedCloze = {};
let blankDraft = '';
let showBlankRef = false;
let ttsSpeaking = false;
let ttsRate = 1.0;

// Add block form toggle
let showAddBlock = false;
let toastTimer = null;

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3600);
}

function openQrModal() {
  if (!networkInfo) return;
  document.getElementById('qrImage').src = networkInfo.qrDataUrl || '';
  document.getElementById('qrUrlText').textContent = networkInfo.mobileUrl || '';
  document.getElementById('qrModal').style.display = 'grid';
}
window.closeQrModal = () => {
  document.getElementById('qrModal').style.display = 'none';
};

document.getElementById('btnShowQr').addEventListener('click', openQrModal);

const LS_STATE_KEY = 'hust_planner_state_v2';
const LS_QUEUE_KEY = 'hust_planner_queue_v2';
const LS_DEVICE_KEY = 'hust_planner_device_id';
const LS_SEEN_EVENT_KEY = 'hust_planner_seen_event';
const MY_DEVICE_ID = (() => {
  try {
    let id = localStorage.getItem(LS_DEVICE_KEY);
    if (!id) {
      id = 'dev_' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(LS_DEVICE_KEY, id);
    }
    return id;
  } catch (e) { return 'dev_' + Date.now(); }
})();
let swReg = null;
let isOnline = true;
let flushingQueue = false;
let cloudClient = null;
const CLOUD_CFG = window.HUST_CLOUD_CONFIG || {};
const IS_CLOUD_MODE = Boolean(CLOUD_CFG.supabaseUrl && CLOUD_CFG.supabaseKey && window.supabase);

function playNotifyChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch (e) {}
}

function updateNotifyButton() {
  const btn = document.getElementById('btnNotify');
  if (!btn) return;
  if (!('Notification' in window)) {
    btn.textContent = '🔕';
    btn.title = 'Trên iPhone: hãy mở HUST Planner từ icon Màn hình chính để bật thông báo';
    return;
  }
  if (Notification.permission === 'granted') {
    btn.textContent = '🔔 Bật';
    btn.style.background = 'var(--sage-soft)';
    btn.style.color = 'var(--sage)';
    btn.style.borderColor = 'transparent';
    btn.title = 'Thông báo đang bật — bấm để gửi thử';
  } else if (Notification.permission === 'denied') {
    btn.textContent = '🔕 Bị chặn';
    btn.title = 'Bạn đã chặn thông báo trong Cài đặt trình duyệt/iPhone';
  } else {
    btn.textContent = '🔔 Thông báo';
    btn.title = 'Bấm để bật thông báo khi có task mới';
  }
}

async function showSystemNotification(title, body) {
  playNotifyChime();
  showToast(`🔔 ${title}: ${body}`);
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = swReg || (await navigator.serviceWorker?.getRegistration?.());
    if (reg && reg.showNotification) {
      await reg.showNotification(title, {
        body,
        icon: './icon-180.png',
        badge: './icon-180.png',
        tag: 'hust-task-' + Date.now()
      });
    } else {
      new Notification(title, { body, icon: './icon-180.png' });
    }
  } catch (e) {}
}

function handleIncomingEvent(incomingState) {
  const ev = incomingState?.lastEvent;
  if (!ev || !ev.id) return;
  if (ev.deviceId === MY_DEVICE_ID) return;
  const lastSeen = localStorage.getItem(LS_SEEN_EVENT_KEY);
  if (lastSeen === ev.id) return;
  try { localStorage.setItem(LS_SEEN_EVENT_KEY, ev.id); } catch (e) {}
  // Only alert for recent events (within last 5 minutes)
  if (ev.ts && Date.now() - ev.ts > 5 * 60 * 1000) return;
  const dayLabel = ev.date ? `${ev.date.slice(8)}/${ev.date.slice(5, 7)}` : '';
  const heading = ev.kind === 'block' ? `Ca học mới (${dayLabel})` : `Việc cần làm mới (${dayLabel})`;
  showSystemNotification(heading, ev.title || 'Bạn vừa có task mới trong HUST Planner');
}

document.getElementById('btnNotify')?.addEventListener('click', async () => {
  if (!('Notification' in window)) {
    showToast('Trên iPhone: hãy mở HUST Planner từ icon Màn hình chính (PWA) để bật thông báo!');
    return;
  }
  if (Notification.permission === 'granted') {
    showSystemNotification('HUST Planner', 'Thông báo task mới đang hoạt động bình thường!');
    return;
  }
  const perm = await Notification.requestPermission();
  updateNotifyButton();
  if (perm === 'granted') {
    showSystemNotification('HUST Planner', 'Đã bật thông báo! Khi thêm task từ máy tính, điện thoại sẽ báo ngay.');
  } else {
    showToast('Bạn chưa cấp quyền thông báo (có thể bật lại trong Cài đặt iPhone → Thông báo → HUST Planner).');
  }
});

function saveLocalState() {
  if (!appState) return;
  try { localStorage.setItem(LS_STATE_KEY, JSON.stringify(appState)); } catch (e) {}
}

function loadLocalState() {
  try {
    const raw = localStorage.getItem(LS_STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

function getOfflineQueue() {
  try {
    return JSON.parse(localStorage.getItem(LS_QUEUE_KEY) || '[]');
  } catch (e) { return []; }
}

function pushOfflineQueue(url, body) {
  const q = getOfflineQueue();
  q.push({ url, body, ts: Date.now() });
  try { localStorage.setItem(LS_QUEUE_KEY, JSON.stringify(q)); } catch (e) {}
}

function recomputeLocalProgress() {
  if (!appState) return;
  const counts = {};
  for (const date of Object.keys(appState.studyBlocks)) {
    for (const block of appState.studyBlocks[date]) {
      if (!counts[block.subjectId]) counts[block.subjectId] = { total: 0, done: 0 };
      counts[block.subjectId].total++;
      if (block.done) counts[block.subjectId].done++;
    }
  }
  for (const subj of appState.subjects) {
    if (subj.id === 'triet') {
      const mastered = appState.trietQuestions.filter(q => q.isCore && (q.sm2?.reps || 0) >= 1).length;
      const totalCore = appState.trietQuestions.filter(q => q.isCore).length || 15;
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

function runLocalRebalance(fromDate) {
  const sourceList = appState.studyBlocks[fromDate] || [];
  const unfinished = sourceList.filter(b => !b.done);
  if (unfinished.length === 0) return 'Ngày này không còn ca học nào chưa hoàn thành!';
  appState.studyBlocks[fromDate] = sourceList.filter(b => b.done);
  const subjectExamMap = {};
  for (const s of appState.subjects) subjectExamMap[s.id] = s.nextExamDate || s.examDate;

  function getFutureDates(startStr, maxBeforeStr) {
    const resDates = [];
    const cur = new Date(startStr + 'T00:00:00');
    const limit = new Date(maxBeforeStr + 'T00:00:00');
    cur.setDate(cur.getDate() + 1);
    while (cur < limit) {
      const ds = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
      const dow = cur.getDay();
      const existingCount = (appState.studyBlocks[ds] || []).length;
      const hustCount = (appState.hustTimetable[ds] || []).length;
      const isFreeDay = hustCount === 0 || dow === 0 || dow === 5;
      resDates.push({ date: ds, score: (isFreeDay ? 0 : 2) + existingCount });
      cur.setDate(cur.getDate() + 1);
    }
    resDates.sort((a, b) => a.score - b.score || a.date.localeCompare(b.date));
    return resDates;
  }

  const movedDates = new Set();
  let movedCount = 0;
  for (const blk of unfinished) {
    const deadline = blk.deadlineDate || subjectExamMap[blk.subjectId] || '2027-01-20';
    const targetDate = getFutureDates(fromDate, deadline)[0]?.date;
    if (!targetDate) {
      appState.studyBlocks[fromDate].push(blk);
      continue;
    }
    if (!appState.studyBlocks[targetDate]) appState.studyBlocks[targetDate] = [];
    appState.studyBlocks[targetDate].push({
      ...blk,
      time: blk.time.includes('(Dời') ? blk.time : `${blk.time} (Dời từ ${fromDate.slice(8)}/${fromDate.slice(5, 7)})`
    });
    movedDates.add(`${targetDate.slice(8)}/${targetDate.slice(5, 7)}`);
    movedCount++;
  }
  return movedCount > 0
    ? `Đã dời ${movedCount} ca chưa học sang ngày trống (${[...movedDates].join(', ')}), đảm bảo trước ngày thi!`
    : 'Các ca này sát ngày thi nên được giữ nguyên để không lỡ lịch.';
}

async function pushCloudState() {
  if (!cloudClient || !appState) return false;
  appState.updatedAt = new Date().toISOString();
  const { error } = await cloudClient
    .from('planner_sync')
    .upsert({
      sync_key: CLOUD_CFG.syncKey || 'hust-2026-planner-dung',
      state: appState,
      updated_at: appState.updatedAt
    }, { onConflict: 'sync_key' });
  if (error) {
    isOnline = false;
    updateSyncBadge(false);
    return false;
  }
  isOnline = true;
  updateSyncBadge(true);
  return true;
}

async function flushOfflineQueue() {
  if (flushingQueue) return;
  if (IS_CLOUD_MODE) {
    const q = getOfflineQueue();
    if (q.length === 0) return;
    flushingQueue = true;
    const ok = await pushCloudState();
    if (ok) {
      try { localStorage.setItem(LS_QUEUE_KEY, '[]'); } catch (e) {}
      showToast('✓ Đã đồng bộ dữ liệu Offline lên Supabase Cloud!');
    }
    flushingQueue = false;
    return;
  }
  const q = getOfflineQueue();
  if (q.length === 0) return;
  flushingQueue = true;
  let synced = 0;
  const remaining = [];
  for (let i = 0; i < q.length; i++) {
    try {
      const res = await fetch(q[i].url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(q[i].body)
      });
      if (res.ok) synced++;
      else remaining.push(q[i]);
    } catch (e) {
      remaining.push(...q.slice(i));
      break;
    }
  }
  try { localStorage.setItem(LS_QUEUE_KEY, JSON.stringify(remaining)); } catch (e) {}
  flushingQueue = false;
  if (synced > 0) {
    showToast(`✓ Đã đồng bộ ${synced} thay đổi từ lúc Offline lên máy tính!`);
  }
}

// Optimistic local state update (used in Cloud 24/7 mode & Offline mode)
function applyLocalMutation(url, body) {
  if (!appState) return '';
  let msg = '';
  if (url === '/api/block/toggle') {
    const b = (appState.studyBlocks[body.date] || []).find(x => x.id === body.id);
    if (b) b.done = !b.done;
    recomputeLocalProgress();
  } else if (url === '/api/block/add') {
    if (!appState.studyBlocks[body.date]) appState.studyBlocks[body.date] = [];
    appState.studyBlocks[body.date].push({
      id: 'blk_' + Date.now(),
      subjectId: body.subjectId || 'physics2',
      time: body.time || '20:00 – 21:30',
      title: body.title,
      done: false
    });
    appState.lastEvent = {
      id: 'ev_' + Date.now(),
      deviceId: MY_DEVICE_ID,
      kind: 'block',
      title: `${body.time || ''} · ${body.title}`.trim(),
      date: body.date,
      ts: Date.now()
    };
    recomputeLocalProgress();
  } else if (url === '/api/rebalance') {
    msg = runLocalRebalance(body.fromDate);
  } else if (url === '/api/todo/add') {
    if (!appState.todos[body.date]) appState.todos[body.date] = [];
    appState.todos[body.date].unshift({
      id: 'td_' + Date.now(),
      text: body.text,
      tag: body.tag || 'Tự thêm',
      done: false
    });
    appState.lastEvent = {
      id: 'ev_' + Date.now(),
      deviceId: MY_DEVICE_ID,
      kind: 'todo',
      title: body.text,
      date: body.date,
      ts: Date.now()
    };
  } else if (url === '/api/todo/toggle') {
    const t = (appState.todos[body.date] || []).find(x => x.id === body.id);
    if (t) t.done = !t.done;
  } else if (url === '/api/todo/delete') {
    if (appState.todos[body.date]) {
      appState.todos[body.date] = appState.todos[body.date].filter(x => x.id !== body.id);
    }
  } else if (url === '/api/triet/rate') {
    const col = body.kind === 'question' ? appState.trietQuestions : appState.flashcards;
    const item = col.find(x => x.id === body.id);
    if (item) {
      item.sm2 = item.sm2 || { reps: 0, intervalDays: 0, ease: 2.5 };
      item.sm2.reps = body.rating === 'again' ? 0 : (item.sm2.reps || 0) + 1;
      item.sm2.lastRating = body.rating;
    }
    recomputeLocalProgress();
  } else if (url === '/api/pomodoro') {
    const p = appState.pomodoro;
    const now = Date.now();
    if (body.action === 'select_task') {
      p.subjectId = body.subjectId || p.subjectId;
      p.taskTitle = body.taskTitle || p.taskTitle;
    } else if (body.action === 'set_preset') {
      p.presetMinutes = Number(body.presetMinutes) || 50;
      p.remainingSec = p.presetMinutes * 60;
      p.running = false;
      p.startedAt = null;
    } else if (body.action === 'start') {
      p.running = true;
      p.startedAt = now;
    } else if (body.action === 'pause') {
      if (p.running && p.startedAt) {
        p.remainingSec = Math.max(0, p.remainingSec - Math.floor((now - p.startedAt) / 1000));
      }
      p.running = false;
      p.startedAt = null;
    } else if (body.action === 'reset') {
      p.running = false;
      p.startedAt = null;
      p.remainingSec = p.presetMinutes * 60;
    } else if (body.action === 'complete') {
      p.running = false;
      p.startedAt = null;
      p.sessionsCompleted = (p.sessionsCompleted || 0) + 1;
      p.totalFocusedMinutes = (p.totalFocusedMinutes || 0) + p.presetMinutes;
      p.remainingSec = p.presetMinutes * 60;
    }
  }
  saveLocalState();
  render();
  return msg;
}

// API Helper (Cloud Supabase 24/7 OR Local Server + Offline queue)
async function apiPost(url, body = {}) {
  if (IS_CLOUD_MODE) {
    const msg = applyLocalMutation(url, body);
    const ok = await pushCloudState();
    if (!ok) pushOfflineQueue(url, body);
    return { ok: true, message: msg };
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    isOnline = true;
    return await res.json();
  } catch (e) {
    isOnline = false;
    updateSyncBadge(false);
    const msg = applyLocalMutation(url, body);
    pushOfflineQueue(url, body);
    return { ok: true, offline: true, message: msg };
  }
}

function getSubject(id) {
  return appState?.subjects?.find(s => s.id === id) || { name: id, shortName: id, color: '#6D675C' };
}

function formatDateVi(iso) {
  const d = new Date(iso + 'T00:00:00');
  const days = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${days[d.getDay()]}, ${dd}/${mm}/${d.getFullYear()}`;
}

function daysUntil(targetIso) {
  const ref = new Date(getTodayIso() + 'T00:00:00');
  const tgt = new Date(targetIso + 'T00:00:00');
  return Math.round((tgt - ref) / (24 * 60 * 60 * 1000));
}

const IS_LOCAL_HOST = location.hostname === 'localhost' || location.hostname === '127.0.0.1' || /^\d+\.\d+\.\d+\.\d+$/.test(location.hostname);

function localFileUrl(p) {
  if (/^https?:\/\//i.test(p)) return p;
  if (IS_LOCAL_HOST) return `/api/local-file?path=${encodeURIComponent(p)}`;
  return '#';
}

window.handleLocalFileClick = (event, encodedPath) => {
  const filePath = decodeURIComponent(encodedPath);
  if (/^https?:\/\//i.test(filePath) || IS_LOCAL_HOST) return true;
  event.preventDefault();
  const fileName = filePath.split(/[\\/]/).pop();
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(filePath).catch(() => {});
  }
  showToast(`📄 "${fileName}" nằm ở ổ đĩa máy tính (${filePath}). Đã copy đường dẫn — hãy mở web trên localhost:3456 hoặc dùng nút 🌐 bên cạnh!`);
  return false;
};

// WebSocket Connection
function connectWS() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  try {
    ws = new WebSocket(`${proto}//${location.host}`);
  } catch (e) {
    updateSyncBadge(false);
    return;
  }
  ws.onopen = async () => {
    isOnline = true;
    updateSyncBadge(true);
    await flushOfflineQueue();
  };
  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg.state) {
        appState = msg.state;
        saveLocalState();
      }
      if (typeof msg.connectedDevices === 'number') connectedDevices = msg.connectedDevices;
      isOnline = true;
      updateSyncBadge(true);
      if (msg.type === 'rebalanced' && msg.meta?.message) showToast(msg.meta.message);
      render();
    } catch (e) {}
  };
  ws.onclose = () => {
    isOnline = false;
    updateSyncBadge(false);
    setTimeout(connectWS, 4000);
  };
}

function updateSyncBadge(online) {
  const badge = document.getElementById('syncBadge');
  const txt = document.getElementById('syncText');
  if (!online) {
    const pending = getOfflineQueue().length;
    badge.style.background = 'rgba(184, 122, 20, 0.14)';
    badge.style.color = '#9C6615';
    txt.textContent = pending > 0 ? `Offline · ${pending} chờ sync` : 'Offline (dùng bình thường)';
  } else {
    badge.style.background = 'var(--sage-soft)';
    badge.style.color = 'var(--sage)';
    txt.textContent = connectedDevices > 1
      ? `${connectedDevices} thiết bị · Sync`
      : 'Đã kết nối';
  }
}

// TTS Helper (Vietnamese)
function stopTTS() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  ttsSpeaking = false;
  render();
}

function speakVietnamese(text) {
  if (!('speechSynthesis' in window)) {
    showToast('Trình duyệt này không hỗ trợ đọc giọng nói TTS.');
    return;
  }
  if (ttsSpeaking) {
    stopTTS();
    return;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'vi-VN';
  utter.rate = ttsRate;
  const voices = window.speechSynthesis.getVoices();
  const viVoice = voices.find(v => v.lang.toLowerCase().startsWith('vi'));
  if (viVoice) utter.voice = viVoice;
  utter.onend = () => { ttsSpeaking = false; render(); };
  utter.onerror = () => { ttsSpeaking = false; render(); };
  ttsSpeaking = true;
  window.speechSynthesis.speak(utter);
  render();
}

// Navigation Rendering
function renderNav() {
  const items = [
    { key: 'calendar', label: 'Lịch & Kế hoạch', short: 'Lịch', icon: '▦' },
    { key: 'todo', label: 'Việc cần làm', short: 'Việc làm', icon: '☑' },
    { key: 'triet', label: 'Triết (Flashcard)', short: 'Triết', icon: '🃏', sage: true },
    { key: 'subjects', label: '6 Môn & Tài liệu', short: '6 Môn', icon: '📚' },
    { key: 'focus', label: 'Pomodoro Focus', short: 'Focus', icon: '◎' }
  ];

  document.getElementById('desktopNav').innerHTML = items.map(it => {
    const act = activeTab === it.key;
    const cls = act ? (it.sage ? 'nav-pill active-sage' : 'nav-pill active') : 'nav-pill';
    return `<button class="${cls}" onclick="switchTab('${it.key}')">${it.label}</button>`;
  }).join('');

  document.getElementById('mobileNav').innerHTML = items.map(it => {
    const act = activeTab === it.key;
    const cls = act ? (it.sage ? 'active-sage' : 'active') : '';
    return `<button class="${cls}" onclick="switchTab('${it.key}')"><span style="font-size:16px;line-height:1;">${it.icon}</span><span>${it.short}</span></button>`;
  }).join('');
}

window.switchTab = (tab) => {
  activeTab = tab;
  if (tab !== 'triet' && ttsSpeaking) stopTTS();
  render();
};

// ==================== VIEW 1: CALENDAR + DAILY SCHEDULE ====================
function renderCountdownStrip() {
  return `
    <div class="countdown-strip">
      ${appState.exams.map(ex => {
        const d = daysUntil(ex.date);
        const dayStr = `${ex.date.slice(8)}/${ex.date.slice(5, 7)}`;
        return `
          <div class="countdown-chip" style="border-top-color:${ex.color};" onclick="jumpToDate('${ex.date}')">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
              <span style="font-size:11px; font-weight:700; color:${ex.color};">${esc(ex.label)}</span>
              <span style="font-size:10px; color:var(--muted);">${dayStr}</span>
            </div>
            <div class="tabular" style="font-size:16px; font-weight:800; margin-top:2px;">
              ${d > 0 ? `Còn ${d} ngày` : d === 0 ? 'Hôm nay!' : 'Đã thi'}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function buildMonthCells(year, month) {
  const first = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  // Convert Sun=0..Sat=6 -> Mon=0..Sun=6
  const startOffset = (first.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, iso });
  }
  return cells;
}

function renderCalendarView() {
  const cells = buildMonthCells(calYear, calMonth);
  const hustList = appState.hustTimetable[selectedDate] || [];
  const blocks = appState.studyBlocks[selectedDate] || [];
  const todos = appState.todos[selectedDate] || [];
  const examOnDay = appState.exams.find(e => e.date === selectedDate);
  const unfinishedCount = blocks.filter(b => !b.done).length;

  return `
    ${renderCountdownStrip()}
    <div class="grid-2">
      <!-- LEFT: Calendar + HUST Timetable -->
      <div style="display:flex; flex-direction:column; gap:16px;">
        <!-- 1-Click Rebalance Bar -->
        <div class="card" style="background:#FDF4F2; border-color:#E8C5BE; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; padding:13px 15px;">
          <div style="flex:1; min-width:200px;">
            <div style="font-size:12.5px; font-weight:700; color:#B83B24;">Hôm nay mệt hoặc bận đột xuất?</div>
            <div style="font-size:11.5px; color:var(--muted); margin-top:2px;">
              1 chạm để tự động đẩy ${unfinishedCount} ca chưa xong của ngày <strong>${selectedDate.slice(8)}/${selectedDate.slice(5, 7)}</strong> sang các ngày trống gần nhất (ưu tiên T6/CN, không quá ngày thi).
            </div>
          </div>
          <button class="btn btn-accent btn-sm" onclick="handleRebalance()" ${unfinishedCount === 0 ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>
            ⚡ Dời lịch 1-Click
          </button>
        </div>

        <!-- Calendar Card -->
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
            <div class="font-serif" style="font-size:17px; font-weight:700;">
              ${calMonth === 12 ? 'Tháng 12 / 2026 (Ôn tập & GK Signal)' : calMonth === 1 ? 'Tháng 1 / 2027 (Lịch thi Cuối kì)' : `Tháng ${calMonth} / ${calYear}`}
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button class="btn btn-sm" onclick="goToToday()" style="color:var(--sage); border-color:var(--sage);">Hôm nay</button>
              <button class="btn btn-sm ${calMonth === 12 ? 'btn-ink' : ''}" onclick="setCalMonth(2026, 12)">Thg 12</button>
              <button class="btn btn-sm ${calMonth === 1 ? 'btn-accent' : ''}" onclick="setCalMonth(2027, 1)">Thg 1 (Thi)</button>
            </div>
          </div>

          <div class="cal-weekdays">
            <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span>
          </div>
          <div class="cal-days">
            ${cells.map(c => {
              if (!c) return `<div class="cal-cell empty"></div>`;
              const ex = appState.exams.find(e => e.date === c.iso);
              const blks = appState.studyBlocks[c.iso] || [];
              const isSel = c.iso === selectedDate;
              const isToday = c.iso === getTodayIso();
              return `
                <div class="cal-cell ${isSel ? 'selected' : ''} ${ex ? 'has-exam' : ''}" onclick="selectDate('${c.iso}')">
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span class="tabular" style="font-size:12px; font-weight:700;">${c.day}</span>
                    ${isToday ? `<span style="width:6px;height:6px;border-radius:99px;background:${isSel?'#FFFDF9':'var(--accent)'};"></span>` : ''}
                  </div>
                  ${ex
                    ? `<div class="exam-pill" style="background:${ex.color};">${esc(ex.label)}</div>`
                    : blks.length > 0
                      ? `<div style="display:flex; gap:3px; flex-wrap:wrap;">${blks.slice(0, 4).map(b => `<span style="width:6px;height:6px;border-radius:99px;background:${isSel ? '#F7F3EB' : getSubject(b.subjectId).color};opacity:${b.done ? 0.35 : 1};"></span>`).join('')}</div>`
                      : ''
                  }
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- HUST Fixed Timetable -->
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span style="font-size:13px; font-weight:700;">Thời khóa biểu HUST cố định (${selectedDate.slice(8)}/${selectedDate.slice(5, 7)})</span>
            <span class="tag" style="background:var(--sage-soft); color:var(--sage);">Tự động trừ giờ</span>
          </div>
          ${hustList.length === 0
            ? `<div style="padding:11px 13px; border-radius:11px; background:var(--sage-soft); color:var(--sage); font-size:12.5px; font-weight:600;">✓ Không có lớp trên trường — Trống trọn ngày để tập trung ôn thi!</div>`
            : `<div style="display:flex; flex-direction:column; gap:7px;">
                ${hustList.map(c => `
                  <div style="padding:9px 12px; border-radius:10px; background:var(--subtle); display:flex; justify-content:space-between; gap:10px; font-size:12.5px;">
                    <span style="font-weight:600;">${esc(c.name)} <span style="color:var(--muted); font-weight:400;">(${esc(c.room)})</span></span>
                    <span class="tabular" style="color:var(--muted); white-space:nowrap;">${esc(c.time)}</span>
                  </div>
                `).join('')}
              </div>`
          }
        </div>
      </div>

      <!-- RIGHT: Selected Day Study Blocks + Quick Todos -->
      <div style="display:flex; flex-direction:column; gap:16px;">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:12px;">
            <div>
              ${examOnDay ? `<span class="tag" style="background:${examOnDay.color}; color:#fff; margin-bottom:5px; display:inline-block;">${esc(examOnDay.fullTitle)}</span>` : ''}
              <div class="font-serif" style="font-size:19px; font-weight:700;">${formatDateVi(selectedDate)}</div>
              <div style="font-size:12px; color:var(--muted); margin-top:2px;">${blocks.filter(b => b.done).length}/${blocks.length} ca ôn hoàn thành</div>
            </div>
            <button class="btn btn-sm" onclick="toggleAddBlockForm()">+ Thêm ca học</button>
          </div>

          ${showAddBlock ? `
            <div style="padding:12px; border-radius:12px; background:var(--bg); border:1px solid var(--border); margin-bottom:12px; display:flex; flex-direction:column; gap:8px;">
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                <select id="newBlkSubj" style="padding:8px; border-radius:8px; border:1px solid var(--border); background:var(--surface); font-size:12.5px;">
                  ${appState.subjects.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}
                </select>
                <input id="newBlkTime" value="20:00 – 21:30" placeholder="Khung giờ" style="padding:8px; border-radius:8px; border:1px solid var(--border); background:var(--surface); font-size:12.5px;" />
              </div>
              <input id="newBlkTitle" placeholder="Nội dung ca học (VD: Làm đề Lý 2 năm 2024...)" style="padding:8px 10px; border-radius:8px; border:1px solid var(--border); background:var(--surface); font-size:12.5px;" />
              <div style="display:flex; justify-content:flex-end; gap:6px;">
                <button class="btn btn-sm" onclick="toggleAddBlockForm()">Hủy</button>
                <button class="btn btn-ink btn-sm" onclick="submitNewBlock()">Lưu ca học</button>
              </div>
            </div>
          ` : ''}

          <div style="display:flex; flex-direction:column; gap:9px;">
            ${blocks.length === 0
              ? `<div style="padding:18px; text-align:center; border-radius:12px; background:var(--bg); color:var(--muted); font-size:13px;">Chưa có ca ôn thi nào được xếp cho ngày này. Bấm <strong>+ Thêm ca học</strong> hoặc chọn ngày có dấu chấm trên lịch.</div>`
              : blocks.map(b => {
                const s = getSubject(b.subjectId);
                return `
                  <div class="study-block" style="border-left-color:${s.color};">
                    <button class="check-box ${b.done ? 'checked' : ''}" onclick="toggleBlock('${selectedDate}','${b.id}')">${b.done ? '✓' : ''}</button>
                    <div style="flex:1; min-width:0;">
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:11.5px;">
                        <span style="font-weight:700; color:${s.color};">${esc(s.name)}</span>
                        <span class="tabular" style="color:var(--muted);">${esc(b.time)}</span>
                      </div>
                      <div style="font-size:13.5px; font-weight:600; margin-top:3px; ${b.done ? 'text-decoration:line-through; opacity:0.55;' : ''}">${esc(b.title)}</div>
                      <div style="margin-top:7px; display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                        ${b.file ? `<a class="btn btn-sm" href="${localFileUrl(b.file)}" target="_blank" onclick="return handleLocalFileClick(event, '${encodeURIComponent(b.file)}')" style="padding:3px 8px; font-size:11px;">📄 Mở tài liệu</a>` : ''}
                        ${b.webUrl ? `<a class="btn btn-sm" href="${esc(b.webUrl)}" target="_blank" style="padding:3px 8px; font-size:11px; color:var(--navy);">🌐 ${esc(b.webLabel || 'Mở web')}</a>` : ''}
                        ${b.subjectId === 'triet' ? `<button class="btn btn-sm btn-sage" onclick="switchTab('triet')" style="padding:3px 9px; font-size:11px;">🃏 Vào học Triết</button>` : ''}
                        <button class="btn btn-sm" onclick="startFocusOn('${b.subjectId}','${esc(b.title)}')" style="padding:3px 8px; font-size:11px;">◎ Focus</button>
                      </div>
                    </div>
                  </div>
                `;
              }).join('')
            }
          </div>
        </div>

        <!-- Quick Daily To-Do Card -->
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span style="font-size:13.5px; font-weight:700;">Việc cần làm ngày ${selectedDate.slice(8)}/${selectedDate.slice(5, 7)}</span>
            <span style="font-size:11.5px; color:var(--muted);">${todos.filter(t => t.done).length}/${todos.length} xong</span>
          </div>
          <div style="display:flex; gap:6px; margin-bottom:10px;">
            <input id="quickTodoInput" onkeydown="if(event.key==='Enter') addTodo('quickTodoInput')" placeholder="+ Thêm việc cần làm nhanh..." style="flex:1; padding:9px 11px; border-radius:10px; border:1px solid var(--border); background:var(--bg); font-size:13px; outline:none;" />
            <button class="btn btn-ink btn-sm" onclick="addTodo('quickTodoInput')">Thêm</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:7px;">
            ${todos.length === 0
              ? `<div style="font-size:12.5px; color:var(--muted); padding:6px 2px;">Chưa có checklist cá nhân cho ngày này.</div>`
              : todos.map(t => `
                <div class="todo-row">
                  <div style="display:flex; align-items:center; gap:9px; min-width:0; flex:1; cursor:pointer;" onclick="toggleTodo('${selectedDate}','${t.id}')">
                    <span class="check-box ${t.done ? 'checked' : ''}" style="border-radius:99px; width:19px; height:19px; margin-top:0;">${t.done ? '✓' : ''}</span>
                    <span style="font-size:13px; ${t.done ? 'text-decoration:line-through; opacity:0.55;' : ''}">${esc(t.text)}</span>
                  </div>
                  <div style="display:flex; align-items:center; gap:6px;">
                    <span class="tag">${esc(t.tag)}</span>
                    <button onclick="deleteTodo('${selectedDate}','${t.id}')" style="border:none; background:none; color:var(--muted); cursor:pointer; font-size:14px;">×</button>
                  </div>
                </div>
              `).join('')
            }
          </div>
        </div>
      </div>
    </div>
  `;
}

// ==================== VIEW 2: DAILY TO-DO DEDICATED ====================
function renderTodoView() {
  const blocks = appState.studyBlocks[selectedDate] || [];
  const todos = appState.todos[selectedDate] || [];
  const total = blocks.length + todos.length;
  const done = blocks.filter(b => b.done).length + todos.filter(t => t.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return `
    <div style="max-width:780px; margin:0 auto; display:flex; flex-direction:column; gap:16px;">
      <div class="card">
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px;">
          <div>
            <div style="font-size:11.5px; font-weight:700; color:var(--sage);">CHECKLIST NGÀY ${selectedDate.slice(8)}/${selectedDate.slice(5, 7)}</div>
            <div class="font-serif" style="font-size:21px; font-weight:700; margin-top:2px;">${formatDateVi(selectedDate)}</div>
          </div>
          <div style="text-align:right;">
            <div class="tabular" style="font-size:22px; font-weight:800; color:var(--sage);">${pct}%</div>
            <div style="font-size:11.5px; color:var(--muted);">${done}/${total} việc hoàn thành</div>
          </div>
        </div>
        <div style="height:7px; background:var(--subtle); border-radius:99px; margin-top:12px; overflow:hidden;">
          <div style="width:${pct}%; height:100%; background:var(--sage); transition:width 0.2s;"></div>
        </div>
      </div>

      <div class="card">
        <div style="font-size:14px; font-weight:700; margin-bottom:10px;">Thêm việc cần làm cá nhân</div>
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:14px;">
          <input id="mainTodoInput" onkeydown="if(event.key==='Enter') addTodo('mainTodoInput','mainTodoTag')" placeholder="VD: Giải 5 bài định hướng Lý 2, đọc lại bảng so sánh Triết..." style="flex:1; min-width:200px; padding:10px 12px; border-radius:10px; border:1px solid var(--border); background:var(--bg); font-size:13px; outline:none;" />
          <select id="mainTodoTag" style="padding:10px; border-radius:10px; border:1px solid var(--border); background:var(--surface); font-size:12.5px;">
            <option value="Lý 2">Lý 2</option>
            <option value="Algo">Algo</option>
            <option value="XSTK">XSTK</option>
            <option value="CA">CA</option>
            <option value="Triết">Triết</option>
            <option value="Signal">Signal</option>
            <option value="Cá nhân">Cá nhân</option>
          </select>
          <button class="btn btn-ink" onclick="addTodo('mainTodoInput','mainTodoTag')">+ Thêm</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${todos.length === 0
            ? `<div style="color:var(--muted); font-size:13px; padding:8px 0;">Chưa có việc cá nhân nào trong ngày này.</div>`
            : todos.map(t => `
              <div class="todo-row">
                <div style="display:flex; align-items:center; gap:10px; flex:1; cursor:pointer;" onclick="toggleTodo('${selectedDate}','${t.id}')">
                  <span class="check-box ${t.done ? 'checked' : ''}" style="border-radius:99px; margin-top:0;">${t.done ? '✓' : ''}</span>
                  <span style="font-size:13.5px; ${t.done ? 'text-decoration:line-through; opacity:0.55;' : ''}">${esc(t.text)}</span>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <span class="tag">${esc(t.tag)}</span>
                  <button onclick="deleteTodo('${selectedDate}','${t.id}')" style="border:none; background:none; color:var(--muted); cursor:pointer; font-size:16px;">×</button>
                </div>
              </div>
            `).join('')
          }
        </div>
      </div>

      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span style="font-size:14px; font-weight:700;">Ca ôn thi trong ngày (${blocks.length})</span>
          <button class="btn btn-sm btn-accent" onclick="handleRebalance()">⚡ Dời ca chưa xong</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:9px;">
          ${blocks.map(b => {
            const s = getSubject(b.subjectId);
            return `
              <div class="study-block" style="border-left-color:${s.color};">
                <button class="check-box ${b.done ? 'checked' : ''}" onclick="toggleBlock('${selectedDate}','${b.id}')">${b.done ? '✓' : ''}</button>
                <div style="flex:1;">
                  <div style="display:flex; justify-content:space-between; font-size:11.5px;">
                    <span style="font-weight:700; color:${s.color};">${esc(s.name)}</span>
                    <span class="tabular" style="color:var(--muted);">${esc(b.time)}</span>
                  </div>
                  <div style="font-size:13.5px; font-weight:600; margin-top:2px; ${b.done ? 'text-decoration:line-through; opacity:0.55;' : ''}">${esc(b.title)}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

// ==================== VIEW 3: TRIẾT STUDIO (FLASHCARDS + 3-LAYER RECALL + TTS) ====================
function renderTrietView() {
  const allDecks = ['ALL', ...new Set(appState.flashcards.map(f => f.deck))];
  const filteredCards = fcDeckFilter === 'ALL'
    ? appState.flashcards
    : appState.flashcards.filter(f => f.deck === fcDeckFilter);
  if (fcIndex >= filteredCards.length) fcIndex = 0;
  const fc = filteredCards[fcIndex];
  const masteredCards = appState.flashcards.filter(f => (f.sm2?.reps || 0) >= 1).length;

  const qs = qFilter === 'CORE'
    ? appState.trietQuestions.filter(q => q.isCore)
    : appState.trietQuestions;
  const curQ = qs.find(q => q.id === selectedQuestionId) || qs[0];
  const masteredQs = appState.trietQuestions.filter(q => q.isCore && (q.sm2?.reps || 0) >= 1).length;

  return `
    <div style="display:flex; flex-direction:column; gap:16px;">
      <!-- Top Studio Switcher -->
      <div class="card" style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; padding:13px 16px;">
        <div style="display:inline-flex; background:var(--subtle); padding:4px; border-radius:11px; gap:4px;">
          <button class="btn btn-sm ${trietSubMode === 'flashcard' ? 'btn-sage' : ''}" style="border:none;" onclick="setTrietMode('flashcard')">🃏 Flashcard 3D (${masteredCards}/${appState.flashcards.length})</button>
          <button class="btn btn-sm ${trietSubMode === 'layers' ? 'btn-ink' : ''}" style="border:none;" onclick="setTrietMode('layers')">📚 Học thuộc 3 Cấp độ (${masteredQs}/15 câu)</button>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span class="tag" style="background:var(--sage-soft); color:var(--sage);">File 1 (38 tr.) × Thang điểm File 2</span>
          <button class="btn btn-sm" onclick="cycleTtsRate()">🔊 Tốc độ TTS: ${ttsRate}x</button>
        </div>
      </div>

      ${trietSubMode === 'flashcard' ? `
        <!-- FLASHCARD 3D MODE -->
        <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:2px;">
          ${allDecks.map(dk => `
            <button class="btn btn-sm ${fcDeckFilter === dk ? 'btn-sage' : ''}" style="white-space:nowrap;" onclick="setDeckFilter('${esc(dk)}')">
              ${dk === 'ALL' ? `Tất cả (${appState.flashcards.length})` : esc(dk)}
            </button>
          `).join('')}
        </div>

        <div style="max-width:740px; width:100%; margin:0 auto; display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:12.5px; color:var(--muted);">
            <span>Thẻ <strong>${fcIndex + 1} / ${filteredCards.length}</strong> · ${esc(fc.deck)}</span>
            <span style="color:var(--accent); font-weight:700;">${esc(fc.pts)}</span>
          </div>

          <div class="fc-scene" onclick="flipFlashcard()">
            <div class="fc-card ${fcFlipped ? 'flipped' : ''}">
              <!-- FRONT -->
              <div class="fc-face">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span class="tag" style="background:var(--sage-soft); color:var(--sage);">MẶT TRƯỚC · CÂU HỎI</span>
                  <button class="btn btn-sm" onclick="event.stopPropagation(); speakCurrentFlashcard()">
                    ${ttsSpeaking ? '❚❚ Dừng đọc' : '▶ Nghe TTS'}
                  </button>
                </div>
                <div style="text-align:center; padding:18px 6px;">
                  <div class="font-serif" style="font-size:21px; font-weight:700; line-height:1.42;">${esc(fc.q)}</div>
                  <div style="margin-top:14px; display:inline-block; padding:7px 12px; border-radius:10px; background:var(--bg); font-size:12.5px; color:var(--muted);">
                    💡 Gợi ý khung: ${esc(fc.hint)}
                  </div>
                </div>
                <div style="text-align:center; font-size:12.5px; font-weight:700; color:var(--sage);">👆 Chạm vào thẻ để lật xem đáp án chuẩn File 1</div>
              </div>

              <!-- BACK -->
              <div class="fc-face fc-back">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span class="tag" style="background:var(--sage); color:#fff;">MẶT SAU · ĐÁP ÁN FILE 1</span>
                  <button class="btn btn-sm" onclick="event.stopPropagation(); speakCurrentFlashcard(true)">
                    ${ttsSpeaking ? '❚❚ Dừng' : '▶ Đọc đáp án'}
                  </button>
                </div>
                <div style="font-size:14px; line-height:1.68; white-space:pre-line; margin:14px 0; color:var(--ink);">${esc(fc.a)}</div>
                <div style="padding:10px 12px; border-radius:10px; background:var(--surface); border:1px solid #BDD8C6; font-size:12.5px; color:#1B4332;">
                  <strong>Ví dụ / Mẹo ăn điểm:</strong> ${esc(fc.ex)}
                </div>
              </div>
            </div>
          </div>

          <!-- SM-2 Rating Controls -->
          <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:10px;">
            <button class="btn" style="flex-direction:column; gap:2px; padding:12px 8px; background:#FDF3F1; border-color:#E8C5BE;" onclick="rateTriet('flashcard','${fc.id}','again')">
              <span style="color:#B83B24; font-weight:700;">Quên / Nhầm</span>
              <span style="font-size:11px; color:#8C5246;">Hỏi lại sau 10p</span>
            </button>
            <button class="btn" style="flex-direction:column; gap:2px; padding:12px 8px; background:#FCF7EB; border-color:#E5D3AD;" onclick="rateTriet('flashcard','${fc.id}','good')">
              <span style="color:#9C6615; font-weight:700;">Nhớ ý chính</span>
              <span style="font-size:11px; color:#876E44;">Ôn lại sau 1 ngày</span>
            </button>
            <button class="btn" style="flex-direction:column; gap:2px; padding:12px 8px; background:#EFF7F2; border-color:#BFD8CA;" onclick="rateTriet('flashcard','${fc.id}','easy')">
              <span style="color:var(--sage); font-weight:700;">Thuộc làu</span>
              <span style="font-size:11px; color:#4D7561;">Ôn lại sau 4 ngày</span>
            </button>
          </div>
          <div style="display:flex; justify-content:space-between;">
            <button class="btn btn-sm" onclick="navFlashcard(-1)">← Thẻ trước</button>
            <button class="btn btn-sm" onclick="navFlashcard(1)">Thẻ tiếp →</button>
          </div>
        </div>
      ` : `
        <!-- 3-LAYER RECALL MODE -->
        <div class="grid-2" style="grid-template-columns: 290px 1fr;">
          <!-- Left: Question Picker -->
          <div class="card" style="padding:13px; display:flex; flex-direction:column; gap:8px; max-height:700px; overflow-y:auto;">
            <div style="display:flex; gap:6px;">
              <button class="btn btn-sm ${qFilter === 'CORE' ? 'btn-sage' : ''}" style="flex:1;" onclick="qFilter='CORE'; render();">15 câu Trọng tâm</button>
              <button class="btn btn-sm ${qFilter === 'ALL' ? 'btn-ink' : ''}" style="flex:1;" onclick="qFilter='ALL'; render();">Tất cả (17)</button>
            </div>
            ${qs.map(q => {
              const isSel = q.id === curQ.id;
              const done = (q.sm2?.reps || 0) >= 1;
              return `
                <button onclick="selectQuestion('${q.id}')" style="text-align:left; padding:10px; border-radius:11px; border:1px solid ${isSel ? 'var(--sage)' : 'var(--border)'}; background:${isSel ? '#EFF7F2' : '#FBF8F1'}; cursor:pointer;">
                  <div style="display:flex; justify-content:space-between; font-size:10.5px; font-weight:700;">
                    <span style="color:${q.points === 6 ? 'var(--accent)' : 'var(--sage)'};">${esc(q.code)}</span>
                    <span style="color:${done ? 'var(--sage)' : 'var(--muted)'};">${done ? '✓ Đã thuộc' : 'Chưa học'}</span>
                  </div>
                  <div style="font-size:12px; font-weight:600; color:var(--ink); margin-top:3px; line-height:1.35;">${esc(q.title)}</div>
                  <div style="font-size:10.5px; color:var(--muted); margin-top:3px;">${esc(q.cluster)}</div>
                </button>
              `;
            }).join('')}
          </div>

          <!-- Right: 3-Layer Studio -->
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div class="card">
              <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:10px;">
                <div>
                  <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                    <span class="tag" style="background:var(--sage-soft); color:var(--sage);">${esc(curQ.code)}</span>
                    <span class="tag">${esc(curQ.pages)}</span>
                    <span style="font-size:11.5px; font-weight:600; color:var(--accent);">${esc(curQ.cluster)}</span>
                  </div>
                  <div class="font-serif" style="font-size:18px; font-weight:700; margin-top:7px; line-height:1.35;">${esc(curQ.title)}</div>
                </div>
                <button class="btn btn-sage btn-sm" onclick="speakCurrentQuestion()">
                  ${ttsSpeaking ? '❚❚ Dừng TTS' : '▶ Nghe đọc cả câu'}
                </button>
              </div>

              <!-- Layer Switcher -->
              <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:14px; padding-top:12px; border-top:1px solid var(--border);">
                <button class="btn btn-sm ${recallLayer === 1 ? 'btn-sage' : ''}" onclick="setRecallLayer(1)">Cấp 1: Khung xương &amp; Điểm</button>
                <button class="btn btn-sm ${recallLayer === 2 ? 'btn-sage' : ''}" onclick="setRecallLayer(2)">Cấp 2: Ẩn từ khóa (Cloze)</button>
                <button class="btn btn-sm ${recallLayer === 3 ? 'btn-sage' : ''}" onclick="setRecallLayer(3)">Cấp 3: Màn hình trắng tự gõ</button>
                ${recallLayer === 2 ? `<button class="btn btn-sm" style="margin-left:auto;" onclick="toggleAllCloze('${curQ.id}')">Hiện / Ẩn tất cả</button>` : ''}
              </div>
            </div>

            ${recallLayer === 1 ? `
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:10px;">
                ${curQ.sections.map((s, idx) => `
                  <div class="card" style="border-left:4px solid var(--sage);">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <span style="font-size:11px; font-weight:700; color:var(--muted);">Ý CHÍNH #${idx + 1}</span>
                      <span class="tag" style="background:var(--accent-soft); color:var(--accent);">${esc(s.pts)}</span>
                    </div>
                    <div class="font-serif" style="font-size:15px; font-weight:700; margin-top:6px;">${esc(s.head)}</div>
                    <div style="font-size:12.5px; color:var(--muted); margin-top:6px;">${esc(s.note)}</div>
                  </div>
                `).join('')}
              </div>
            ` : recallLayer === 2 ? `
              <div style="display:flex; flex-direction:column; gap:10px;">
                ${curQ.sections.map((s, idx) => {
                  const ck = `${curQ.id}_${idx}`;
                  const shown = Boolean(revealedCloze[ck]);
                  return `
                    <div class="card" style="padding:14px;">
                      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                        <span style="font-size:13px; font-weight:700; color:var(--sage);">${idx + 1}. ${esc(s.head)}</span>
                        <span class="tag" style="background:var(--accent-soft); color:var(--accent);">Thang điểm: ${esc(s.pts)}</span>
                      </div>
                      <div style="font-size:13.5px; line-height:1.6;">
                        ${esc(s.pre)}<span onclick="toggleCloze('${ck}')" class="${shown ? 'cloze-shown' : 'cloze-hidden'}">${esc(s.ans)}</span>
                      </div>
                      <div style="font-size:12px; color:var(--muted); margin-top:6px;">💡 ${esc(s.note)}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `
              <div class="card" style="display:flex; flex-direction:column; gap:10px;">
                <div style="font-size:13px; font-weight:700; color:var(--sage);">Tự gõ lại dàn ý chính từ trí nhớ (không nhìn tài liệu):</div>
                <textarea rows="7" oninput="blankDraft=this.value" placeholder="Gõ nhanh các đầu mục lớn + từ khóa + ví dụ chuẩn File 1..." style="width:100%; padding:12px; border-radius:11px; border:1px solid var(--border); background:var(--bg); font-size:13.5px; line-height:1.6; outline:none;">${esc(blankDraft)}</textarea>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                  <button class="btn btn-ink btn-sm" onclick="showBlankRef=!showBlankRef; render();">${showBlankRef ? 'Ẩn đáp án đối chiếu' : 'Mở đáp án + Thang điểm tự chấm'}</button>
                  <span style="font-size:12px; color:var(--muted);">Tổng điểm câu này: <strong>${curQ.points}.0đ</strong></span>
                </div>
                ${showBlankRef ? `
                  <div style="padding:13px; border-radius:12px; background:#EFF7F2; border:1px solid #BDD8C6; font-size:13px; line-height:1.65; display:flex; flex-direction:column; gap:6px;">
                    ${curQ.sections.map(s => `<div><strong>[${esc(s.pts)}] ${esc(s.head)}:</strong> ${esc(s.ans)}</div>`).join('')}
                  </div>
                ` : ''}
              </div>
            `}

            <!-- SM-2 Question Mastery Bar -->
            <div class="card" style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; padding:12px 15px;">
              <span style="font-size:12.5px; font-weight:600;">Đánh giá mức độ thuộc câu này (SM-2):</span>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button class="btn btn-sm" style="background:#FDF3F1; border-color:#E8C5BE; color:#B83B24;" onclick="rateTriet('question','${curQ.id}','again')">Quên (10p)</button>
                <button class="btn btn-sm" style="background:#FCF7EB; border-color:#E5D3AD; color:#9C6615;" onclick="rateTriet('question','${curQ.id}','good')">Nhớ ý (1 ngày)</button>
                <button class="btn btn-sm" style="background:#EFF7F2; border-color:#BFD8CA; color:var(--sage);" onclick="rateTriet('question','${curQ.id}','easy')">Thuộc kỹ (4 ngày)</button>
              </div>
            </div>
          </div>
        </div>
      `}
    </div>
  `;
}

// ==================== VIEW 4: 6 SUBJECTS & MATERIALS ====================
function renderSubjectsView() {
  return `
    <div style="display:flex; flex-direction:column; gap:16px;">
      <div class="card" style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px;">
        <div>
          <div class="font-serif" style="font-size:20px; font-weight:700;">6 Môn Thi &amp; Kho Tài Liệu Hợp Nhất</div>
          <div style="font-size:12.5px; color:var(--muted); margin-top:2px;">Kết hợp trực tiếp File cục bộ (<code>D:\\2026.1</code> + File thầy Tùng) · <code>dodangchien.id.vn</code> · <code>tailieuhust.com</code></div>
        </div>
      </div>

      <div class="grid-subjects">
        ${appState.subjects.map(s => `
          <div class="card" style="border-top:4px solid ${s.color}; display:flex; flex-direction:column; gap:10px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div>
                <span class="tag" style="background:${s.color}20; color:${s.color};">${esc(s.code)}</span>
                <div class="font-serif" style="font-size:17px; font-weight:700; margin-top:5px;">${esc(s.name)}</div>
              </div>
              <div style="text-align:right;">
                <div class="tabular" style="font-size:18px; font-weight:800; color:${s.color};">${s.progress}%</div>
                <div style="font-size:11px; color:var(--muted);">CK ${s.examDate.slice(8)}/${s.examDate.slice(5, 7)}</div>
              </div>
            </div>

            <div style="height:6px; background:var(--subtle); border-radius:99px; overflow:hidden;">
              <div style="width:${s.progress}%; height:100%; background:${s.color};"></div>
            </div>

            <div style="font-size:12px; font-weight:700; color:${s.color};">${esc(s.priority)}</div>
            <div style="font-size:12.5px; color:var(--muted); line-height:1.45;">${esc(s.statusNote)}</div>

            <!-- Local Files -->
            <div style="padding-top:8px; border-top:1px solid var(--border);">
              <div style="font-size:11px; font-weight:700; color:var(--muted); margin-bottom:6px;">TÀI LIỆU CỤC BỘ (MỞ TRỰC TIẾP)</div>
              <div style="display:flex; flex-wrap:wrap; gap:6px;">
                ${(s.localFiles || []).map(f => `
                  <a class="btn btn-sm" href="${localFileUrl(f.path)}" target="_blank" onclick="return handleLocalFileClick(event, '${encodeURIComponent(f.path)}')" style="font-size:11.5px; padding:4px 9px;">📄 ${esc(f.label)}</a>
                `).join('')}
              </div>
            </div>

            <!-- Web Links -->
            <div style="padding-top:8px; border-top:1px solid var(--border); margin-top:auto;">
              <div style="font-size:11px; font-weight:700; color:var(--muted); margin-bottom:6px;">NGUỒN WEB LUYỆN ĐỀ</div>
              <div style="display:flex; flex-wrap:wrap; gap:6px;">
                ${(s.webLinks || []).map(w => `
                  <a class="btn btn-sm" href="${esc(w.url)}" target="_blank" style="font-size:11.5px; padding:4px 9px; color:var(--navy);">🌐 ${esc(w.label)}</a>
                `).join('')}
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ==================== VIEW 5: SYNCHRONIZED POMODORO FOCUS ====================
function getLiveRemainingSec() {
  const p = appState.pomodoro;
  if (!p.running || !p.startedAt) return p.remainingSec;
  const elapsed = Math.floor((Date.now() - p.startedAt) / 1000);
  return Math.max(0, p.remainingSec - elapsed);
}

function renderFocusView() {
  const p = appState.pomodoro;
  const subj = getSubject(p.subjectId);
  const rem = getLiveRemainingSec();
  const mm = String(Math.floor(rem / 60)).padStart(2, '0');
  const ss = String(rem % 60).padStart(2, '0');
  const total = Math.max(1, p.presetMinutes * 60);
  const dashOffset = 565 * (1 - rem / total);

  return `
    <div style="max-width:560px; margin:0 auto; display:flex; flex-direction:column; gap:16px;">
      <div class="card" style="text-align:center; padding:26px 20px;">
        <div style="display:flex; justify-content:center; gap:6px; margin-bottom:18px;">
          ${[25, 50, 15].map(m => `
            <button class="btn btn-sm ${p.presetMinutes === m ? 'btn-ink' : ''}" onclick="pomodoroAction('set_preset', { presetMinutes: ${m} })">
              ${m === 15 ? '15p Triết' : `${m} phút`}
            </button>
          `).join('')}
        </div>

        <!-- Circular Ring -->
        <div style="position:relative; width:216px; height:216px; margin:0 auto; display:flex; align-items:center; justify-content:center;">
          <svg width="216" height="216" viewBox="0 0 206 206" style="transform:rotate(-90deg);">
            <circle cx="103" cy="103" r="90" fill="none" stroke="#E5DEC9" stroke-width="10"/>
            <circle id="pomoRing" cx="103" cy="103" r="90" fill="none" stroke="${subj.color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="565" stroke-dashoffset="${dashOffset}"/>
          </svg>
          <div style="position:absolute;">
            <div id="pomoClock" class="tabular" style="font-size:44px; font-weight:800; letter-spacing:-0.02em;">${mm}:${ss}</div>
            <div style="font-size:12px; color:var(--muted); margin-top:2px;">${p.running ? '● Đang chạy (đồng bộ 2 máy)' : 'Đang tạm dừng'}</div>
          </div>
        </div>

        <div style="margin-top:18px; padding:12px 14px; border-radius:12px; background:var(--bg); border:1px solid var(--border);">
          <div style="font-size:11px; font-weight:700; color:${subj.color};">${esc(subj.name)}</div>
          <div class="font-serif" style="font-size:15.5px; font-weight:700; margin-top:2px;">${esc(p.taskTitle)}</div>
        </div>

        <div style="display:flex; justify-content:center; gap:10px; margin-top:18px;">
          <button class="btn ${p.running ? 'btn-accent' : 'btn-ink'}" style="min-width:140px; padding:11px 18px;" onclick="pomodoroAction('${p.running ? 'pause' : 'start'}')">
            ${p.running ? '❚❚ Tạm dừng' : '▶ Bắt đầu học'}
          </button>
          <button class="btn" onclick="pomodoroAction('reset')">↺ Đặt lại</button>
        </div>

        <div style="margin-top:16px; font-size:12.5px; color:var(--muted);">
          Đã hoàn thành: <strong>${p.sessionsCompleted || 0} phiên</strong> (${p.totalFocusedMinutes || 0} phút tập trung)
        </div>
      </div>
    </div>
  `;
}

// ==================== ACTIONS ====================
window.selectDate = (iso) => { selectedDate = iso; showAddBlock = false; render(); };
window.jumpToDate = (iso) => {
  selectedDate = iso;
  calYear = Number(iso.slice(0, 4));
  calMonth = Number(iso.slice(5, 7));
  activeTab = 'calendar';
  render();
};
window.setCalMonth = (y, m) => { calYear = y; calMonth = m; render(); };
window.toggleAddBlockForm = () => { showAddBlock = !showAddBlock; render(); };

window.submitNewBlock = async () => {
  const subjectId = document.getElementById('newBlkSubj').value;
  const time = document.getElementById('newBlkTime').value.trim();
  const title = document.getElementById('newBlkTitle').value.trim();
  if (!title) return;
  showAddBlock = false;
  await apiPost('/api/block/add', { date: selectedDate, subjectId, time, title });
  showToast('Đã thêm ca học mới!');
};

window.toggleBlock = async (date, id) => { await apiPost('/api/block/toggle', { date, id }); };
window.handleRebalance = async () => {
  const res = await apiPost('/api/rebalance', { fromDate: selectedDate });
  if (res.message) showToast(res.message);
};

window.addTodo = async (inputId, tagId) => {
  const inp = document.getElementById(inputId);
  if (!inp || !inp.value.trim()) return;
  const tag = tagId ? document.getElementById(tagId)?.value : 'Tự thêm';
  const text = inp.value.trim();
  inp.value = '';
  await apiPost('/api/todo/add', { date: selectedDate, text, tag });
};
window.toggleTodo = async (date, id) => { await apiPost('/api/todo/toggle', { date, id }); };
window.deleteTodo = async (date, id) => { await apiPost('/api/todo/delete', { date, id }); };

window.setTrietMode = (m) => { trietSubMode = m; fcFlipped = false; render(); };
window.setDeckFilter = (dk) => { fcDeckFilter = dk; fcIndex = 0; fcFlipped = false; render(); };
window.flipFlashcard = () => { fcFlipped = !fcFlipped; render(); };
window.navFlashcard = (delta) => {
  const list = fcDeckFilter === 'ALL' ? appState.flashcards : appState.flashcards.filter(f => f.deck === fcDeckFilter);
  fcIndex = (fcIndex + delta + list.length) % list.length;
  fcFlipped = false;
  render();
};
window.selectQuestion = (id) => { selectedQuestionId = id; showBlankRef = false; blankDraft = ''; render(); };
window.setRecallLayer = (lv) => { recallLayer = lv; render(); };
window.toggleCloze = (ck) => { revealedCloze[ck] = !revealedCloze[ck]; render(); };
window.toggleAllCloze = (qid) => {
  const q = appState.trietQuestions.find(x => x.id === qid);
  if (!q) return;
  const allOpen = q.sections.every((_, i) => revealedCloze[`${qid}_${i}`]);
  q.sections.forEach((_, i) => { revealedCloze[`${qid}_${i}`] = !allOpen; });
  render();
};
window.rateTriet = async (kind, id, rating) => {
  await apiPost('/api/triet/rate', { kind, id, rating });
  if (kind === 'flashcard') navFlashcard(1);
  showToast(rating === 'easy' ? 'Tuyệt vời! Lịch ôn tiếp sau 4 ngày.' : rating === 'good' ? 'Đã lưu — nhắc ôn lại ngày mai.' : 'Đã đánh dấu — sẽ hỏi lại sau 10 phút.');
};
window.cycleTtsRate = () => {
  ttsRate = ttsRate === 1.0 ? 1.25 : ttsRate === 1.25 ? 0.85 : 1.0;
  render();
};
window.speakCurrentFlashcard = (backOnly = false) => {
  const list = fcDeckFilter === 'ALL' ? appState.flashcards : appState.flashcards.filter(f => f.deck === fcDeckFilter);
  const fc = list[fcIndex];
  if (!fc) return;
  speakVietnamese(backOnly ? `${fc.a}. Ví dụ: ${fc.ex}` : `${fc.q}. Đáp án: ${fc.a}`);
};
window.speakCurrentQuestion = () => {
  const q = appState.trietQuestions.find(x => x.id === selectedQuestionId);
  if (!q) return;
  const full = `${q.title}. ` + q.sections.map((s, i) => `Ý ${i + 1}: ${s.head}. ${s.pre}${s.ans}.`).join(' ');
  speakVietnamese(full);
};

window.pomodoroAction = async (action, extra = {}) => {
  await apiPost('/api/pomodoro', { action, ...extra });
};
window.startFocusOn = async (subjectId, taskTitle) => {
  await apiPost('/api/pomodoro', { action: 'select_task', subjectId, taskTitle });
  activeTab = 'focus';
  render();
};

// Scheduled time-based reminder for today's study blocks (checks every 15s)
const alertedBlocks = new Set();
setInterval(() => {
  if (!appState?.studyBlocks) return;
  const now = new Date();
  const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const list = appState.studyBlocks[iso] || [];
  for (const b of list) {
    if (b.done) continue;
    const m = String(b.time || '').match(/^(\d{1,2}):(\d{2})/);
    if (!m) continue;
    const startStr = `${m[1].padStart(2, '0')}:${m[2]}`;
    const alertKey = `${iso}_${b.id}_${startStr}`;
    if (startStr === hhmm && !alertedBlocks.has(alertKey)) {
      alertedBlocks.add(alertKey);
      const s = getSubject(b.subjectId);
      showSystemNotification(`⏰ Đến giờ học (${startStr})`, `${s.shortName}: ${b.title}`);
    }
  }
}, 15000);

// Live 1-second tick for Pomodoro display
setInterval(() => {
  if (!appState?.pomodoro?.running) return;
  const rem = getLiveRemainingSec();
  if (rem === 0) {
    apiPost('/api/pomodoro', { action: 'complete' });
    showToast('🎉 Hoàn thành phiên tập trung Pomodoro!');
    return;
  }
  const clockEl = document.getElementById('pomoClock');
  const ringEl = document.getElementById('pomoRing');
  if (clockEl) {
    const mm = String(Math.floor(rem / 60)).padStart(2, '0');
    const ss = String(rem % 60).padStart(2, '0');
    clockEl.textContent = `${mm}:${ss}`;
  }
  if (ringEl) {
    const total = Math.max(1, appState.pomodoro.presetMinutes * 60);
    ringEl.setAttribute('stroke-dashoffset', String(565 * (1 - rem / total)));
  }
}, 1000);

function render() {
  if (!appState) return;
  renderNav();
  const root = document.getElementById('appRoot');
  if (activeTab === 'calendar') root.innerHTML = renderCalendarView();
  else if (activeTab === 'todo') root.innerHTML = renderTodoView();
  else if (activeTab === 'triet') root.innerHTML = renderTrietView();
  else if (activeTab === 'subjects') root.innerHTML = renderSubjectsView();
  else if (activeTab === 'focus') root.innerHTML = renderFocusView();
}

// Register Service Worker for Offline iPhone usage when PC is turned off
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => { swReg = reg; }).catch(() => {});
  });
}

updateNotifyButton();
window.addEventListener('online', () => flushOfflineQueue());

// Cloud Realtime Bootstrap (Supabase 24/7)
async function initCloud() {
  const syncKey = CLOUD_CFG.syncKey || 'hust-2026-planner-dung';
  cloudClient = window.supabase.createClient(CLOUD_CFG.supabaseUrl, CLOUD_CFG.supabaseKey);
  const qrBtn = document.getElementById('btnShowQr');
  if (qrBtn) qrBtn.style.display = 'none';

  try {
    const { data, error } = await cloudClient
      .from('planner_sync')
      .select('state')
      .eq('sync_key', syncKey)
      .maybeSingle();

    if (error) throw error;
    if (data && data.state) {
      appState = data.state;
    } else {
      appState = loadLocalState() || window.HUST_INITIAL_STATE;
      await pushCloudState();
    }
    isOnline = true;
    saveLocalState();
    updateSyncBadge(true);
    document.getElementById('syncText').textContent = 'Cloud 24/7 · Sync';
    render();
    await flushOfflineQueue();

    cloudClient
      .channel('hust-planner-rt')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'planner_sync',
        filter: `sync_key=eq.${syncKey}`
      }, (payload) => {
        if (payload.new && payload.new.state) {
          appState = payload.new.state;
          saveLocalState();
          render();
          handleIncomingEvent(appState);
        }
      })
      .subscribe();
  } catch (e) {
    appState = loadLocalState() || window.HUST_INITIAL_STATE;
    isOnline = false;
    updateSyncBadge(false);
    render();
  }
}

// Bootstrap (Cloud 24/7 -> Local Server -> Offline Cache)
async function init() {
  if (IS_CLOUD_MODE) return initCloud();

  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) throw new Error('offline');
    const data = await res.json();
    appState = data.state;
    networkInfo = data.network;
    connectedDevices = data.connectedDevices || 1;
    isOnline = true;
    saveLocalState();
    render();
    connectWS();
  } catch (e) {
    const cached = loadLocalState() || window.HUST_INITIAL_STATE;
    if (cached) {
      appState = cached;
      isOnline = false;
      updateSyncBadge(false);
      render();
      if (location.hostname === 'localhost' || /^\d+\.\d+/.test(location.hostname)) connectWS();
    }
  }
}

init();
