import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Geometry merging helpers used to collapse the many small meshes of the
// procedural characters and vehicles into a handful of draw calls.

const _inv = new THREE.Matrix4();
const _rel = new THREE.Matrix4();

function inExcludedSubtree(obj, excludes) {
  for (let o = obj; o; o = o.parent) {
    if (excludes.includes(o)) return true;
  }
  return false;
}

function toNonIndexedClone(geo) {
  return geo.index ? geo.toNonIndexed() : geo.clone();
}

/**
 * Merge every mesh under `group` into one mesh per material, preserving the
 * original world-local transforms. Subtrees rooted at objects in `excludes`
 * are left untouched (used for animated doors / hood / trunk / wheels).
 * Returns the list of newly created merged meshes.
 */
export function mergeGroupByMaterial(group, excludes = []) {
  if (!group) return [];
  group.updateWorldMatrix(true, true);
  _inv.copy(group.matrixWorld).invert();

  const buckets = new Map();
  const sources = [];
  group.traverse((obj) => {
    if (!obj.isMesh || Array.isArray(obj.material)) return;
    if (inExcludedSubtree(obj, excludes)) return;
    const mat = obj.material;
    const g = toNonIndexedClone(obj.geometry);
    _rel.multiplyMatrices(_inv, obj.matrixWorld);
    g.applyMatrix4(_rel);
    if (!g.hasAttribute('uv')) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    let b = buckets.get(mat);
    if (!b) { b = { geos: [], cast: false, receive: false }; buckets.set(mat, b); }
    b.geos.push(g);
    b.cast = b.cast || obj.castShadow;
    b.receive = b.receive || obj.receiveShadow;
    sources.push(obj);
  });

  for (const obj of sources) if (obj.parent) obj.parent.remove(obj);

  const out = [];
  for (const [mat, b] of buckets) {
    const geo = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    group.add(mesh);
    out.push(mesh);
  }
  return out;
}

/**
 * Merge every mesh under `group` into a single mesh using one shared vertex-
 * coloured material. Used for articulated humanoids: each rigid part (head,
 * torso, arms, legs) becomes exactly one draw call.
 */
export function mergeGroupVertexColor(group, material, excludes = []) {
  if (!group) return null;
  group.updateWorldMatrix(true, true);
  _inv.copy(group.matrixWorld).invert();

  const geos = [];
  const sources = [];
  group.traverse((obj) => {
    if (!obj.isMesh || Array.isArray(obj.material)) return;
    if (excludes.length && inExcludedSubtree(obj, excludes)) return;
    const g = toNonIndexedClone(obj.geometry);
    _rel.multiplyMatrices(_inv, obj.matrixWorld);
    g.applyMatrix4(_rel);
    if (g.hasAttribute('uv')) g.deleteAttribute('uv');
    if (g.hasAttribute('uv1')) g.deleteAttribute('uv1');
    if (g.hasAttribute('color')) g.deleteAttribute('color');
    const c = obj.material.color || { r: 1, g: 1, b: 1 };
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geos.push(g);
    sources.push(obj);
  });

  for (const obj of sources) if (obj.parent) obj.parent.remove(obj);
  if (!geos.length) return null;
  const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}
