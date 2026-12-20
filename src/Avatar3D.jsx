import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { loadModelEntries, loadDefaultModel } from './lib/modelLoader.js';
import { pickClip, lockRootMotion, normClipName, HOLD_MOODS } from './lib/clipMap.js';

// How long each gesture lasts (ms).
const ACTION_MS = { dance: 5200, hug: 3400, kiss: 2800, heart: 3200, gift: 2800, greet: 3000, thanks: 2800, pray: 4000, workout: 4500, calm: 5000 };
// Gestures the built-in / VRM avatars have no dedicated pose for borrow a similar one.
const ACT_ALIAS = { greet: 'heart', thanks: 'heart', pray: 'heart', calm: 'heart', workout: 'dance' };

// Arm poses for VRM characters (normalized rig, T-pose rest; model faces +Z).
// Each entry is [x, y, z] Euler radians for upper/lower arm on the left (l) and right (r) side.
const VRM_POSES = {
  idle: (t) => ({ lu: [0, 0, -1.2 + Math.sin(t * 1.5) * 0.02], ll: [0, 0, 0], ru: [0, 0, 1.2 - Math.sin(t * 1.5) * 0.02], rl: [0, 0, 0] }),
  shy: () => ({ lu: [0.3, -0.5, -1.0], ll: [0, -0.9, 0], ru: [0.3, 0.5, 1.0], rl: [0, 0.9, 0] }),
  heart: () => ({ lu: [0, -0.9, -0.7], ll: [0, -1.9, 0], ru: [0, 0.9, 0.7], rl: [0, 1.9, 0] }),
  hug: () => ({ lu: [0, -1.1, -0.5], ll: [0, -1.2, 0], ru: [0, 1.1, 0.5], rl: [0, 1.2, 0] }),
  kiss: () => ({ lu: [0, 0, -1.2], ll: [0, 0, 0], ru: [0, 0.6, 0.9], rl: [0, 2.0, 0] }),
  dance: (t) => ({ lu: [0, 0, 0.75 + Math.sin(t * 7) * 0.45], ll: [0, 0, 0.3], ru: [0, 0, -0.75 - Math.sin(t * 7 + Math.PI) * 0.45], rl: [0, 0, -0.3] }),
};

