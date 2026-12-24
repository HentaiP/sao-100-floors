// 從別張地圖看到的櫻花山：用同一份地形畫成遠景剪影。黑色山體、山坡上一片片淡櫻色，不吃霧。
import * as THREE from 'three';
import { hill, PEAK } from './mountain-map.mjs';
import { mix, clamp, hash, smooth } from '../core/math.mjs';
export function createFarHill({ dawn = false, n = 64 } = {}) {
  const R = PEAK.r * 1.12,
    g = new THREE.PlaneGeometry(R * 2, R * 2, n, n).rotateX(-Math.PI / 2).translate(PEAK.x, 0, PEAK.z),
    p = g.attributes.position,
    c = new Float32Array(p.count * 3),
    rock = new THREE.Color(dawn ? '#3b3338' : '#0e1621'),
    bloom = new THREE.Color(dawn ? '#57474a' : '#2b2430'),
    q = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = hill(x, z),
      k = clamp(y / 85);
    p.setY(i, y - 2 + (hash(i, 3) - 0.5) * 5 * smooth(k * 3));
    q.copy(rock).lerp(bloom, dawn ? 0.25 * hash(i, 9) : smooth(k * 2.4) * mix(0.25, 1, hash(i, 9)));
    q.toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  o.name = 'far-hill';
  return o;
}
