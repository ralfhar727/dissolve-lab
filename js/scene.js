import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const CAMERAS = {
  intro: { pos: [1.55, 1.22, 2.05], target: [0.02, 0.4, 0], fov: 38 },
  shelf: { pos: [0, 2.05, 2.85], target: [0, 0.05, 0.2], fov: 52 },
  bench: { pos: [0.15, 1.72, 2.55], target: [0, 0.32, -0.05], fov: 42 },
};

export function createWorld(container, canvas, onPick) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#d5e0da");
  scene.fog = new THREE.Fog("#d5e0da", 7.5, 14);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.08, 40);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 1.05;
  controls.maxDistance = 7;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI / 2 - 0.06;
  controls.target.set(0, 0.4, 0);

  const hemi = new THREE.HemisphereLight(0xfff7ee, 0x7f948c, 0.95);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff3e4, 1.25);
  key.position.set(-2.4, 4.6, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.4;
  key.shadow.camera.far = 12;
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xd7e7f2, 0.38);
  fill.position.set(3.2, 2.2, -1.6);
  scene.add(fill);

  buildRoom(scene);

  const glass = glassMaterial();
  const sugarMaterial = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.62, metalness: 0 });
  const nodes = {};
  const pickRoots = [];

  const beaker = buildBeaker(glass, sugarMaterial);
  nodes.beaker = beaker.group;
  scene.add(beaker.group);
  pickRoots.push(beaker.group);

  nodes.cylinder = buildCylinder(glass);
  nodes.thermometer = buildThermometer();
  nodes.stopwatch = buildStopwatch();
  nodes.rod = buildRod(glass);
  nodes.balance = buildBalance();
  nodes.spatula = buildSpatula();
  nodes.goggles = buildGoggles();
  nodes.funnel = buildFunnel(glass);
  nodes.filter = buildFilter();
  nodes.evaporating = buildDish();
  nodes.bunsen = buildBunsen();
  nodes.microscope = buildMicroscope();

  const sugars = {
    cube: buildSugarSample("sugar-cube", "方糖", "cube", sugarMaterial),
    granule: buildSugarSample("sugar-granule", "砂糖", "granule", sugarMaterial),
    powder: buildSugarSample("sugar-powder", "糖粉", "powder", sugarMaterial),
  };
  const sugarGroup = new THREE.Group();
  sugarGroup.userData.pick = "sugar";
  sugarGroup.add(sugars.cube, sugars.granule, sugars.powder);
  nodes.sugar = sugarGroup;

  const flasks = {};
  const waterGroup = new THREE.Group();
  waterGroup.userData.pick = "water";
  for (const temp of [10, 25, 45, 60]) {
    flasks[temp] = buildFlask(temp, glass);
    waterGroup.add(flasks[temp]);
  }
  nodes.water = waterGroup;

  for (const node of Object.values(nodes)) {
    if (node !== beaker.group) {
      scene.add(node);
      pickRoots.push(node);
    }
  }
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const material = obj.material;
    const seeThrough = material && material.transparent && material.opacity < 0.92;
    if (!seeThrough && obj.geometry && obj.geometry.type !== "PlaneGeometry") obj.castShadow = true;
  });

  const hoverRing = makeRing(0xb84324);
  const selectedRings = Array.from({ length: 16 }, () => makeRing(0x1f6a62));
  scene.add(hoverRing, ...selectedRings);

  const view = {
    mode: "intro",
    factor: "temp",
    temp: 45,
    particle: "granule",
    stir: "slow",
    poured: true,
    sugar: true,
    progress: 0,
    running: true,
    massText: "5.0 g",
    clock: 0,
    shelfSelected: [],
  };

  let layoutKey = "";
  let mode = "";
  let active = true;
  let alive = true;
  let hoverId = null;
  const clock = new THREE.Clock();
  const dummy = new THREE.Object3D();
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  let drag = null;

  function resize() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => resize()) : null;
  observer?.observe(container);

  canvas.addEventListener("pointerdown", (event) => {
    drag = { x: event.clientX, y: event.clientY, moved: false };
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drag) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (dx * dx + dy * dy > 16) drag.moved = true;
    }
    const id = pick(event);
    hoverId = id;
    canvas.style.cursor = id ? "pointer" : "grab";
  });
  canvas.addEventListener("pointerup", (event) => {
    if (drag && !drag.moved) {
      const id = pick(event);
      if (id) onPick(id);
    }
    drag = null;
  });
  canvas.addEventListener("pointerleave", () => {
    hoverId = null;
    canvas.style.cursor = "grab";
  });

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickRoots, true);
    for (const hit of hits) {
      if (!chainVisible(hit.object)) continue;
      const id = findPick(hit.object);
      if (id) return id;
    }
    return null;
  }

  function frame() {
    if (!alive) return;
    requestAnimationFrame(frame);
    if (!active) return;
    const dt = Math.min(0.05, clock.getDelta());
    update(dt);
    controls.update();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  function sync(partial) {
    Object.assign(view, partial);
  }

  function update(dt) {
    if (view.mode === "intro") {
      const cycle = 10;
      const u = (clock.elapsedTime % cycle) / cycle;
      view.poured = true;
      view.sugar = u < 0.92;
      view.progress = u < 0.75 ? u / 0.75 : 1;
      view.temp = 45;
      view.particle = "granule";
      view.stir = "slow";
      view.running = true;
      view.clock = view.progress * 32;
      view.factor = "temp";
    }

    const key = `${view.mode}|${view.factor}`;
    if (key !== layoutKey) {
      layoutKey = key;
      layout();
    }
    if (view.mode !== mode) {
      mode = view.mode;
      const preset = CAMERAS[mode] || CAMERAS.bench;
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      camera.position.set(...preset.pos);
      controls.target.set(...preset.target);
      controls.autoRotate = mode === "intro";
      controls.autoRotateSpeed = 0.4;
      controls.update();
    }

    const showWater = view.mode !== "shelf" && view.poured;
    const temp = view.temp ?? 25;
    beaker.water.visible = showWater;
    beaker.surface.visible = showWater;
    const targetLevel = showWater ? 0.58 : 0;
    beaker.level += (targetLevel - beaker.level) * Math.min(1, dt * 3.2);
    beaker.water.scale.y = Math.max(beaker.level, 0.001);
    beaker.surface.position.y = 0.045 + beaker.level;
    beaker.waterMat.color.copy(waterColor(temp));
    beaker.waterMat.opacity = showWater ? 0.72 : 0;
    ripple(beaker.surface, clock.elapsedTime, view.stir, view.running || view.mode === "intro");

    const showSugar = view.mode !== "shelf" && view.sugar && view.particle;
    updateSugar(beaker, dummy, showSugar ? view.particle : null, showSugar ? view.progress : 1, clock.elapsedTime, view.stir);

    const hot = showWater && temp >= 45;
    beaker.steam.visible = hot;
    if (hot) updateSteam(beaker.steam, 0.62);

    updateThermometer(nodes.thermometer, showWater ? temp : 18);
    drawWatch(nodes.stopwatch.userData, view.clock || 0);
    drawLcd(nodes.balance.userData, view.massText || "0.0");

    const spinning = view.mode !== "shelf" && view.stir && view.stir !== "none" && (view.running || view.mode === "intro" || view.poured);
    if (spinning) {
      const speed = view.stir === "fast" ? 5.4 : 2.15;
      nodes.rod.userData.angle += dt * speed;
    } else if (view.mode !== "shelf") {
      const rest = 0.7;
      nodes.rod.userData.angle += (rest - nodes.rod.userData.angle) * Math.min(1, dt * 3);
    }
    if (view.mode !== "shelf") {
      const beakerPos = nodes.beaker.position;
      const angle = nodes.rod.userData.angle;
      const radius = spinning ? 0.12 : 0.2;
      nodes.rod.position.set(
        beakerPos.x + Math.cos(angle) * radius,
        spinning ? 0.02 : 0,
        beakerPos.z + Math.sin(angle) * radius * 0.72,
      );
      nodes.rod.rotation.z = spinning ? 0.18 : 0.55;
      nodes.rod.rotation.y = -angle;
    }

    for (const tempKey of [10, 25, 45, 60]) {
      const flask = flasks[tempKey];
      const selected = view.mode === "bench" && view.factor === "temp" && view.temp === tempKey;
      const scale = selected ? 1.08 : 1;
      flask.scale.x += (scale - flask.scale.x) * 0.15;
      flask.scale.y = flask.scale.x;
      flask.scale.z = flask.scale.x;
      flask.userData.steam.visible = tempKey >= 60;
      if (tempKey >= 60) updateSteam(flask.userData.steam, 0.78);
    }

    for (const kind of ["cube", "granule", "powder"]) {
      const dish = sugars[kind];
      const selected = view.mode === "bench" && view.factor === "particle" && view.particle === kind;
      const scale = selected ? 1.08 : 1;
      dish.scale.x += (scale - dish.scale.x) * 0.15;
      dish.scale.y = dish.scale.x;
      dish.scale.z = dish.scale.x;
    }

    updateRings();
  }

  function layout() {
    for (const node of Object.values(nodes)) node.visible = false;
    hoverRing.visible = false;
    if (view.mode === "shelf") layoutShelf();
    else if (view.mode === "intro") layoutIntro();
    else layoutBench();
  }

  function layoutIntro() {
    place(nodes.beaker, 0, 0, 0, 1);
    place(nodes.thermometer, 0.36, 0, 0.02, 1);
    place(nodes.stopwatch, 0.78, 0, 0.38, 1);
    place(nodes.rod, 0.2, 0, 0.05, 1);
    nodes.beaker.visible = true;
    nodes.thermometer.visible = true;
    nodes.stopwatch.visible = true;
    nodes.rod.visible = true;
  }

  function layoutShelf() {
    const back = [
      ["beaker", 0.5],
      ["cylinder", 0.55],
      ["thermometer", 0.55],
      ["stopwatch", 0.58],
      ["rod", 0.55],
      ["balance", 0.58],
      ["spatula", 0.62],
      ["goggles", 0.62],
    ];
    const front = [
      ["sugar", 0.78],
      ["water", 0.58],
      ["funnel", 0.7],
      ["filter", 0.7],
      ["evaporating", 0.7],
      ["bunsen", 0.7],
      ["microscope", 0.62],
    ];
    lineUp(back, -0.15, 3.15);
    lineUp(front, 0.72, 2.7);
    sugars.cube.position.set(-0.32, 0, 0);
    sugars.granule.position.set(0, 0, 0.04);
    sugars.powder.position.set(0.32, 0, 0);
    sugars.cube.visible = true;
    sugars.granule.visible = true;
    sugars.powder.visible = true;
    nodes.rod.rotation.set(0, 0, 0);
    const slots = [-0.42, -0.14, 0.14, 0.42];
    [10, 25, 45, 60].forEach((temp, index) => {
      flasks[temp].visible = true;
      flasks[temp].position.set(slots[index], 0, 0);
    });
  }

  function layoutBench() {
    place(nodes.beaker, 0, 0, 0.38, 0.86);
    place(nodes.cylinder, 1.15, 0, -0.15, 0.85);
    place(nodes.thermometer, 0.28, 0, 0.38, 0.9);
    place(nodes.stopwatch, 1.05, 0, 0.72, 0.85);
    place(nodes.balance, -1.2, 0, 0.35, 0.9);
    place(nodes.spatula, -0.72, 0, 0.72, 1);
    place(nodes.goggles, -1.25, 0, 0.78, 1);
    place(nodes.rod, 0.16, 0, 0.38, 0.9);
    for (const id of ["beaker", "cylinder", "thermometer", "stopwatch", "balance", "spatula", "goggles", "rod"]) {
      nodes[id].visible = true;
    }

    nodes.sugar.visible = true;
    nodes.water.visible = true;
    if (view.factor === "particle") {
      nodes.sugar.position.set(0, 0, -0.62);
      nodes.sugar.scale.setScalar(1);
      sugars.cube.position.set(-0.52, 0, 0);
      sugars.granule.position.set(0, 0, 0);
      sugars.powder.position.set(0.52, 0, 0);
      sugars.cube.visible = true;
      sugars.granule.visible = true;
      sugars.powder.visible = true;
      showSingleFlask(25, -0.95, -0.48);
    } else if (view.factor === "stir") {
      showSingleSugar("granule", -0.48, 0.46);
      showSingleFlask(25, -0.78, -0.5);
    } else {
      showSingleSugar("granule", -1.15, 0.62);
      nodes.water.position.set(0, 0, -0.78);
      nodes.water.scale.setScalar(0.92);
      const slots = [-1.2, -0.4, 0.4, 1.2];
      [10, 25, 45, 60].forEach((temp, index) => {
        flasks[temp].visible = true;
        flasks[temp].position.set(slots[index], 0, 0);
      });
    }
  }

  function showSingleFlask(temp, x, z) {
    nodes.water.position.set(x, 0, z);
    nodes.water.scale.setScalar(1);
    for (const key of [10, 25, 45, 60]) {
      flasks[key].visible = key === temp;
      flasks[key].position.set(0, 0, 0);
    }
  }

  function showSingleSugar(kind, x, z) {
    nodes.sugar.position.set(x, 0, z);
    nodes.sugar.scale.setScalar(1);
    for (const key of ["cube", "granule", "powder"]) {
      sugars[key].visible = key === kind;
      sugars[key].position.set(0, 0, 0);
    }
  }

  function lineUp(items, z, span = 3.2) {
    items.forEach(([id, scale], index) => {
      const x = -span / 2 + (span * index) / Math.max(1, items.length - 1);
      place(nodes[id], x, 0, z, scale);
      nodes[id].visible = true;
    });
  }

  function updateRings() {
    hoverRing.visible = false;
    for (const ring of selectedRings) ring.visible = false;
    if (view.mode === "shelf") {
      const selected = new Set(view.shelfSelected || []);
      let slot = 0;
      for (const [id, node] of Object.entries(nodes)) {
        if (!node.visible || !selected.has(id)) continue;
        const ring = selectedRings[slot++];
        if (!ring) break;
        const pos = new THREE.Vector3();
        node.getWorldPosition(pos);
        ring.visible = true;
        ring.position.set(pos.x, 0.015, pos.z);
      }
    }
    if (!hoverId) return;
    const node = nodeForPick(hoverId);
    if (!node || !chainVisible(node)) return;
    const pos = new THREE.Vector3();
    node.getWorldPosition(pos);
    hoverRing.visible = true;
    hoverRing.position.set(pos.x, 0.02, pos.z);
  }

  function nodeForPick(id) {
    if (id.startsWith("flask-")) return flasks[Number(id.slice(6))];
    if (id.startsWith("sugar-")) return sugars[id.slice(6)];
    if (nodes[id]) return nodes[id];
    return null;
  }

  resize();

  return {
    sync,
    resize,
    setActive(next) {
      active = next;
      if (next) clock.getDelta();
    },
    dispose() {
      alive = false;
      observer?.disconnect();
      controls.dispose();
      renderer.dispose();
    },
  };
}

