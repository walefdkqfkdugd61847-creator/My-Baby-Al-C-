// Loads a user-supplied 3D character in any of: .vrm .glb .gltf .fbx .obj (+ .mtl and textures).
// Everything runs locally in the browser — nothing is uploaded anywhere.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

export const MODEL_ACCEPT = '.vrm,.glb,.gltf,.fbx,.obj,.mtl,.bin,.png,.jpg,.jpeg,.webp';
const PRIORITY = ['vrm', 'glb', 'gltf', 'fbx', 'obj'];
const ext = (name) => name.split('.').pop().toLowerCase();
const decode = (buf) => new TextDecoder().decode(buf);

// entries: [{ name: string, data: ArrayBuffer }]
// returns: { root: Object3D, animations: AnimationClip[], vrm: VRM|null, kind: 'vrm'|'glb'|'fbx'|'obj' }
export async function loadModelEntries(entries) {
  const main = PRIORITY.map((e) => entries.find((x) => ext(x.name) === e)).find(Boolean);
  if (!main) throw new Error('No model file found. Choose a .vrm, .glb, .gltf, .fbx or .obj file.');

  // Let loaders find sibling files (textures, .bin, .mtl) among the files the user picked.
  const byName = new Map(entries.map((e) => [e.name.toLowerCase(), e]));
  const blobUrls = [];
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (/^(blob|data):/.test(url)) return url;
    const base = decodeURIComponent(url.split(/[\\/]/).pop().split('?')[0]).toLowerCase();
    const hit = byName.get(base);
    if (!hit) return url;
    const u = URL.createObjectURL(new Blob([hit.data]));
    blobUrls.push(u);
    return u;
  });

  try {
    const type = ext(main.name);

    if (type === 'vrm' || type === 'glb' || type === 'gltf') {
      const loader = new GLTFLoader(manager);
      loader.setMeshoptDecoder(MeshoptDecoder); // lets you load GLBs compressed with gltf-transform --meshopt
      loader.register((parser) => new VRMLoaderPlugin(parser));
      const gltf = await loader.parseAsync(type === 'gltf' ? decode(main.data) : main.data, '');
      const vrm = gltf.userData.vrm || null;
      if (vrm) VRMUtils.rotateVRM0(vrm); // VRM 0.x models face the other way
      return { root: vrm ? vrm.scene : gltf.scene, animations: gltf.animations || [], vrm, kind: vrm ? 'vrm' : 'glb' };
    }

    if (type === 'fbx') {
      const root = new FBXLoader(manager).parse(main.data, '');
      return { root, animations: root.animations || [], vrm: null, kind: 'fbx' };
    }

    // OBJ (+ optional MTL). OBJ is a static mesh: no bones, no animation.
    const objLoader = new OBJLoader(manager);
    const mtl = entries.find((x) => ext(x.name) === 'mtl');
    if (mtl) {
      const materials = new MTLLoader(manager).parse(decode(mtl.data), '');
      materials.preload();
      objLoader.setMaterials(materials);
    }
    const root = objLoader.parse(decode(main.data));
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (!mtl) o.material = new THREE.MeshStandardMaterial({ color: 0xe8dcf0, roughness: 0.7 });
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((mm) => {
        if (mm.map) mm.map.colorSpace = THREE.SRGBColorSpace;
        mm.side = THREE.DoubleSide;
      });
    });
    return { root, animations: [], vrm: null, kind: 'obj' };
  } finally {
    // Textures decode asynchronously; give them time before releasing the temporary URLs.
    setTimeout(() => blobUrls.forEach((u) => URL.revokeObjectURL(u)), 30000);
  }
}

// ---- Default model shipped next to the app: public/models/companion.{vrm,glb,fbx,obj} ----
function looksLikeModel(name, data) {
  const head = decode(data.slice(0, 20));
  const type = ext(name);
  if (type === 'vrm' || type === 'glb') return head.startsWith('glTF');
  if (type === 'fbx') return head.startsWith('Kaydara FBX') || head.startsWith('; FBX');
  return !head.trimStart().startsWith('<'); // obj: reject an HTML fallback page
}

export async function loadDefaultModel(base = '/') {
  for (const name of ['companion.vrm', 'companion.glb', 'companion.fbx', 'companion.obj']) {
    let data;
    try {
      const r = await fetch(`${base}models/${name}`);
      if (!r.ok) continue;
      data = await r.arrayBuffer();
    } catch { continue; }
    if (!looksLikeModel(name, data)) continue;

    const entries = [{ name, data }];
    if (name.endsWith('.obj')) {
      try {
        const r = await fetch(`${base}models/companion.mtl`);
        if (r.ok) {
          const mtlData = await r.arrayBuffer();
          if (!decode(mtlData.slice(0, 20)).trimStart().startsWith('<')) {
            entries.push({ name: 'companion.mtl', data: mtlData });
            for (const m of decode(mtlData).matchAll(/map_\w+\s+(?:-\S+\s+)*(\S+)/g)) {
              const tex = m[1].split(/[\\/]/).pop();
              const tr = await fetch(`${base}models/${encodeURIComponent(tex)}`);
              if (tr.ok) entries.push({ name: tex, data: await tr.arrayBuffer() });
            }
          }
        }
      } catch { /* OBJ without materials still works */ }
    }
    return loadModelEntries(entries);
  }
  return null;
}
