// Zeichnet Felder, Karten und Oberflächen als Canvas-Texturen.
import * as THREE from 'three';
import { COLORS, DECKS, fxText } from './data.js';
const HEAD = '"Barlow Condensed", "Arial Narrow", sans-serif', TYPE = '"Special Elite", "Courier New", monospace';
const INK = '#14201c', MINT = '#c3dfc2';

export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h); return c;
}
export function texture(c, aniso = 8) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}
function wrap(g, text, max) {
  const lines = []; let l = '';
  for (const w of text.split(' ')) { const n = l ? `${l} ${w}` : w; if (g.measureText(n).width > max && l) { lines.push(l); l = w; } else l = n; }
  lines.push(l); return lines;
}
// Größte Schrift, die in Breite und Höhe passt
function fit(g, text, x, y, w, h, size, { font = HEAD, weight = 700, min = 18, line = 1.0, top = false } = {}) {
  let ls;
  for (; size > min; size -= 2) {
    g.font = `${weight} ${size}px ${font}`; ls = wrap(g, text, w);
    if (ls.length * size * line <= h && ls.every(l => g.measureText(l).width <= w)) break;
  }
  g.font = `${weight} ${size}px ${font}`; ls = wrap(g, text, w);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const y0 = top ? y + size * line / 2 : y - (ls.length - 1) * size * line / 2;
  ls.forEach((l, i) => g.fillText(l, x, y0 + i * size * line));
  return y0 + (ls.length - .5) * size * line;
}
const ICON = {
  station(g) { g.fillRect(-62, -34, 124, 62); g.clearRect; g.beginPath(); g.arc(-34, 42, 17, 0, 7); g.arc(34, 42, 17, 0, 7); g.fill(); g.fillRect(-80, 60, 160, 7); g.fillStyle = MINT; for (const x of [-50, -14, 22]) g.fillRect(x, -20, 28, 22); g.fillStyle = INK; g.fillRect(-20, -52, 40, 12); },
  power(g) { g.beginPath(); g.moveTo(14, -72); g.lineTo(-40, 12); g.lineTo(-4, 12); g.lineTo(-16, 72); g.lineTo(42, -16); g.lineTo(6, -16); g.closePath(); g.fillStyle = '#e0a100'; g.fill(); g.lineWidth = 6; g.stroke(); },
  water(g) { g.beginPath(); g.moveTo(0, -72); g.bezierCurveTo(60, 0, 52, 62, 0, 62); g.bezierCurveTo(-52, 62, -60, 0, 0, -72); g.fillStyle = '#2f8fc4'; g.fill(); g.lineWidth = 6; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 18, 28, 15, 0, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(0, 18, 9, 0, 7); g.fill(); },
  chest(g) { g.fillStyle = '#c9a15a'; g.fillRect(-66, -40, 132, 92); g.fillRect(-66, -56, 58, 20); g.lineWidth = 6; g.strokeRect(-66, -40, 132, 92); g.save(); g.rotate(-.18); g.strokeStyle = g.fillStyle = '#b3261c'; g.lineWidth = 5; g.strokeRect(-52, -16, 104, 38); g.font = `700 29px ${HEAD}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CLASSIFIED', 0, 4, 94); g.restore(); },
  chance(g) { g.fillStyle = '#c9561d'; g.font = `700 170px ${HEAD}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 4); },
  tax(g) { g.fillStyle = '#fffdf3'; g.fillRect(-42, -62, 84, 118); g.lineWidth = 6; g.strokeRect(-42, -62, 84, 118); g.fillStyle = INK; for (const y of [-44, -26, -8, 10]) g.fillRect(-28, y, 56, 9); g.fillStyle = '#b3261c'; g.fillRect(-28, 30, 56, 12); },
  dome(g) { g.lineWidth = 8; g.fillStyle = '#9fc7d8'; g.beginPath(); g.arc(0, 38, 64, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = '#c9561d'; g.beginPath(); g.moveTo(-58, -58); g.quadraticCurveTo(-34, -40, -26, -24); g.stroke(); g.fillStyle = '#c9561d'; g.beginPath(); g.arc(-22, -18, 11, 0, 7); g.fill(); },
};
function icon(g, name, x, y, s = 1) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = INK; ICON[name](g); g.restore(); }