function buildRoom(scene) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshStandardMaterial({ color: 0xcfc6b6, roughness: 1 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.72;
  floor.receiveShadow = true;
  scene.add(floor);

  const benchMat = new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0xffffff, roughness: 0.78 });
  const bench = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.14, 2.35), benchMat);
  bench.position.y = -0.07;
  bench.receiveShadow = true;
  bench.castShadow = true;
  scene.add(bench);

  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 0.04, 2.35),
    new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 0.6 }),
  );
  edge.position.y = -0.12;
  scene.add(edge);

  const legGeo = new THREE.BoxGeometry(0.09, 0.58, 0.09);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3f3328, roughness: 0.7 });
  for (const x of [-2.65, 2.65]) {
    for (const z of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(x, -0.43, z);
      leg.castShadow = true;
      scene.add(leg);
    }
  }

  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 3.1),
    new THREE.MeshStandardMaterial({ color: 0xe7eee9, roughness: 1 }),
  );
  wall.position.set(0, 0.85, -1.45);
  scene.add(wall);

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.05, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.45 }),
  );
  frame.position.set(-1.7, 1.25, -1.42);
  scene.add(frame);
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 0.85),
    new THREE.MeshBasicMaterial({ color: 0xd7ebe4 }),
  );
  pane.position.set(-1.7, 1.25, -1.39);
  scene.add(pane);

  const poster = makePoster();
  poster.position.set(1.55, 1.15, -1.42);
  scene.add(poster);
}

