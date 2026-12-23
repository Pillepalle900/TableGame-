// Zeichnet Brett, Karten, Geld und Oberflächen als Canvas-Texturen.
import * as THREE from 'three';
import { TILES, COLORS, DECKS, fxText } from './data.js';
export const FONT = 'Jost, "Century Gothic", "Futura", sans-serif';
export const INK = '#15181a', MINT = '#c3e0d0';

export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h); return c;
}
export function texture(c, aniso = 8) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}
const rngOf = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
function wrap(g, text, max) {
  const lines = []; let l = '';
  for (const w of text.split(' ')) { const n = l ? `${l} ${w}` : w; if (g.measureText(n).width > max && l) { lines.push(l); l = w; } else l = n; }
  lines.push(l); return lines;
}
// Größte Schrift, die in Breite und Höhe passt; gibt die Unterkante zurück
function fit(g, text, x, y, w, h, size, { weight = 500, min = 16, line = 1.08, top = false, align = 'center' } = {}) {
  let ls;
  for (; size > min; size -= 2) {
    g.font = `${weight} ${size}px ${FONT}`; ls = wrap(g, text, w);
    if (ls.length * size * line <= h && ls.every(l => g.measureText(l).width <= w)) break;
  }
  g.font = `${weight} ${size}px ${FONT}`; ls = wrap(g, text, w);
  g.textAlign = align; g.textBaseline = 'middle';
  const y0 = top ? y + size * line / 2 : y - (ls.length - 1) * size * line / 2;
  ls.forEach((l, i) => g.fillText(l, x, y0 + i * size * line));
  return y0 + (ls.length - .5) * size * line;
}
const poly = (g, pts, close = true) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); if (close) g.closePath(); };