export function tileCanvas(t) {
  return canvas(336, 576, (g, W, H) => {
    g.fillStyle = MINT; g.fillRect(0, 0, W, H);
    g.fillStyle = INK;
    if (t.type === 'street') {
      g.fillStyle = COLORS[t.color]; g.fillRect(0, 0, W, 132);
      g.fillStyle = INK; g.fillRect(0, 130, W, 7);
      fit(g, t.name.toUpperCase(), W / 2, 240, W - 26, 190, 68);
    } else {
      const end = fit(g, t.name.toUpperCase(), W / 2, 22, W - 24, 168, 56, { top: true });
      const ic = { station: 'station', utility: t.icon, chest: 'chest', chance: 'chance', tax: 'tax', slot: t.name === 'War Damage' ? 'dome' : 'tax' }[t.type];
      if (t.sub) fit(g, t.sub, W / 2, end + 54, W - 24, 104, 46);
      icon(g, ic, W / 2, t.sub ? 394 : 330, t.sub ? 1 : 1.35);
    }
    g.fillStyle = INK;
    const price = t.price ? `${t.price}M` : t.amount ? `ZAHLE ${t.amount}M` : '';
    if (price) fit(g, price, W / 2, H - 52, W - 30, 70, t.price ? 72 : 58);
    g.strokeStyle = INK; g.lineWidth = 8; g.strokeRect(0, 0, W, H);
  });
}
export function cornerCanvas(t) {
  return canvas(640, 640, (g, W) => {
    g.fillStyle = MINT; g.fillRect(0, 0, W, W);
    g.save(); g.translate(W / 2, W / 2); g.rotate(-Math.PI / 4);
    g.fillStyle = INK;
    if (t.type === 'go') {
      g.fillStyle = '#b3261c'; g.font = `700 270px ${HEAD}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GO', 0, -40);
      g.fillStyle = INK; fit(g, 'BEGIN THE OPERATION', 0, 108, 420, 60, 56);
      g.fillStyle = '#b3261c'; g.fillRect(-140, 160, 250, 20); g.beginPath(); g.moveTo(-190, 170); g.lineTo(-130, 135); g.lineTo(-130, 205); g.fill();
    } else if (t.type === 'jail') {
      g.fillStyle = '#e8842a'; g.fillRect(-150, -215, 300, 250);
      g.fillStyle = INK; for (let x = -130; x <= 130; x += 52) g.fillRect(x - 6, -215, 12, 250);
      g.fillStyle = '#f3ead2'; g.fillRect(-165, -128, 330, 74); g.fillStyle = INK; fit(g, 'ASSET HOLDING', 0, -90, 300, 70, 58);
      fit(g, 'JAIL · NUR ZU BESUCH', 0, 90, 460, 50, 46, { weight: 500 });
    } else if (t.type === 'parking') {
      fit(g, 'NO QUESTIONS ZONE', 0, -90, 440, 190, 96);
      g.fillStyle = '#b3261c'; g.fillRect(-150, 40, 300, 22); g.fillStyle = INK; fit(g, 'FREE PARKING', 0, 112, 420, 60, 54, { weight: 500 });
    } else {
      fit(g, 'ALREADY KNOWN BY MOSSAD', 0, -90, 430, 210, 84);
      g.lineWidth = 12; g.strokeStyle = '#b3261c'; g.beginPath(); g.ellipse(0, 78, 86, 44, 0, 0, 7); g.stroke(); g.fillStyle = '#b3261c'; g.beginPath(); g.arc(0, 78, 25, 0, 7); g.fill();
      g.fillStyle = INK; fit(g, 'GO DIRECTLY TO JAIL', 0, 172, 330, 50, 44, { weight: 500 });
    }
    g.restore(); g.strokeStyle = INK; g.lineWidth = 9; g.strokeRect(0, 0, W, W);
  });
}
export const mortgageCanvas = () => canvas(336, 576, (g, W, H) => {
  g.fillStyle = 'rgba(20,28,26,.62)'; g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2); g.rotate(-.9); g.strokeStyle = g.fillStyle = '#ff8b7d'; g.lineWidth = 9; g.strokeRect(-225, -46, 450, 92);
  g.font = `700 74px ${HEAD}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VERPFÄNDET', 0, 5);
});
export function cardFront(deck, { x: text, fx }) {
  return canvas(1000, 700, (g, W, H) => {
    g.fillStyle = '#efe6cd'; g.fillRect(0, 0, W, H);
    g.fillStyle = deck === 'chest' ? '#2c5f7c' : '#c9561d'; g.fillRect(0, 0, W, 118);
    g.fillStyle = '#fff8e6'; fit(g, DECKS[deck].name.toUpperCase(), W / 2, 62, W - 80, 90, 76);
    g.fillStyle = INK; fit(g, text, W / 2, 300, W - 130, 310, 60, { font: TYPE, weight: 400, line: 1.25 });
    const lines = fxText(fx); g.textAlign = 'left'; let s = 52; do g.font = `700 ${s -= 2}px ${HEAD}`; while (g.measureText(lines).width > 400); g.fillText(lines, 50, H - 120);
    g.fillStyle = 'rgba(20,32,28,.6)'; g.font = `500 30px ${HEAD}`; g.fillText('Nach dem Lesen aufessen.', 50, H - 62);
    g.strokeStyle = INK; g.lineWidth = 12; g.strokeRect(6, 6, W - 12, H - 12);
  });
}
export function cardBack(deck) {
  return canvas(1000, 700, (g, W, H) => {
    g.fillStyle = deck === 'chest' ? '#2c5f7c' : '#c9561d'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#fff8e6'; g.lineWidth = 14; g.strokeRect(40, 40, W - 80, H - 80);
    g.fillStyle = '#fff8e6'; fit(g, DECKS[deck].name.toUpperCase(), W / 2, H / 2, W - 200, 380, 190);
  });
}
export const stampCanvas = text => canvas(800, 230, (g, W, H) => {
  g.strokeStyle = g.fillStyle = '#c2221a'; g.lineWidth = 18; g.strokeRect(14, 14, W - 28, H - 28); g.lineWidth = 5; g.strokeRect(36, 36, W - 72, H - 72);
  fit(g, text, W / 2, H / 2 + 6, W - 110, 170, 150);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 700; i++) { g.globalAlpha = Math.random() * .7; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 5, 1 + Math.random() * 3); }
});
export const woodCanvas = () => canvas(1024, 1024, (g, W) => {
  g.fillStyle = '#6b3f26'; g.fillRect(0, 0, W, W);
  for (let p = 0; p < 6; p++) {
    const y = p * W / 6; g.fillStyle = `hsl(${20 + Math.random() * 6} 47% ${25 + Math.random() * 6}%)`; g.fillRect(0, y, W, W / 6);
    for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${Math.random() < .5 ? '30,12,4' : '190,120,75'},${.05 + Math.random() * .12})`; g.lineWidth = 1 + Math.random() * 3; const yy = y + Math.random() * W / 6; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(W * .3, yy + 12 * (Math.random() - .5), W * .6, yy + 18 * (Math.random() - .5), W, yy); g.stroke(); }
    g.fillStyle = 'rgba(15,6,2,.7)'; g.fillRect(0, y, W, 3);
  }
});
export const innerCanvas = () => canvas(1024, 1024, (g, W) => {
  g.fillStyle = '#17352f'; g.fillRect(0, 0, W, W);
  g.strokeStyle = 'rgba(150,220,190,.13)'; g.lineWidth = 2;
  for (let i = 0; i <= 16; i++) { const p = i * W / 16; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, W); g.moveTo(0, p); g.lineTo(W, p); g.stroke(); }
});