function buildBeaker(glass, sugarMaterial) {
  const group = new THREE.Group();
  group.userData.pick = "beaker";
  const profile = [
    [0.3, 0],
    [0.4, 0.035],
    [0.43, 0.08],
    [0.45, 0.96],
    [0.52, 1.0],
    [0.52, 1.055],
    [0.4, 1.02],
    [0.4, 0.08],
    [0.34, 0.045],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), glass);
  glassMesh.renderOrder = 3;
  group.add(glassMesh);

  const waterGeo = new THREE.CylinderGeometry(0.37, 0.34, 1, 40);
  waterGeo.translate(0, 0.5, 0);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0xb7dbe3,
    transparent: true,
    opacity: 0.72,
    roughness: 0.18,
    metalness: 0.02,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = 0.045;
  water.renderOrder = 1;
  group.add(water);

  const surface = new THREE.Mesh(
    new THREE.CircleGeometry(0.36, 40),
    new THREE.MeshStandardMaterial({ color: 0xd5eef3, roughness: 0.12, metalness: 0.02, transparent: true, opacity: 0.4 }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.62;
  surface.renderOrder = 2;
  group.add(surface);

  const cubeGeo = new THREE.BoxGeometry(1, 1, 1);
  const grainGeo = new THREE.DodecahedronGeometry(0.5, 0);
  const powderGeo = new THREE.SphereGeometry(0.5, 8, 6);
  const cubes = new THREE.InstancedMesh(cubeGeo, sugarMaterial, 8);
  const grains = new THREE.InstancedMesh(grainGeo, sugarMaterial, 36);
  const powder = new THREE.InstancedMesh(powderGeo, sugarMaterial, 140);
  for (const mesh of [cubes, grains, powder]) {
    mesh.count = 0;
    mesh.castShadow = true;
    mesh.renderOrder = 2;
    group.add(mesh);
  }

  const steam = createSteam(16);
  steam.position.y = 0.15;
  group.add(steam);

  return { group, water, waterMat, surface, level: 0.58, cubes, grains, powder, steam };
}

function updateSugar(beaker, dummy, particle, progress, time, stir) {
  beaker.cubes.count = 0;
  beaker.grains.count = 0;
  beaker.powder.count = 0;
  if (!particle || progress >= 1) {
    beaker.cubes.instanceMatrix.needsUpdate = true;
    beaker.grains.instanceMatrix.needsUpdate = true;
    beaker.powder.instanceMatrix.needsUpdate = true;
    return;
  }
  const spin = stir === "fast" ? time * 5.4 : stir === "slow" ? time * 2.1 : 0;
  if (particle === "cube") fillCubes(beaker.cubes, dummy, progress, spin);
  else if (particle === "powder") fillCloud(beaker.powder, dummy, 120, 0.02, progress, spin, 0.72);
  else fillCloud(beaker.grains, dummy, 32, 0.055, progress, spin, 0.35);
}

function fillCubes(mesh, dummy, progress, spin) {
  const pieces = 7;
  let count = 0;
  for (let i = 0; i < pieces; i += 1) {
    const birth = i === 0 ? 0 : 0.22;
    const life = 1 - clamp((progress - birth) / (1 - birth), 0, 1);
    if (life < 0.04) continue;
    const angle = spin + (i * Math.PI * 2) / 6;
    const spread = i === 0 ? 0 : 0.03 + progress * 0.16;
    dummy.position.set(Math.cos(angle) * spread, 0.16 + progress * 0.12 + (i === 0 ? 0.06 : 0), Math.sin(angle) * spread);
    dummy.rotation.set(0.2 * i, angle, 0);
    const size = (i === 0 ? 0.24 : 0.1) * life;
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    mesh.setMatrixAt(count, dummy.matrix);
    count += 1;
  }
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
}

function fillCloud(mesh, dummy, total, size, progress, spin, stagger) {
  let count = 0;
  for (let i = 0; i < total; i += 1) {
    const birth = (i / total) * stagger;
    const span = Math.max(0.2, 1 - birth);
    const life = 1 - clamp((progress - birth) / span, 0, 1);
    if (life < 0.05) continue;
    const a = hash(i) * Math.PI * 2 + spin;
    const rad = 0.03 + hash(i + 3) * 0.24;
    dummy.position.set(Math.cos(a) * rad, 0.12 + hash(i + 7) * 0.28 * (1 - progress * 0.3), Math.sin(a) * rad);
    dummy.rotation.set(hash(i + 1), hash(i + 2), 0);
    dummy.scale.setScalar(size * (0.65 + hash(i + 4)) * life);
    dummy.updateMatrix();
    mesh.setMatrixAt(count, dummy.matrix);
    count += 1;
  }
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
}

function ripple(surface, time, stir, moving) {
  const pos = surface.geometry.attributes.position;
  if (!surface.userData.base) {
    surface.userData.base = Float32Array.from(pos.array);
  }
  const base = surface.userData.base;
  const amp = moving && stir === "fast" ? 0.018 : moving && stir === "slow" ? 0.01 : 0.004;
  for (let i = 0; i < pos.count; i += 1) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    pos.setZ(i, Math.sin(x * 14 + time * 3) * amp + Math.cos(y * 12 + time * 2.2) * amp);
  }
  pos.needsUpdate = true;
}

