// 極光的光幕（層內共用的著色器片段）。層主 2026-12-23：線條感太重，沒有極光的感覺。
// 近看原本是一根根細根線（README §0），這裡只留下淡淡的直紋，主體是一片片柔的光：下緣最亮、往上拖長、由青綠轉紫，慢慢擺動。
// 用在三個地方：庭院的天空、她把光收進雙翼（第三條血）、第十三劍收到劍上再打出去。
import * as THREE from 'three';

// veil(q, y, t)：q 是光幕上的位置（x 沿著光幕走，y 分辨是哪一片）；y 是離下緣多高（0 下緣，1 上緣）。回傳顏色與亮度
export const VEIL = phone => `
  float ah(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
  float an(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = i.x + i.y * 57.; return mix(mix(ah(a), ah(a + 1.), f.x), mix(ah(a + 57.), ah(a + 58.), f.x), f.y); }
  vec4 veil(vec2 q, float y, float t){
    q += .5 * sin(q.yx * 1.3 + vec2(t * .21, t * .17));                                       // 整片慢慢擺
    float fold = an(q * .62 + vec2(-t * .06, t * .03)), ray = an(q * 2.7 + vec2(t * .13, y * .5))${phone ? '' : ' * .62 + an(q * 7.4 + vec2(-t * .09, y * .9)) * .38'}, edge = .02 + .22 * fold;
    ray = smoothstep(.2, .86, ray); float h = y - edge, low = smoothstep(-.05, .06, h), up = exp(-max(0., h) * (3.4 - 1.9 * ray));
    float a = low * up * (.2 + .9 * ray) * (.16 + 1.05 * smoothstep(.22, .78, fold)) * smoothstep(1.25, .8, y);
    vec3 c = mix(vec3(.10, .92, .58), vec3(.12, .66, .86), smoothstep(.02, .34, h)); c = mix(c, vec3(.46, .22, .95), smoothstep(.2, .72, h)); c = mix(c, vec3(.95, .55, .78), smoothstep(.05, .0, abs(h - .012)) * .3);
    return vec4(c, a); }`;

// 沒有線條的極光（層主 2026-12-24：反天使發動時的極光還是太線條感）。用在她身邊：樁與她之間的光河、背後的光袍、單挑的光牆。
// 和 veil 的差別：沒有直紋、沒有亮邊，只有一團一團寬好幾公尺的光，上下左右都慢慢淡掉。
// mist(s, y, id, t)：s 沿著光幕走了幾公尺；y 離下緣多高（0～1）；id 是第幾片。回傳顏色與亮度
export const MIST = `
  float mh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(mh(i), mh(i + vec2(1., 0.)), f.x), mix(mh(i + vec2(0., 1.)), mh(i + vec2(1., 1.)), f.x), f.y); }
  vec4 mist(float s, float y, float id, float t){
    float big = mn(vec2(s * .34 + id * 9.7 - t * .1, id * 3.1 + t * .07)) * .68 + mn(vec2(s * .8 + id * 4.3 + t * .13, id * 7.7 + y * .9)) * .32;     // 一團一團的亮暗
    float low = .12 + .26 * mn(vec2(s * .42 - t * .12, id * 2.3 + 11.)), tall = .34 + .3 * mn(vec2(s * .3 + t * .08, id * 4.7 + 31.)), h = y - low;    // 下緣高高低低，上緣淡到不同的高度
    float a = smoothstep(-.2, .12, h) * exp(-max(0., h) * max(0., h) / (tall * tall)) * smoothstep(.26, .78, big) * smoothstep(1., .72, y) * smoothstep(0., .1, y);
    float mixer = h + (big - .5) * .5;
    vec3 c = mix(vec3(.06, .74, .44), vec3(.07, .5, .62), smoothstep(-.02, .3, mixer)); c = mix(c, vec3(.36, .2, .78), smoothstep(.16, .56, mixer)); c = mix(c, vec3(.62, .3, .56), smoothstep(.5, .9, mixer) * .5);
    return vec4(c, a);
  }`;

// 天空：繞庭院一圈的光幕，近的一層亮、遠的一層高。uniforms 沿用正式 Demo 的（uGather 收走、uFall 墜下、uDawn 天亮）
const DOME = phone => `uniform float uT, uGather, uFall, uDawn, uCalm; varying vec3 vD; ${VEIL(phone)}
  void main(){ vec3 d = normalize(vD); float el = asin(clamp(d.y, -1., 1.)), n = 0.; if (el < .02) discard; vec2 r = normalize(d.xz + 1e-5);
    vec4 a = veil(r * 5.8 + 3., (el - .04 - uGather * .5) / .36, uT); vec3 c = a.rgb * a.a * (.5 + .5 * smoothstep(.04, .2, el));      // 打的時候多半平視，只看得到下緣：下緣暗一點、矮一點，才看得到直紋和上面的紫
    ${phone ? '' : 'vec4 b = veil(r.yx * 3.6 + 41., (el - .2 - uGather * .7) / .8, uT * .8 + 30.); c += b.rgb * b.a * .75;'}
    float drop = smoothstep(.0, 1., uFall * 1.5 - .5 * ah(floor(atan(r.x, r.y) * 9.))), top = mix(2.2, -.1, drop * drop);
    c *= smoothstep(top, top - .25, el) * (1. - smoothstep(.15, .95, uGather)) * (1. - .25 * uDawn) * uCalm * smoothstep(.02, .1, el); gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// 換掉正式 Demo 的兩種線：天空改成光幕；第三條血「她收走天上的光」那 46 條細線不畫，改由 boss/fx/flower-fall.mjs 的光幕收進雙翼。只在這一頁換，正式 Demo 的檔案沒有動
export function softAurora({ dome, stream, phone = false }) {
  if (dome) {
    dome.material.fragmentShader = DOME(phone);
    dome.material.needsUpdate = true;
  }
  if (stream) stream.geometry.instanceCount = 0;
}

// 光幕片：u 從天上到劍（0～1），v 從一邊到另一邊（−1～1）
export function sheet(count, long, wide) {
  const p = [],
    ix = [];
  for (let i = 0; i < count; i++)
    for (let j = 0; j <= long; j++)
      for (let k = 0; k <= wide; k++) {
        const b = p.length / 3;
        p.push(i, j / long, (k / wide) * 2 - 1);
        if (j < long && k < wide) ix.push(b, b + 1, b + wide + 1, b + 1, b + wide + 2, b + wide + 1);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  return g;
}
