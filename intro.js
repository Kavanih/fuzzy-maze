import * as THREE from "three";
import { startGame } from "./maze.js";

// Fuzzies metadata — order matches the grid
export const FUZZIES = [
  {
    key: "blue",
    name: "BLUE",
    role: "The Strategist",
    file: "/fuzzies/BLUE.png",
  },
  {
    key: "forge",
    name: "FORGE_589",
    role: "The Forger",
    file: "/fuzzies/FORGE_589.png",
  },
  {
    key: "hail",
    name: "HailTHeFury",
    role: "The Fury",
    file: "/fuzzies/HailTHeFury.png",
  },
  {
    key: "java",
    name: "javaonchain",
    role: "The Caffeinated",
    file: "/fuzzies/javaonchain.png",
  },
];

const STORAGE_KEY = "fuzzy-maze:selected";

const introEl = document.getElementById("intro");
const messageStage = introEl.querySelector('[data-stage="message"]');
const selectStage = introEl.querySelector('[data-stage="select"]');
const typedEl = introEl.querySelector(".intro__typed");
const caretEl = introEl.querySelector(".intro__caret");
const ctaBtn = introEl.querySelector(".intro__cta");
const gridEl = introEl.querySelector(".fuzzy-grid");

const INTRO_MESSAGE =
  "hello big beardda, 4 fuzzy beards are stucked in a maze, help them escape";

// --- Typewriter -----------------------------------------------------------
async function typeOut(text, el, speed = 38) {
  el.textContent = "";
  for (let i = 0; i < text.length; i++) {
    el.textContent += text[i];
    // slightly variable delay for human feel
    const jitter = text[i] === " " ? 0 : Math.random() * 30;
    await wait(speed + jitter);
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// --- 3D Fuzzy Preview -----------------------------------------------------
// Each preview is a small THREE.js scene showing the PFP as a 3D card
// (thin beveled box with the image on the front + back) gently tilting
// in space — keeps the picture fully recognizable while feeling 3D.
function makeFuzzyPreview(card, fuzzy) {
  const canvas = card.querySelector("canvas");
  const size = canvas.clientWidth || 180;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(size, size, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.set(0, 0, 3.6);

  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(2, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9eaaff, 0.7);
  rim.position.set(-3, -1, -2);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xf0abfc, 0.4);
  fill.position.set(0, -3, 2);
  scene.add(fill);

  const texture = new THREE.TextureLoader().load(fuzzy.file, () => {
    texture.needsUpdate = true;
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  // Thin card-style box: PFP on front+back faces, glossy rim on the sides
  const faceMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.45,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f4a,
    roughness: 0.3,
    metalness: 0.7,
    emissive: 0x1a1f3a,
    emissiveIntensity: 0.4,
  });
  // BoxGeometry material order: +x, -x, +y, -y, +z (front), -z (back)
  const geom = new THREE.BoxGeometry(1.6, 1.6, 0.16);
  const cardMesh = new THREE.Mesh(geom, [
    rimMat,
    rimMat,
    rimMat,
    rimMat,
    faceMat,
    faceMat,
  ]);
  scene.add(cardMesh);

  const start = performance.now();
  let raf;
  const tick = () => {
    const t = (performance.now() - start) * 0.001;
    // Gentle 3D wobble — keeps the front of the PFP mostly facing camera
    cardMesh.rotation.y = Math.sin(t * 0.9) * 0.55;
    cardMesh.rotation.x = Math.sin(t * 0.6) * 0.18;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  };
  tick();

  return () => {
    cancelAnimationFrame(raf);
    renderer.dispose();
    geom.dispose();
    faceMat.dispose();
    rimMat.dispose();
    texture.dispose();
  };
}

// --- Selection grid -------------------------------------------------------
function buildGrid() {
  const saved = localStorage.getItem(STORAGE_KEY);
  const disposers = [];

  FUZZIES.forEach((fuzzy) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "fuzzy-card";
    if (saved === fuzzy.key) card.classList.add("is-saved");
    card.innerHTML = `
      <div class="fuzzy-card__preview"><canvas></canvas></div>
      <div class="fuzzy-card__meta">
        <div class="fuzzy-card__name">${fuzzy.name}</div>
        <div class="fuzzy-card__role">${fuzzy.role}</div>
      </div>
      ${saved === fuzzy.key ? '<div class="fuzzy-card__badge">Last</div>' : ""}
    `;
    card.addEventListener("click", () => {
      localStorage.setItem(STORAGE_KEY, fuzzy.key);
      disposers.forEach((d) => d());
      closeIntro();
      startGame(fuzzy);
    });
    gridEl.appendChild(card);
    disposers.push(makeFuzzyPreview(card, fuzzy));
  });
}

function closeIntro() {
  introEl.classList.add("intro--leaving");
  setTimeout(() => {
    introEl.remove();
    document.querySelector(".level-indicator").hidden = false;
    document.querySelector(".instruction").hidden = false;
  }, 600);
}

// --- Flow -----------------------------------------------------------------
async function run() {
  await wait(400);
  await typeOut(INTRO_MESSAGE, typedEl);
  await wait(300);
  caretEl.classList.add("intro__caret--blink");

  ctaBtn.hidden = false;
  // tiny entrance
  requestAnimationFrame(() => ctaBtn.classList.add("is-in"));

  ctaBtn.addEventListener(
    "click",
    () => {
      messageStage.hidden = true;
      selectStage.hidden = false;
      requestAnimationFrame(() => selectStage.classList.add("is-in"));
      buildGrid();
    },
    { once: true },
  );
}

run();