function buildCylinder(glass) {
  const group = new THREE.Group();
  group.userData.pick = "cylinder";
  const profile = [
    [0.08, 0],
    [0.16, 0],
    [0.17, 0.04],
    [0.1, 0.07],
    [0.1, 1.02],
    [0.14, 1.06],
    [0.14, 1.1],
    [0.075, 1.07],
    [0.075, 0.08],
    [0.05, 0.05],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), glass);
  mesh.renderOrder = 3;
  group.add(mesh);
  const liquidGeo = new THREE.CylinderGeometry(0.07, 0.07, 1, 24);
  liquidGeo.translate(0, 0.5, 0);
  const liquid = new THREE.Mesh(liquidGeo, new THREE.MeshStandardMaterial({
    color: 0xb7d7e4,
    transparent: true,
    opacity: 0.75,
    roughness: 0.2,
  }));
  liquid.scale.y = 0.55;
  liquid.position.y = 0.08;
  group.add(liquid);
  return group;
}

function buildThermometer() {
  const group = new THREE.Group();
  group.userData.pick = "thermometer";
  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.72, 0.018),
    new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.4 }),
  );
  backing.position.y = 0.48;
  group.add(backing);
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.78, 16),
    glassMaterial(),
  );
  tube.position.y = 0.5;
  group.add(tube);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xc73737, roughness: 0.35, metalness: 0.05 }),
  );
  bulb.position.y = 0.08;
  group.add(bulb);
  const liquidGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 10);
  liquidGeo.translate(0, 0.5, 0);
  const liquid = new THREE.Mesh(liquidGeo, new THREE.MeshStandardMaterial({ color: 0xd23b3b, roughness: 0.4 }));
  liquid.position.y = 0.1;
  group.add(liquid);
  group.userData.liquid = liquid;
  return group;
}

