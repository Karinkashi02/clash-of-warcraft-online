// Clash of Warcraft Online
// You pick the Warcraft III folder. The page uses only CustomMapData/ClashOfWarcraft inside it.
// While this tab is open it does two things there:
//   1. reads my_base.txt and sends it to the online database when it changes
//   2. writes other players' bases to rivals/rival1.txt ... rival20.txt, where the map looks for PvP
// The key below is the public one. It can only call three functions: save, rivals and remove.
const DB = 'https://zhwvstadikycugvazpep.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_r0yjMdGI9YcoMxqj1WZXew_i-e8g1Dh';
// A save is "checksum;name;numbers," and nothing else. Anything different is never sent and never written.
const SAVE = /^-?[0-9]{1,10};[^;"\\|#\x00-\x1f\x7f]{1,24};[0-9]+(,[0-9]+)*,$/;
// the 16 text slots the map uses, in order
const SLOTS = ['Amls','Aroc','Amic','Amil','Aclf','Acmg','Adef','Adis','Afbt','Afbk','Ainf','Aslo','Aivs','Ablo','Apsh','Auhf']
  .map(s => [...s].reduce((n, c) => n * 256 + c.charCodeAt(0), 0));
const FACTIONS = ['', 'Lordaeron', 'Scarlet Crusade', 'Dalaran', 'Theramore', 'High Elves', 'Blood Elves', 'Night Elves', 'New Horde', 'Darkspear Trolls', 'Amani Trolls', 'Zandalari Trolls', 'Tauren', 'Lost Ones', 'Naga', 'Scourge'];
const $ = id => document.getElementById(id);

// ---- what the page remembers in this browser
const store = await new Promise((ok, no) => {
  const r = indexedDB.open('clash-online', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
}).catch(() => null);
const kv = (mode, act) => new Promise((ok, no) => {
  if (!store) return ok(undefined);
  const t = store.transaction('kv', mode), q = act(t.objectStore('kv'));
  t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error);
});
const get = k => kv('readonly', s => s.get(k));
const set = (k, v) => kv('readwrite', s => s.put(v, k));
const del = k => kv('readwrite', s => s.delete(k));

// Your player id and secret are made here once and stay in this browser.
async function player() {
  let p = await get('player');
  if (!p) {
    p = { id: crypto.randomUUID(), secret: [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('') };
    await set('player', p);
  }
  return p;
}

// ---- the online database
async function db(name, body) {
  const r = await fetch(DB + name, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('The server answered with error ' + r.status + '.');
  return r.json();
}

// ---- save files
const readBase = text => [...text.matchAll(/BlzSetAbilityTooltip\(-?\d+, "-([^"]*)", 0\)/g)].map(m => m[1]).join('');
const valid = b => typeof b === 'string' && b.length <= 2880 && SAVE.test(b);
function formatBase(base) {
  let o = 'function PreloadFiles takes nothing returns nothing\r\n\r\n\tcall PreloadStart()\r\n';
  for (let i = 0; i * 180 < base.length; i++)
    o += '\tcall Preload( "" )\ncall BlzSetAbilityTooltip(' + SLOTS[i] + ', "-' + base.slice(i * 180, i * 180 + 180) + '", 0)\n//" )\r\n';
  return o + '\tcall Preload( "" )\nendfunction\nfunction a takes nothing returns nothing\n //" )\r\n\tcall PreloadEnd( 0.0 )\r\n\r\nendfunction\r\n\r\n';
}
async function textOf(dir, name) {
  try { return await (await (await dir.getFileHandle(name)).getFile()).text(); }
  catch (e) { if (e.name === 'NotFoundError') return null; throw e; }
}
// Files you added by hand are left alone: only files this page wrote are replaced.
async function writeRivals(list) {
  const dir = await folder.getDirectoryHandle('rivals', { create: true });
  const ours = (await get('written')) || {}, note = {};
  const queue = list.map(r => r && r.base).filter(b => valid(b) && b !== lastBase);
  let count = 0, kept = 0;
  for (let n = 1; n <= 20; n++) {
    const name = 'rival' + n + '.txt', there = await textOf(dir, name);
    if (there !== null && ours[name] !== there) { kept++; continue; }
    if (queue.length) {
      const text = formatBase(queue.shift());
      if (there !== text) { const w = await (await dir.getFileHandle(name, { create: true })).createWritable(); await w.write(text); await w.close(); }
      note[name] = text; count++;
    } else if (there !== null) await dir.removeEntry(name);
  }
  await set('written', note);
  $('kept').hidden = !kept;
  $('kepttext').textContent = kept === 1 ? '1 rival file was already in your folder, so it was left alone.' : kept + ' rival files were already in your folder, so they were left alone.';
  return count;
}
async function takeOverRivals() {
  const dir = await folder.getDirectoryHandle('rivals', { create: true }), note = {};
  for (let n = 1; n <= 20; n++) { const t = await textOf(dir, 'rival' + n + '.txt'); if (t !== null) note['rival' + n + '.txt'] = t; }
  await set('written', note);
}

// ---- the plan of a base
const NS = 'http://www.w3.org/2000/svg';
function draw(buildings) {
  const svg = $('plan'); [...svg.children].slice(1).forEach(e => e.remove());
  const add = (tag, a, to = svg) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); to.append(e); return e; };
  const box = (x, y, w, h, fill, r = 0) => add('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: r, fill });
  box(0, 0, 5900, 4900, '#35602a');
  box(0, 0, 5350, 4350, '#a77a4a', 420); box(0, 0, 4930, 3930, '#4a7d35', 160);
  // darker grass, always in the same places
  for (const [x, y, r] of [[-1700, -1200, 420], [1500, 1150, 520], [-1500, 1350, 330], [1750, -900, 300], [300, -1500, 380]]) add('circle', { cx: x, cy: y, r, fill: '#437230' });
  add('path', { d: 'M0 250V2420', stroke: '#a77a4a', 'stroke-width': 230 }); add('circle', { cx: 0, cy: 0, r: 560, fill: '#a77a4a' });
  for (let k = -4; k <= 4; k++) for (const s of [-1, 1]) torch(k * 600, s * 1935);
  for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) torch(s * 2435, k * 640);
  function torch(x, y) { add('circle', { cx: x, cy: y, r: 62, fill: '#f0b43c', opacity: .35 }); add('circle', { cx: x, cy: y, r: 27, fill: '#ffe08a' }); }
  const roof = (x, y, w, h, light, dark) => {   // a gable roof from above
    box(x + 28, y + 34, w, h, '#1b2a1e55'); box(x, y, w, h, light);
    box(x, y + h / 4, w, h / 2, dark); add('path', { d: `M${x - w / 2} ${y}H${x + w / 2}`, stroke: '#1b2a1e', 'stroke-width': 14, opacity: .5 });
  };
  const tower = (x, y, cap) => { box(x + 22, y + 28, 178, 178, '#1b2a1e55'); box(x, y, 178, 178, '#d9d3bd'); add('circle', { cx: x, cy: y, r: 62, fill: cap }); };
  for (const b of [...buildings].sort((p, q) => (q.t > 41 && q.t < 52) - (p.t > 41 && p.t < 52))) {
    const { t, x, y } = b;
    if (t <= 3) { roof(x, y, 470, 430, '#3a6cbd', '#2456a6'); tower(x - 215, y - 195, '#2456a6'); tower(x + 215, y - 195, '#2456a6'); tower(x - 215, y + 195, '#2456a6'); tower(x + 215, y + 195, '#2456a6'); }
    else if (t <= 5 || t === 53) { add('circle', { cx: x, cy: y, r: 135, fill: '#8d8a7c' }); add('circle', { cx: x, cy: y, r: 88, fill: '#e8b93a' }); }
    else if (t <= 7 || t === 54) { roof(x, y, 270, 230, '#b08050', '#8d6238'); }
    else if (t === 9) { add('circle', { cx: x, cy: y, r: 68, fill: '#c9b489' }); add('circle', { cx: x, cy: y, r: 26, fill: '#e07a2c' }); }
    else if (t === 11) { box(x, y, 270, 270, '#d9d3bd', 30); add('circle', { cx: x, cy: y, r: 78, fill: '#2456a6' }); }
    else if (t <= 8 || t === 10 || (t >= 55 && t <= 59)) roof(x, y, 330, 290, '#b5533c', '#93402c');
    else if (t <= 21) tower(x, y, '#93402c');
    else if (t <= 31) tower(x, y, '#3b3f3c');
    else if (t <= 41) tower(x, y, '#6a4fa0');
    else if (t <= 51) { box(x, y, 122, 122, t < 45 ? '#6f4a26' : '#7d7f76', 10); box(x, y, 84, 84, t < 45 ? '#c19662' : '#cfccbd', 8); }
    else add('circle', { cx: x, cy: y, r: 34, fill: '#7c2a1f' });
  }
}
function parse(base) {
  const [, name, nums] = base.split(';'), v = nums.split(',').map(Number), n = Math.min(v[21] || 0, 160), b = [];
  // each building is type, x, y on the map's 32-unit grid. The hundreds in the type are its blueprint
  if (v[0] === 10) for (let i = 0; i < n; i++) { const [t, x, y] = v.slice(22 + i * 3, 25 + i * 3); b.push({ t: t % 100, x: -3200 + 32 * x, y: 2712 - 32 * y }); }
  return { name, faction: FACTIONS[v[1]] || '', trophies: v[6], buildings: b };
}
function example() {
  const b = [[2, 0, 0], [4, -950, -250], [4, 950, -250], [6, -900, 420], [8, 900, 480], [11, 0, -850], [10, -450, -1050], [9, 500, -1050], [14, -620, -620], [25, 620, -620], [34, -560, 700], [15, 560, 780]].map(([t, x, y]) => ({ t, x, y }));
  for (let k = -11; k <= 11; k++) { b.push({ t: 46, x: k * 128, y: -1408 }); if (Math.abs(k) > 1) b.push({ t: 46, x: k * 128, y: 1280 }); }
  for (let k = -10; k <= 9; k++) for (const s of [-1, 1]) b.push({ t: 46, x: s * 1408, y: k * 128 });
  return b;
}

// ---- what you see
function show(tone, state, detail) { $('panel').dataset.tone = tone; if ($('state').textContent !== state) $('state').textContent = state; $('detail').textContent = detail; }
function log(text) {
  const li = document.createElement('li'), t = document.createElement('time');
  t.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const s = document.createElement('span'); s.textContent = text; li.append(t, s);
  $('log').prepend(li); $('log').hidden = false; while ($('log').children.length > 5) $('log').lastChild.remove();
}
function buttons() {
  $('connect').hidden = running; $('offline').hidden = !running && !paused; $('forget').hidden = !folder;
  $('offline').textContent = paused ? 'Put my base online' : 'Take my base offline'; $('crumbs').hidden = running;
  $('offline').hidden = !running;
}

let folder = null, running = false, paused = false, busy = false, lastBase = '', sent = '', rivals = 0, trySend = 0, nextGet = 0, me = null, lastText = null, shownError = '';

function status() {
  if (!lastBase) return show('warn', 'Connected, waiting for your first save', 'Play the map and type -save in the game chat. Your base goes online by itself after that.');
  const r = rivals === 1 ? '1 rival base is ready for PvP.' : rivals ? rivals + ' rival bases are ready for PvP.' : 'No other players are online yet. Send this page to a friend.';
  if (paused) return show('warn', 'Your base is offline', 'Nobody new can raid it. ' + r);
  if (sent === lastBase) return show('good', 'Your base is online', r + ' Keep this tab open while you play.');
  show('', 'Sending your base', 'This takes a few seconds.');
}

async function step() {
  if (!running || busy) return;
  busy = true;
  const now = Date.now();
  try {
    const text = await textOf(folder, 'my_base.txt');
    if (text !== null && text !== lastText) {
      const base = readBase(text);
      if (valid(base)) {
        lastText = text; lastBase = base; const p = parse(base);
        if (p.buildings.length) { draw(p.buildings); $('caption').textContent = `${p.name}, ${p.faction}, ${p.trophies} trophies. This is the base other players see.`; }
      } else if (base) { lastText = text; lastBase = ''; log('Your save is from an old version of the map. Open the newest one and type -save.'); }
    }
    if (lastBase && lastBase !== sent && !paused && now >= trySend) {
      status();
      const answer = await db('clash_save', { p_id: me.id, p_secret: me.secret, p_base: lastBase });
      trySend = Date.now() + 12000;
      if (answer === 'saved') { sent = lastBase; await set('everSent', true); log('Your base was sent.'); nextGet = Math.min(nextGet, Date.now() + 60000); }
      else if (answer !== 'wait') { trySend = Date.now() + 300000; throw new Error(answer === 'full' ? 'The online database is full.' : 'The server did not accept your base.'); }
    }
    if (now >= nextGet) {
      const list = await db('clash_rivals', { p_id: me.id, p_count: 20 });
      rivals = await writeRivals(Array.isArray(list) ? list : []);
      nextGet = Date.now() + 300000; log(rivals === 1 ? '1 rival base was added.' : rivals + ' rival bases were added.');
    }
    shownError = ''; status();
  } catch (e) {
    if (e.name === 'NotAllowedError' || (e.name === 'NotFoundError' && !(await still()))) {
      running = false; $('connect').textContent = 'Reconnect'; buttons();
      show('warn', 'The folder is no longer connected', 'Press Reconnect and allow it again.');
    } else {
      const msg = e.name === 'TypeError' || e.name === 'TimeoutError' ? 'The online database could not be reached. Check your internet connection.' : e.message;
      trySend = Math.max(trySend, Date.now() + 30000); nextGet = Math.max(nextGet, Date.now() + 30000);
      show('bad', 'Not up to date', msg + ' This page tries again by itself.');
      if (msg !== shownError) { shownError = msg; log(msg); }
    }
  } finally { busy = false; }
}
async function still() { try { for await (const _ of folder.keys()) break; return true; } catch { return false; } }

async function start(dir) {
  // one tab at a time, otherwise two tabs would write the same files
  const free = await new Promise(ok => navigator.locks.request('clash-online', { ifAvailable: true }, l => { ok(!!l); return l && new Promise(() => {}); }));
  if (!free && !locked) { show('warn', 'Already running in another tab', 'Use that tab, or close it and reload this one.'); return; }
  locked = true; folder = dir; me = await player(); paused = !!(await get('paused')); await set('folder', dir);
  running = true; trySend = nextGet = 0; lastText = null; buttons(); show('', 'Reading your save', 'This takes a few seconds.'); await step();
}
let locked = false;

const RIGHT = 'ClashOfWarcraft';
$('connect').onclick = async () => {
  $('connect').disabled = true;
  try {
    let dir = folder;
    if (dir) { if (await dir.requestPermission({ mode: 'readwrite' }) !== 'granted') { show('warn', 'Not connected', 'The browser did not get permission. Press Reconnect to try again.'); return; } }
    else {
      dir = await window.showDirectoryPicker({ id: 'clash', mode: 'readwrite', startIn: 'documents' });
      // From the Warcraft III folder, go straight to the save folder. Only that one is used and remembered.
      const way = { 'warcraft iii': ['CustomMapData', RIGHT], custommapdata: [RIGHT], [RIGHT.toLowerCase()]: [] }[dir.name.toLowerCase()];
      if (!way) { show('warn', `"${dir.name}" isn't the right folder`, 'Pick the folder named Warcraft III inside your Documents.'); return; }
      try { for (const name of way) dir = await dir.getDirectoryHandle(name); }
      catch (e) {
        if (e.name !== 'NotFoundError') throw e;
        show('warn', 'No Clash of Warcraft save in that folder', 'Pick the Warcraft III folder inside your Documents, not the one the game is installed in. If you did, play the map once and type -save, then try again.'); return;
      }
    }
    await start(dir);
  } catch (e) {
    if (e.name === 'AbortError') show('', 'Not connected', 'No folder was picked. Press the button when you are ready.');
    else if (e.name === 'NotFoundError') { folder = null; await del('folder'); $('connect').textContent = 'Connect my Warcraft III folder'; buttons(); show('warn', 'That folder is gone', 'Press the button and pick your Warcraft III folder again.'); }
    else show('bad', 'Could not open the folder', e.message);
  } finally { $('connect').disabled = false; }
};
$('offline').onclick = async () => {
  $('offline').disabled = true;
  try {
    while (busy) await new Promise(r => setTimeout(r, 100));
    busy = true;
    if (paused) { paused = false; sent = ''; trySend = 0; await del('paused'); }
    else { await db('clash_remove', { p_id: me.id, p_secret: me.secret }); paused = true; sent = ''; await set('paused', true); log('Your base was deleted from the database.'); }
    busy = false; buttons(); status(); await step();
  } catch { busy = false; show('bad', 'Your base is still online', 'The online database could not be reached. Try again in a moment.'); }
  finally { $('offline').disabled = false; }
};
$('forget').onclick = async () => {
  running = false; folder = null; lastBase = sent = ''; await del('folder'); $('connect').textContent = 'Connect my Warcraft III folder'; $('kept').hidden = true; buttons();
  draw(example()); $('caption').textContent = 'An example base. Yours is drawn here once you connect.';
  show('', 'Not connected', (await get('everSent')) && !paused ? 'Your last base is still online. Connect again if you want to take it offline.' : 'Press the button to connect again.');
};
$('replace').onclick = async () => { $('replace').disabled = true; try { await takeOverRivals(); nextGet = 0; await step(); } finally { $('replace').disabled = false; } };

// ---- start
draw(example());
if (!window.showDirectoryPicker || !navigator.locks) {
  $('connect').disabled = true; $('crumbs').hidden = true;
  show('warn', "This browser can't connect", 'Open this page in Chrome, Edge or Opera on the computer you play on.');
} else {
  folder = (await get('folder')) || null; buttons();
  if (folder) {
    $('connect').textContent = 'Reconnect';
    if (await folder.queryPermission({ mode: 'readwrite' }) === 'granted') await start(folder);
    else show('', 'Welcome back', 'Press Reconnect to use your folder again.');
  }
}
new Worker('ticker.js').onmessage = step;
document.addEventListener('visibilitychange', () => { if (!document.hidden) step(); });
