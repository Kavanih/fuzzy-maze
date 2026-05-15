import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import * as CANNON from "cannon-es";
import { generateRandomMaze, leftMaze } from "./mazeArray";
import gsap from "gsap";
import { makeWalkTexture } from "./walkSheet.js";

let hasStarted = false;

export function startGame(fuzzy) {
  if (hasStarted) return;
  hasStarted = true;

  const sizes = { width: window.innerWidth, height: window.innerHeight };

  // SCENE
  const scene = new THREE.Scene();

  // WORLD
  const world = new CANNON.World();
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.gravity.set(0, -9.82, 0);

  // PHYSICS MATERIALS
  const defaultMaterial = new CANNON.Material("default");
  const floorPhysicsMaterial = new CANNON.Material("floor");
  const contactMaterial = new CANNON.ContactMaterial(
    defaultMaterial,
    defaultMaterial,
    {
      friction: 0.9,
      restitution: 0.1,
    },
  );
  const floorContactMaterial = new CANNON.ContactMaterial(
    defaultMaterial,
    floorPhysicsMaterial,
    {
      friction: 0.5,
      restitution: 0,
    },
  );
  world.addContactMaterial(floorContactMaterial);
  world.defaultContactMaterial = contactMaterial;

  // CAMERA
  const camera = new THREE.PerspectiveCamera(
    75,
    sizes.width / sizes.height,
    0.001,
    300,
  );
  camera.position.set(0, 15, 0);
  // Stable up-axis for top-down billboards (default (0,1,0) is parallel
  // to the look direction and makes Sprites flicker/collapse).
  camera.up.set(0, 0, -1);

  scene.add(camera);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(sizes.width, sizes.height);
  document.body.appendChild(renderer.domElement);

  // CONTROL
  const control = new OrbitControls(camera, renderer.domElement);

  // LIGHTS
  const pointLight = new THREE.PointLight("#cacaca", 2.2);
  scene.add(pointLight);

  // MAZE CODES

  // SIZES FOR MAZE
  const boxSize = 0.9;
  const wallHeight = 1;

  // TEXTURES
  const textureLoader = new THREE.TextureLoader();
  // WALL
  const wallPrimary = textureLoader.load("/textures/brick.png");

  // BALL TEXTURE — use the selected fuzzy's image as the 3D sphere texture
  const ballTexture = textureLoader.load(fuzzy.file);
  ballTexture.colorSpace = THREE.SRGBColorSpace;

  // FLOOR TEXTEURE
  const floorTexture = textureLoader.load("/textures/concrete.png");
  floorTexture.wrapS = THREE.MirroredRepeatWrapping;
  floorTexture.wrapT = THREE.MirroredRepeatWrapping;
  floorTexture.repeat.x = 10;
  floorTexture.repeat.y = 10;

  // FLOOR
  const floorGeometry = new THREE.PlaneGeometry(25, 21);
  const floorMaterial = new THREE.MeshStandardMaterial({
    map: floorTexture,
  });
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(
    (leftMaze[0].length / 2) * boxSize,
    -wallHeight / 2 - 0.1,
    (leftMaze.length / 2) * boxSize,
  );
  scene.add(floor);

  // FLOOR PHYSICS
  const floorShape = new CANNON.Plane();
  const floorBody = new CANNON.Body({
    mass: 0,
    shape: floorShape,
    material: floorPhysicsMaterial,
  });
  floorBody.position.y = -wallHeight / 2;
  floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(floorBody);

  // CHARACTER — billboard sprite that walks (no rolling)
  // Starts as the plain PFP, then upgrades to a procedural walk-cycle sheet
  // (head + torso + animated legs) once it finishes generating.
  const characterRadius = 0.32;
  const characterWidth = 0.55;
  let characterHeight = 0.55;

  const characterMaterial = new THREE.SpriteMaterial({
    map: ballTexture,
    transparent: true,
    depthWrite: false,
    depthTest: false, // always draw above the maze walls
  });
  const character = new THREE.Sprite(characterMaterial);
  character.scale.set(characterWidth, characterHeight, 1);
  character.center.set(0.5, 0.5);
  character.renderOrder = 999;
  scene.add(character);

  // Async: build the walk sheet from the chosen PFP and swap it in.
  let walk = null;
  makeWalkTexture(fuzzy.file)
    .then((w) => {
      walk = w;
      characterHeight = characterWidth / w.aspect; // keep proper proportions
      // Anchor the sprite at its feet so the character "stands" on the floor
      character.center.set(0.5, 0);
      characterMaterial.map = w.texture;
      characterMaterial.needsUpdate = true;
      character.scale.set(characterWidth, characterHeight, 1);
    })
    .catch((err) => console.warn("walk sheet failed:", err));

  // Physics body — sphere sized to the visible character footprint, rotation locked
  const ballShape = new CANNON.Sphere(characterRadius);
  const ballBody = new CANNON.Body({
    mass: 1,
    shape: ballShape,
    position: new CANNON.Vec3(1, 0, 11.5),
    material: defaultMaterial,
    linearDamping: 0,
    angularDamping: 1,
    fixedRotation: true,
  });
  ballBody.updateMassProperties();

  world.addBody(ballBody);

  // LEFT RIGHT MAZE FOR WALLS
  const mazeGroup = new THREE.Group();
  scene.add(mazeGroup);

  const boxGeometry = new THREE.BoxGeometry(boxSize, wallHeight, boxSize);
  const boxMaterial = new THREE.MeshStandardMaterial({
    map: wallPrimary,
  });

  const bricks = [];

  const createBox = (idx, index) => {
    const boxMesh = new THREE.Mesh(boxGeometry, boxMaterial);
    boxMesh.position.x = boxSize * index;
    boxMesh.position.z = boxSize * idx;

    const blockShape = new CANNON.Box(
      new CANNON.Vec3(boxSize / 2, wallHeight / 2, boxSize / 2),
    );

    const blockBody = new CANNON.Body({
      mass: 0,
      shape: blockShape,
      material: defaultMaterial,
      linearDamping: 0.25,
      angularDamping: 0.9,
    });

    world.addBody(blockBody);
    blockBody.position.copy(boxMesh.position);

    mazeGroup.add(boxMesh);
    bricks.push({ body: blockBody, mesh: boxMesh });
  };

  const generateScene = (array) => {
    array.forEach((row, idx) => {
      row.forEach((column, index) => {
        if (column === 1) {
          createBox(idx, index);
        }
      });
    });
  };
  generateScene(generateRandomMaze());

  const keys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
  };

  const highestSpeed = 22;
  const lowestSpeed = -22;
  const addedSpeed = 3.5;

  function updateMovement() {
    if (keys.forward && ballBody.velocity.z > lowestSpeed) {
      ballBody.velocity.z -= addedSpeed;
    }
    if (keys.backward && ballBody.velocity.z < highestSpeed) {
      ballBody.velocity.z += addedSpeed;
    }

    if (keys.left && ballBody.velocity.x > lowestSpeed) {
      ballBody.velocity.x -= addedSpeed;
    }

    if (keys.right && ballBody.velocity.x < highestSpeed) {
      ballBody.velocity.x += addedSpeed;
    }

    if (!keys.forward && (ballBody.velocity.z < 0) & !keys.backward) {
      const difference = ballBody.velocity.z;

      if (difference > -0.2) {
        ballBody.velocity.z = 0;
      } else {
        ballBody.velocity.z += addedSpeed;
      }
    }

    if (!keys.backward && (ballBody.velocity.z > 0) & !keys.forward) {
      ballBody.velocity.z -= addedSpeed;
    }

    if (!keys.left && (ballBody.velocity.x < 0) & !keys.right) {
      const difference = ballBody.velocity.x;

      if (difference > -0.5) {
        ballBody.velocity.x = 0;
      } else {
        ballBody.velocity.x += addedSpeed * 2;
      }
    }

    if (!keys.right && (ballBody.velocity.x > 0) & !keys.left) {
      ballBody.velocity.x -= addedSpeed;
    }
  }

  window.addEventListener("keydown", (e) => {
    if (e.code === "ArrowUp") keys.forward = true;
    if (e.code === "ArrowDown") keys.backward = true;
    if (e.code === "ArrowLeft") keys.left = true;
    if (e.code === "ArrowRight") keys.right = true;
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowUp") keys.forward = false;
    if (e.code === "ArrowDown") keys.backward = false;
    if (e.code === "ArrowLeft") keys.left = false;
    if (e.code === "ArrowRight") keys.right = false;
  });

  const clock = new THREE.Clock();
  let oldElapsedTime = 0;

  let previousBallPosition = ballBody.position.clone();
  let walkPhase = 0;

  let level = 1;

  const init = () => {
    gsap.to(pointLight, { intensity: 0.8, duration: 1 });

    level++;
    document.querySelector(".level-indicator").textContent = `Level ${level}`;
    for (const brick of bricks) {
      brick.mesh.geometry.dispose();
      brick.mesh.material.dispose();

      mazeGroup.remove(brick.mesh);

      world.removeBody(brick.body);
    }

    const newMaze = generateRandomMaze();

    generateScene(newMaze);
    ballBody.position.set(1, 0, 11.5);
  };

  const tick = () => {
    const elapsedTime = clock.getElapsedTime();
    const deltaTime = elapsedTime - oldElapsedTime;
    oldElapsedTime = elapsedTime;

    updateMovement();
    // Update physics — more substeps so fast motion can't tunnel through walls
    world.step(1 / 120, deltaTime, 10);

    if (ballBody.position.x > 13 || ballBody.position.z < 0) {
      pointLight.intensity = 0;
      init();
    }

    // --- Walking animation ---
    const speed = Math.hypot(ballBody.velocity.x, ballBody.velocity.z);
    const isWalking = speed > 0.4;
    if (isWalking) walkPhase += deltaTime * (6 + speed * 0.9);

    // Cycle through the procedural walk-sheet frames
    if (walk) {
      const frame = Math.floor((walkPhase / (Math.PI * 2)) * walk.frames);
      walk.setFrame(frame);
    }

    // Tiny vertical bounce when walking + idle micro-sway
    const bob = isWalking ? Math.abs(Math.sin(walkPhase)) * 0.04 : 0;
    const idleSway = walk ? 0 : isWalking ? Math.sin(walkPhase) * 0.1 : 0; // fallback wobble before walk sheet loads

    // Lift the sprite above the wall tops so it never appears to clip into them.
    // (Combined with depthTest: false on the material, the character is always
    // drawn cleanly on top of the maze geometry.)
    const spriteY = wallHeight / 2 + 0.2 + bob;

    character.position.set(ballBody.position.x, spriteY, ballBody.position.z);
    character.material.rotation = idleSway;

    previousBallPosition.copy(ballBody.position);

    // --- Top-down camera (original orientation) ---
    camera.position.set(
      ballBody.position.x,
      ballBody.position.y + 5,
      ballBody.position.z,
    );
    pointLight.position.set(
      ballBody.position.x,
      ballBody.position.y + 1,
      ballBody.position.z,
    );
    camera.lookAt(ballBody.position.x, 0, ballBody.position.z);

    renderer.render(scene, camera);
    control.update();

    window.requestAnimationFrame(tick);
  };

  tick();

  // Update on-screen instruction with chosen fuzzy name
  const instructionEl = document.querySelector(".instruction");
  if (instructionEl) {
    instructionEl.textContent = `Playing as ${fuzzy.name} — use arrow keys to escape`;
  }

  window.addEventListener("resize", () => {
    sizes.width = window.innerWidth;
    sizes.height = window.innerHeight;
    camera.aspect = sizes.width / sizes.height;
    camera.updateProjectionMatrix();
    renderer.setSize(sizes.width, sizes.height);
  });
}
