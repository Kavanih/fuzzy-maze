// Procedurally extends a portrait PFP into an animated walk-cycle sprite sheet.
// Layout per frame (top → bottom): the original PFP, a torso shape sampled
// from the PFP's palette, and two legs that swing in alternation.
//
// The output is a CanvasTexture configured so that setting `texture.offset.x`
// to (frame / FRAMES) shows that single frame of the cycle.

import * as THREE from "three";

const FRAMES = 8;
const FW = 200; // frame width  (px)
const FH = 280; // frame height (px)
const PFP_H = 184; // PFP fills the top portion of the frame

export async function makeWalkTexture(imageUrl) {
  const img = await loadImage(imageUrl);

  const sheet = document.createElement("canvas");
  sheet.width = FW * FRAMES;
  sheet.height = FH;
  const ctx = sheet.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const palette = samplePalette(img);

  for (let f = 0; f < FRAMES; f++) {
    const dx = f * FW;
    const phase = (f / FRAMES) * Math.PI * 2;
    drawFrame(ctx, dx, phase, img, palette);
  }

  const tex = new THREE.CanvasTexture(sheet);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  // Show only one frame at a time
  tex.repeat.set(1 / FRAMES, 1);
  tex.offset.set(0, 0);

  return {
    texture: tex,
    frames: FRAMES,
    aspect: FW / FH, // width / height ratio
    setFrame(i) {
      const f = ((i % FRAMES) + FRAMES) % FRAMES;
      tex.offset.x = f / FRAMES;
    },
  };
}

// ---------- helpers ----------
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = url;
  });
}

// Pulls a body color and a darker leg/shadow color from the lower half of
// the PFP — that's typically the character's clothing/fur.
function samplePalette(img) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const cx = c.getContext("2d", { willReadFrequently: true });
  cx.drawImage(img, 0, 0, 64, 64);

  let r = 90,
    g = 95,
    b = 120,
    n = 0;
  try {
    const d = cx.getImageData(0, 44, 64, 18).data;
    let R = 0,
      G = 0,
      B = 0,
      N = 0;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a > 80) {
        R += d[i];
        G += d[i + 1];
        B += d[i + 2];
        N++;
      }
    }
    if (N) {
      r = (R / N) | 0;
      g = (G / N) | 0;
      b = (B / N) | 0;
      n = N;
    }
  } catch {
    // CORS / tainted canvas — use defaults
  }

  return {
    body: `rgb(${r},${g},${b})`,
    bodyHi: `rgb(${clamp(r + 25)},${clamp(g + 25)},${clamp(b + 25)})`,
    leg: `rgb(${(r * 0.55) | 0},${(g * 0.55) | 0},${(b * 0.65) | 0})`,
    legShade: `rgb(${(r * 0.3) | 0},${(g * 0.3) | 0},${(b * 0.4) | 0})`,
    foot: "#0a0c14",
    sampled: n > 0,
  };
}

const clamp = (v) => Math.min(255, Math.max(0, v | 0));

function drawFrame(ctx, dx, phase, img, p) {
  const cx = dx + FW / 2;

  // Walking cycle offsets — left/right legs swing 180° apart
  const lift = 14; // max vertical foot lift
  const fwd = 9; // max forward/back stride displacement
  const offA = Math.sin(phase);
  const offB = Math.sin(phase + Math.PI);

  // ----- torso (drawn first, behind PFP) -----
  const torsoTop = PFP_H - 18;
  const torsoH = 60;
  ctx.save();
  // soft shadow under torso
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  roundRect(ctx, cx - 56, torsoTop + 6, 112, torsoH, 18);
  ctx.fill();
  // torso
  const torsoGrad = ctx.createLinearGradient(0, torsoTop, 0, torsoTop + torsoH);
  torsoGrad.addColorStop(0, p.bodyHi);
  torsoGrad.addColorStop(1, p.body);
  ctx.fillStyle = torsoGrad;
  roundRect(ctx, cx - 52, torsoTop, 104, torsoH, [22, 22, 14, 14]);
  ctx.fill();
  ctx.restore();

  // ----- legs -----
  const legTop = torsoTop + torsoH - 6;
  const legW = 26;
  const baseLen = 58;

  drawLeg(ctx, cx - 22, legTop, legW, baseLen, offA, lift, fwd, p);
  drawLeg(ctx, cx + 22 - legW, legTop, legW, baseLen, offB, lift, fwd, p);

  // ----- PFP on top (slightly inset) -----
  const pfpW = FW * 0.86;
  const pfpX = cx - pfpW / 2;
  ctx.drawImage(img, pfpX, 0, pfpW, PFP_H);

  // subtle ground shadow under feet
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(cx, FH - 6, 56, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLeg(ctx, x, top, w, len, off, liftAmt, fwdAmt, p) {
  // off ∈ [-1, 1]: positive → leg going forward (foot lifted, shorter)
  const lift = Math.max(0, off) * liftAmt;
  const fwdShift = off * fwdAmt;
  const drawLen = len - lift;

  ctx.save();
  // leg shaft with vertical gradient for shape
  const grad = ctx.createLinearGradient(x, top, x + w, top);
  grad.addColorStop(0, p.legShade);
  grad.addColorStop(0.5, p.leg);
  grad.addColorStop(1, p.legShade);
  ctx.fillStyle = grad;
  roundRect(ctx, x + fwdShift, top, w, drawLen, w * 0.45);
  ctx.fill();

  // foot
  ctx.fillStyle = p.foot;
  ctx.beginPath();
  ctx.ellipse(
    x + w / 2 + fwdShift,
    top + drawLen,
    w * 0.7,
    w * 0.4,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  // fallback for older canvas APIs
  const rs = Array.isArray(r) ? r : [r, r, r, r];
  const [tl, tr, br, bl] = rs;
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
}
