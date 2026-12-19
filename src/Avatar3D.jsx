import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { loadModelEntries, loadDefaultModel } from './lib/modelLoader.js';

// How long each gesture lasts (ms).
const ACTION_MS = { dance: 5200, hug: 3400, kiss: 2800, heart: 3200, gift: 2800 };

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
  action = null, // { type, id } — a new object retriggers the gesture
  hairColor = '#17101f',
  outfitColor = '#1c1426',
  modelEntries = null, // [{name, data}] picked by the user; null = default file or built-in avatar
  onModelLoad,
  onModelError,
}) {
  const host = useRef(null);
  const moodRef = useRef(mood);
  const facePoseRef = useRef(facePose);
  const speakingRef = useRef(speaking);
  const actionRef = useRef(null);
  const matsRef = useRef({});
  const onModelLoadRef = useRef(onModelLoad);
  useEffect(() => { onModelLoadRef.current = onModelLoad; }, [onModelLoad]);
  const onModelErrorRef = useRef(onModelError);
  useEffect(() => { onModelErrorRef.current = onModelError; }, [onModelError]);
  const apiRef = useRef(null);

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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xf0e4ff, 0x251038, 1.4));
    const key = new THREE.DirectionalLight(0xfff4f0, 2.3);
    key.position.set(3, 5, 5);
    key.castShadow = true;
    scene.add(key);
    const rim = new THREE.PointLight(0xc044ff, 14, 12);
    rim.position.set(-3, 2, -2);
    scene.add(rim);
    const pink = new THREE.PointLight(0xff55ca, 4, 8);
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

    const mat = (color, roughness = 0.72, metalness = 0) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const skin = mat(0xffd0c9);
    const hair = mat(hairColor, 0.42);
    const hairGlow = mat(hairColor, 0.48);
    hairGlow.color.offsetHSL(0, 0, 0.07);
    const hoodie = mat(outfitColor, 0.8);
    const trim = mat(0xd99cff, 0.35, 0.35);
    const white = mat(0xf8eaff, 0.45);
    const dark = mat(0x100b18, 0.65);
    matsRef.current = { hair, hairGlow, hoodie };

    function sphere(parent, material, position, scale, segments = 32) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, 24), material);
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function box(parent, material, position, size) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(...position);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    // ---- Legs, cargo pants and chunky sneakers ----
    for (const x of [-0.29, 0.29]) {
      const leg = box(proc, dark, [x, -0.82, 0], [0.3, 0.84, 0.32]);
      leg.rotation.z = x < 0 ? -0.035 : 0.035;
      box(proc, dark, [x * 1.28, -0.78, 0.05], [0.07, 0.26, 0.3]); // cargo pocket
      box(proc, white, [x, -1.28, 0.12], [0.44, 0.2, 0.58]);
      box(proc, trim, [x, -1.17, 0.13], [0.38, 0.035, 0.45]);
    }

    // ---- Oversized hoodie ----
    const torso = sphere(proc, hoodie, [0, -0.08, 0], [0.67, 0.78, 0.42]);
    torso.rotation.z = -0.02;
    sphere(proc, mat(0x8f5bb8, 0.5, 0.2), [0, -0.1, 0.405], [0.1, 0.085, 0.02]); // chest logo
    sphere(proc, hairGlow, [0, 0.77, -0.11], [0.73, 0.78, 0.55]); // hood behind head

    // ---- Arms: pivot at the shoulder so gestures are simple rotations ----
    const arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.62, 0.32, 0.04);
      proc.add(arm);
      sphere(arm, hoodie, [0, -0.31, 0], [0.2, 0.37, 0.21]);
      sphere(arm, skin, [0, -0.68, 0.01], [0.15, 0.15, 0.15]);
      arms.push(arm);
    }
    const [armL, armR] = arms;

    // ---- Head ----
    const head = new THREE.Group();
    head.position.set(0, 0.82, 0.12);
    proc.add(head);
    sphere(head, skin, [0, 0, 0.08], [0.62, 0.67, 0.53], 40);
    sphere(head, hair, [0, 0.36, -0.05], [0.7, 0.5, 0.6], 40);

    // Long wavy hair falling behind and beside the face
    sphere(head, hair, [0, -0.55, -0.28], [0.7, 1.0, 0.3]);
    for (const side of [-1, 1]) {
      sphere(head, hair, [side * 0.55, -0.12, -0.02], [0.2, 0.66, 0.28]);
      const lock = sphere(head, hairGlow, [side * 0.6, -0.72, 0.02], [0.16, 0.5, 0.22]);
      lock.rotation.z = side * 0.12;
      sphere(head, hairGlow, [side * 0.3, -0.93, -0.26], [0.2, 0.2, 0.2]);
    }
    for (const [x, y, z, sx, sy, sz, rz] of [
      [-0.34, 0.25, 0.42, 0.27, 0.34, 0.18, -0.35],
      [-0.08, 0.3, 0.48, 0.25, 0.34, 0.18, -0.08],
      [0.18, 0.27, 0.45, 0.27, 0.34, 0.18, 0.25],
      [0.4, 0.16, 0.36, 0.22, 0.32, 0.17, 0.55],
    ]) {
      const bang = sphere(head, hairGlow, [x, y, z], [sx, sy, sz]);
      bang.rotation.z = rz;
    }

    // ---- Face ----
    const eyeMat = mat(0x32152f, 0.3);
    const blush = mat(0xff91b8);
    const eyes = [];
    const sparkles = [];
    const brows = [];
    const smileEyes = [];
    for (const x of [-0.22, 0.22]) {
      eyes.push(sphere(head, eyeMat, [x, -0.04, 0.565], [0.055, 0.085, 0.035], 20));
      sparkles.push(sphere(head, white, [x - 0.012, -0.005, 0.596], [0.018, 0.025, 0.012], 12));
      sphere(head, blush, [x * 1.55, -0.2, 0.51], [0.09, 0.045, 0.025], 16);
      brows.push(sphere(head, hair, [x, 0.105, 0.55], [0.075, 0.018, 0.018], 16));
      // "^ ^" happy eye: the top half of a thin torus
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 20, Math.PI), eyeMat);
      arc.position.set(x, -0.065, 0.575);
      arc.visible = false;
      head.add(arc);
      smileEyes.push(arc);
    }
    const mouth = sphere(head, mat(0xb0405f), [0, -0.22, 0.585], [0.06, 0.018, 0.025], 20);

    // ---- Crown ----
    const crown = new THREE.Group();
    crown.position.set(0, 1.62, 0.08);
    proc.add(crown);
    const crownMat = mat(0xf0baff, 0.28, 0.45);
    const crownBase = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 8, 32), crownMat);
    crownBase.rotation.x = Math.PI / 2;
    crown.add(crownBase);
    for (const [x, y] of [[-0.13, 0.08], [0, 0.19], [0.13, 0.08]]) {
      const point = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), crownMat);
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
    let model = null, vrm = null, mixer = null, headBone = null, headBase = null, headAnimated = false;
    let idleAction = null, currentAction = null, lastActionStart = 0, lastFrame = performance.now();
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
      model = vrm = mixer = headBone = headBase = idleAction = currentAction = null;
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
        res.animations.forEach((cl) => { clipByName[cl.name.toLowerCase()] = cl; });
        const idle = res.animations.find((cl) => /idle|breath|stand|loop/i.test(cl.name)) || res.animations[0];
        idleAction = mixer.clipAction(idle);
        idleAction.play();
        currentAction = idleAction;
      }
    };
    apiRef.current = { attachModel, detachModel };

    const playGesture = (type) => {
      if (!mixer) return;
      const clip = Object.entries(clipByName).find(([n]) => n.includes(type))?.[1];
      if (!clip) return;
      const next = mixer.clipAction(clip);
      next.reset().setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
      currentAction?.fadeOut(0.25);
      next.fadeIn(0.25).play();
      currentAction = next;
      const back = () => { mixer.removeEventListener('finished', back); next.fadeOut(0.3); idleAction?.reset().fadeIn(0.3).play(); currentAction = idleAction; };
      mixer.addEventListener('finished', back);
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
      const act = a && now - a.start < (ACTION_MS[a.type] || 3000) ? a.type : null;
      const m = moodRef.current;
      const sp = speakingRef.current;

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
      ring2.rotation.z = t * 0.4;
      glow.material.opacity = 0.2 + Math.sin(t * 2) * 0.04;
      teddy.rotation.z = Math.sin(t * 1.2) * 0.02;

      // Face
      const closedEyes = m === 'Happy' || act === 'hug' || act === 'kiss' || act === 'gift' || act === 'heart';
      const angry = m === 'Angry', sad = m === 'Sad', excited = m === 'Excited', shy = m === 'Shy';
      const blink = (t % 3.6) > 3.48 ? 0.15 : 1;
      eyes.forEach((eye, i) => {
        eye.visible = !closedEyes;
        sparkles[i].visible = !closedEyes;
        smileEyes[i].visible = closedEyes;
        const base = sad ? 0.11 : (excited ? 0.105 : (angry ? 0.045 : (shy ? 0.06 : 0.085)));
        eye.scale.y = base * blink;
        eye.position.y = sad ? -0.075 : -0.04;
        brows[i].rotation.z = angry ? (i === 0 ? -0.35 : 0.35) : (sad ? (i === 0 ? 0.25 : -0.25) : 0);
        brows[i].position.y = angry ? 0.13 : 0.105;
      });
      let mx = 0.06, my = 0.018, mxy = -0.22;
      if (angry) { mx = 0.055; }
      else if (sad) { my = 0.012; mxy = -0.25; }
      else if (excited) { mx = 0.075; my = 0.045; }
      else if (shy) { my = 0.012; }
      else if (m === 'Happy') { mx = 0.08; my = 0.035; }
      if (act === 'kiss') { mx = 0.035; my = 0.035; }
      if (sp) my = 0.02 + Math.abs(Math.sin(t * 14)) * 0.05;
      mouth.scale.set(mx, my, 0.025);
      mouth.position.y = mxy;

      // Custom model: animation clips, VRM expressions/arms, head follow, morph targets
      if (model) {
        const dt = Math.min((now - lastFrame) / 1000, 0.1);
        lastFrame = now;
        if (a && a.start !== lastActionStart) { lastActionStart = a.start; playGesture(a.type); }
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
          ease('aa', sp ? Math.abs(Math.sin(t * 14)) * 0.7 : 0);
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
            headBone.quaternion.multiply(new THREE.Quaternion().setFromEuler(head.rotation));
          }
          setMorph(MORPH.smile, joy || m === 'Shy' ? 0.7 : 0);
          setMorph(MORPH.angry, m === 'Angry' ? 0.8 : 0);
          setMorph(MORPH.sad, m === 'Sad' ? 0.8 : 0);
          setMorph(MORPH.blink, blink < 1 ? 1 : 0);
          setMorph(MORPH.jaw, sp ? Math.abs(Math.sin(t * 14)) * 0.6 : (m === 'Excited' ? 0.25 : 0));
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

  // Load / replace the custom character. Declared after the scene effect so apiRef exists.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = modelEntries ? await loadModelEntries(modelEntries) : await loadDefaultModel(import.meta.env.BASE_URL);
        if (cancelled) return;
        if (res) { apiRef.current?.attachModel(res); onModelLoadRef.current?.(res.kind); }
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
