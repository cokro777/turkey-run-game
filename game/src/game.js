'use strict';
/* Turkey Trot — Barnyard Breakout.
   An original side-scrolling escape runner: you are the turkey, Thanksgiving is coming,
   and the farmer wants you for dinner. Sprint 1,000 m across the farm to the pine forest.
   Jump the ovens and hay bales, duck the flying carving knives, grab corn for points,
   and never let the farmer's gap meter empty — he is right behind you the whole way.
   Plain canvas + Web Audio, no libraries, no network: every asset is drawn in code. */
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const W = 960, H = 540, GROUND = 452, GOAL = 1000;
const Q = new URLSearchParams(location.search);
const SHOT = Q.get('shot');
let rngS = (parseInt(Q.get('seed') || '1', 10) * 7919 + 13) >>> 0;
function rnd() { rngS = (rngS * 1103515245 + 12345) & 0x7fffffff; return rngS / 0x7fffffff; }

// --- tiny Web Audio synth (gobbles, chimes, thuds) ---
let AC = null;
function beep(f, d, type, g, slideTo) {
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), v = AC.createGain();
    o.type = type || 'square'; o.frequency.value = f;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, AC.currentTime + (d || 0.12));
    v.gain.value = g || 0.05; o.connect(v); v.connect(AC.destination); o.start();
    v.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + (d || 0.12)); o.stop(AC.currentTime + (d || 0.12));
  } catch (e) { /* silent if audio unavailable */ }
}
function gobble() { beep(300, 0.07, 'square', 0.05, 180); setTimeout(() => beep(340, 0.07, 'square', 0.05, 190), 80); setTimeout(() => beep(280, 0.09, 'square', 0.05, 160), 160); }

// --- state ---
const S = { mode: 'title', t: 0, dist: 0, score: 0, lives: 3, corn: 0, speed: 5.2, inv: 0, shake: 0, msg: '', msgT: 0, won: false, near: 0 };
const T = { x: 185, y: GROUND, vy: 0, slide: 0, run: 0 };
const F = { gap: 175 }; // farmer pressure: pixels behind the turkey
let obs = [], parts = [], pops = [], clouds = [], hills = [], tufts = [], spawnTimer = 40;
for (let i = 0; i < 7; i++) clouds.push({ x: rnd() * W, y: 28 + rnd() * 92, s: 0.5 + rnd() * 0.9 });
for (let i = 0; i < 5; i++) hills.push({ x: i * 260, w: 300 + rnd() * 130 });
for (let i = 0; i < 34; i++) tufts.push({ x: rnd() * W, k: i % 5 });