function updateThermometer(thermo, temp) {
  const height = 0.08 + clamp(temp / 80, 0, 1) * 0.58;
  thermo.userData.liquid.scale.y = height;
}

function buildStopwatch() {
  const group = new THREE.Group();
  group.userData.pick = "stopwatch";
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.17, 0.06, 32),
    new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.45, metalness: 0.4 }),
  );
  body.position.y = 0.04;
  group.add(body);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.125, 32),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.072;
  group.add(face);
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12),
    new THREE.MeshStandardMaterial({ color: 0xc5ccd4, metalness: 0.7, roughness: 0.3 }),
  );
  crown.position.y = 0.2;
  group.add(crown);
  group.userData.canvas = canvas;
  group.userData.texture = texture;
  group.userData.shown = "";
  return group;
}

function drawWatch(data, seconds) {
  const total = Math.max(0, Math.round(seconds));
  const label = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  if (data.shown === label) return;
  data.shown = label;
  const g = data.canvas.getContext("2d");
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = "#f6f3ec";
  g.beginPath();
  g.arc(128, 128, 120, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#d7d0c4";
  g.lineWidth = 6;
  g.stroke();
  g.fillStyle = "#1b2430";
  g.font = "700 72px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, 128, 128);
  data.texture.needsUpdate = true;
}

function buildRod(glass) {
  const group = new THREE.Group();
  group.userData.pick = "rod";
  group.userData.angle = 0.7;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.05, 16), glass);
  shaft.position.y = 0.52;
  group.add(shaft);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), glass);
  cap.position.y = 1.04;
  group.add(cap);
  return group;
}