export default function Avatar3D({
  mood = 'Happy',
  facePose = null,
  speaking = false,
  mouthRef = null, // { current: 0..1 } live loudness for lip-sync (optional)
  action = null, // { type, id } — a new object retriggers the gesture
  hairColor = '#17101f',
  outfitColor = '#1c1426',
  quality = 'high', // 'low' = lighter rendering for phones / old laptops
  modelEntries = null, // [{name, data}] picked by the user; null = default file or built-in avatar
  onModelLoad,
  onModelError,
}) {
  const host = useRef(null);
  const moodRef = useRef(mood);
  const facePoseRef = useRef(facePose);
  const speakingRef = useRef(speaking);
  const mouthLevelRef = useRef(mouthRef);
  useEffect(() => { mouthLevelRef.current = mouthRef; }, [mouthRef]);
  const actionRef = useRef(null);
  const matsRef = useRef({});
  const onModelLoadRef = useRef(onModelLoad);
  useEffect(() => { onModelLoadRef.current = onModelLoad; }, [onModelLoad]);
  const onModelErrorRef = useRef(onModelError);
  useEffect(() => { onModelErrorRef.current = onModelError; }, [onModelError]);
  const apiRef = useRef(null);
  const qualityRef = useRef(quality);

  useEffect(() => { facePoseRef.current = facePose; }, [facePose]);
  useEffect(() => { moodRef.current = mood; }, [mood]);
  useEffect(() => { speakingRef.current = speaking; }, [speaking]);
  useEffect(() => {
    actionRef.current = action ? { type: action.type, start: performance.now() } : null;
  }, [action]);

  // Live colour changes from the Customization panel.
  useEffect(() => {
    const m = matsRef.current;
    if (m.hair) m.hair.color.set(hairColor);
    if (m.hairGlow) m.hairGlow.color.set(hairColor).offsetHSL(0, 0, 0.07);
    if (m.hoodie) m.hoodie.color.set(outfitColor);
  }, [hairColor, outfitColor]);

  useEffect(() => {
    const container = host.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.7, 7.5);
    camera.lookAt(0, -0.05, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    const pixelCap = () => (qualityRef.current === 'low' ? 1 : 2);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelCap()));
    renderer.shadowMap.enabled = qualityRef.current !== 'low';
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe9dcff, 0x3a2058, 1.0));
    const key = new THREE.DirectionalLight(0xfff2ec, 1.5);
    key.position.set(3, 5, 5);
    key.castShadow = true;
    scene.add(key);
    const rim = new THREE.PointLight(0xc044ff, 14, 12);
    rim.position.set(-3, 2, -2);
    scene.add(rim);
    const pink = new THREE.PointLight(0xff55ca, 1.5, 8);
    pink.position.set(3, 1, 2);
    scene.add(pink);
    const under = new THREE.PointLight(0xb23cff, 6, 6);
    under.position.set(0, -1.2, 1.5);
    scene.add(under);

    const group = new THREE.Group(); // static stage: platform + glow
    scene.add(group);
    const actor = new THREE.Group(); // everything that moves: built-in avatar or GLB
    group.add(actor);
    const proc = new THREE.Group(); // the built-in procedural avatar
    actor.add(proc);

    // ---- Materials ----------------------------------------------------------
    // The character uses toon (cel) shading with a 3-step ramp and coloured outlines;
    // the stage props (platform, teddy) keep ordinary lit materials.
    const ramp = new THREE.DataTexture(new Uint8Array([95, 95, 105, 255, 178, 176, 190, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
    ramp.minFilter = THREE.NearestFilter;
    ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
    const mat = (color, roughness = 0.72, metalness = 0) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: ramp });
    const skin = toon(0xf0bfb2);
    const hair = toon(hairColor);
    const hairGlow = toon(hairColor);
    hairGlow.color.offsetHSL(0, 0, 0.07);
    const hoodie = toon(outfitColor);
    const hoodieDark = toon(0x0f0a17);
    const lilac = toon(0xd9a8ff);
    const white = toon(0xf8f0ff);
    const pants = toon(0x2a2040);
    const dark = mat(0x100b18, 0.65); // teddy eyes/nose
    matsRef.current = { hair, hairGlow, hoodie };

    const LINE = { cloth: 0x7a4bc0, skin: 0x9c5468, hair: 0x6a46a8 };
    function inflate(mesh, th, color) {
      const g = mesh.geometry.clone();
      const pos = g.attributes.position, nor = g.attributes.normal;
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(i, pos.getX(i) + nor.getX(i) * th, pos.getY(i) + nor.getY(i) * th, pos.getZ(i) + nor.getZ(i) * th);
      }
      const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
      mesh.add(o);
      return o;
    }
    function sphere(parent, material, position, scale, segments = 32, line = null) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, 24), material);
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      if (line) inflate(mesh, line[0], line[1]);
      return mesh;
    }
    function box(parent, material, position, size, line = null) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(...position);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      if (line) inflate(mesh, line[0], line[1]);
      return mesh;
    }
    function capsule(parent, material, position, radius, length, line = null) {
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 6, 16), material);
      mesh.position.set(...position);
      mesh.castShadow = true;
      parent.add(mesh);
      if (line) inflate(mesh, line[0], line[1]);
      return mesh;
    }
    // A tapering hair lock: a tube along a curve whose radius shrinks from r0 to r1.
    function strand(parent, material, points, r0, r1, line = 0.012, seg = 26, radial = 10) {
      const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)));
      const g = new THREE.TubeGeometry(curve, seg, r0, radial, false);
      const pos = g.attributes.position;
      const ring = radial + 1;
      for (let i = 0; i <= seg; i++) {
        const c = curve.getPointAt(i / seg);
        const f = THREE.MathUtils.lerp(1, r1 / r0, Math.pow(i / seg, 0.75));
        for (let j = 0; j < ring; j++) {
          const k = i * ring + j;
          pos.setXYZ(k, c.x + (pos.getX(k) - c.x) * f, c.y + (pos.getY(k) - c.y) * f, c.z + (pos.getZ(k) - c.z) * f);
        }
      }
      const mesh = new THREE.Mesh(g, material);
      mesh.castShadow = true;
      parent.add(mesh);
      if (line) inflate(mesh, line, LINE.hair);
      return mesh;
    }
    const canvasTex = (w, h, draw) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };

    // ---- Legs, cargo pants and chunky sneakers ----
    for (const x of [-0.27, 0.27]) {
      const leg = capsule(proc, pants, [x, -0.84, 0], 0.16, 0.62, [0.02, LINE.cloth]);
      leg.rotation.z = x < 0 ? -0.03 : 0.03;
      box(proc, hoodieDark, [x * 1.5, -0.76, 0.06], [0.08, 0.26, 0.26], [0.012, LINE.cloth]); // cargo pocket
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.045, 8, 20), hoodieDark);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(x, -1.19, 0);
      proc.add(cuff);
      sphere(proc, white, [x, -1.3, 0.14], [0.22, 0.14, 0.32], 24, [0.03, LINE.cloth]);
      box(proc, lilac, [x, -1.4, 0.1], [0.42, 0.06, 0.62]);
    }

    // ---- Oversized hoodie ----
    const torso = sphere(proc, hoodie, [0, -0.08, 0], [0.67, 0.78, 0.42], 32, [0.035, LINE.cloth]);
    torso.rotation.z = -0.02;
    sphere(proc, hoodie, [0, 0.6, -0.15], [0.56, 0.34, 0.4], 24, [0.03, LINE.cloth]); // hood bunched behind the neck
    const hoodRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 10, 28), hoodie);
    hoodRing.rotation.x = Math.PI / 2;
    hoodRing.position.set(0, 0.5, 0.0);
    proc.add(hoodRing);
    sphere(proc, hoodieDark, [0, -0.36, 0.385], [0.36, 0.13, 0.06], 20); // kangaroo pocket
    for (const x of [-0.1, 0.1]) { // drawstrings
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), lilac);
      cord.position.set(x, 0.28, 0.375);
      cord.rotation.z = x * 0.4;
      proc.add(cord);
      sphere(proc, lilac, [x * 1.1, 0.1, 0.378], [0.026, 0.026, 0.026], 10);
    }
    const emblem = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.26),
      new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false,
        map: canvasTex(128, 112, (g) => { // neon crown
          g.strokeStyle = '#ff7be8'; g.lineWidth = 9; g.lineJoin = 'round'; g.lineCap = 'round';
          g.shadowColor = '#ff3fe0'; g.shadowBlur = 12;
          g.beginPath(); g.moveTo(18, 92); g.lineTo(26, 36); g.lineTo(50, 66); g.lineTo(64, 26); g.lineTo(78, 66); g.lineTo(102, 36); g.lineTo(110, 92); g.closePath(); g.stroke();
        }),
      })
    );
    emblem.position.set(0, -0.06, 0.428);
    proc.add(emblem);

    // ---- Arms: pivot at the shoulder so gestures are simple rotations ----
    const arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.62, 0.32, 0.04);
      proc.add(arm);
      capsule(arm, hoodie, [0, -0.36, 0], 0.17, 0.36, [0.025, LINE.cloth]);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.045, 8, 20), hoodieDark);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.68, 0);
      arm.add(cuff);
      sphere(arm, skin, [0, -0.78, 0.01], [0.14, 0.15, 0.14], 20, [0.025, LINE.skin]);
      sphere(arm, skin, [side * 0.1, -0.74, 0.08], [0.05, 0.07, 0.05], 12);
      arms.push(arm);
    }
    const [armL, armR] = arms;

    // ---- Head ----
    const head = new THREE.Group();
    head.position.set(0, 0.82, 0.12);
    proc.add(head);
    const hr = { x: 0.6, y: 0.66, z: 0.52 }; // head ellipsoid radii (centre at z = 0.08)
    sphere(head, skin, [0, 0, 0.08], [hr.x, hr.y, hr.z], 48, [0.03, LINE.skin]);
    for (const side of [-1, 1]) sphere(head, skin, [side * 0.6, -0.04, 0.05], [0.06, 0.1, 0.07], 12); // ears
    const surfaceZ = (x, y) => 0.08 + hr.z * Math.sqrt(Math.max(0.02, 1 - (x / hr.x) ** 2 - (y / hr.y) ** 2));

    // ---- Hair ----
    sphere(head, hair, [0, 0.3, -0.1], [0.68, 0.56, 0.62], 40, [0.03, LINE.hair]); // cap
    const hairBack = new THREE.Group(); // sways gently
    head.add(hairBack);
    sphere(hairBack, hair, [0, -0.5, -0.36], [0.62, 0.95, 0.24], 28, [0.03, LINE.hair]);
    for (let i = 0; i < 7; i++) { // long strands behind the shoulders
      const x = -0.54 + i * 0.18;
      const wave = i % 2 ? 1 : -1;
      strand(hairBack, i % 2 ? hairGlow : hair, [
        [x, 0.4, -0.42], [x * 1.05 + 0.03 * wave, -0.1, -0.52], [x * 1.1 - 0.04 * wave, -0.7, -0.6], [x * 1.05 + 0.05 * wave, -1.25, -0.62], [x * 1.0, -1.55, -0.6],
      ], 0.17, 0.05, 0.012);
    }
    for (const side of [-1, 1]) { // locks framing the face
      strand(head, hair, [
        [side * 0.52, 0.42, 0.08], [side * 0.62, 0.05, 0.12], [side * 0.65 + side * 0.03, -0.45, 0.17], [side * 0.6, -0.95, 0.21], [side * 0.55, -1.4, 0.2],
      ], 0.14, 0.03, 0.012);
      strand(head, hairGlow, [
        [side * 0.46, 0.45, 0.16], [side * 0.54, 0.0, 0.26], [side * 0.55 - side * 0.03, -0.5, 0.29], [side * 0.5, -1.0, 0.3],
      ], 0.09, 0.025, 0.01);
    }
    // Pointed bangs that follow the forehead
    const bangX = [-0.5, -0.34, -0.17, 0, 0.17, 0.34, 0.5];
    bangX.forEach((x, i) => {
      const tipY = 0.27 - (i % 2) * 0.035 - Math.abs(x) * 0.12;
      strand(head, i % 2 ? hairGlow : hair, [
        [x * 0.95, 0.66, surfaceZ(x, 0.66) - 0.02],
        [x * 1.02, 0.45, surfaceZ(x, 0.45) + 0.07],
        [x * 1.04 + (x > 0 ? 0.03 : x < 0 ? -0.03 : 0), tipY, surfaceZ(x, tipY) + 0.07],
      ], 0.11, 0.012, 0.01, 16);
    });
    const ahoge = strand(head, hairGlow, [[0.3, 0.55, 0.15], [0.34, 0.8, 0.2], [0.3, 0.98, 0.22], [0.2, 1.06, 0.22]], 0.035, 0.01, 0.008, 14, 8);

    // ---- Face ----
    const EYE_Y = -0.02;
    const eyeMat = mat(0x32152f, 0.3);
    const eyeTex = canvasTex(256, 320, (g) => {
      const eyeShape = () => { g.beginPath(); g.ellipse(128, 168, 100, 128, 0, 0, Math.PI * 2); };
      g.fillStyle = '#ffffff'; eyeShape(); g.fill();
      g.save(); eyeShape(); g.clip();
      const iris = g.createLinearGradient(0, 60, 0, 296);
      iris.addColorStop(0, '#2a0f5a'); iris.addColorStop(0.55, '#7a35e0'); iris.addColorStop(1, '#e2a2ff');
      g.fillStyle = iris; g.beginPath(); g.ellipse(128, 182, 80, 112, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#14072a'; g.beginPath(); g.ellipse(128, 188, 34, 58, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(20,7,42,.55)'; g.fillRect(0, 0, 256, 104); // lid shadow
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(96, 140, 24, 28, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(160, 242, 11, 0, Math.PI * 2); g.fill();
      g.restore();
      g.strokeStyle = '#1a0a24'; g.lineCap = 'round';
      g.lineWidth = 24; g.beginPath(); g.ellipse(128, 168, 100, 128, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke(); // upper lash line
      g.lineWidth = 12; g.beginPath(); g.moveTo(36, 90); g.lineTo(8, 62); g.stroke(); // outer flick
      g.lineWidth = 5; g.beginPath(); g.ellipse(128, 168, 100, 128, 0, Math.PI * 0.05, Math.PI * 0.95); g.stroke(); // lower lid
    });
    const blushTex = canvasTex(64, 40, (g, w, h) => {
      const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, 'rgba(255,110,160,.75)'); r.addColorStop(1, 'rgba(255,110,160,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
    const eyes = [];
    const brows = [];
    const smileEyes = [];
    for (const side of [-1, 1]) { // side -1 = character's right eye as seen on screen left
      const x = side * 0.22;
      const eye = new THREE.Mesh(
        new THREE.PlaneGeometry(0.27, 0.34),
        new THREE.MeshBasicMaterial({ map: eyeTex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
      );
      eye.position.set(x, EYE_Y, 0.59);
      eye.rotation.y = side * 0.3;
      eye.scale.x = side; // mirror so the outer flick points outward
      head.add(eye);
      eyes.push(eye);

      const blushPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.2, 0.12),
        new THREE.MeshBasicMaterial({ map: blushTex, transparent: true, depthWrite: false })
      );
      blushPlane.position.set(side * 0.34, -0.2, 0.505);
      blushPlane.rotation.y = side * 0.55;
      head.add(blushPlane);

      brows.push(sphere(head, hair, [x, 0.245, surfaceZ(x, 0.245) + 0.01], [0.085, 0.017, 0.017], 16));
      // "^ ^" happy eye: the top half of a thin torus
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.017, 8, 24, Math.PI), eyeMat);
      arc.position.set(x, -0.04, 0.585);
      arc.rotation.y = side * 0.3;
      arc.visible = false;
      head.add(arc);
      smileEyes.push(arc);
    }
    sphere(head, mat(0xe79a8f, 0.6), [0, -0.13, 0.595], [0.018, 0.014, 0.014], 10); // nose
    const mouth = sphere(head, mat(0xb0405f), [0, -0.24, 0.585], [0.06, 0.018, 0.025], 20);

    // ---- Crown ----
    const crown = new THREE.Group();
    crown.position.set(0, 1.74, 0.08);
    proc.add(crown);
    const crownMat = mat(0xf0baff, 0.28, 0.45);
    const crownBase = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.024, 8, 32), crownMat);
    crownBase.rotation.x = Math.PI / 2;
    crown.add(crownBase);
    for (const [x, y] of [[-0.12, 0.07], [0, 0.17], [0.12, 0.07]]) {
      const point = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), crownMat);
      point.position.set(x, y, 0);
      crown.add(point);
    }

    // ---- Glowing platform ----
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.16, 72), mat(0x1a0d27, 0.25, 0.7));
    platform.position.y = -1.5;
    platform.receiveShadow = true;
    group.add(platform);
    const addRing = (r, tube, color, y) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 96), new THREE.MeshBasicMaterial({ color }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      group.add(ring);
      return ring;
    };
    addRing(1.4, 0.03, 0xe46bff, -1.41);
    const ring2 = addRing(1.1, 0.015, 0x9d4dff, -1.405);
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(1.7, 64),
      new THREE.MeshBasicMaterial({ color: 0xb13cff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -1.6;
    group.add(glow);

    // ---- Teddy bear, sitting behind-left like in the room ----
    const teddy = new THREE.Group();
    teddy.position.set(-1.7, -0.95, -1.1);
    teddy.scale.setScalar(0.82);
    scene.add(teddy);
    const fur = mat(0xcfb0ff, 0.95);
    const furD = mat(0xb590f0, 0.95);
    const bowMat = mat(0x6a2bd6, 0.5);
    sphere(teddy, fur, [0, 0, 0], [0.66, 0.74, 0.52]);
    sphere(teddy, furD, [0, -0.05, 0.4], [0.4, 0.45, 0.2]);
    sphere(teddy, fur, [0, 0.98, 0.04], [0.52, 0.47, 0.45]);
    for (const s of [-1, 1]) {
      sphere(teddy, fur, [s * 0.4, 1.34, 0], [0.18, 0.18, 0.12]);
      sphere(teddy, furD, [s * 0.4, 1.34, 0.07], [0.1, 0.1, 0.06]);
      sphere(teddy, fur, [s * 0.7, 0.1, 0.1], [0.2, 0.36, 0.22]).rotation.z = s * 0.35;
      sphere(teddy, fur, [s * 0.38, -0.72, 0.3], [0.26, 0.24, 0.34]);
      sphere(teddy, dark, [s * 0.17, 1.05, 0.4], [0.05, 0.06, 0.04], 12);
    }
    sphere(teddy, furD, [0, 0.9, 0.44], [0.2, 0.15, 0.12]);
    sphere(teddy, dark, [0, 0.95, 0.54], [0.06, 0.045, 0.04], 12);
    sphere(teddy, bowMat, [-0.15, 0.55, 0.42], [0.15, 0.1, 0.06]);
    sphere(teddy, bowMat, [0.15, 0.55, 0.42], [0.15, 0.1, 0.06]);
    sphere(teddy, bowMat, [0, 0.55, 0.44], [0.06, 0.06, 0.06]);


    // ---- Custom model (VRM / GLB / FBX / OBJ) -------------------------------
    // Loaded by the effect further down; this part knows how to show / animate / remove it.
    const headDelta = new THREE.Quaternion();
    let model = null, vrm = null, mixer = null, headBone = null, headBase = null, headAnimated = false;
    let idleAction = null, currentAction = null, lastActionStart = 0, lastFrame = performance.now();
    let clipList = [], holding = false, lastMood = null, lastSp = false, talking = false;
    const morphMeshes = [];
    const clipByName = {};
    const vb = {}; // VRM humanoid bones (normalized rig)
    const armPose = { lu: [0, 0, -1.2], ll: [0, 0, 0], ru: [0, 0, 1.2], rl: [0, 0, 0] };
    const MORPH = {
      smile: ['mouthsmile', 'mouthsmileleft', 'mouthsmileright', 'smile', 'happy', 'joy', 'fun'],
      blink: ['eyeblinkleft', 'eyeblinkright', 'blink', 'blink_l', 'blink_r'],
      jaw: ['jawopen', 'mouthopen', 'aa', 'a'],
      angry: ['browdownleft', 'browdownright', 'angry'],
      sad: ['browinnerup', 'sad', 'sorrow'],
    };
    const setMorph = (keys, value) => {
      for (const mesh of morphMeshes) {
        for (const [name, idx] of Object.entries(mesh.morphTargetDictionary)) {
          if (keys.includes(name.toLowerCase())) {
            mesh.morphTargetInfluences[idx] += (value - mesh.morphTargetInfluences[idx]) * 0.25;
          }
        }
      }
    };

    const detachModel = () => {
      proc.visible = true;
      if (!model) return;
      mixer?.stopAllAction();
      actor.remove(model);
      model.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry?.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((mm) => {
          if (!mm) return;
          Object.values(mm).forEach((v) => { if (v && v.isTexture) v.dispose(); });
          mm.dispose?.();
        });
      });
      model = vrm = mixer = headBone = headBase = idleAction = currentAction = null; headDelta.identity();
      clipList = []; holding = false; lastMood = null; container.dataset.clip = '';
      headAnimated = false;
      morphMeshes.length = 0;
      Object.keys(clipByName).forEach((k) => delete clipByName[k]);
      Object.keys(vb).forEach((k) => delete vb[k]);
    };

    const attachModel = (res) => {
      detachModel();
      model = res.root;
      vrm = res.vrm || null;

      // Fit to ~3.1 units tall, centred on the platform
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      model.scale.multiplyScalar(3.1 / (size.y || 1));
      model.updateMatrixWorld(true);
      box.setFromObject(model);
      const c = box.getCenter(new THREE.Vector3());
      model.position.set(model.position.x - c.x, model.position.y - 1.42 - box.min.y, model.position.z - c.z);

      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
          if (o.morphTargetDictionary && o.morphTargetInfluences) morphMeshes.push(o);
        }
        if (!vrm && !headBone && o.isBone && /head/i.test(o.name) && !/top|end|front/i.test(o.name)) headBone = o;
      });
      if (vrm) {
        for (const name of ['head', 'neck', 'leftUpperArm', 'leftLowerArm', 'rightUpperArm', 'rightLowerArm']) {
          vb[name] = vrm.humanoid.getNormalizedBoneNode(name);
        }
      } else if (headBone) {
        headBase = headBone.quaternion.clone();
        headAnimated = res.animations.some((cl) => cl.tracks.some((t) => t.name.startsWith(headBone.name + '.')));
      }
      actor.add(model);
      proc.visible = false;

      if (res.animations.length) {
        mixer = new THREE.AnimationMixer(model);
        res.animations.forEach((cl) => { lockRootMotion(cl); clipByName[cl.name.toLowerCase()] = cl; });
        clipList = res.animations.map((cl) => ({ norm: normClipName(cl.name), clip: cl }));
        const idle = pickClip(clipList, 'idle'); // none found = she rests in the model's own pose
        if (idle) {
          idleAction = mixer.clipAction(idle);
          idleAction.play();
          currentAction = idleAction;
        }
        lastMood = moodRef.current;
      }
    };
    apiRef.current = {
      attachModel,
      detachModel,
      setQuality: (q) => {
        qualityRef.current = q;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelCap()));
        renderer.shadowMap.enabled = q !== 'low';
        scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
        resize();
      },
    };

    // Go back to the idle clip, or to the model's rest pose when it has none.
    const toIdle = (fade = 0.35) => {
      if (!mixer) return;
      holding = false;
      if (idleAction) {
        if (currentAction && currentAction !== idleAction) currentAction.fadeOut(fade);
        idleAction.reset().fadeIn(fade).play();
        currentAction = idleAction;
      } else if (currentAction) {
        const old = currentAction;
        old.fadeOut(fade);
        currentAction = null;
        setTimeout(() => old.stop(), fade * 1000 + 60); // stopping restores the bind pose
      }
      container.dataset.clip = '';
    };
    const playClip = (clip, hold = false) => {
      if (!mixer) return;
      const next = mixer.clipAction(clip);
      next.reset();
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
      if (currentAction && currentAction !== next) currentAction.fadeOut(0.3);
      next.fadeIn(0.3).play();
      currentAction = next;
      holding = hold;
      container.dataset.clip = clip.name; // handy for debugging / tests
      if (!hold) {
        const done = (e) => {
          if (e.action !== next) return;
          mixer.removeEventListener('finished', done);
          if (currentAction !== next) return;
          const hm = HOLD_MOODS.includes(moodRef.current) ? pickClip(clipList, moodRef.current) : null;
          if (hm) playClip(hm, true); else toIdle();
        };
        mixer.addEventListener('finished', done);
      }
    };
    // Looping talking clip while she speaks (only if the model has one and nothing else is playing).
    const setTalking = (on) => {
      if (!mixer) return;
      const clip = pickClip(clipList, 'talk');
      if (!clip) return;
      if (on && !holding && (currentAction === idleAction || !currentAction)) {
        const next = mixer.clipAction(clip);
        next.reset().setLoop(THREE.LoopRepeat, Infinity);
        if (currentAction && currentAction !== next) currentAction.fadeOut(0.3);
        next.fadeIn(0.3).play();
        currentAction = next;
        talking = true;
        container.dataset.clip = clip.name;
      } else if (!on && talking) {
        talking = false;
        if (currentAction && currentAction.getClip() === clip) toIdle();
      }
    };
    const playGesture = (type) => {
      const clip = pickClip(clipList, type);
      if (clip) { talking = false; playClip(clip, false); }
    };
    const playMood = (mood) => {
      const clip = pickClip(clipList, mood);
      if (clip) playClip(clip, HOLD_MOODS.includes(mood));
      else if (holding) toIdle();
    };

    // ---- Sizing / input ----
    const resize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Keep the whole character in view on narrow containers.
      camera.position.z = camera.aspect < 0.75 ? 7.5 * (0.75 / camera.aspect) ** 0.9 : 7.5;
      const narrow = camera.aspect < 0.75;
      teddy.position.set(narrow ? -1.35 : -1.7, narrow ? -1.05 : -0.95, narrow ? -1.5 : -1.1);
      teddy.scale.setScalar(narrow ? 0.6 : 0.82);
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    let frame = 0;
    let pointerX = 0;
    const onPointer = (event) => {
      const rect = container.getBoundingClientRect();
      pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.5;
    };
    container.addEventListener('pointermove', onPointer);

    const lerp = (obj, key, target, k) => { obj[key] += (target - obj[key]) * k; };

    const animate = () => {
      frame = requestAnimationFrame(animate);
      const now = performance.now();
      const t = now * 0.001;
      const a = actionRef.current;
      const rawAct = a && now - a.start < (ACTION_MS[a.type] || 3000) ? a.type : null;
      const act = ACT_ALIAS[rawAct] || rawAct;
      const m = moodRef.current;
      const sp = speakingRef.current;
      const mouthOpen = sp ? (mouthLevelRef.current ? mouthLevelRef.current.current : Math.abs(Math.sin(t * 14)) * 0.7) : 0;

      // Body motion
      let bounce = Math.sin(t * 1.5) * 0.045;
      let sway = 0;
      let spin = pointerX * 0.25;
      if (act === 'dance') {
        bounce = Math.abs(Math.sin(t * 7)) * 0.1;
        sway = Math.sin(t * 3.5) * 0.09;
        spin = Math.sin(t * 2) * 0.4;
      } else if (act === 'gift') {
        bounce = Math.abs(Math.sin(t * 8)) * 0.08;
      } else if (m === 'Excited') {
        bounce = Math.abs(Math.sin(t * 5)) * 0.05;
      }
      actor.position.y = bounce;
      lerp(actor.rotation, 'z', sway, 0.12);

      // Arm targets: [leftZ, rightZ, leftX, rightX]
      let az = [-0.16, 0.16], ax = [0, 0];
      if (act === 'hug') { az = [1.0, -1.0]; ax = [-1.25, -1.25]; }
      else if (act === 'heart' || act === 'gift' || (!act && m === 'Happy')) { az = [1.14, -1.14]; ax = [-0.95, -0.95]; }
      else if (act === 'dance') {
        const s = Math.sin(t * 7);
        az = [-2.3 - 0.45 * s, 2.3 - 0.45 * s]; ax = [0, 0];
      } else if (act === 'kiss') { az = [-0.16, -2.5]; ax = [0, -0.5]; }
      else if (m === 'Angry') { az = [0.9, -0.9]; ax = [-0.9, -0.9]; } // arms crossed-ish
      else if (m === 'Shy') { az = [0.55, -0.55]; ax = [-0.5, -0.5]; }
      lerp(armL.rotation, 'z', az[0], 0.12);
      lerp(armR.rotation, 'z', az[1], 0.12);
      lerp(armL.rotation, 'x', ax[0], 0.12);
      lerp(armR.rotation, 'x', ax[1], 0.12);

      // Head follow (camera face pose, else pointer)
      const pose = facePoseRef.current;
      const targetYaw = pose ? THREE.MathUtils.clamp(pose.yaw * 0.48, -0.42, 0.42) : pointerX;
      const targetPitch = pose ? THREE.MathUtils.clamp(pose.pitch * 0.22, -0.18, 0.18) : 0;
      let targetRoll = pose ? THREE.MathUtils.clamp(-pose.roll, -0.35, 0.35) : 0;
      if (act === 'kiss') targetRoll = 0.2;
      lerp(head.rotation, 'y', targetYaw, 0.12);
      lerp(head.rotation, 'x', targetPitch, 0.1);
      lerp(head.rotation, 'z', targetRoll + Math.sin(t * 0.8) * 0.012, 0.1);
      lerp(actor.rotation, 'y', pose ? 0 : spin, act === 'dance' ? 0.1 : 0.025);
      crown.rotation.y = Math.sin(t) * 0.18;
      hairBack.rotation.z = Math.sin(t * 1.3) * 0.025;
      hairBack.rotation.x = Math.sin(t * 1.1) * 0.02;
      ahoge.rotation.z = Math.sin(t * 2.2) * 0.08;
      torso.scale.y = 0.78 + Math.sin(t * 1.6) * 0.01;
      ring2.rotation.z = t * 0.4;
      glow.material.opacity = 0.2 + Math.sin(t * 2) * 0.04;
      teddy.rotation.z = Math.sin(t * 1.2) * 0.02;

      // Face
      const closedEyes = m === 'Happy' || act === 'hug' || act === 'kiss' || act === 'gift' || act === 'heart';
      const angry = m === 'Angry', sad = m === 'Sad', excited = m === 'Excited', shy = m === 'Shy';
      const blink = (t % 3.6) > 3.48 ? 0.15 : 1;
      eyes.forEach((eye, i) => {
        eye.visible = !closedEyes;
        smileEyes[i].visible = closedEyes;
        const base = sad ? 1.05 : (excited ? 1.1 : (angry ? 0.82 : (shy ? 0.9 : 1)));
        eye.scale.y = base * blink;
        eye.position.y = EYE_Y + (sad ? -0.02 : 0);
        brows[i].rotation.z = angry ? (i === 0 ? -0.35 : 0.35) : (sad ? (i === 0 ? 0.25 : -0.25) : 0);
        brows[i].position.y = angry ? 0.215 : 0.245;
      });
      let mx = 0.06, my = 0.018, mxy = -0.24;
      if (angry) { mx = 0.055; }
      else if (sad) { my = 0.012; mxy = -0.27; }
      else if (excited) { mx = 0.075; my = 0.045; }
      else if (shy) { my = 0.012; }
      else if (m === 'Happy') { mx = 0.08; my = 0.035; }
      if (act === 'kiss') { mx = 0.035; my = 0.035; }
      if (sp) my = 0.02 + mouthOpen * 0.06;
      mouth.scale.set(mx, my, 0.025);
      mouth.position.y = mxy;

      // Custom model: animation clips, VRM expressions/arms, head follow, morph targets
      if (model) {
        const dt = Math.min((now - lastFrame) / 1000, 0.1);
        lastFrame = now;
        if (mixer && m !== lastMood) { lastMood = m; talking = false; playMood(m); }
        if (mixer && sp !== lastSp) { lastSp = sp; setTalking(sp); }
        if (a && a.start !== lastActionStart) { lastActionStart = a.start; playGesture(a.type); }
        // undo last frame's head offset so it never accumulates on top of an animated head
        if (headBone && headDelta) headBone.quaternion.multiply(headDelta.clone().invert());
        mixer?.update(dt);
        const joy = m === 'Happy' || m === 'Excited' || act === 'hug' || act === 'kiss' || act === 'gift' || act === 'heart';

        if (vrm) {
          const em = vrm.expressionManager;
          const ease = (n, v) => { const cur = em?.getValue(n) ?? 0; em?.setValue(n, cur + (v - cur) * 0.25); };
          ease('happy', joy ? 0.85 : 0);
          ease('relaxed', m === 'Shy' && !joy ? 0.8 : 0);
          ease('angry', m === 'Angry' ? 0.9 : 0);
          ease('sad', m === 'Sad' ? 0.9 : 0);
          ease('blink', !joy && blink < 1 ? 1 : 0);
          ease('aa', mouthOpen * 0.85);
          if (vb.head) vb.head.rotation.set(head.rotation.x * 0.6, head.rotation.y * 0.6, head.rotation.z * 0.6);
          if (vb.neck) vb.neck.rotation.set(head.rotation.x * 0.3, head.rotation.y * 0.3, head.rotation.z * 0.3);

          // Arms: rotations on the normalized T-pose rig, eased toward the target pose
          const target = VRM_POSES[act === 'heart' || act === 'gift' || (!act && m === 'Happy') ? 'heart'
            : act === 'hug' ? 'hug' : act === 'kiss' ? 'kiss' : act === 'dance' ? 'dance'
            : m === 'Shy' ? 'shy' : 'idle'](t);
          for (const key of ['lu', 'll', 'ru', 'rl']) {
            for (let i = 0; i < 3; i++) armPose[key][i] += (target[key][i] - armPose[key][i]) * 0.12;
          }
          vb.leftUpperArm?.rotation.set(...armPose.lu);
          vb.leftLowerArm?.rotation.set(...armPose.ll);
          vb.rightUpperArm?.rotation.set(...armPose.ru);
          vb.rightLowerArm?.rotation.set(...armPose.rl);
          vrm.update(dt);
        } else {
          if (headBone) {
            if (!headAnimated) headBone.quaternion.copy(headBase);
            headDelta.setFromEuler(head.rotation);
            headDelta.x = THREE.MathUtils.clamp(headDelta.x, -0.25, 0.25); // keep the follow motion small
            headDelta.y = THREE.MathUtils.clamp(headDelta.y, -0.25, 0.25);
            headDelta.z = THREE.MathUtils.clamp(headDelta.z, -0.25, 0.25);
            headDelta.normalize();
            headBone.quaternion.multiply(headDelta);
          }
          setMorph(MORPH.smile, joy || m === 'Shy' ? 0.7 : 0);
          setMorph(MORPH.angry, m === 'Angry' ? 0.8 : 0);
          setMorph(MORPH.sad, m === 'Sad' ? 0.8 : 0);
          setMorph(MORPH.blink, blink < 1 ? 1 : 0);
          setMorph(MORPH.jaw, sp ? mouthOpen * 0.75 : (m === 'Excited' ? 0.25 : 0));
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      apiRef.current = null;
      detachModel();
      cancelAnimationFrame(frame);
      observer.disconnect();
      container.removeEventListener('pointermove', onPointer);
      scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((mm) => mm.dispose());
          else obj.material?.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
    // Colours are applied by the effect above, so the scene is built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { qualityRef.current = quality; apiRef.current?.setQuality?.(quality); }, [quality]);

  // Load / replace the custom character. Declared after the scene effect so apiRef exists.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = modelEntries ? await loadModelEntries(modelEntries) : await loadDefaultModel(import.meta.env.BASE_URL);
        if (cancelled) return;
        if (res) { apiRef.current?.attachModel(res); onModelLoadRef.current?.(res.kind, { clips: res.animations.map((c) => c.name) }); }
        else apiRef.current?.detachModel();
      } catch (err) {
        if (cancelled) return;
        console.warn('Custom model could not be used; showing the built-in avatar.', err);
        apiRef.current?.detachModel();
        onModelErrorRef.current?.(err?.message || String(err));
      }
    })();
    return () => { cancelled = true; };
  }, [modelEntries]);

  return <div className="avatar3d" ref={host} role="img" aria-label={`Animated 3D companion, mood: ${mood}`} />;
}