function reset() {
  S.mode = 'play'; S.t = 0; S.dist = 0; S.score = 0; S.lives = 3; S.corn = 0; S.speed = 5.2;
  S.inv = 0; S.msg = ''; S.near = 0; T.y = GROUND; T.vy = 0; T.slide = 0; F.gap = 175;
  obs = []; parts = []; pops = []; spawnTimer = 34; gobble();
}
function spawn() {
  const r = rnd(); let o;
  if (r < 0.36) o = { k: 'oven', x: W + 60, w: 64, h: 74 };
  else if (r < 0.66) o = { k: 'knife', x: W + 60, w: 56, h: 20, y: GROUND - 96 - rnd() * 30 };
  else if (r < 0.84) o = { k: 'hay', x: W + 60, w: 52, h: 40 };
  else { o = { k: 'corn', x: W + 60, w: 26, h: 26, y: GROUND - 40 - rnd() * 110 }; if (rnd() < 0.5) obs.push({ k: 'corn', x: W + 96, w: 26, h: 26, y: o.y }); }
  obs.push(o); spawnTimer = Math.max(30, 54 + rnd() * 44 - S.speed * 2.2);
}
function burst(x, y, c, n) { for (let i = 0; i < (n || 10); i++) parts.push({ x, y, vx: (rnd() - 0.5) * 5, vy: -rnd() * 4 - 1, l: 22 + rnd() * 18, c }); }
function popup(x, y, text, c) { pops.push({ x, y, text, c: c || '#ffd23f', l: 46 }); }
function hitbox(o) { return o.k === 'corn' ? { x: o.x, y: o.y, w: o.w, h: o.h } : { x: o.x + 4, y: o.k === 'knife' ? o.y : GROUND - o.h, w: o.w - 8, h: o.k === 'knife' ? o.h : o.h }; }
function hurt(kind) {
  if (S.inv > 0) return;
  S.lives--; S.inv = 85; S.shake = 11; F.gap = Math.max(62, F.gap - 55);
  burst(T.x + 24, T.y - 30, '#e2483d', 12); burst(T.x + 24, T.y - 34, '#f5efe2', 6);
  beep(150, 0.25, 'sawtooth', 0.07, 70);
  S.msg = kind === 'oven' ? 'Singed by the oven!' : 'Nicked by a carving knife!'; S.msgT = 110;
  if (S.lives <= 0) endGame(false);
}
function endGame(won) {
  S.mode = 'end'; S.won = won;
  burst(T.x + 24, T.y - 40, won ? '#ffd23f' : '#9a9a9a', 26);
  if (won) { beep(660, 0.35, 'triangle', 0.07); setTimeout(() => beep(880, 0.4, 'triangle', 0.06), 150); gobble(); }
  else beep(120, 0.5, 'sawtooth', 0.07, 60);
}
function step() {
  S.t++;
  if (S.mode === 'play') {
    S.speed = 5.2 + S.dist / 850;
    S.dist += S.speed * 0.055;
    S.score = Math.floor(S.dist) + S.corn * 25 + S.near * 10;
    if (S.dist >= GOAL) endGame(true);
    T.run += S.speed * 0.062;
    if (T.y < GROUND || T.vy < 0) { T.vy += 0.85; T.y += T.vy; if (T.y >= GROUND) { T.y = GROUND; T.vy = 0; burst(T.x + 22, GROUND + 2, '#c9a86a', 5); } }
    if (T.slide > 0) T.slide--;
    if (S.inv > 0) S.inv--;
    if (S.msgT > 0) S.msgT--;
    if (T.y >= GROUND && S.t % 5 === 0) parts.push({ x: T.x + 2, y: GROUND + 3, vx: -1.6 - rnd(), vy: -0.7 - rnd(), l: 14, c: '#d9b77c' }); // dust trail
    F.gap = Math.min(195, F.gap + 0.13);
    if (--spawnTimer <= 0) spawn();
    const tb = { x: T.x + 8, y: T.y - (T.slide > 0 ? 34 : 58), w: 44, h: T.slide > 0 ? 34 : 58 };
    for (const o of obs) {
      o.x -= S.speed;
      const b = hitbox(o);
      const overlap = b.x < tb.x + tb.w && b.x + b.w > tb.x && b.y < tb.y + tb.h && b.y + b.h > tb.y;
      if (overlap && !o.got) {
        if (o.k === 'corn') { o.got = true; S.corn++; popup(o.x + 4, o.y - 14, '+25'); beep(920, 0.09, 'square', 0.05, 1320); burst(o.x + 13, o.y + 13, '#ffd23f', 8); }
        else if (o.k === 'hay') { o.got = true; F.gap = Math.max(72, F.gap - 26); S.msg = 'Tripped on a hay bale — he is gaining!'; S.msgT = 100; burst(o.x + 26, GROUND - 8, '#d8b25a', 9); beep(220, 0.1, 'square', 0.04); }
        else hurt(o.k);
      }
      // near miss: cleared a hazard by a whisker
      if (!o.got && !o.near && o.k !== 'corn' && o.x + o.w < tb.x && o.x + o.w > tb.x - 14) {
        o.near = true; S.near++; popup(T.x + 10, T.y - 84, 'Close! +10', '#aee9ff'); beep(1180, 0.06, 'square', 0.035);
      }
    }
    obs = obs.filter(o => o.x > -95 && !o.got);
    if (F.gap <= 58 && S.mode === 'play') endGame(false); // grabbed by the tail feathers
  }
  for (const c of clouds) { c.x -= 0.3 * c.s; if (c.x < -95) { c.x = W + 40; c.y = 28 + rnd() * 92; } }
  for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += 0.22; p.l--; }
  parts = parts.filter(p => p.l > 0);
  for (const p of pops) { p.y -= 0.8; p.l--; }
  pops = pops.filter(p => p.l > 0);
  if (S.shake > 0) S.shake--;
}