function buildBalance() {
  const group = new THREE.Group();
  group.userData.pick = "balance";
  const metal = new THREE.MeshStandardMaterial({ color: 0xd5dbe2, metalness: 0.75, roughness: 0.32 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.34), metal);
  base.position.y = 0.04;
  base.castShadow = true;
  group.add(base);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), metal);
  neck.position.set(-0.16, 0.16, 0);
  group.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.045), new THREE.MeshStandardMaterial({ color: 0x22272c, roughness: 0.4 }));
  head.position.set(-0.16, 0.28, 0.01);
  group.add(head);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.07), new THREE.MeshBasicMaterial({ map: texture }));
  screen.position.set(-0.16, 0.28, 0.034);
  group.add(screen);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 12), metal);
  stem.position.set(0.08, 0.12, 0);
  group.add(stem);
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 24), metal);
  pan.position.set(0.08, 0.18, 0);
  pan.castShadow = true;
  group.add(pan);
  group.userData.canvas = canvas;
  group.userData.texture = texture;
  group.userData.shown = "";
  return group;
}

function drawLcd(data, text) {
  if (data.shown === text) return;
  data.shown = text;
  const g = data.canvas.getContext("2d");
  g.fillStyle = "#10241c";
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = "#b6f2c8";
  g.font = "700 64px sans-serif";
  g.textAlign = "right";
  g.textBaseline = "middle";
  g.fillText(text, 236, 64);
  data.texture.needsUpdate = true;
}

function buildSpatula() {
  const group = new THREE.Group();
  group.userData.pick = "spatula";
  const metal = new THREE.MeshStandardMaterial({ color: 0xd8dee6, metalness: 0.8, roughness: 0.28 });
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.32), metal);
  handle.position.z = -0.04;
  group.add(handle);
  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.14), metal);
  scoop.position.z = 0.18;
  group.add(scoop);
  group.position.y = 0.02;
  return group;
}

