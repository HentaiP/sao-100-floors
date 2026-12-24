/**
 * SAO 100 Floors — Floor 015 gorge scene: continuous cliffs, sea gate, ferry towers, decks and cables.
 *
 * Everything is placed from `scene_layout.json`, the same file the Blender master layout reads, so the
 * game and the reference renders cannot drift apart. Collision and walking never use these meshes: they
 * come from the pure functions in world-gorge.js.
 *
 * Draw calls: cliffs are cut along the gorge for frustum culling, every static timber / masonry model
 * shares one trim atlas and one BatchedMesh, harbour props share a second one.
 *
 * Fallback: the disc terrain is only lowered under the cliff meshes after all three have loaded. If one
 * is missing the analytic terrain stays, and decks / towers are drawn as simple timber and stone blocks.
 */

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import {
  NICHES, NICHE_FLOOR_Y,
  gorgeWestX, gorgeEastX, westUpperZ, eastUpperZ, noise2, ANCHOR, DECKS, GORGE_MESH_Z, SALT_PILLARS
} from './world-gorge.js';

const LAYOUT_URL = './scene_layout.json';
const DEMO_PREFIX = 'docs/demos/floor-015/';
const CLIFF_ASSETS = ['gorge_west_cliff', 'gorge_east_cliff', 'gorge_seabed_plateaus'];
const TRIM_ASSETS = [
  'sea_gate_fortress', 'ferry_winch_tower_west', 'ferry_winch_tower_east', 'cliff_stilt_house',
  'boardwalk_stilt_curved', 'trestle_bridge_cave', 'cliff_stone_stairs', 'wood_jetty_dock', 'ferry_stage', 'cliff_stair_house'
];
const HARBOUR_ASSETS = ['dock_crane', 'coastal_rowboat'];

/* ----------------------------------------------------------------------------
 * LAYOUT
 * -------------------------------------------------------------------------- */

let _layoutPromise = null;

/** Resolves to the parsed layout, or null when it cannot be read (callers keep their fallbacks). */
export function loadSceneLayout() {
  if (!_layoutPromise) {
    _layoutPromise = fetch(LAYOUT_URL)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((layout) => {
        if (!layout) console.warn('[Floor015] scene_layout.json missing; gorge scene keeps its block fallback');
        return layout;
      });
  }
  return _layoutPromise;
}

/** Placements of one asset id (used by the shared crate / lantern / handcart batches). */
export async function getLayoutPlacements(assetId) {
  const layout = await loadSceneLayout();
  return layout ? layout.placements.filter((p) => p.asset === assetId) : [];
}

/** World matrix of a placement: T * Ry * shear(y += slope * z) * S. */
function placementMatrix(p, out = new THREE.Matrix4()) {
  const c = Math.cos(p.rotationY || 0), s = Math.sin(p.rotationY || 0);
  const [sx, sy, sz] = p.scale || [1, 1, 1];
  const [x, y, z] = p.position;
  return out.set(
    c * sx, 0, s * sz, x,
    0, sy, (p.slope || 0) * sz, y,
    -s * sx, 0, c * sz, z,
    0, 0, 0, 1
  );
}

/** Sagging cable: straight line minus a parabola with the given mid-span sag. */
export function cablePoint(c, t, out = new THREE.Vector3()) {
  const a = c.from, b = c.to;
  return out.set(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - 4 * c.sag * t * (1 - t),
    a[2] + (b[2] - a[2]) * t
  );
}

/* ----------------------------------------------------------------------------
 * MATERIALS
 * -------------------------------------------------------------------------- */

/**
 * Rock that faces away from the sun stays dark. Without this the normal map lights single pixels of such a
 * face, which then flicker against the face's own entry in the shadow map.
 */
const SUN_FACING_LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  `getDirectionalLightInfo( directionalLight, directLight );
  directLight.color *= smoothstep(0.0, 0.18, dot(nonPerturbedNormal, directLight.direction));`
);

/** Filled once the cliff GLB has arrived; until then loose rocks keep the look of their own model. */
const looseRock = { map: { value: null }, ready: { value: 0 } };

/** Loose boulders take the cliff texture, projected in world space, so they read as pieces of the same rock. */
export function dressAsGorgeRock(material) {
  material.metalness = 0;
  material.metalnessMap = null;
  material.customProgramCacheKey = () => 'f015-loose-rock-v1';
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uCliff = looseRock.map;
    sh.uniforms.uCliffReady = looseRock.ready;
    sh.vertexShader = `varying vec3 vLrp;\n${sh.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 lrp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        lrp = instanceMatrix * lrp;
      #endif
      vLrp = (modelMatrix * lrp).xyz;`);
    sh.fragmentShader = `uniform sampler2D uCliff;\nuniform float uCliffReady;\nvarying vec3 vLrp;\n${sh.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      if (uCliffReady > 0.5) {
        vec3 n = abs(normalize(cross(dFdx(vLrp), dFdy(vLrp))));
        n = n * n * n; n /= n.x + n.y + n.z;
        vec3 q = vLrp / 9.0;
        vec3 a = texture2D(uCliff, q.zy).rgb * n.x + texture2D(uCliff, q.xz).rgb * n.y + texture2D(uCliff, q.xy).rgb * n.z;
        float fine = dot(texture2D(uCliff, q.zy * 3.7).rgb * n.x + texture2D(uCliff, q.xz * 3.7).rgb * n.y + texture2D(uCliff, q.xy * 3.7).rgb * n.z, vec3(0.2126, 0.7152, 0.0722));
        float l = dot(a, vec3(0.2126, 0.7152, 0.0722));
        a *= clamp(pow(l / 0.16, 1.2), 0.45, 1.8) * (0.55 + fine * 2.4);
        float dry = smoothstep(1.2, 2.6, vLrp.y) * smoothstep(0.35, 0.8, n.y);
        diffuseColor.rgb = mix(a * 1.25, vec3(0.70, 0.69, 0.66) * clamp(0.35 + l * 2.6, 0.0, 1.0), dry * 0.55);
      }`);
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Layered rock with salt crust, dry turf and tide staining. The masks were baked per vertex:
 * uv1 = (salt, turf), uv2 = (wet, occlusion). The same formula drives the Blender reference renders.
 */