// --- drawing ---
function turkey(x, y, slide, run, inv) {
  ctx.save(); ctx.translate(x, y);
  if (inv && Math.floor(S.t / 4) % 2 === 0) ctx.globalAlpha = 0.35;
  const bob = slide ? 0 : Math.sin(run) * 2;
  for (let i = -2; i <= 2; i++) { // fanned tail feathers
    ctx.save(); ctx.rotate(i * 0.32); ctx.beginPath(); ctx.ellipse(-6, -34 - Math.abs(i) * 2, 9, 26, 0, 0, 7);
    ctx.fillStyle = i % 2 ? '#a06a35' : '#7c4f24'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(-6, -50 - Math.abs(i) * 2, 4, 7, 0, 0, 7); ctx.fillStyle = '#e8b34b'; ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = '#b5773a'; ctx.beginPath(); ctx.ellipse(16, -26 + bob, 30, slide ? 16 : 22, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#96602c'; ctx.beginPath(); ctx.ellipse(22, -22 + bob, 20, 13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8dcc4'; ctx.beginPath(); ctx.ellipse(2, -30 + bob, 10, 7, -0.5, 0, 7); ctx.fill(); // wing patch
  ctx.fillStyle = '#c98544'; ctx.beginPath(); ctx.arc(44, -44 + bob, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#f4a259'; ctx.beginPath(); ctx.moveTo(53, -46 + bob); ctx.lineTo(67, -42 + bob); ctx.lineTo(53, -38 + bob); ctx.fill();
  ctx.fillStyle = '#d64541'; ctx.beginPath(); ctx.ellipse(50, -36 + bob, 4, 8, 0.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#7fb2d9'; ctx.beginPath(); ctx.ellipse(46, -53 + bob, 3.4, 5, 0.4, 0, 7); ctx.fill(); // snood
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(47, -47 + bob, 4, 0, 7); ctx.fill();
  ctx.fillStyle = '#201408'; ctx.beginPath(); ctx.arc(48, -47 + bob, 2, 0, 7); ctx.fill();
  if (!slide) { ctx.strokeStyle = '#e0a458'; ctx.lineWidth = 4; const l1 = Math.sin(run) * 10, l2 = Math.sin(run + 3.14) * 10; ctx.beginPath(); ctx.moveTo(8, -6); ctx.lineTo(8 + l1, 4); ctx.moveTo(26, -6); ctx.lineTo(26 + l2, 4); ctx.stroke(); }
  ctx.restore();
}
function farmer(x) {
  ctx.save(); ctx.translate(x, GROUND); const run = S.t * 0.34;
  ctx.fillStyle = '#33526e'; ctx.fillRect(-14, -52, 12, 34); ctx.fillRect(4, -52, 12, 34);
  ctx.fillStyle = '#274156'; ctx.fillRect(-16, -20 + Math.sin(run) * 2, 13, 6); ctx.fillRect(2, -20 + Math.sin(run + 3.1) * 2, 13, 6);
  ctx.fillStyle = '#c33'; ctx.fillRect(-20, -96, 44, 48);
  ctx.fillStyle = '#a02828'; for (let i = 0; i < 3; i++) ctx.fillRect(-20, -88 + i * 14, 44, 4);
  ctx.fillStyle = '#f5efe2'; ctx.fillRect(-20, -96, 44, 12); // apron top
  ctx.fillStyle = '#f2c297'; ctx.beginPath(); ctx.arc(2, -108, 14, 0, 7); ctx.fill();
  ctx.fillStyle = '#5e3d1c'; ctx.beginPath(); ctx.ellipse(2, -100, 15, 5, 0, 0, 7); ctx.fill(); // beard shadow
  ctx.fillStyle = '#6b4a26'; ctx.fillRect(-14, -126, 32, 8); ctx.fillRect(-8, -141, 20, 15); // hat
  ctx.strokeStyle = '#f2c297'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(20, -84); ctx.lineTo(45, -62 + Math.sin(run) * 7); ctx.stroke();
  ctx.fillStyle = '#dfe6ee'; ctx.beginPath(); ctx.moveTo(45, -70 + Math.sin(run) * 7); ctx.lineTo(62, -58 + Math.sin(run) * 7); ctx.lineTo(45, -52 + Math.sin(run) * 7); ctx.fill(); // carving knife in hand
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(40, -64 + Math.sin(run) * 7, 8, 5);
  ctx.restore();
}
function ovenDraw(o) {
  ctx.save(); ctx.translate(o.x, GROUND - o.h);
  ctx.fillStyle = '#3d3d46'; ctx.fillRect(0, 0, o.w, o.h);
  ctx.fillStyle = '#55555f'; ctx.fillRect(0, 0, o.w, 6);
  ctx.fillStyle = '#22222a'; ctx.fillRect(7, 20, o.w - 14, o.h - 30);
  const fl = 0.75 + Math.sin(S.t * 0.4 + o.x) * 0.25;
  ctx.fillStyle = '#ff7b2f'; ctx.fillRect(11, 26, (o.w - 22) * fl, 10);
  ctx.fillStyle = '#ffb35c'; ctx.fillRect(11, 40, o.w - 22, 4);
  ctx.fillStyle = '#999'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(12 + i * 20, 12, 4, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ff5a2f'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('HOT!', 16, o.h - 6);
  ctx.restore();
}
function knifeDraw(o) {
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(Math.sin(S.t * 0.2 + o.x) * 0.16);
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-8, -7, 70, 3); // whoosh trail
  ctx.fillStyle = '#dfe6ee'; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(38, 10); ctx.lineTo(0, 16); ctx.fill();
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(38, 6, 16, 8);
  ctx.restore();
}
function hayDraw(o) {
  ctx.save(); ctx.translate(o.x, GROUND - 40);
  ctx.fillStyle = '#d8b25a'; ctx.fillRect(0, 8, 52, 32);
  ctx.fillStyle = '#c39f3f'; for (let i = 0; i < 4; i++) ctx.fillRect(4, 12 + i * 8, 44, 2);
  ctx.strokeStyle = '#8a6d1f'; ctx.lineWidth = 2; ctx.strokeRect(0, 8, 52, 32);
  ctx.restore();
}
function cornDraw(o) {
  ctx.save(); ctx.translate(o.x, o.y + Math.sin(S.t * 0.12 + o.x * 0.05) * 2.5);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(6, 2, 14, 22);
  ctx.fillStyle = '#e8a812'; for (let i = 0; i < 3; i++) ctx.fillRect(6, 6 + i * 6, 14, 2);
  ctx.fillStyle = '#3f9e4d'; ctx.beginPath(); ctx.ellipse(4, 20, 5, 10, 0.5, 0, 7); ctx.ellipse(22, 20, 5, 10, -0.5, 0, 7); ctx.fill();
  ctx.restore();
}
function draw() {
  ctx.save();
  if (S.shake) ctx.translate((rnd() - 0.5) * S.shake, (rnd() - 0.5) * S.shake);
  const gr = ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#ffd98e'); gr.addColorStop(0.55, '#ffb35c'); gr.addColorStop(1, '#e2703a');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(838, 84, 40, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,214,.5)'; ctx.beginPath(); ctx.arc(838, 84, 58, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.88)';
  for (const c of clouds) { ctx.beginPath(); ctx.ellipse(c.x, c.y, 34 * c.s, 13 * c.s, 0, 0, 7); ctx.ellipse(c.x + 22 * c.s, c.y + 4, 24 * c.s, 10 * c.s, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#c96f3f';
  for (const h of hills) { const hx = ((h.x - S.dist * 2) % (W + 340) + W + 340) % (W + 340) - 170; ctx.beginPath(); ctx.ellipse(hx, GROUND + 30, h.w / 2, 86, 0, Math.PI, 0); ctx.fill(); }
  // farmhouse + windmill silhouettes
  const fx = ((300 - S.dist * 3) % (W * 2) + W * 2) % (W * 2) - 260;
  ctx.fillStyle = '#a8433a'; ctx.fillRect(fx, GROUND - 96, 92, 96);
  ctx.fillStyle = '#7e2f27'; ctx.beginPath(); ctx.moveTo(fx - 7, GROUND - 96); ctx.lineTo(fx + 46, GROUND - 134); ctx.lineTo(fx + 99, GROUND - 96); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(fx + 14, GROUND - 66, 16, 20); ctx.fillRect(fx + 58, GROUND - 66, 16, 20);
  const wx = fx + 430;
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(wx, GROUND - 150, 10, 150);
  ctx.save(); ctx.translate(wx + 5, GROUND - 152); ctx.rotate(S.t * 0.01);
  ctx.fillStyle = '#e8dcc4'; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.fillRect(0, -4, 44, 8); }
  ctx.restore();
  // barn the turkey escaped from
  const bx = ((760 - S.dist * 3) % (W * 2) + W * 2) % (W * 2) - 200;
  ctx.fillStyle = '#8e2f26'; ctx.fillRect(bx, GROUND - 120, 110, 120);
  ctx.fillStyle = '#6e211b'; ctx.beginPath(); ctx.moveTo(bx - 8, GROUND - 120); ctx.lineTo(bx + 55, GROUND - 168); ctx.lineTo(bx + 118, GROUND - 120); ctx.fill();
  ctx.fillStyle = '#f5efe2'; ctx.fillRect(bx + 38, GROUND - 74, 34, 74); ctx.strokeStyle = '#6e211b'; ctx.lineWidth = 3; ctx.strokeRect(bx + 38, GROUND - 74, 34, 74);
  // goal forest on the right
  ctx.fillStyle = '#2e6b34';
  for (let i = 0; i < 4; i++) { const px = W - 66 + i * 20; ctx.beginPath(); ctx.moveTo(px, GROUND); ctx.lineTo(px + 12, GROUND - 84 - i * 7); ctx.lineTo(px + 24, GROUND); ctx.fill(); }
  ctx.fillStyle = '#5e3d1c'; ctx.fillRect(W - 62, GROUND - 40, 5, 40); ctx.fillRect(W - 20, GROUND - 46, 5, 46);
  // ground + fence + grass tufts
  ctx.fillStyle = '#caa06a'; ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = '#b78d55'; for (let i = 0; i < 26; i++) { const gx = ((i * 97 - S.dist * 14) % W + W) % W; ctx.fillRect(gx, GROUND + 14 + (i % 4) * 18, 26, 3); }
  ctx.fillStyle = '#a67c4e'; ctx.fillRect(0, GROUND, W, 5);
  ctx.strokeStyle = '#4d7c3a'; ctx.lineWidth = 2;
  for (const tf of tufts) { const tx = ((tf.x - S.dist * 14) % W + W) % W; ctx.beginPath(); ctx.moveTo(tx, GROUND + 8); ctx.lineTo(tx - 3, GROUND - 2 - tf.k); ctx.moveTo(tx + 4, GROUND + 8); ctx.lineTo(tx + 6, GROUND - 3 - tf.k); ctx.stroke(); }
  ctx.fillStyle = '#8a5a33';
  for (let i = 0; i < 9; i++) { const px = ((i * 128 - S.dist * 14) % (W + 128) + W + 128) % (W + 128) - 64; ctx.fillRect(px, GROUND - 44, 7, 44); }
  ctx.fillRect(0, GROUND - 36, W, 5); ctx.fillRect(0, GROUND - 16, W, 5);
  for (const o of obs) { if (o.k === 'oven') ovenDraw(o); else if (o.k === 'knife') knifeDraw(o); else if (o.k === 'hay') hayDraw(o); else cornDraw(o); }
  farmer(T.x - F.gap);
  turkey(T.x, T.y, T.slide > 0, T.run, S.inv);
  for (const p of parts) { ctx.globalAlpha = Math.min(1, p.l / 20); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 5, 5); }
  ctx.globalAlpha = 1;
  ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const p of pops) { ctx.globalAlpha = Math.min(1, p.l / 30); ctx.fillStyle = p.c; ctx.fillText(p.text, p.x, p.y); }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
  // speed lines at full sprint
  if (S.mode === 'play' && S.speed > 7.4) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { const ly = 120 + i * 90 + Math.sin(S.t + i) * 8; ctx.beginPath(); ctx.moveTo(W - ((S.t * 14 + i * 260) % (W + 200)) + 100, ly); ctx.lineTo(W - ((S.t * 14 + i * 260) % (W + 200)) + 30, ly); ctx.stroke(); } }
  ctx.restore();
  // HUD
  if (S.mode !== 'title') {
    ctx.fillStyle = 'rgba(30,16,6,.8)'; ctx.fillRect(14, 12, 478, 44);
    ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('Score ' + S.score, 26, 40);
    ctx.fillText('Distance ' + Math.min(GOAL, Math.floor(S.dist)) + ' / ' + GOAL + ' m', 152, 40);
    ctx.fillStyle = '#ff6b5e'; ctx.fillText('♥'.repeat(Math.max(0, S.lives)), 388, 40);
    ctx.fillStyle = '#ffd23f'; ctx.fillText('🌽 ' + S.corn, 438, 40);
    ctx.fillStyle = 'rgba(30,16,6,.8)'; ctx.fillRect(W - 224, 12, 210, 44);
    ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText('FARMER DISTANCE', W - 212, 30);
    ctx.fillStyle = F.gap < 95 ? '#ff5147' : F.gap < 140 ? '#ffb35c' : '#7dd069';
    ctx.fillRect(W - 212, 36, Math.max(6, (F.gap - 50) / 145 * 186), 10);
    // progress to forest
    ctx.fillStyle = 'rgba(30,16,6,.8)'; ctx.fillRect(W / 2 - 130, H - 26, 260, 14);
    ctx.fillStyle = '#7dd069'; ctx.fillRect(W / 2 - 126, H - 22, Math.min(1, S.dist / GOAL) * 252, 6);
    ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.fillText('🦃 → 🌲 FOREST', W / 2 - 34, H - 30 - 4);
    if (S.msg && S.msgT > 0) { ctx.fillStyle = 'rgba(30,16,6,.88)'; ctx.font = 'bold 21px system-ui, sans-serif'; const w = ctx.measureText(S.msg).width; ctx.fillRect(W / 2 - w / 2 - 14, 66, w + 28, 36); ctx.fillStyle = '#ffb3a7'; ctx.fillText(S.msg, W / 2 - w / 2, 91); }
  }
  if (S.mode === 'title') {
    ctx.fillStyle = 'rgba(24,10,4,.55)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 64px system-ui, sans-serif'; ctx.fillText('TURKEY TROT', W / 2, 148);
    ctx.fillStyle = '#fff2dd'; ctx.font = 'bold 26px system-ui, sans-serif'; ctx.fillText('Barnyard Breakout', W / 2, 190);
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Thanksgiving is coming — and you are NOT on the menu!', W / 2, 236);
    ctx.fillText('Sprint 1,000 m to the pine forest. Dodge the ovens, duck the', W / 2, 270);
    ctx.fillText('carving knives, leap the hay bales, grab corn — and never', W / 2, 298);
    ctx.fillText('let the farmer close the gap behind you!', W / 2, 326);
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('SPACE / ↑  Jump      ↓  Duck      Click or Enter to start', W / 2, 366);
    ctx.fillStyle = '#7dd069'; ctx.fillRect(W / 2 - 110, 396, 220, 54);
    ctx.fillStyle = '#10240c'; ctx.font = '900 24px system-ui, sans-serif'; ctx.fillText('▶  START RUN', W / 2, 431);
    ctx.textAlign = 'left';
  }
  if (S.mode === 'end') {
    ctx.fillStyle = 'rgba(20,8,4,.62)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = S.won ? '#7dd069' : '#ff6b5e'; ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText(S.won ? 'YOU ESCAPED! 🦃' : 'CAUGHT!', W / 2, 178);
    ctx.fillStyle = '#fff2dd'; ctx.font = '21px system-ui, sans-serif';
    if (S.won) {
      ctx.fillText('You burst into the pine forest, free and feathered.', W / 2, 226);
      ctx.fillText('The farmer shakes his fist at the treeline. Dinner is cancelled!', W / 2, 258);
    } else {
      ctx.fillText(S.lives <= 0 ? 'Three hits — the farmer finally cornered you.' : 'The farmer grabbed you by the tail feathers!', W / 2, 226);
      ctx.fillText('You made it ' + Math.floor(S.dist) + ' m of 1,000 m. So close to freedom!', W / 2, 258);
    }
    ctx.font = 'bold 24px system-ui, sans-serif'; ctx.fillStyle = '#ffd23f';
    ctx.fillText('Final Score: ' + S.score + '    Corn: ' + S.corn + '    Near misses: ' + S.near, W / 2, 310);
    ctx.fillStyle = '#7dd069'; ctx.fillRect(W / 2 - 120, 346, 240, 54);
    ctx.fillStyle = '#10240c'; ctx.font = '900 23px system-ui, sans-serif'; ctx.fillText('↻  RUN AGAIN (R)', W / 2, 381);
    ctx.textAlign = 'left';
  }
  const st = document.getElementById('status');
  if (st) st.textContent = S.mode === 'play' ? `Score ${S.score}, distance ${Math.floor(S.dist)} of ${GOAL} metres, ${S.lives} lives.` : S.mode === 'end' ? (S.won ? 'You escaped!' : 'Caught!') : 'Turkey Trot title screen.';
}
function loop() { step(); draw(); requestAnimationFrame(loop); }

// --- input: keyboard + mouse/touch ---
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (S.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) reset();
  else if (S.mode === 'end' && (e.code === 'KeyR' || e.code === 'Enter')) reset();
  else if (S.mode === 'play') {
    if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && T.y >= GROUND) { T.vy = -14.6; beep(340, 0.08, 'square', 0.04, 520); }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') T.slide = 16;
  }
});
cv.addEventListener('pointerdown', () => { if (S.mode !== 'play') reset(); else if (T.y >= GROUND) T.vy = -14.6; });