function buildGoggles() {
  const group = new THREE.Group();
  group.userData.pick = "goggles";
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1f6a62, roughness: 0.45 });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xdff3f8,
    transparent: true,
    opacity: 0.55,
    roughness: 0.05,
  });
  for (const x of [-0.09, 0.09]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 10, 24), frameMat);
    ring.position.set(x, 0.08, 0);
    group.add(ring);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.055, 20), lensMat);
    lens.position.set(x, 0.08, 0.01);
    group.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.016), frameMat);
  bridge.position.y = 0.08;
  group.add(bridge);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.008, 8, 24, Math.PI), frameMat);
  strap.rotation.y = Math.PI;
  strap.position.set(0, 0.08, -0.02);
  group.add(strap);
  return group;
}

function buildSugarSample(id, label, kind, sugarMaterial) {
  const group = new THREE.Group();
  group.userData.pick = id;
  const dish = new THREE.Mesh(dishGeometry(), new THREE.MeshStandardMaterial({
    color: 0xf7f7f4,
    roughness: 0.18,
    metalness: 0.04,
    transparent: true,
    opacity: 0.92,
  }));
  group.add(dish);
  if (kind === "cube") {
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.16), sugarMaterial);
    cube.position.y = 0.09;
    cube.castShadow = true;
    group.add(cube);
  } else if (kind === "granule") {
    for (let i = 0; i < 7; i += 1) {
      const grain = new THREE.Mesh(new THREE.DodecahedronGeometry(0.035, 0), sugarMaterial);
      grain.position.set((hash(i) - 0.5) * 0.12, 0.05, (hash(i + 2) - 0.5) * 0.1);
      group.add(grain);
    }
  } else {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), sugarMaterial);
    mound.scale.y = 0.45;
    mound.position.y = 0.045;
    group.add(mound);
  }
  const sprite = textSprite(label);
  sprite.position.y = 0.28;
  group.add(sprite);
  return group;
}

function buildFlask(temp, glass) {
  const group = new THREE.Group();
  group.userData.pick = `flask-${temp}`;
  const profile = [
    [0.03, 0],
    [0.16, 0],
    [0.19, 0.05],
    [0.2, 0.3],
    [0.07, 0.48],
    [0.045, 0.52],
    [0.045, 0.74],
    [0.07, 0.78],
    [0.07, 0.82],
    [0.04, 0.8],
    [0.04, 0.52],
    [0.055, 0.46],
    [0.15, 0.28],
    [0.13, 0.06],
    [0.02, 0.04],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), glass);
  mesh.renderOrder = 3;
  group.add(mesh);
  const liquid = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 24, 16),
    new THREE.MeshStandardMaterial({ color: waterColor(temp), transparent: true, opacity: 0.8, roughness: 0.2 }),
  );
  liquid.scale.y = 0.72;
  liquid.position.y = 0.15;
  group.add(liquid);
  const sprite = textSprite(`${temp}°C`);
  sprite.position.y = 0.98;
  group.add(sprite);
  const steam = createSteam(10);
  steam.visible = temp >= 60;
  group.add(steam);
  group.userData.steam = steam;
  return group;
}

function buildFunnel(glass) {
  const group = new THREE.Group();
  group.userData.pick = "funnel";
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 28, 1, true), glass);
  cone.position.y = 0.28;
  group.add(cone);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.2, 16, 1, true), glass);
  neck.position.y = 0.1;
  group.add(neck);
  return group;
}

function buildFilter() {
  const group = new THREE.Group();
  group.userData.pick = "filter";
  const paper = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.16, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.9, side: THREE.DoubleSide }),
  );
  paper.position.y = 0.1;
  group.add(paper);
  return group;
}

function buildDish() {
  const group = new THREE.Group();
  group.userData.pick = "evaporating";
  const dish = new THREE.Mesh(
    dishGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.55 }),
  );
  group.add(dish);
  return group;
}

function buildBunsen() {
  const group = new THREE.Group();
  group.userData.pick = "bunsen";
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.5, metalness: 0.4 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.035, 24), dark);
  base.position.y = 0.02;
  group.add(base);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.34, 16), dark);
  tube.position.y = 0.2;
  group.add(tube);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0x8d949c, metalness: 0.6, roughness: 0.35 }));
  collar.position.y = 0.12;
  group.add(collar);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.045, 0.16, 16),
    new THREE.MeshBasicMaterial({ color: 0xe07a2f, transparent: true, opacity: 0.9 }),
  );
  flame.position.y = 0.44;
  group.add(flame);
  const core = new THREE.Mesh(
    new THREE.ConeGeometry(0.02, 0.08, 12),
    new THREE.MeshBasicMaterial({ color: 0xf6e27a }),
  );
  core.position.y = 0.4;
  group.add(core);
  return group;
}

