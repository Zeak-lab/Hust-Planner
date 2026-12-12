// Bundles seed data into public/seed-browser.js and copies static build into docs/ for GitHub Pages
const fs = require('fs');
const path = require('path');
const { createInitialState } = require('./data/seed');

const publicDir = path.join(__dirname, 'public');
const docsDir = path.join(__dirname, 'docs');

// 1. Write precomputed browser seed (all 39 days + 17 Triết Qs + 17 Flashcards + HUST timetable)
const seedData = createInitialState();
const seedJs = `// Auto-generated browser seed for Cloud/Offline mode\nwindow.HUST_INITIAL_STATE = ${JSON.stringify(seedData)};\n`;
fs.writeFileSync(path.join(publicDir, 'seed-browser.js'), seedJs, 'utf8');

// 2. Copy public/ -> docs/ for zero-config GitHub Pages deployment
if (!fs.existsSync(docsDir)) fs.mkdirSync(docsDir, { recursive: true });
for (const file of fs.readdirSync(publicDir)) {
  const src = path.join(publicDir, file);
  const dst = path.join(docsDir, file);
  if (fs.statSync(src).isFile()) {
    fs.copyFileSync(src, dst);
  }
}

console.log('Built public/seed-browser.js and synced docs/ for GitHub Pages!');