// --- deterministic states for the maker's own screenshots (?shot=start|play|action|end) ---
if (SHOT === 'play') {
  reset();
  for (let i = 0; i < 150; i++) { if (i === 30) T.vy = -14.6; step(); }
  // stage a clean chase frame, then freeze gameplay (S.mode 'shot' still draws HUD + world)
  obs = [{ k: 'corn', x: 520, w: 26, h: 26, y: GROUND - 78 }, { k: 'corn', x: 556, w: 26, h: 26, y: GROUND - 78 }, { k: 'oven', x: 726, w: 64, h: 74 }, { k: 'knife', x: 838, w: 56, h: 20, y: GROUND - 104 }];
  T.y = GROUND; T.vy = 0; T.slide = 0; F.gap = 122; S.msg = ''; S.msgT = 0; S.mode = 'shot';
} else if (SHOT === 'action') {
  reset();
  for (let i = 0; i < 235; i++) { if (i === 60) T.vy = -14.6; if (i === 150) T.vy = -14.6; step(); }
  obs.push({ k: 'knife', x: 560, w: 56, h: 20, y: GROUND - 118 });
  obs.push({ k: 'oven', x: 760, w: 64, h: 74 });
  T.y = GROUND - 118; // frozen mid-leap over the action
  F.gap = 128; S.msg = ''; S.msgT = 0; S.mode = 'shot';
} else if (SHOT === 'end') {
  reset();
  for (let i = 0; i < 200; i++) step();
  S.dist = GOAL; S.corn = 9; S.near = 4; S.score = 1000 + 9 * 25 + 4 * 10; endGame(true);
}
loop();