function buildMicroscope() {
  const group = new THREE.Group();
  group.userData.pick = "microscope";
  const black = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.45 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xc5ccd4, metalness: 0.7, roughness: 0.3 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.2), black);
  base.position.y = 0.03;
  group.add(base);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), black);
  arm.position.set(0, 0.2, -0.06);
  group.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.1), black);
  head.position.set(0, 0.38, -0.01);
  group.add(head);
  const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.1, 12), metal);
  eye.position.set(0, 0.44, 0.02);
  eye.rotation.x = 0.4;
  group.add(eye);
  const stage = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.12), metal);
  stage.position.set(0, 0.18, 0.02);
  group.add(stage);
  const objective = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.07, 12), metal);
  objective.position.set(0, 0.28, 0.02);
  group.add(objective);
  return group;
}

function dishGeometry() {
  const points = [];
  for (let i = 0; i <= 12; i += 1) {
    const radius = (i / 12) * 0.16;
    points.push(new THREE.Vector2(radius, 0.012 + radius * radius * 1.5));
  }
  return new THREE.LatheGeometry(points, 28);
}

function glassMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xe7f6ff,
    roughness: 0.08,
    metalness: 0,
    transparent: true,
    opacity: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.15,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

function waterColor(temp) {
  if (temp == null) return new THREE.Color("#c5dbe3");
  if (temp <= 12) return new THREE.Color("#8ebde0");
  if (temp <= 30) return new THREE.Color("#b5d8e2");
  if (temp <= 50) return new THREE.Color("#c9ddd6");
  return new THREE.Color("#d7e3df");
}

function woodTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  g.fillStyle = "#8b6b49";
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i += 1) {
    g.strokeStyle = `rgba(55, 34, 18, ${0.04 + (i % 5) * 0.03})`;
    g.beginPath();
    const y = (i * 7) % 256;
    g.moveTo(0, y);
    g.bezierCurveTo(140, y + 6, 320, y - 8, 512, y + 2);
    g.stroke();
  }
  g.strokeStyle = "rgba(48, 30, 16, 0.35)";
  g.beginPath();
  g.moveTo(0, 128);
  g.lineTo(512, 128);
  g.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.2, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function textSprite(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, 512, 160);
  g.fillStyle = "rgba(255, 250, 242, 0.94)";
  roundRect(g, 16, 28, 480, 104, 28);
  g.fill();
  g.fillStyle = "#1b2430";
  g.font = "600 64px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 256, 82);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(0.46, 0.145, 1);
  return sprite;
}

function makePoster() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 320;
  const g = canvas.getContext("2d");
  g.fillStyle = "#f6f1e6";
  g.fillRect(0, 0, 256, 320);
  g.strokeStyle = "#1f6a62";
  g.lineWidth = 10;
  g.strokeRect(8, 8, 240, 304);
  g.fillStyle = "#1b2430";
  g.font = "700 42px sans-serif";
  g.textAlign = "center";
  g.fillText("安全", 128, 72);
  g.font = "28px sans-serif";
  ["戴護目鏡", "小心熱水", "不可品嚐", "玻璃易碎"].forEach((line, index) => {
    g.fillText(line, 128, 140 + index * 42);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.58), new THREE.MeshBasicMaterial({ map: texture }));
}

function createSteam(count) {
  const positions = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.05,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  }));
  points.userData.seeds = Array.from({ length: count }, (_, index) => hash(index + 1));
  return points;
}

function updateSteam(points, height) {
  const seeds = points.userData.seeds;
  const arr = points.geometry.attributes.position.array;
  const t = performance.now() / 1000;
  for (let i = 0; i < seeds.length; i += 1) {
    const seed = seeds[i];
    const y = (t * 0.18 + seed) % 1;
    arr[i * 3] = Math.sin(seed * 12 + t * 1.4) * 0.06;
    arr[i * 3 + 1] = y * height;
    arr[i * 3 + 2] = Math.cos(seed * 9 + t) * 0.06;
  }
  points.geometry.attributes.position.needsUpdate = true;
}

function makeRing(color) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.25, 40),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  return ring;
}

function place(node, x, y, z, scale) {
  node.position.set(x, y, z);
  node.scale.setScalar(scale);
  node.userData.baseY = y;
}

function findPick(object) {
  let current = object;
  while (current) {
    if (current.userData && current.userData.pick) return current.userData.pick;
    current = current.parent;
  }
  return null;
}

function chainVisible(object) {
  let current = object;
  while (current) {
    if (current.visible === false) return false;
    current = current.parent;
  }
  return true;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function hash(index) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
