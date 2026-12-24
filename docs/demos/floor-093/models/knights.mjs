// 六具空甲。造型一具一檔，在 models/knights/；共用零件在 knight-parts.mjs。姿勢、招式與判定在 avenue/armour.mjs、moves.mjs，跟造型無關。
// 順序同 avenue/duel.mjs 的 FOES：0 夜櫻劍主（劍）、1 凋華刑姬（劍）、2 霜鷺槍鬼（槍）、3 根冠霸主（盾）、4 極光翼將（槍）、5 黑月城衛（盾）。
import * as THREE from 'three';
import { Soup, V, material, reseed } from './armour-kit.mjs';
import { toned, veilMat } from './knight-parts.mjs';
import * as cherry from './knights/cherry.mjs';
import * as petal from './knights/petal.mjs';
import * as heron from './knights/heron.mjs';
import * as crown from './knights/crown.mjs';
import * as wing from './knights/wing.mjs';
import * as moon from './knights/moon.mjs';
export const LIST = [cherry, petal, heron, crown, wing, moon];

export function buildKnight({ i, env, rig }) {
  const K = LIST[i],
    t0 = performance.now();
  reseed(931 + i * 57);
  const U = {
      uT: { value: 0 }, uLife: { value: 1 }, uFrost: { value: 0.8 }, uLift: { value: 0.24 }, uRim: { value: 0.42 },
      uFlat: { value: 0 }, uHue: { value: 0.12 }, uInk: { value: V(1, 1, 1) }, uCool: { value: K.tones ? 0.3 : 1 },
      ...K.light?.(),
    },
    mat = material(env, U),
    sk = rig.meshes[0].skeleton,
    index = Object.fromEntries(sk.bones.map((b, k) => [b.name, k])),
    made = [];
  const skin = (g, m) => {
      const o = new THREE.SkinnedMesh(g, m);
      o.bind(sk, rig.meshes[0].bindMatrix);
      o.boundingSphere = new THREE.Sphere(V(0, 1.1, 0), 2.8);
      made.push(o);
      return o;
    },
    solid = f => {
      const S = new Soup();
      f(S);
      const o = new THREE.Mesh(S.merge(), mat);
      made.push(o);
      return o;
    };
  const out = toned(K.tones || {}, () => {
    const A = new Soup();
    K.body(A);
    const body = skin(A.merge(index), mat),
      weapon = solid(K.weapon);
    let shield = null;
    body.name = 'armour.' + K.name;
    if (K.shield) {
      shield = new THREE.Group();
      shield.add(solid(K.shield));
    }
    const veil = K.veil
      ? skin(
          (() => {
            const S = new Soup();
            K.veil(S);
            return S.merge(index);
          })(),
          veilMat(env, U),
        )
      : null;
    return { body, weapon, shield, veil };
  });
  if (globalThis.location?.search.includes('dev')) console.log('空甲', i, K.name, (performance.now() - t0).toFixed(0) + ' ms');
  return {
    ...out,
    U,
    mat,
    scale: K.scale,
    drop() {
      for (const o of made) {
        o.geometry.dispose();
        o.material.dispose();
      }
    },
  };
}