// ---------- Symbole (alle selbst gezeichnet, Ursprung in der Mitte, etwa ±90) ----------
const ICON = {
  train(g) { // Stromlinienzug von vorn-seitlich
    g.beginPath(); g.moveTo(-92, 34); g.lineTo(-92, -40); g.lineTo(34, -40); g.quadraticCurveTo(88, -34, 94, 34); g.closePath(); g.fill();
    g.fillRect(-60, -58, 74, 12); g.fillRect(-26, -74, 8, 18); g.fillRect(-100, 62, 200, 8);
    for (const x of [-66, -30, 26, 62]) { g.beginPath(); g.arc(x, 44, 15, 0, 7); g.fill(); }
    g.fillStyle = MINT; for (const x of [-80, -48, -16]) g.fillRect(x, -24, 24, 22); poly(g, [[22, -24], [36, -24], [60, -2], [22, -2]]); g.fill(); g.fillRect(-92, 12, 184, 5);
  },
  power(g) { // Glühbirne
    g.lineWidth = 7; g.fillStyle = '#ffe93b'; g.beginPath(); g.arc(0, -22, 48, 2.35, .79); g.quadraticCurveTo(24, 26, 20, 42); g.lineTo(-20, 42); g.quadraticCurveTo(-24, 26, -34, 12); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.moveTo(-10, 40); g.lineTo(-20, -18); g.lineTo(-6, -8); g.lineTo(0, -24); g.lineTo(6, -8); g.lineTo(20, -18); g.lineTo(10, 40); g.stroke();
    g.fillStyle = '#8b9296'; g.fillRect(-19, 44, 38, 28); g.strokeRect(-19, 44, 38, 28); g.beginPath(); g.moveTo(-19, 58); g.lineTo(19, 54); g.stroke();
    for (let i = 0; i < 9; i++) { const a = Math.PI * (.95 + i * 1.1 / 8); g.beginPath(); g.moveTo(Math.cos(a) * 64, -22 + Math.sin(a) * 64); g.lineTo(Math.cos(a) * 82, -22 + Math.sin(a) * 82); g.stroke(); }
  },
  water(g) { // Wasserhahn
    g.lineWidth = 7; g.fillStyle = '#fbfdfc'; g.beginPath(); g.moveTo(-88, -14); g.lineTo(26, -14); g.quadraticCurveTo(72, -12, 72, 40); g.lineTo(36, 40); g.quadraticCurveTo(36, 22, 18, 22); g.lineTo(-88, 22); g.closePath(); g.fill(); g.stroke();
    g.fillRect(-24, -44, 26, 30); g.strokeRect(-24, -44, 26, 30); g.beginPath(); g.ellipse(-11, -54, 46, 11, 0, 0, 7); g.fill(); g.stroke(); g.fillRect(-100, -24, 14, 56); g.strokeRect(-100, -24, 14, 56);
    g.fillStyle = '#35b5e6'; g.beginPath(); g.moveTo(54, 50); g.quadraticCurveTo(76, 84, 54, 88); g.quadraticCurveTo(32, 84, 54, 50); g.fill(); g.stroke();
  },
  chest(g) { // Aktenkoffer voller Geheimakten
    g.lineWidth = 6; g.lineJoin = 'round'; g.fillStyle = '#8fdcf5'; poly(g, [[-70, -22], [-44, -80], [86, -58], [66, -8]]); g.fill(); g.stroke();
    g.fillStyle = '#fff'; poly(g, [[-46, -6], [-34, -54], [14, -46], [4, 2]]); g.fill(); g.stroke(); poly(g, [[0, 0], [10, -48], [56, -38], [48, 6]]); g.fill(); g.stroke();
    g.lineWidth = 4; for (const [x, y] of [[-28, -40], [-31, -28], [16, -34], [13, -22]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30, y + 6); g.stroke(); }
    g.lineWidth = 6; g.fillStyle = '#2aa7dc'; poly(g, [[-84, -20], [42, 6], [42, 78], [-84, 46]]); g.fill(); g.stroke(); g.fillStyle = '#1884b8'; poly(g, [[42, 6], [78, -16], [78, 48], [42, 78]]); g.fill(); g.stroke();
    g.fillStyle = '#ffd94a'; for (const x of [-60, 6]) { const y = -14 + (x + 84) * .206; poly(g, [[x, y + 2], [x + 16, y + 6], [x + 16, y + 26], [x, y + 22]]); g.fill(); g.stroke(); }
  },
  chance(g, color = '#c92a92') {
    g.font = `600 236px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeText('?', 0, 8); g.fillStyle = color; g.fillText('?', 0, 8);
  },
  gem(g) { poly(g, [[0, -14], [11, 0], [0, 14], [-11, 0]]); g.fill(); },
  tax(g) { // Goldbarren mit Stern
    g.lineWidth = 6; g.lineJoin = 'round'; for (const [x, y] of [[-44, 34], [44, 34], [0, -16]]) { g.fillStyle = '#ffe23d'; poly(g, [[x - 42, y + 24], [x - 30, y - 14], [x + 30, y - 14], [x + 42, y + 24]]); g.fill(); g.stroke(); g.fillStyle = '#fff6a8'; poly(g, [[x - 30, y - 14], [x - 20, y - 26], [x + 22, y - 26], [x + 30, y - 14]]); g.fill(); g.stroke(); }
    for (const a of [-2.3, -1.57, -.84]) { g.beginPath(); g.moveTo(Math.cos(a) * 62, -14 + Math.sin(a) * 50); g.lineTo(Math.cos(a) * 84, -14 + Math.sin(a) * 72); g.stroke(); }
  },
  dome(g) { g.lineWidth = 6; g.fillStyle = '#8fdcf5'; g.beginPath(); g.arc(0, 50, 76, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = INK; for (const [x, h] of [[-44, 24], [-22, 42], [4, 54], [28, 34]]) g.fillRect(x, 50 - h, 18, h); g.strokeStyle = '#e8432e'; g.lineWidth = 8; g.beginPath(); g.moveTo(-84, -62); g.quadraticCurveTo(-60, -44, -48, -22); g.stroke(); g.fillStyle = '#e8432e'; g.beginPath(); g.arc(-44, -14, 12, 0, 7); g.fill(); },
};
export function icon(g, name, x, y, s = 1, arg) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = INK; ICON[name](g, arg); g.restore(); }
const CHANCE = { 7: '#c92a92', 22: '#22b4e6', 36: '#f08030' };

// ---------- Felder ----------
export function tileCanvas(t) {
  return canvas(350, 600, (g, W, H) => {
    g.fillStyle = MINT; g.fillRect(0, 0, W, H); g.fillStyle = INK;
    if (t.type === 'street') {
      g.fillStyle = COLORS[t.color]; g.fillRect(0, 0, W, 130); g.fillStyle = INK; g.fillRect(0, 127, W, 6);
      fit(g, t.name.toUpperCase(), W / 2, 160, W - 26, 190, 50, { top: true });
    } else {
      const end = fit(g, t.name.toUpperCase(), W / 2, 24, W - 24, 170, t.type === 'tax' ? 58 : 48, { top: true });
      if (t.sub) fit(g, t.sub, W / 2, end + 14, W - 40, 90, 34, { top: true });
      const ic = { station: 'train', utility: t.icon, chest: 'chest', chance: 'chance', tax: 'gem', slot: t.name === 'War Damage' ? 'dome' : 'tax' }[t.type];
      icon(g, ic, W / 2, 372, t.type === 'chance' ? 1.25 : 1.4, CHANCE[t.id]);
    }
    g.fillStyle = INK; const price = t.price ? `${t.price}M` : t.amount ? `ZAHLE ${t.amount}M` : '';
    if (price) fit(g, price, W / 2, H - 56, W - 30, 60, 48);
    g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(0, 0, W, H); g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, H - 14); g.lineTo(W, H - 14); g.stroke();
  });
}
export function cornerCanvas(t) {
  return canvas(640, 640, (g, W) => {
    g.fillStyle = MINT; g.fillRect(0, 0, W, W); g.fillStyle = INK; g.lineJoin = 'round';
    const tilt = f => { g.save(); g.translate(W / 2, W / 2); g.rotate(-Math.PI / 4); f(); g.restore(); };
    if (t.type === 'go') {
      tilt(() => { fit(g, 'BEGIN THE OPERATION +200M', 0, -178, 380, 110, 46); g.font = `600 250px ${FONT}`; g.fillText('GO', 0, 10); });
      g.fillStyle = '#d8202f'; g.strokeStyle = INK; g.lineWidth = 6; poly(g, [[44, 562], [136, 510], [136, 545], [560, 545], [592, 520], [592, 604], [560, 579], [136, 579], [136, 614]]); g.fill(); g.stroke();
    } else if (t.type === 'jail') {
      g.fillStyle = '#e8842a'; g.fillRect(190, 0, 450, 450); g.strokeStyle = INK; g.lineWidth = 7; g.strokeRect(190, 0, 450, 450);
      g.save(); g.translate(415, 225); g.rotate(Math.PI / 4); g.fillStyle = '#fbfdfc'; g.fillRect(-120, -120, 240, 240); g.strokeRect(-120, -120, 240, 240);
      g.fillStyle = INK; g.beginPath(); g.arc(0, -26, 44, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 100, 84, 78, 0, Math.PI, 0); g.fill(); g.fillStyle = '#fbfdfc'; g.fillRect(-46, -42, 92, 16); // Schattenmann mit Sehschlitz
      g.lineWidth = 11; for (const x of [-80, -40, 0, 40, 80]) { g.beginPath(); g.moveTo(x, -120); g.lineTo(x, 120); g.stroke(); }
      g.fillStyle = INK; fit(g, 'ASSET', 0, -154, 200, 60, 48, { weight: 600 }); fit(g, 'HOLDING', 0, 156, 220, 60, 48, { weight: 600 }); g.restore();
      g.fillStyle = INK; fit(g, 'NUR ZU BESUCH', 400, 548, 430, 90, 60); g.save(); g.translate(94, 225); g.rotate(Math.PI / 2); fit(g, 'JAIL', 0, 0, 400, 90, 64); g.restore();
    } else if (t.type === 'parking') tilt(() => {
      fit(g, 'NO QUESTIONS', 0, -208, 330, 70, 54); fit(g, 'FREE PARKING', 0, 214, 330, 70, 54);
      g.strokeStyle = INK; g.lineWidth = 8; g.fillStyle = '#e02a35'; g.beginPath(); g.moveTo(-160, 60); g.lineTo(-156, 6); g.quadraticCurveTo(-120, -10, -92, -14); g.quadraticCurveTo(-60, -84, 0, -84); g.quadraticCurveTo(66, -84, 96, -12); g.quadraticCurveTo(150, -6, 158, 20); g.lineTo(158, 60); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = INK; poly(g, [[-66, -16], [-42, -58], [-6, -62], [-6, -16]]); g.fill(); poly(g, [[12, -16], [12, -62], [46, -54], [70, -16]]); g.fill(); // getönte Scheiben
      for (const x of [-92, 92]) { g.fillStyle = INK; g.beginPath(); g.arc(x, 62, 36, 0, 7); g.fill(); g.fillStyle = '#e8ecea'; g.beginPath(); g.arc(x, 62, 16, 0, 7); g.fill(); }
    });
    else tilt(() => {
      fit(g, 'ALREADY KNOWN BY MOSSAD', 0, -186, 400, 120, 50); fit(g, 'GO TO JAIL', 0, 214, 330, 70, 56);
      g.fillStyle = INK; g.beginPath(); g.ellipse(-20, -36, 128, 22, 0, 0, 7); g.fill(); g.fillStyle = '#1d6fb8'; g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(-96, -40); g.lineTo(-80, -110); g.quadraticCurveTo(-20, -86, 40, -110); g.lineTo(56, -40); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fbe3cf'; g.beginPath(); g.arc(-20, 10, 62, -.35, 3.5); g.closePath(); g.fill(); g.stroke(); g.fillStyle = INK; for (const x of [-46, 8]) { g.beginPath(); g.ellipse(x, 6, 24, 15, 0, 0, 7); g.fill(); } g.fillRect(-46, 0, 50, 6);
      g.fillStyle = '#1d6fb8'; g.beginPath(); g.moveTo(-130, 160); g.quadraticCurveTo(-110, 74, -20, 76); g.quadraticCurveTo(40, 78, 70, 104); g.lineTo(150, 84); g.lineTo(156, 118); g.lineTo(80, 160); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fbe3cf'; poly(g, [[150, 82], [180, 78], [226, 84], [226, 98], [186, 102], [184, 116], [156, 120]]); g.fill(); g.stroke();
    });
    g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(0, 0, W, W);
  });
}
// Brettmitte: Skyline von Tel Aviv und Logo-Banner, diagonal wie auf dem Original-Brett
export const innerCanvas = () => canvas(2048, 2048, (g, W) => {
  g.fillStyle = MINT; g.fillRect(0, 0, W, W); g.strokeStyle = INK; g.lineWidth = 7; g.strokeRect(0, 0, W, W);
  g.save(); g.translate(W / 2, W / 2); g.rotate(-Math.PI / 4);
  const q = rngOf(77), base = -120; g.fillStyle = '#7fc4a0';
  for (let x = -560; x < 560; x += 44) { const h = 50 + q() * 130 * (1 - Math.abs(x) / 640); g.fillRect(x, base - h, 40, h); }
  g.fillStyle = '#2f8d63'; // Azrieli-Trio, Moshe-Aviv-Turm, Palmen
  g.fillRect(-120, base - 290, 74, 290); poly(g, [[-20, base], [-20, base - 262], [30, base - 280], [70, base - 262], [70, base]]); g.fill(); g.beginPath(); g.roundRect(96, base - 310, 72, 310, 30); g.fill(); g.fillRect(270, base - 330, 60, 330); g.fillRect(297, base - 380, 6, 50); g.fillRect(-300, base - 200, 80, 200);
  g.fillStyle = MINT; for (const [x, w, h] of [[-120, 74, 290], [-20, 90, 250], [96, 72, 270], [270, 60, 320], [-300, 80, 190]]) for (let y = 14; y < h - 14; y += 22) for (let i = 0; i < 4; i++) g.fillRect(x + 9 + i * (w - 14) / 4, base - y - 8, (w - 14) / 4 - 6, 9);
  g.strokeStyle = g.fillStyle = '#1f6b49'; for (const [x, h] of [[-440, 170], [-390, 130], [430, 150], [480, 190]]) { g.lineWidth = 9; g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + 10, base - h / 2, x, base - h); g.stroke(); g.lineWidth = 8; for (let k = 0; k < 7; k++) { const a = Math.PI * (1 + k / 6); g.beginPath(); g.moveTo(x, base - h); g.quadraticCurveTo(x + Math.cos(a) * 34, base - h + Math.sin(a) * 34 - 10, x + Math.cos(a) * 58, base - h + Math.sin(a) * 30 + 22); g.stroke(); } }
  const w = 1330, h = 236; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 18; g.shadowOffsetY = 10; g.fillStyle = INK; g.fillRect(-w / 2 - 9, -h / 2 - 9, w + 18, h + 18); g.shadowColor = 'transparent';
  g.fillStyle = '#fff'; g.fillRect(-w / 2, -h / 2, w, h); const red = g.createLinearGradient(0, -h / 2, 0, h / 2); red.addColorStop(0, '#ea3340'); red.addColorStop(1, '#b80f20'); g.fillStyle = red; g.fillRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20);
  let s = 220; do g.font = `600 ${s -= 2}px ${FONT}`; while (g.measureText('OPERATION TEL AVIV').width > w - 110); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.fillStyle = g.strokeStyle = INK; g.lineWidth = 16; g.strokeText('OPERATION TEL AVIV', 5, 15); g.fillStyle = '#fff'; g.fillText('OPERATION TEL AVIV', 0, 8);
  g.fillStyle = INK; fit(g, '✦  Das geheime Spiel um die Straßen von Tel Aviv  ✦', 0, 172, 1200, 70, 46); g.restore();
  // gepunktete Ablageflächen der drei Stapel
  g.setLineDash([2, 13]); g.lineCap = 'round'; g.lineWidth = 8; g.strokeStyle = INK;
  for (const [x, y] of [[.2, .2], [.8, .8], [.8, .2]]) { g.save(); g.translate(x * W, y * W); g.rotate(-Math.PI / 4); y < .5 && x > .5 ? g.strokeRect(-220, -142, 440, 284) : g.strokeRect(-228, -162, 456, 324); g.restore(); }
});

// ---------- Besitzkarte ----------
const houseIcon = (g, x, y, color, n) => { g.fillStyle = color; poly(g, [[x - 21, y - 2], [x, y - 22], [x + 21, y - 2], [x + 15, y - 2], [x + 15, y + 19], [x - 15, y + 19], [x - 15, y - 2]]); g.fill(); if (n) { g.fillStyle = '#fff'; g.font = `600 23px ${FONT}`; g.textAlign = 'center'; g.fillText(n, x, y + 6); } };
export const deedCanvas = (id, now = -1) => canvas(600, 1000, (g, W, H) => {
  const t = TILES[id]; g.fillStyle = '#eceaf3'; g.fillRect(0, 0, W, H); g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(28, 28, W - 56, H - 56);
  const rows = []; let y;
  if (t.type === 'street') {
    g.fillStyle = COLORS[t.color]; g.fillRect(46, 46, W - 92, 210); g.lineWidth = 4; g.strokeRect(46, 46, W - 92, 210);
    g.fillStyle = ['brown', 'darkblue', 'green', 'pink', 'red'].includes(t.color) ? '#fff' : INK; fit(g, 'BESITZKARTE', W / 2, 86, 400, 40, 30); fit(g, t.name.toUpperCase(), W / 2, 170, W - 130, 120, 50, { weight: 600 });
    rows.push(['Miete', `${t.rents[0]}M`], ['Miete mit Farbgruppe', `${t.rents[0] * 2}M`], ...[1, 2, 3, 4].map(h => ['Miete mit', `${t.rents[h]}M`, h]), ['Miete mit', `${t.rents[5]}M`, 5]); y = 312;
  } else {
    icon(g, t.type === 'station' ? 'train' : t.icon, W / 2, 190, 1.35); g.fillStyle = INK; fit(g, t.name.toUpperCase(), W / 2, 408, W - 110, 130, 50, { weight: 600 });
    if (t.type === 'station') rows.push(['Miete', '25M'], ['mit 2 Stationen', '50M'], ['mit 3 Stationen', '100M'], ['mit 4 Stationen', '200M']); else rows.push(['Miete mit 1 Werk', '4 × Wurf'], ['Miete mit 2 Werken', '10 × Wurf']); y = 540;
  }
  g.textBaseline = 'middle';
  rows.forEach(([a, b, h], i) => { if (i === now) { g.fillStyle = '#ffe07a'; g.fillRect(40, y - 30, W - 80, 60); } g.fillStyle = INK; g.font = `400 36px ${FONT}`; g.textAlign = 'left'; g.fillText(a, 56, y); g.textAlign = 'right'; g.fillText(b, W - 56, y); if (h) houseIcon(g, 246, y, h === 5 ? '#d8202f' : '#3faa35', h < 5 ? h : ''); y += 62; });
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(56, y - 8); g.lineTo(W - 56, y - 8); g.stroke(); y += 34;
  const foot = t.type === 'street' ? [['Bunker kosten', `je ${t.cost}M`], ['Command HQ kostet', `${t.cost}M`]] : []; foot.push(['Pfandwert', `${t.price / 2}M`]);
  g.fillStyle = INK; g.font = `400 36px ${FONT}`; for (const [a, b] of foot) { g.textAlign = 'left'; g.fillText(a, 56, y); g.textAlign = 'right'; g.fillText(b, W - 56, y); y += 54; }
  g.font = `400 20px ${FONT}`; g.textAlign = 'center'; const m = g.measureText('OPERATION TEL AVIV').width; g.fillStyle = '#eceaf3'; g.fillRect(W / 2 - m / 2 - 12, H - 40, m + 24, 24); g.fillStyle = INK; g.fillText('OPERATION TEL AVIV', W / 2, H - 28);
});
export const deedBack = id => canvas(600, 1000, (g, W, H) => { // Rückseite: verpfändet
  g.fillStyle = '#eceaf3'; g.fillRect(0, 0, W, H); g.strokeStyle = g.fillStyle = '#b3202c'; g.lineWidth = 5; g.strokeRect(28, 28, W - 56, H - 56);
  fit(g, TILES[id].name.toUpperCase(), W / 2, 250, W - 120, 200, 60, { weight: 600 }); fit(g, 'VERPFÄNDET', W / 2, 520, W - 120, 100, 76, { weight: 600 }); fit(g, `für ${TILES[id].price / 2}M`, W / 2, 640, W - 120, 80, 54);
});

// ---------- Ereigniskarten ----------
const DECK_COLOR = { chest: ['#8fd3f2', '#c9ecfb'], chance: ['#f4a024', '#fbc46b'] };
export const cardFront = (deck, { x: text, fx, art }) => canvas(1200, 830, (g, W, H) => {
  g.fillStyle = '#eceaf3'; g.fillRect(0, 0, W, H); g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(38, 42, W - 76, H - 84);
  g.fillStyle = INK; fit(g, DECKS[deck].name.toUpperCase(), W / 2, 116, W - 160, 90, 66, { weight: 600 });
  fit(g, text, 430, 370, 640, 330, 50, { line: 1.25 }); fit(g, fxText(fx).toUpperCase(), 430, 640, 660, 130, 48, { weight: 600 });
  if (art === 'scissors') { g.save(); g.translate(945, 440); goldScissors(g); g.restore(); } else {
  // Agent in Trenchcoat
  g.save(); g.translate(945, 450); g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = INK;
  const coat = g.createLinearGradient(-130, 0, 130, 0); coat.addColorStop(0, '#8d9096'); coat.addColorStop(1, '#4c4f57'); g.fillStyle = coat; g.beginPath(); g.moveTo(-62, -60); g.quadraticCurveTo(-128, -20, -116, 240); g.lineTo(116, 240); g.quadraticCurveTo(128, -20, 62, -60); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#eceaf3'; poly(g, [[-26, -56], [26, -56], [0, 40]]); g.fill(); g.stroke(); g.fillStyle = INK; poly(g, [[-9, -40], [9, -40], [5, 24], [-5, 24]]); g.fill(); g.fillStyle = '#6a6d75'; poly(g, [[-62, -62], [-24, -84], [0, 40], [-50, -4]]); g.fill(); g.stroke(); poly(g, [[62, -62], [24, -84], [0, 40], [50, -4]]); g.fill(); g.stroke();
  g.fillStyle = '#d9d6dc'; g.beginPath(); g.ellipse(0, -124, 54, 64, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = INK; for (const x of [-25, 25]) { g.beginPath(); g.ellipse(x, -128, 24, 15, 0, 0, 7); g.fill(); } g.fillRect(-20, -134, 40, 6); g.lineWidth = 5; g.beginPath(); g.moveTo(-16, -84); g.quadraticCurveTo(4, -78, 20, -90); g.stroke();
  g.fillStyle = '#33353b'; g.beginPath(); g.ellipse(0, -164, 112, 22, -.05, 0, 7); g.fill(); g.beginPath(); g.moveTo(-62, -168); g.lineTo(-50, -236); g.quadraticCurveTo(0, -212, 48, -240); g.lineTo(62, -172); g.closePath(); g.fill(); g.fillStyle = '#9a9da4'; g.fillRect(-60, -186, 121, 14);
  g.lineWidth = 6; g.fillStyle = '#5c5f68'; g.fillRect(-122, 92, 244, 22); g.fillStyle = '#d9d6dc'; g.fillRect(-18, 88, 36, 30); g.strokeRect(-18, 88, 36, 30); g.restore();
  }
  g.fillStyle = INK; g.font = `400 22px ${FONT}`; const m = 'OPERATION TEL AVIV · NACH DEM LESEN AUFESSEN', mw = g.measureText(m).width; g.fillStyle = '#eceaf3'; g.fillRect(W / 2 - mw / 2 - 14, H - 56, mw + 28, 28); g.fillStyle = INK; g.textAlign = 'center'; g.fillText(m, W / 2, H - 41);
});
function goldScissors(g) {
  const c = g.createLinearGradient(-120, -200, 120, 200); c.addColorStop(0, '#ffe9a6'); c.addColorStop(.5, '#e0a52b'); c.addColorStop(1, '#a86f12'); g.strokeStyle = INK; g.fillStyle = c; g.lineWidth = 5; g.lineJoin = 'round';
  for (const s of [-1, 1]) { g.save(); g.rotate(s * .32); poly(g, [[0, 30], [s * 24, 0], [s * 17, -110], [-s * 4, -230], [-s * 7, -80]]); g.fill(); g.stroke(); poly(g, [[-s * 10, 10], [s * 10, 20], [-s * 26, 120], [-s * 46, 112]]); g.fill(); g.stroke(); g.lineWidth = 34; g.beginPath(); g.arc(-s * 52, 168, 46, 0, 7); g.stroke(); g.strokeStyle = c; g.lineWidth = 24; g.stroke(); g.strokeStyle = INK; g.lineWidth = 5; g.restore(); }
  g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#e0a52b'; for (const [x, y, r] of [[-140, -150, 20], [140, -120, 26], [150, 60, 15], [-155, 30, 17]]) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .32 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
}
// Rotes Stoffbanner mit Goldrand für große Momente
export const bannerCanvas = (text, sub) => canvas(1600, 480, (g, W, H) => {
  const tail = (x, d) => { g.fillStyle = '#7d0a17'; poly(g, [[x, 130], [x + d * 190, 130], [x + d * 130, 270], [x + d * 190, 410], [x, 410]]); g.fill(); }; tail(200, -1); tail(W - 200, 1);
  const c = g.createLinearGradient(0, 60, 0, 370); c.addColorStop(0, '#ef3a47'); c.addColorStop(1, '#b20f20'); g.fillStyle = c; g.fillRect(120, 60, W - 240, 310); g.strokeStyle = '#ffd766'; g.lineWidth = 12; g.strokeRect(140, 80, W - 280, 270);
  g.shadowColor = 'rgba(40,0,5,.8)'; g.shadowOffsetY = 8; g.shadowBlur = 4; g.fillStyle = '#fff3c9'; fit(g, text.toUpperCase(), W / 2, sub ? 185 : 218, W - 340, sub ? 170 : 230, 190, { weight: 600 }); if (sub) { g.fillStyle = '#ffd766'; fit(g, sub, W / 2, 305, W - 340, 70, 56, { weight: 600 }); }
});
export const cardBack = deck => canvas(1200, 830, (g, W, H) => {
  const [a, b] = DECK_COLOR[deck]; g.fillStyle = '#fbf9f4'; g.fillRect(0, 0, W, H); const s = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 640); s.addColorStop(0, b); s.addColorStop(1, a); g.fillStyle = s; g.fillRect(56, 56, W - 112, H - 112);
  if (deck === 'chest') icon(g, 'chest', W / 2, H / 2, 2.6); else { g.font = `600 520px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 34; g.strokeText('?', W / 2, H / 2 + 20); g.fillStyle = a; g.fillText('?', W / 2, H / 2 + 20); }
});
export const pageEdge = () => canvas(256, 64, (g, W, H) => { const q = rngOf(31); for (let y = 0; y < H; y += 2) { g.fillStyle = `hsl(28 ${18 + q() * 14}% ${46 + q() * 34}%)`; g.fillRect(0, y, W, 2); } });