function createGorgeMaterial({ map, normalMap, slabMap, uniforms, slabOnTop }) {
  const mat = new THREE.MeshStandardMaterial({
    map, normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughness: 0.93, metalness: 0,
    envMapIntensity: 0.9, side: THREE.FrontSide
  });
  mat.name = slabOnTop ? 'f015_gorge_rock' : 'f015_gorge_shore';
  mat.customProgramCacheKey = () => `f015-gorge-v3-${slabOnTop ? 'rock' : 'shore'}`;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSlab = { value: slabMap };
    sh.uniforms.uWaterLevel = uniforms.uWaterLevel;
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uRainWet = uniforms.uRainWet;
    sh.vertexShader = `
      attribute vec2 uv1;
      attribute vec2 uv2;
      varying vec4 vMask;
      varying vec3 vWp;
      varying vec3 vWn;
      ${sh.vertexShader}`.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vMask = vec4(uv1, uv2);
      vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vWn = normalize(mat3(modelMatrix) * objectNormal);`
    );
    sh.fragmentShader = `
      uniform sampler2D uSlab;
      uniform float uWaterLevel, uTime, uRainWet;
      varying vec4 vMask;
      varying vec3 vWp;
      varying vec3 vWn;
      const vec3 F15_LUM = vec3(0.2126, 0.7152, 0.0722);
      float f15Tide = 0.0, f15Relief = 0.0;
      ${sh.fragmentShader}`
      .replace(
        '#include <map_fragment>',
        `{
          float salt = vMask.x, turf = vMask.y, wet = vMask.z, ao = vMask.w;
          vec3 rk = texture2D(map, vMapUv).rgb;
          float rl = dot(rk, F15_LUM);
          float det = dot(texture2D(map, vMapUv * 4.3).rgb, F15_LUM) * 3.4;
          vec3 rock = rk * (det * 0.55 + 0.45) * vec3(1.07, 1.04, 1.0);
          float lum = rl;
          ${slabOnTop ? `
          // Baked masks are per vertex: a steep triangle must not inherit the turf of its flat neighbour.
          vec3 fx = dFdx(vWp), fy = dFdy(vWp);
          float flat01 = smoothstep(0.38, 0.68, abs(normalize(cross(fx, fy)).y));
          turf *= flat01;
          float up = clamp((vWn.y - 0.62) * 4.0, 0.0, 1.0) * flat01;
          if (up > 0.01) {
            vec3 slab = texture2D(uSlab, vWp.xz / 7.0).rgb;
            float fine = dot(texture2D(map, vWp.xz * 0.19).rgb, F15_LUM);
            slab = mix(slab, vec3(dot(slab, F15_LUM)), 0.45) * (0.55 + fine * 2.2);
            rock = mix(rock, slab * vec3(1.24, 1.18, 1.08) * (1.0 + 1.1 * smoothstep(9.0, 4.0, vWp.y)), up);
            lum = mix(rl, dot(slab, F15_LUM) * 1.7, up);
            // Salt spray dries in broad patches on the open rims, turf holds in the hollows between.
            float patchy = dot(texture2D(map, vWp.xz * 0.037 + 0.3).rgb, F15_LUM) * 2.6 + fine * 1.4;
            float dry = step(2.5, vWp.y);
            salt = max(salt, up * smoothstep(0.52, 1.02, patchy) * 0.92 * dry);
            turf = max(turf, up * smoothstep(0.66, 0.34, patchy) * 0.95 * smoothstep(19.0, 24.0, vWp.y));
          }` : ''}
          float streak = dot(texture2D(map, vMapUv * vec2(3.1, 0.45) + vec2(0.31, 0.17)).rgb, F15_LUM);
          float broad = dot(texture2D(map, vMapUv * vec2(0.83, 0.21) + vec2(0.57, 0.43)).rgb, F15_LUM);
          // Beds and joints read as light and dark bands from across the gorge.
          ${slabOnTop
    ? 'rock *= clamp(pow((lum * 0.45 + streak * 0.35 + broad * 0.20) / 0.175, 1.7), 0.34, 1.75);'
    : `// Foreshore: sun-bleached flats between darker joints, drier and paler on the higher plates.
          float plate = smoothstep(0.35, 1.7, vWp.y);
          float mottle = dot(texture2D(map, vWp.xz * 0.021 + 0.17).rgb, F15_LUM) + dot(texture2D(map, vWp.xz * 0.083).rgb, F15_LUM);
          rock = mix(vec3(dot(rock, F15_LUM)), rock, 0.78) * vec3(1.05, 1.02, 0.95) * mix(2.3, 3.5, plate) * clamp(mottle / 0.20, 0.55, 1.7);
          salt = max(salt, 0.42 * plate * smoothstep(0.17, 0.32, mottle));`}
          float k = salt * 1.25 + lum * 1.5 + streak * 2.2 + broad * 2.4;
          float crust = clamp((k - 1.52) * 1.25, 0.0, 1.0) * clamp(salt * 2.2, 0.0, 1.0) * 0.93;
          vec3 c = mix(rock, vec3(0.80, 0.79, 0.765) * clamp(lum * 3.1 + 0.20, 0.0, 1.06), crust);
          float tb = clamp((turf * 1.6 + lum * 1.6 - 0.95) * 2.4, 0.0, 1.0) * clamp(turf * 2.0, 0.0, 1.0);
          c = mix(c, mix(vec3(0.045, 0.047, 0.016), vec3(0.190, 0.165, 0.075), clamp(det * 0.62, 0.0, 1.0)), tb);
          c = mix(c, vec3(0.022, 0.025, 0.017), wet * 0.34);

          // Live tide: rock below and 1.6 m above the water line is damp, with a thin line of foam.
          float lap = sin(vWp.x * 0.31 + vWp.z * 0.27 + uTime * 1.6) * 0.07 + (streak - 0.18) * 0.9;
          float above = vWp.y - uWaterLevel;
          f15Tide = (1.0 - smoothstep(0.05, ${slabOnTop ? '1.6' : '0.9'} + lap * 2.0, above)) * (1.0 - tb * 0.5);
          c *= mix(vec3(1.0), vec3(0.56, 0.60, 0.62), f15Tide);
          c *= mix(1.0, 0.78, uRainWet * (1.0 - f15Tide));
          float foam = smoothstep(0.34, 0.0, abs(above - 0.10 - lap)) * smoothstep(0.10, 0.34, streak + broad * 0.6);
          c = mix(c, vec3(0.78, 0.84, 0.86), foam * 0.72 * smoothstep(0.84, 0.60, vWn.y));
          f15Relief = det;
          diffuseColor.rgb = c * ao;
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness - 0.35 * vMask.z;
        roughnessFactor = mix(roughnessFactor, 0.50, max(f15Tide, uRainWet * 0.45));`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          float fade = 1.0 - smoothstep(10.0, 46.0, length(vViewPosition));
          if (fade > 0.01) {
            vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
            vec3 r1 = cross(py, normal), r2 = cross(normal, px);
            float dt = dot(px, r1);
            vec3 g = sign(dt) * (dFdx(f15Relief) * r1 + dFdy(f15Relief) * r2);
            normal = normalize(abs(dt) * normal - g * 0.07 * fade);
          }
        }`
      )
      .replace('#include <lights_fragment_begin>', SUN_FACING_LIGHTS)
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix(1.0, vMask.w, 0.55);
        reflectedLight.indirectSpecular *= vMask.w;`
      );
  };
  return mat;
}

/* ----------------------------------------------------------------------------
 * TERRAIN UNDER THE CLIFF MESHES
 * -------------------------------------------------------------------------- */

/**
 * Lowers disc-terrain vertices that the gorge meshes cover: the whole gorge floor, and plateau vertices
 * whose cell would otherwise bridge a cliff edge. Original normals are kept on purpose.
 */
function sinkTerrainUnderGorge(terrain, ramps) {
  const attr = terrain.geometry.attributes.position;
  const a = attr.array;
  const n = Math.round(Math.sqrt(attr.count));
  const src = new Float32Array(attr.count);
  for (let i = 0; i < attr.count; i++) src[i] = a[i * 3 + 1];
  const nearRamp = (x, z) => {
    for (const r of ramps) {
      const dx = r.bx - r.ax, dz = r.bz - r.az;
      const t = Math.max(0, Math.min(1, ((x - r.ax) * dx + (z - r.az) * dz) / (dx * dx + dz * dz)));
      if (Math.hypot(x - r.ax - dx * t, z - r.az - dz * t) < r.halfW + 8) return true;
    }
    return false;
  };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i, x = a[k * 3], z = a[k * 3 + 2];
      if (z < GORGE_MESH_Z[0] || z > GORGE_MESH_Z[1]) continue;
      const d = x < 0 ? gorgeWestX(z) - x : x - gorgeEastX(z);
      if (d < 0) { a[k * 3 + 1] = -2.5; continue; }
      const face = x < 0
        ? (x > -147 ? Math.abs(z - westUpperZ(x)) : 1e9)
        : (x < 140 ? Math.abs(z - eastUpperZ(x)) : 1e9);
      const nearAnchor = Math.hypot(x - ANCHOR.x, z - ANCHOR.z) < 22;
      if (d >= 12 && face >= 12 && !nearAnchor && !nearRamp(x, z)) continue;
      let lo = src[k];
      const ring = nearAnchor || face < 12 ? 2 : 1; // tall walls need a wider margin than one 3.9 m cell
      for (let v = -ring; v <= ring; v++) {
        for (let u = -ring; u <= ring; u++) {
          const jj = j + v, ii = i + u;
          if (jj >= 0 && jj < n && ii >= 0 && ii < n) lo = Math.min(lo, src[jj * n + ii]);
        }
      }
      if (src[k] - lo > 3) a[k * 3 + 1] = lo - 1.5;
    }
  }
  attr.needsUpdate = true;
}

/* ----------------------------------------------------------------------------
 * GEOMETRY HELPERS
 * -------------------------------------------------------------------------- */

/**
 * Clears rock out of the walkways: tops that bulge over a stair or deck are pressed below it,
 * faces that lean into the way are moved back to its edge.
 */
function clearWalkways(geometry, ramps) {
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array;
  // Seam vertices share a place but not a normal; they must move together or the rock tears open.
  const key = (i) => `${Math.round(p[i] * 50)},${Math.round(p[i + 1] * 50)},${Math.round(p[i + 2] * 50)}`;
  const keys = [], up = new Map();
  for (let i = 0; i < p.length; i += 3) {
    const k = key(i);
    keys.push(k);
    up.set(k, Math.min(up.get(k) ?? 1, n[i + 1]));
  }
  const ways = ramps.map((r) => ({
    ax: r.ax, az: r.az, ay: r.startY, bx: r.bx, bz: r.bz, by: r.endY, reach: r.halfW + 0.8, headroom: 60, sink: 0.8, t0: 0.03, t1: 0.97
  }));
  for (const d of DECKS) {
    for (let k = 0; k < d.pts.length - 1; k++) {
      const a = d.pts[k], b = d.pts[k + 1];
      ways.push({ ax: a[0], ay: a[1], az: a[2], bx: b[0], by: b[1], bz: b[2], reach: d.half + 1.1, headroom: 3.0, sink: 0.5, t0: 0, t1: 1 });
    }
  }
  for (const w of ways) {
    const dx = w.bx - w.ax, dz = w.bz - w.az, l2 = dx * dx + dz * dz;
    for (let i = 0; i < p.length; i += 3) {
      const t = ((p[i] - w.ax) * dx + (p[i + 2] - w.az) * dz) / l2;
      if (t < w.t0 || t > w.t1) continue;
      const ox = p[i] - w.ax - dx * t, oz = p[i + 2] - w.az - dz * t, off = Math.hypot(ox, oz);
      const y = w.ay + (w.by - w.ay) * t;
      if (off > w.reach || p[i + 1] < y - w.sink || p[i + 1] > y + w.headroom) continue;
      if (up.get(keys[i / 3]) > 0.45 || w.headroom > 10 || off < 0.4) {
        p[i + 1] = y - w.sink;
      } else {
        p[i] += (ox / off) * (w.reach - off);
        p[i + 2] += (oz / off) * (w.reach - off);
      }
    }
  }
  return geometry;
}

/** One GLB mesh as an indexed float geometry in model space. `masks` keeps the baked rock masks. */
function bakeMesh(o, masks = false) {
  const src = o.geometry.attributes, count = src.position.count;
  const nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
  const v = new THREE.Vector3();
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(src.position, i).applyMatrix4(o.matrixWorld).toArray(pos, i * 3);
    v.fromBufferAttribute(src.normal, i).applyMatrix3(nm).normalize().toArray(nor, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  for (const name of masks ? ['uv', 'uv1', 'uv2'] : ['uv']) {
    const a = src[name], out = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) { out[i * 2] = a.getX(i); out[i * 2 + 1] = a.getY(i); }
    g.setAttribute(name, new THREE.BufferAttribute(out, 2));
  }
  const index = o.geometry.index;
  g.setIndex(index ? Array.from(index.array) : Array.from({ length: count }, (_, i) => i));
  return g;
}

/** All meshes of a GLB merged into one geometry, with the first material found. */
function bakeModelGeometry(gltf) {
  gltf.scene.updateMatrixWorld(true);
  const parts = [];
  let material = null;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    material ??= Array.isArray(o.material) ? o.material[0] : o.material;
    parts.push(bakeMesh(o));
  });
  if (!parts.length) return null;
  const geometry = parts.length === 1 ? parts[0] : BufferGeometryUtils.mergeGeometries(parts, false);
  return { geometry, material };
}

/** Cliff sections in one draw call; sections outside the view are still skipped. */
function buildSectionBatch(name, geometries, material, castShadow) {
  let verts = 0, idx = 0;
  for (const g of geometries) { verts += g.attributes.position.count; idx += g.index.count; }
  const batch = new THREE.BatchedMesh(geometries.length, verts, idx, material);
  batch.name = name;
  const identity = new THREE.Matrix4();
  for (const g of geometries) {
    batch.setMatrixAt(batch.addInstance(batch.addGeometry(g)), identity);
    g.dispose();
  }
  batch.computeBoundingBox();
  batch.computeBoundingSphere();
  batch.castShadow = castShadow;
  batch.receiveShadow = true;
  return batch;
}

/**
 * Salt columns of the sluice approach: bedded, undercut and leaning, in the same rock material as the cliffs
 * (uv in 26 m tiles, uv1 = salt / turf, uv2 = wet / light), so they cost no extra draw call.
 */
function buildSaltPillars(heightAt) {
  const RADIAL = 10, TILE = 26;
  const beds = [ // [height 0..1, radius]: hard beds stand proud, soft joints are eaten back
    [-0.08, 1.42], [0.05, 1.30], [0.08, 0.98], [0.21, 1.16], [0.25, 0.86], [0.42, 1.04], [0.45, 0.74],
    [0.60, 0.90], [0.64, 0.64], [0.78, 0.76], [0.82, 0.48], [0.94, 0.52], [1.0, 0.06]
  ];
  const parts = SALT_PILLARS.map(([x, z, h], n) => {
    const base = heightAt(x, z), pos = [], uv = [], uv1 = [], uv2 = [], index = [];
    beds.forEach(([t, r], j) => {
      const y = base + t * h, lean = Math.max(0, t) * 0.55;
      for (let i = 0; i <= RADIAL; i++) {
        const k = i % RADIAL, a = (k / RADIAL) * Math.PI * 2 + n;
        const rr = r * (0.80 + 0.42 * noise2(k * 1.7 + n * 9.1, j * 0.55 + n)) * (h > 10 ? 1.08 : 1);
        pos.push(x + Math.cos(a) * rr + Math.cos(n * 2.3) * lean, y + (noise2(k * 2.3, j + n * 5) - 0.5) * 0.22, z + Math.sin(a) * rr + Math.sin(n * 2.3) * lean);
        uv.push((i / RADIAL) * 7.2 / TILE + n * 0.37, y / TILE);
        uv1.push(Math.min(1, Math.max(0, t * 1.5)) * 0.9, 0);
        uv2.push(1 - Math.min(1, Math.max(0, (t - 0.02) / 0.10)), j % 2 ? 1 : 0.72);
      }
    });
    const row = RADIAL + 1;
    for (let j = 0; j < beds.length - 1; j++) {
      for (let i = 0; i < RADIAL; i++) {
        const a = j * row + i;
        index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
    g.setAttribute('uv2', new THREE.Float32BufferAttribute(uv2, 2));
    g.setIndex(index);
    const flat = g.toNonIndexed();
    g.dispose();
    flat.computeVertexNormals();
    return flat;
  });
  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.setIndex(Array.from({ length: merged.attributes.position.count }, (_, i) => i));
  return merged;
}

/**
 * Sea stack round a free-standing refuge pier: bedded rock that hugs the masonry on the ladder side and swells
 * everywhere else, with a spur behind the shelter. Same attributes as the salt columns, so it joins their section.
 */
function buildRefugeStacks(heightAt) {
  const TILE = 26;
  const column = (cx, cz, hx, hz, y0, y1, swell, seed, salt) => {
    const ring = [];
    const side = (ax, az, bx, bz, nx, nz, n) => { for (let i = 0; i < n; i++) ring.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n, nx, nz]); };
    side(hx, -hz, hx, hz, 1, 0, 8); side(hx, hz, -hx, hz, 0, 1, 7); side(-hx, hz, -hx, -hz, -1, 0, 8); side(-hx, -hz, hx, -hz, 0, -1, 7);
    for (const i of [0, 8, 15, 23]) { ring[i][2] = Math.sign(ring[i][0]) * 0.75; ring[i][3] = Math.sign(ring[i][1]) * 0.75; }
    const beds = [];
    for (let y = y0, j = 0; y < y1 - 0.7; j++) { // hard bed, then a joint eaten back
      const thick = 1.1 + 1.7 * noise2(seed + j * 3.1, 7.7);
      beds.push([y, 0.62], [Math.min(y1 - 0.3, y + thick), 0.50], [Math.min(y1 - 0.15, y + thick + 0.22), 0.06]);
      y += thick + 0.42;
    }
    beds.push([y1 - 0.12, 0.34], [y1, 0.16]);
    const n = ring.length, pos = [], uv = [], uv1 = [], uv2 = [], index = [];
    beds.forEach(([y, r], j) => {
      const t = (y - y0) / (y1 - y0);
      for (let i = 0; i <= n; i++) {
        const [px, pz, nx, nz] = ring[i % n], k = i % n;
        const lump = noise2(k * 0.62 + seed, y * 0.21 + seed), chip = noise2(k * 1.9 + seed * 3, j * 1.3);
        const g = 0.09 + swell(px, pz) * (r * (0.35 + 1.25 * lump) + 0.38 * chip + 1.5 * Math.max(0, 0.16 - t) * (1 + lump));
        pos.push(cx + px + nx * g, y + (j && j < beds.length - 1 ? (chip - 0.5) * 0.16 : 0), cz + pz + nz * g);
        uv.push((i / n) * (hx + hz) * 4 / TILE + seed * 0.37, y / TILE);
        uv1.push(salt * Math.min(1, Math.max(0, 1.3 - t)) * (0.55 + 0.6 * lump), 0);
        uv2.push(1 - Math.min(1, Math.max(0, (t - 0.02) / 0.10)), r > 0.1 ? 1 : 0.62);
      }
    });
    const row = n + 1;
    for (let j = 0; j < beds.length - 1; j++) for (let i = 0; i < n; i++) {
      const a = j * row + i;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
    const top = (beds.length - 1) * row, mid = pos.length / 3;
    pos.push(cx, y1 + 0.012, cz); uv.push(seed, y1 / TILE); uv1.push(0.2, 0); uv2.push(0, 1);
    for (let i = 0; i < n; i++) index.push(top + i, mid, top + i + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
    g.setAttribute('uv2', new THREE.Float32BufferAttribute(uv2, 2));
    g.setIndex(index);
    const flat = g.toNonIndexed();
    g.dispose();
    flat.computeVertexNormals();
    return flat;
  };
  const parts = NICHES.filter((n) => n.pier).flatMap((n) => {
    const clear = (x, z) => (x * n.dir > 3.7 ? THREE.MathUtils.smoothstep(Math.abs(z), 1.5, 3.1) : 1); // rungs and rails stay free
    const x0 = n.x - n.dir * 0.35, foot = Math.min(...[-5, 0, 5].flatMap((a) => [-5, 5].map((b) => heightAt(x0 + a, n.z + b))));
    return [
      column(x0, n.z, 3.82, 4.52, foot - 1.2, NICHE_FLOOR_Y, clear, 3.7, 0.75),
      column(n.x - n.dir * 3.35, n.z, 0.68, 4.2, NICHE_FLOOR_Y - 0.5, 24.35, (x) => (x * n.dir > 0 ? 0.15 : 0.9), 9.2, 0.1)
    ];
  });
  if (!parts.length) return null;
  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.setIndex(Array.from({ length: merged.attributes.position.count }, (_, i) => i));
  return merged;
}

/** Copy of a deck or stair module without the rail on one side, for the spot where another way leaves it. */
function openRail(asset, geometry, side) {
  const stairs = asset === 'cliff_stone_stairs'; // treads fall 0.9 m per metre, the curb stands on them
  const p = geometry.attributes.position, idx = geometry.index.array, keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    let out = Infinity, lo = Infinity, hi = -Infinity;
    for (let k = 0; k < 3; k++) {
      const v = idx[i + k], y = p.getY(v) + (stairs ? 0.9 * p.getZ(v) : 0);
      out = Math.min(out, p.getX(v) * side);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    const rail = stairs ? out > 2.04 && hi > 0.35 : out > 0.9 && lo > 0.06;
    if (!rail) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  const g = geometry.clone();
  g.setIndex(keep);
  return g;
}

/** Copy of a module mirrored left to right (a negative instance scale would turn the lighting inside out). */
function mirrorX(geometry) {
  const g = geometry.clone();
  for (const a of [g.attributes.position, g.attributes.normal]) {
    for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  }
  const idx = Array.from(g.index.array);
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  g.setIndex(idx);
  return g;
}

/** One BatchedMesh for every placement of the given baked models: a single multi-draw call. */
function buildBatch(name, baked, placements, material) {
  const key = (p) => (p.openSide ? `${p.asset}/${p.openSide}` : p.mirror ? `${p.asset}/mirror` : p.asset);
  for (const p of placements) {
    if (!baked.has(p.asset) || baked.has(key(p))) continue;
    baked.set(key(p), p.mirror ? mirrorX(baked.get(p.asset)) : openRail(p.asset, baked.get(p.asset), p.openSide));
  }
  let verts = 0, idx = 0;
  for (const g of baked.values()) { verts += g.attributes.position.count; idx += g.index.count; }
  const items = placements.filter((p) => baked.has(p.asset));
  if (!items.length) return null;
  const batch = new THREE.BatchedMesh(items.length, verts, idx, material);
  batch.name = name;
  const geoId = new Map();
  for (const [asset, g] of baked) geoId.set(asset, batch.addGeometry(g));
  const m = new THREE.Matrix4();
  const instances = items.map((p) => {
    const id = batch.addInstance(geoId.get(key(p)));
    batch.setMatrixAt(id, placementMatrix(p, m));
    return { id, p };
  });
  batch.computeBoundingBox();
  batch.computeBoundingSphere();
  batch.receiveShadow = true;
  batch.castShadow = true;
  return { batch, instances };
}

/** Cables, their hangers and the plank ramps between decks, merged with vertex colours. */
function buildCablesAndPlanks(cables) {
  const parts = [];
  const col = new THREE.Color();
  const add = (geo, hex) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    col.setHex(hex);
    for (let i = 0; i < n; i++) {
      const k = 0.86 + 0.28 * noise2(g.attributes.position.getX(i) * 1.7, g.attributes.position.getZ(i) * 1.7 + g.attributes.position.getY(i));
      c[i * 3] = col.r * k; c[i * 3 + 1] = col.g * k; c[i * 3 + 2] = col.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.deleteAttribute('uv');
    parts.push(g);
  };
  for (const c of cables) {
    const pts = [];
    for (let i = 0; i <= 20; i++) pts.push(cablePoint(c, i / 20));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, c.radius, 5, false), 0x4a4640);
  }
  const dummy = new THREE.Object3D();
  const box = (x, y, z, sx, sy, sz, yaw, pitch, hex) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(-pitch, yaw, 0, 'YXZ');
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    add(new THREE.BoxGeometry(1, 1, 1).applyMatrix4(dummy.matrix), hex);
  };
  for (const d of DECKS) {
    if (d.kind !== 'plank') continue;
    const [a, b] = d.pts;
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const run = Math.hypot(dx, dz), len = Math.hypot(run, dy);
    const yaw = Math.atan2(dx, dz), pitch = Math.atan2(dy, run);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const steps = Math.max(5, Math.round(len / 0.34));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      box(a[0] + dx * t, a[1] + dy * t - 0.05, a[2] + dz * t, d.half * 2, 0.09, 0.28, yaw, Math.abs(dy / run) > 0.4 ? 0 : pitch, i % 3 ? 0x4b3828 : 0x574230);
    }
    for (const s of [-1, 1]) {
      if (!((d.rails ?? 3) & (s < 0 ? 1 : 2))) {
        const ex = rx * (d.half - 0.1) * s, ez = rz * (d.half - 0.1) * s;
        box((a[0] + b[0]) / 2 + ex, (a[1] + b[1]) / 2 - 0.18, (a[2] + b[2]) / 2 + ez, 0.12, 0.24, len, yaw, pitch, 0x3a2a1d);
        continue;
      }
      const ox = rx * (d.half - 0.06) * s, oz = rz * (d.half - 0.06) * s;
      const mx = (a[0] + b[0]) / 2 + ox, mz = (a[2] + b[2]) / 2 + oz, my = (a[1] + b[1]) / 2;
      box(mx, my - 0.18, mz, 0.12, 0.24, len, yaw, pitch, 0x3a2a1d);
      box(mx, my + 0.95, mz, 0.07, 0.07, len, yaw, pitch, 0x46341f);
      for (const t of [0.04, 0.5, 0.96]) {
        box(a[0] + dx * t + ox, a[1] + dy * t + 0.42, a[2] + dz * t + oz, 0.11, 1.12, 0.11, yaw, 0, 0x3a2a1d);
      }
    }
  }
  for (const n of NICHES) {
    // Tide shelter: plank floor and pent roof on four posts, rails with a gap at the ladder.
    const yaw = n.dir * Math.PI / 2; // local +Z points to the gorge
    for (let i = 0; i < 13; i++) {
      const z = n.z - 4.3 + 0.662 * (i + 0.5), hex = i % 3 ? 0x4b3828 : 0x574230;
      if (!n.pier) box(n.x, NICHE_FLOOR_Y - 0.06, z, 0.63, 0.12, 7.2, yaw, 0, hex);
      box(n.x, 24.72, z, 0.63, 0.1, 7.7, yaw, -0.15, i % 2 ? 0x40301f : 0x4b3828);
    }
    for (const sx of [-3.2, 0, 3.2]) {
      if (!n.pier) box(n.x + sx, NICHE_FLOOR_Y - 0.27, n.z, 0.24, 0.3, 8.5, 0, 0, 0x3a2a1d);
      if (sx) box(n.x + sx, 24.5 - sx * n.dir * 0.15, n.z, 0.22, 0.26, 8.5, 0, 0, 0x3a2a1d);
    }
    for (const sx of [-3.2, 3.2]) for (const sz of [-3.95, 3.95]) box(n.x + sx, 22.45 - sx * n.dir * 0.07, n.z + sz, 0.28, 4.1, 0.28, 0, 0, 0x3a2a1d);
    for (const y of [0.55, 1.05]) {
      for (const s of [-1, 1]) {
        box(n.x + n.dir * 3.3, NICHE_FLOOR_Y + y, n.z + s * 2.45, 0.08, 0.09, 2.9, 0, 0, 0x46341f);
        box(n.x, NICHE_FLOOR_Y + y, n.z + s * 4.0, 6.4, 0.09, 0.08, 0, 0, 0x46341f);
      }
    }
    for (const s of [-1, 1]) box(n.x + n.dir * 3.3, NICHE_FLOOR_Y + 0.55, n.z + s * 1.0, 0.16, 1.15, 0.16, 0, 0, 0x3a2a1d);
    if (!n.pier) for (const sz of [-3.4, 0, 3.4]) box(n.x + n.dir * 0.1, NICHE_FLOOR_Y - 3.6, n.z + sz, 0.32, 0.32, 9.0, yaw, 0.82, 0x3a2a1d);
  }
  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.05 }));
  mesh.name = 'f015_cables_planks';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Plain timber decks and stone blocks, shown when the detailed models cannot be loaded. */
function buildBlockFallback(mats, layout) {
  const root = new THREE.Group();
  root.name = 'f015_gorge_block_fallback';
  const wood = [], stone = [];
  const o = new THREE.Object3D();
  const push = (list, x, y, z, sx, sy, sz, yaw = 0, pitch = 0) => {
    o.position.set(x, y, z);
    o.rotation.set(-pitch, yaw, 0, 'YXZ');
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    list.push(new THREE.BoxGeometry(1, 1, 1).toNonIndexed().applyMatrix4(o.matrix));
  };
  for (const d of DECKS) {
    if (d.kind === 'plank' || d.kind === 'wall') continue;
    for (let i = 0; i < d.pts.length - 1; i++) {
      const a = d.pts[i], b = d.pts[i + 1];
      const run = Math.hypot(b[0] - a[0], b[2] - a[2]);
      push(wood, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.12, (a[2] + b[2]) / 2, d.half * 2, 0.24,
        Math.hypot(run, b[1] - a[1]) + 0.3, Math.atan2(b[0] - a[0], b[2] - a[2]), Math.atan2(b[1] - a[1], run));
      push(wood, a[0], a[1] - 3, a[2], 0.4, 6, 0.4);
    }
  }
  if (layout) {
    push(stone, -61.5, 34.1, 0, 12, 4, 6.4); push(wood, -58, 40, 0, 5, 8, 5);
    push(stone, 60.7, 30.1, 0, 11.6, 4, 7); push(wood, 58, 36, 0, 5, 8, 5);
    push(stone, -11.2, 11, -118, 11.6, 26, 12.6); push(stone, 9.9, 11, -118, 11.4, 26, 12.6);
    push(stone, -0.7, 19, -118, 12, 7, 7);
    push(stone, -30, 10, -118, 29, 24, 6.4); push(stone, 25, 10, -118, 21, 24, 6.4);
  }
  for (const [list, mat] of [[wood, mats.wood], [stone, mats.basalt]]) {
    if (!list.length) continue;
    const m = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(list, false), mat);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
  }
  return root;
}

/* ----------------------------------------------------------------------------
 * SOLID SHAPES
 * -------------------------------------------------------------------------- */

function addSceneColliders(layout, circle, box) {
  // Sea gate: two square towers, curtain walls run into both cliffs, a 9.8 m wide passage in the middle.
  // Below the wall walk everything is solid; above it only the tower sides beside the passage.
  box(-11.2, -118, 5.8, 6.3, 0, -3, 21.2); box(9.9, -118, 5.7, 6.3, 0, -3, 21.2);
  box(-31, -118, 15, 3.9, 0, -3, 21.2); box(22.8, -118, 9.2, 3.9, 0, -3, 21.2);
  for (const x of [-11, 9.6]) for (const side of [-1, 1]) box(x, -118 + side * 2.95, 4.1, 1.55, 0, 21.2, 31);
  // Ferry towers on their stone bases.
  box(-61.55, 0, 6.05, 3.25, 0, 30, 46); box(60.7, 0, 5.8, 3.55, 0, 26, 42);
  if (!layout) return;
  for (const p of layout.placements) {
    const [x, y, z] = p.position, c = Math.cos(p.rotationY || 0), s = Math.sin(p.rotationY || 0);
    if (p.asset === 'cliff_stilt_house') {
      const lx = p.mirror ? 0.2 : -0.2;
      box(x + lx * c - 0.8 * s, z - lx * s - 0.8 * c, 2.0, 2.15, p.rotationY, y + 3, y + 8.5);
    }
    else if (p.asset === 'cliff_stair_house') box(x, z, 2.2, 2.1, p.rotationY, y - 1, y + 5);
    else if (p.asset === 'dock_crane') circle(x, z, 0.7, y - 0.5, y + 5);
    else if (p.asset === 'harbor_salt_crates') circle(x, z, 0.8 * (p.scale?.[0] ?? 1), y - 0.5, y + 1.8);
    else if (p.asset === 'salt_handcart_cluster') circle(x, z, 1.15, y - 0.5, y + 2.2);
    else if (p.asset === 'harbor_lantern_post') circle(x, z, 0.4, y - 0.5, y + 4.2);
  }
}

/* ----------------------------------------------------------------------------
 * ENTRY POINT
 * -------------------------------------------------------------------------- */

/**
 * @param {object} o
 * @param {THREE.Scene} o.scene
 * @param {THREE.Mesh} o.terrain disc terrain, lowered under the cliffs once they exist
 * @param {object} o.loader GLTF loader with the meshopt decoder
 * @param {(material: THREE.Material) => void} o.decorateTrim coastal weathering for timber / masonry
 * @param {(object: THREE.Object3D) => Promise<void>} o.prepare compiles shaders before a model is shown
 */
export function buildFloor15Scene({
  heightAt,
  scene, terrain, mats, loader, ramps, terrainUniforms, decorateTrim, bloomLayer,
  addCircleCollider, addBoxCollider, addHalo, prepare = async () => {}, onUpdate = () => {}
}) {
  const root = new THREE.Group();
  root.name = 'f015_gorge_scene';
  scene.add(root);

  // The cage exists from the first frame because the ferry logic needs its position.
  const cage = new THREE.Group();
  cage.name = 'f015_ferry_cage';
  cage.userData = { phase: 0.0, zOffset: 0 };
  const boxCage = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 2.6), mats.wood);
  deck.position.y = -0.09;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.16, 2.7), mats.wood);
  roof.position.y = 2.7;
  boxCage.add(deck, roof);
  for (const [px, pz] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.7, 0.14), mats.steel);
    post.position.set(px, 1.35, pz);
    boxCage.add(post);
  }
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), mats.lanternGlow);
  lantern.position.set(0, 2.35, 0);
  lantern.layers.enable(bloomLayer);
  cage.add(boxCage, lantern);
  scene.add(cage);

  const ferry = {
    // Used until the layout arrives; identical to the values in scene_layout.json.
    track: { from: [-55.4, 38.39, 0], to: [55.4, 33.63, 0], sag: 4.5 },
    hang: 4.54, dockX: 46.5
  };
  const _p = new THREE.Vector3();
  const floats = [];
  const status = { layout: false, cliffs: false, trim: false, failed: [] };

  const loadGlb = (path) => new Promise((resolve) => {
    loader.load(path, resolve, undefined, () => { status.failed.push(path); resolve(null); });
  });
  const show = async (obj) => {
    try { await prepare(obj); } catch { /* the object still renders, only later */ }
    root.add(obj);
    onUpdate();
  };

  const ready = (async () => {
    const layout = await loadSceneLayout();
    addSceneColliders(layout, addCircleCollider, addBoxCollider);
    if (!layout) {
      root.add(buildBlockFallback(mats, null));
      onUpdate();
      return status;
    }
    status.layout = true;
    const url = (id) => `./${layout.assets[id].assetPath.replace(DEMO_PREFIX, '')}`;
    const of = (id) => layout.placements.filter((p) => p.asset === id);
    const track = layout.cables.find((c) => c.id === layout.ferry.track[0]);
    ferry.track = { ...track, from: [track.from[0], track.from[1], 0], to: [track.to[0], track.to[1], 0] };
    ferry.hang = layout.ferry.hang;
    ferry.dockX = Math.abs(layout.ferry.dockWest[0]);
    for (const p of of('harbor_lantern_post')) addHalo(p.position[0], p.position[1] + 3.35, p.position[2], 2.2);

    const cliffs = Promise.all(CLIFF_ASSETS.map((id) => loadGlb(url(id)))).then(async (glbs) => {
      if (glbs.some((g) => !g)) { // keep the analytic terrain
        root.add(new THREE.Mesh(buildSaltPillars(heightAt), mats.basalt));
        return;
      }
      const find = (g, name) => {
        let m = null;
        g.scene.traverse((o) => { if (!m && o.isMesh && o.material.name.startsWith(name)) m = o.material; });
        return m;
      };
      const rockSrc = find(glbs[0], 'gorge_rock'), shoreSrc = find(glbs[2], 'gorge_shore');
      for (const t of [rockSrc.map, rockSrc.normalMap, shoreSrc.map, shoreSrc.normalMap]) {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
      }
      looseRock.map.value = rockSrc.map;
      looseRock.ready.value = 1;
      const shared = { slabMap: shoreSrc.map, uniforms: terrainUniforms };
      const rock = createGorgeMaterial({ map: rockSrc.map, normalMap: rockSrc.normalMap, slabOnTop: true, ...shared });
      const shore = createGorgeMaterial({ map: shoreSrc.map, normalMap: shoreSrc.normalMap, slabOnTop: false, ...shared });
      const rockParts = [], shoreParts = [];
      for (const g of glbs) {
        g.scene.updateMatrixWorld(true);
        g.scene.traverse((o) => {
          if (!o.isMesh) return;
          if (o.material.name.startsWith('gorge_shore')) shoreParts.push(bakeMesh(o, true));
          else rockParts.push(clearWalkways(bakeMesh(o, true), ramps));
        });
      }
      // last section: bakeh.py leaves it out of the height field
      const extras = [buildSaltPillars(heightAt), buildRefugeStacks(heightAt)].filter(Boolean);
      rockParts.push(extras.length > 1 ? BufferGeometryUtils.mergeGeometries(extras, false) : extras[0]);
      const group = new THREE.Group();
      group.name = 'f015_gorge_cliffs';
      group.add(
        buildSectionBatch('f015_gorge_rock', rockParts, rock, true),
        buildSectionBatch('f015_gorge_shore', shoreParts, shore, false)
      );
      await show(group);
      sinkTerrainUnderGorge(terrain, ramps);
      status.cliffs = true;
      onUpdate();
    });

    const trim = Promise.all(TRIM_ASSETS.map((id) => loadGlb(url(id)))).then(async (glbs) => {
      const baked = new Map();
      let material = null;
      glbs.forEach((g, i) => {
        const b = g && bakeModelGeometry(g);
        if (!b) return;
        baked.set(TRIM_ASSETS[i], b.geometry);
        material ??= b.material;
      });
      if (baked.size < TRIM_ASSETS.length) root.add(buildBlockFallback(mats, layout));
      if (!material) return;
      material.side = THREE.DoubleSide;
      material.vertexColors = false;
      for (const t of [material.map, material.normalMap, material.roughnessMap]) if (t) t.anisotropy = 8;
      decorateTrim(material);
      const built = buildBatch('f015_trim_batch', baked, layout.placements, material);
      baked.forEach((g) => g.dispose());
      if (built) await show(built.batch);
      status.trim = true;
    });

    const harbour = Promise.all(HARBOUR_ASSETS.map((id) => loadGlb(url(id)))).then(async (glbs) => {
      const baked = new Map();
      let material = null;
      glbs.forEach((g, i) => {
        const b = g && bakeModelGeometry(g);
        if (!b) return;
        baked.set(HARBOUR_ASSETS[i], b.geometry);
        material ??= b.material;
      });
      if (!material) return;
      material.side = THREE.DoubleSide;
      const built = buildBatch('f015_harbour_batch', baked, layout.placements, material);
      if (!built) return;
      built.instances.forEach(({ id, p }) => {
        if (p.floats) floats.push({ batch: built.batch, id, p, m: new THREE.Matrix4(), ground: p.position[1] });
      });
      await show(built.batch);
    });

    const cables = show(buildCablesAndPlanks(layout.cables));

    const cageModel = loadGlb(url('cable_cage')).then(async (g) => {
      if (!g) return;
      const b = new THREE.Box3().setFromObject(g.scene);
      const s = layout.ferry.scale;
      g.scene.scale.multiplyScalar(s);
      g.scene.position.set(-(b.min.x + b.max.x) / 2 * s, -b.min.y * s - 0.10, -(b.min.z + b.max.z) / 2 * s);
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        // The source model is fully metallic, so its timber mirrors the pale sky. Dark tarred oak instead.
        const mat = o.material;
        mat.metalness = 0.12; mat.roughness = 0.9; mat.color.setHex(0x9a7050); mat.envMapIntensity = 0.7;
      });
      try { await prepare(g.scene); } catch { /* shown anyway */ }
      cage.add(g.scene);
      boxCage.visible = false;
      onUpdate();
    });

    await Promise.all([cliffs, trim, harbour, cables, cageModel]);
    if (status.failed.length) console.warn('[Floor015] gorge scene fallbacks active for', status.failed);
    return status;
  })();

  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
  const _t = new THREE.Vector3();

  return {
    root, cage, ready, status, ferry,
    /** Cage floor position for t in [0, 1] from the west stage to the east stage. */
    ferryPoint(t, out = _p) {
      const c = ferry.track;
      const x = -ferry.dockX + 2 * ferry.dockX * t;
      cablePoint(c, (x - c.from[0]) / (c.to[0] - c.from[0]), out);
      out.y -= ferry.hang;
      out.z = 0;
      return out;
    },
    /** Moored boats ride the tide and settle on the shore at low water. */
    update(elapsed, waterY) {
      for (let i = 0; i < floats.length; i++) {
        const f = floats[i], p = f.p;
        const y = Math.max(f.ground - 0.05, waterY - 0.12);
        const afloat = Math.min(1, Math.max(0, (waterY - f.ground) / 0.4));
        _e.set(
          Math.sin(elapsed * 0.9 + i * 2.1) * 0.035 * afloat,
          (p.rotationY || 0) + Math.sin(elapsed * 0.23 + i) * 0.05 * afloat,
          Math.sin(elapsed * 1.15 + i * 1.3) * 0.05 * afloat
        );
        _q.setFromEuler(_e);
        _t.set(p.position[0], y + Math.sin(elapsed * 1.3 + i) * 0.05 * afloat, p.position[2]);
        _s.fromArray(p.scale || [1, 1, 1]);
        f.batch.setMatrixAt(f.id, f.m.compose(_t, _q, _s));
      }
    }
  };
}