// ---------- Geld ----------
export const NOTES = [1, 5, 10, 20, 50, 100, 500];
const NOTE_COLOR = ['#eef0f3', '#e7c9e3', '#dfe37c', '#a5c6c4', '#aecbe2', '#d8c3a5', '#e3bf2c'];
export const noteCanvas = i => canvas(256, 540, (g, W, H) => { // hochkant, Zahl gedreht
  g.fillStyle = NOTE_COLOR[i]; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); g.rotate(-Math.PI / 2);
  g.fillStyle = 'rgba(40,44,48,.5)'; g.fillRect(-254, -112, 508, 224); g.strokeStyle = 'rgba(40,44,48,.75)'; g.lineWidth = 3; g.strokeRect(-254, -112, 508, 224); g.setLineDash([5, 4]); g.strokeStyle = NOTE_COLOR[i]; g.lineWidth = 5; g.strokeRect(-240, -98, 480, 196); g.setLineDash([]);
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2; for (let y = -90; y < 95; y += 7) { g.beginPath(); for (let x = -236; x <= 236; x += 12) g.lineTo(x, y + Math.sin(x * .05 + y * .06) * 5); g.stroke(); }
  g.fillStyle = NOTE_COLOR[i]; g.beginPath(); g.ellipse(0, 0, 112, 82, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,44,48,.8)'; g.lineWidth = 3; g.stroke();
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 112px Georgia, "Liberation Serif", serif`; g.fillText(NOTES[i], 0, 6, 190);
  for (const [x, y] of [[-178, -58], [178, -58], [-178, 58], [178, 58]]) { g.fillStyle = NOTE_COLOR[i]; g.fillRect(x - 36, y - 22, 72, 44); g.fillStyle = INK; g.font = `600 36px Georgia, "Liberation Serif", serif`; g.fillText(x * y > 0 ? NOTES[i] : 'M', x, y + 2, 66); }
  g.restore();
});

// ---------- Oberflächen ----------
export const woodCanvas = () => canvas(1024, 1024, (g, W) => { // dunkle Tischplatte
  const q = rngOf(12); g.fillStyle = '#3a1c12'; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 420; i++) { const y = q() * W, a = 20 + q() * 50; g.strokeStyle = q() < .55 ? `rgba(16,5,2,${.04 + q() * .09})` : `rgba(110,54,34,${.03 + q() * .07})`; g.lineWidth = 2 + q() * 16; for (const o of [-W, 0, W]) { g.beginPath(); g.moveTo(0, y + o); g.bezierCurveTo(W * .3, y + o + a, W * .6, y + o - a, W, y + o); g.stroke(); } }
});
export const floorCanvas = () => canvas(1024, 1024, (g, W) => { // Parkett in Orange- und Brauntönen
  const q = rngOf(8), n = 14, h = W / n; for (let r = 0; r < n; r++) { let x = -q() * 260; while (x < W) { const l = 170 + q() * 260; g.fillStyle = `hsl(${20 + q() * 12} ${48 + q() * 18}% ${28 + q() * 24}%)`; g.fillRect(x, r * h, l, h); for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(${q() < .5 ? '40,16,4' : '240,180,110'},${.05 + q() * .1})`; g.fillRect(x, r * h + q() * h, l, 1 + q() * 4); } g.fillStyle = 'rgba(25,10,3,.55)'; g.fillRect(x, r * h, 2, h); x += l; } g.fillStyle = 'rgba(25,10,3,.45)'; g.fillRect(0, r * h, W, 2); }
});
