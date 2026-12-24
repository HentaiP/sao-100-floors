// 花落：十三劍期間，整座庭院的花（層主 2026-12-23：特效沒有花落之日的感覺；最後一劍改成把場上的櫻花與極光收到劍上打出去）。
// 前十二劍：花一劍比一劍落得多，地上一劍比一劍白，每一劍都帶著滿場的花往那個方向走。
// 第十三劍：空中與地上的花瓣捲到她的劍上，天上的極光一片片垂下來收窄，繞著劍身流進去；落劍時一口氣打出去，接得住的人把它從中間分開。
// 沒有魔法：花瓣是劍風捲起來的真花，微光是離枝前吸過的極光；天上的光本來就是細根線（README §0）。打出去的是花瓣，不是劍氣。
// 只管畫面，不碰判定與節奏。位置都在著色器裡算（落下、捲向劍、打出去三段接在一起），每格只更新幾個數字。
import { AMOUNT } from '../../core/petal-amount.mjs';
import * as THREE from 'three';
import { VEIL, sheet } from '../../core/aurora.mjs';
import { FINALE } from '../rules/config.mjs';
import { sin, cos, PI, min, max, smooth, ease, clamp } from '../../core/math.mjs';
const RE = FINALE.reform;

const TALL = 9,
  SPAN = phone => (phone ? 18 : 26); // 花瓣落下的範圍：跟著兩個人走的一塊，高 9 公尺。手機看到的範圍小，集中一點，同樣的數量看起來密一倍
const ROT = `mat3 rot(vec3 a){ vec3 s = sin(a), c = cos(a); return mat3(c.y*c.z, c.y*s.z, -s.y, s.x*s.y*c.z-c.x*s.z, s.x*s.y*s.z+c.x*c.z, s.x*c.y, c.x*s.y*c.z+s.x*s.z, c.x*s.y*s.z-s.x*c.z, c.x*c.y); }`;
// 打出去的那一道：離她多遠、往旁邊偏多少。有人接下時，從那個人的劍尖往兩旁分開
const PART = `uniform vec4 uCut; float part(float along, float l){ float w = uCut.z * smoothstep(uCut.w - 1.1, uCut.w + .4, along); return (l < 0. ? -1. : 1.) * w * (.62 + .24 * max(0., along - uCut.w)); }`;

const FALL_V =
  SPAN => `attribute vec4 aA, aB; uniform float uT, uFallen, uDense, uG, uLen, uFat, uR, uAsp; uniform vec3 uMid, uShift, uHilt, uAx, uOrg, uDir, uFoe; varying vec3 vN, vW; varying float vTint, vGlow, vHue; ${ROT} ${PART}
  void main(){
    float t = uT * (.7 + .8 * aB.y), glow = 0., streak = 0., free = 1.; vec3 way = vec3(0., 1., 0.);
    // 一、落下：花瓣留在原地，兩個人走到哪，範圍就跟到哪
    vec3 p = aA.xyz * vec3(${SPAN}., ${TALL}., ${SPAN}.) + uShift * (.5 + aB.z); p.x += sin(t * 1.3 + aA.w * 40.) * .35; p.z += cos(t * 1.1 + aB.z * 40.) * .35; p.y = mod(p.y - uFallen * (.65 + .7 * aB.y), ${TALL}.);
    vec2 c = mod(p.xz - uMid.xz + ${SPAN / 2}., ${SPAN}.) - ${SPAN / 2}.; p = vec3(c.x + uMid.x, p.y + .03, c.y + uMid.z);
    float size = smoothstep(${SPAN / 2}., ${SPAN / 2 - 2.5}, max(abs(c.x), abs(c.y))) * smoothstep(${TALL}., ${TALL - 1.2}, p.y) * smoothstep(aB.x, aB.x + .05, uDense * 1.05), s = pow(aA.y, .75), L = s * uLen;
    // 二、打出去：七成沿著劍的方向衝出去，三成往上炸開再慢慢落滿庭院。飛完就回到一
    if (uR >= 0.) { float life = aB.z < .66 ? 1.1 + .9 * aB.w : 3. + 3. * aB.w, k = max(0., uR - .05 * aB.x), gone = smoothstep(life - .8, life, uR); vec3 q;
      if (aB.z < .66) { float l = (aA.x - .5) * 2., v = 15. + 34. * aB.y, along = .5 + s * 3. + v / 2.2 * (1. - exp(-2.2 * k)), b = part(along, l), lat = l * (.14 + .1 * along) + b; q = uOrg + uDir * along + vec3(uDir.z, 0., -uDir.x) * lat; q.y = 1.12 + (aA.z - .5) * (.45 + .17 * along) + abs(b) * (aB.w - .25) * .8 + 1.1 * k * exp(-1.3 * k) * aB.w; streak = exp(-2.8 * k); way = normalize(uDir + vec3(uDir.z, 0., -uDir.x) * (l * .12 + b * .55)); }
      else { float u = aA.x * 6.2832, e = .2 + 1.2 * aA.z, v = 4. + 13. * aB.y; q = uOrg + uDir * (.6 + s * 2.) + vec3(sin(u) * cos(e), sin(e), cos(u) * cos(e)) * v / 2. * (1. - exp(-2. * k)); q.y += 1.1; streak = exp(-8. * k) * .5; way = normalize(vec3(sin(u) * cos(e), sin(e), cos(u) * cos(e))); }
      q.y -= .5 * pow(max(0., k - .35), 1.35) * (.6 + .6 * aB.y); q.x += sin(t * 1.7 + aA.w * 40.) * .3 * min(1., k); q.z += cos(t * 1.5 + aB.z * 40.) * .3 * min(1., k); q.y = max(q.y, .04);
      if (uR < life) { p = q; size = 1. - gone; glow = exp(-1.5 * k); free = 0.; } else size *= smoothstep(life, life + 1.4, uR); }
    // 三、捲向劍：近的先走，繞著她轉進來，最後貼在劍上繞著劍身跑
    float on = 0.;
    if (uG > 0.) { vec3 hub = uHilt + uAx * .6; vec2 o = p.xz - hub.xz; float r = length(o), a = atan(o.x, o.y), k = clamp((uG - .16 * aB.z - .4 * min(1., r / 14.)) / .46, 0., 1.), e = k * k * (3. - 2. * k), q = aA.w * 6.2832 + uT * (8. + 6. * aB.y) - s * 6.;
      float g = fract(aA.y + uT * (.22 + .3 * aB.x)), wide = (.03 + .17 * aB.w * aB.w) * uFat * smoothstep(-.12, .16, g) * pow(1. - g, .6); vec3 U = normalize(cross(uAx, vec3(.31, .2, .93))), V = cross(uAx, U), b = uHilt + uAx * g * uLen + (U * cos(q) + V * sin(q)) * wide; a += 4.6 * e * e;
      vec3 w = vec3(hub.x + sin(a) * r * (1. - e), mix(p.y, b.y, smoothstep(.3, 1., k)) + sin(3.1416 * k) * (aB.z - .4), hub.z + cos(a) * r * (1. - e)); w = mix(w, b, smoothstep(.62, 1., k)); p = w; on = smoothstep(.7, 1., k); size = mix(size, mix(.85, .8 * smoothstep(0., .08, g) * smoothstep(1., .9, g), on), e); glow = max(glow, e * .4 + on * .6); streak = max(streak * (1. - e), sin(3.1416 * k) * .3 + on * .42); way = normalize(mix(vec3(cos(a), .25, -sin(a)), uAx + (V * cos(q) - U * sin(q)) * .45, on) + vec3(1e-3)); free = max(free * (1. - on), k > 0. ? 1. - on : 0.); }
    vec4 cp = projectionMatrix * viewMatrix * vec4(p, 1.), cf = projectionMatrix * viewMatrix * vec4(uFoe, 1.); float near = distance(p, cameraPosition);
    size *= smoothstep(.7, 4., near); if (cp.w < cf.w && cf.w > 0.) size *= mix(1., smoothstep(.1, .34, length((cp.xy / cp.w - cf.xy / cf.w) * vec2(uAsp, .62))), free);      // 擋在她前面的縮小：看得清她的身體與劍
    size *= mix(.075, .135, aB.w); vec3 v; mat3 r3 = rot(vec3(aA.w, aB.z, aB.w) * 6.2832 + vec3(t * 1.9, t * 1.2, t * .8));
    if (streak > .03) { vec3 Z = normalize(cameraPosition - p), X = normalize(cross(way, Z)); v = X * position.x * mix(1., .7, streak) + way * position.y * (1. + (1.6 + 2.6 * aB.x) * streak) + Z * position.z; vN = Z; } else { v = r3 * position; vN = r3 * normalize(vec3(position.x * -.5, 0., 1.)); }
    vW = p + v * size; vTint = aB.y; vGlow = glow; vHue = aA.w > .84 ? (aB.x < .5 ? 1. : 2.) * step(.02, glow) : 0.; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
    if (size < .002) gl_Position = vec4(2., 2., 2., 1.); }`;
const FALL_F = `uniform vec3 uFogC; uniform float uFogD, uLit; varying vec3 vN, vW; varying float vTint, vGlow, vHue;
  void main(){ vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), base = mix(vec3(.62, .22, .36), vec3(.98, .66, .76), vTint), c = base * (abs(dot(n, normalize(vec3(-.45, .8, .5)))) * .55 + .34 + .16 * uLit);
    if (vHue > .5) c = mix(c, vHue > 1.5 ? vec3(.22, .10, .62) : vec3(.0, .33, .27), .9 * min(1., vGlow * 1.6)); c += c * vec3(.7, .34, .48) * vGlow * uLit;
    float f = 1. - exp(-pow(distance(vW, cameraPosition) * uFogD, 2.)); gl_FragColor = vec4(mix(c, uFogC, clamp(f * 1.2, 0., .85) * (1. - .7 * vGlow)), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// 地上的落花。遠處看不出一片一片，就淡成一層平均的顏色，才不會閃。uPull：舉起第十三劍時從外往裡收
const CARPET_F = `uniform float uCover, uPull, uFogD, uLit; uniform vec3 uHer, uFogC; varying vec3 vW; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
  float soft = 0.; vec4 leaf(vec2 q, float s, float cov){ vec2 i = floor(q), f = fract(q) - .5; float t = h(i + s + 5.) * 6.2832, z = 2.6 + 2.2 * h(i + s + 13.); f += (vec2(h(i + s + 3.), h(i + s + 7.)) - .5) * .6; f = vec2(f.x * cos(t) - f.y * sin(t), f.x * sin(t) + f.y * cos(t)); float d = length(vec2(f.x * (1.55 - f.y * z * .5), f.y)) * z + smoothstep(.16, .0, abs(f.x) * z) * smoothstep(.45, .95, f.y * z) * .6; return vec4(mix(vec3(.66, .24, .40), vec3(1., .66, .78), h(i + s + 11.)) * (.86 + .3 * f.y * z), smoothstep(1., .84 - soft, d) * step(h(i + s), cov)); }
  void main(){ vec2 w = vW.xz - uHer.xz; float R = length(w), edge = 36. * (1. - uPull), big = n(vW.xz * .16 + 3.) * .65 + n(vW.xz * .55) * .35, cov = uCover * (.16 + 1.25 * smoothstep(.22, .72, big)) * smoothstep(edge, edge * .72 - .4, R) * smoothstep(33.5, 27., length(vW.xz)); if (cov < .01) discard; vec2 q = uHer.xz + w * (1. + .9 * uPull * uPull); float fw = fwidth(q.x) + fwidth(q.y), dust = n(vW.xz * 3.1) * .5 + n(vW.xz * 8.3) * .5, lod = smoothstep(.05, .2, fw);
    soft = min(.7, fw * 6.); vec4 a = leaf(q * 5.3, 0., cov), b = leaf(q * 7.9 + 4.7, 31., cov * .9), c = b.a > .5 ? b : a; c.a = max(a.a, b.a); LAYER c = mix(c, vec4(vec3(.86, .48, .60) * (.7 + .6 * dust), min(.85, cov * (.3 + .75 * dust))), lod); float f = 1. - exp(-pow(distance(vW, cameraPosition) * uFogD, 2.)); gl_FragColor = vec4(mix(c.rgb * uLit * (1. + .5 * exp(-R * .4)), uFogC, clamp(f, 0., .72)), c.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// 跟著劍跑的花：每一劍一群，沿著劍壓的弧面一路帶過去，劍過了才散開落下。形狀的參數和 thirteen-fx.mjs 的劍壓相同
const FLOCK_V = `attribute vec4 aA, aB; uniform int uK; uniform float uR, uRoll, uY, uA0, uA1, uTall, uTm, uHd; varying float vA, vTint; varying vec2 vQ; ${ROT}
  void main(){ float u = aA.x, v = 1. - aA.y * aA.y * .75, g = sign(uA1 - uA0), wait = uK == 2 ? 0. : u * uHd, k = uTm - wait, life = .7 + .8 * aB.w; vA = k < 0. ? 0. : smoothstep(life, life * .5, k); vQ = position.xy; vTint = aB.y; if (vA <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec3 p, d, o;
    if (uK == 0) { float w = pow(max(0., sin(3.1416 * u)), .62), a = mix(uA0, uA1, u), C = cos(uRoll), S = sin(uRoll), r = uR * mix(1. - .6 * w, 1., v); o = vec3(sin(a) * C, sin(a) * S, cos(a)); p = o * r; d = vec3(cos(a) * C, cos(a) * S, -sin(a)) * g; p.y += uY; }
    else if (uK == 1) { p = vec3((aA.y - .5) * .7, uY + (aA.z - .5) * .7, .4 + u * uR); d = vec3((aA.y - .5) * .5, .05, 1.); o = vec3(aA.y - .5, aA.z - .3, 0.) * 1.6; }
    else { float a = mix(-1.3, 1.3, u); o = vec3(sin(a), .12, cos(a)); d = o; p = o * uR * .28; p.y = aA.y * uTall * .8; }
    if (uK == 0) p += vec3(-sin(uRoll), cos(uRoll), 0.) * (aA.z - .5) * (.3 + 1.1 * k); float q = (1. - exp(-k * 3.6)) / 3.6; p += d * q * (3. + 7. * aB.x) + o * q * (.8 + 2.6 * aB.z) + vec3(sin(k * 5. + aA.w * 40.) * .1, -.55 * k * k + .5 * q * (aB.w - .3), cos(k * 4. + aB.z * 40.) * .1) * min(1., k * 4.); p.y = max(p.y, .05);
    float e = exp(-k * 5.); vec3 w = (modelMatrix * vec4(p, 1.)).xyz, y = normalize(mat3(modelMatrix) * d), Z = normalize(cameraPosition - w), X = normalize(cross(y, Z)), f = rot(vec3(aA.w, aB.z, aB.w) * 6.2832 + k * vec3(7., 5., 3.)) * position, s = X * position.x * .8 + y * position.y * (1. + 2.4 * e); gl_Position = projectionMatrix * viewMatrix * vec4(w + mix(f, s, smoothstep(.12, .5, e)) * mix(.05, .105, aB.w) * smoothstep(.8, 4.2, distance(w, cameraPosition)), 1.); }`;
const FLOCK_F = `uniform float uLit; varying float vA, vTint; varying vec2 vQ; void main(){ if (vA < .02) discard; vec3 c = mix(vec3(.86, .42, .57), vec3(1., .84, .90), clamp(vTint * .8 + vQ.y * .5 + .1, 0., 1.)); gl_FragColor = vec4(c * uLit, vA); }`;

// 極光：一片片柔的光幕（層主：不要線條感）。舉劍時從天上垂下來，越靠近劍越窄，繞著劍身收進去；最後上面先暗，光全流到劍上。
// 落劍後變成兩排光幕，跟著花瓣從接劍的人兩側掠過去，邊飛邊飄。光幕的樣子和庭院的天空共用 core/aurora.mjs
const VEIL_V =
  count => `uniform float uT, uG, uLen, uR; uniform vec3 uHilt, uAx, uOrg, uDir; varying vec2 vQ; varying vec3 vW; varying float vY, vS, vA, vHue, vPink; ${PART} float h(float n){ return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
  void main(){ float i = position.x, u = position.y, v = position.z; vec3 p; vHue = smoothstep(.5, .85, h(i + 51.)); vPink = 0.;
    if (uR < 0. || uG > 0.) { float R = 7. + 7. * h(i + 9.), a = i * ${((PI * 2) / count).toFixed(4)} + h(i) * .7 + 3. * pow(u, 1.8) + v * mix(.62, 1.7, u * u), r = mix(R, .06, pow(u, .6)) * (1. + .16 * sin(v * 4. + uT * 1.1 + i * 2.) * (1. - u)), f = 1.3 * smoothstep(0., 1., (uG - .28 * h(i + 31.)) / .66), gone = .85 * smoothstep(.72, 1.05, uG);
      vec3 e = uHilt + uAx * uLen * (.12 + .76 * h(i + 5.)); p = vec3(uHilt.x + sin(a) * r, mix(10. + 6. * h(i + 17.), e.y, pow(u, .78)) + .9 * sin(v * 2.6 + uT * .9 + i) * (1. - u), uHilt.z + cos(a) * r); p = mix(p, e + vec3(sin(a), 0., cos(a)) * r, smoothstep(.7, 1., u));
      vQ = vec2(v * mix(2.6, .9, u) + i * 5.3, i * 3.1 + u * .5); vY = (f - u) * .8; vS = v; vPink = smoothstep(.72, 1., u); vA = smoothstep(gone - .35, gone + .3, u) * smoothstep(0., .22, u) * (1. - .55 * smoothstep(.8, 1., u)) * mix(1.5, .95, smoothstep(.2, .7, u)); }
    else { float g = mod(i, 2.) < .5 ? -1. : 1., f = 1. + 17. * (1. - exp(-2.5 * uR)) * (.7 + .45 * h(i + 7.)), along = max(.2, f - u * (14. + 6. * h(i + 3.)) * min(1., uR * 4.)), w = v * .5 + .5, lat = g * (.3 + .7 * h(i + 11.) + .13 * along + w * (.5 + .9 * h(i + 13.))) + part(along, g) + .34 * sin(along * .8 - uT * 4. + i * 2.) * min(1., along * .18);
      p = uOrg + uDir * along + vec3(uDir.z, 0., -uDir.x) * lat; p.y = .1 + w * (2.8 + 2.4 * h(i + 19.) + .14 * along) + .22 * sin(along * 1.1 - uT * 5. + i); vQ = vec2(along * .85 - uR * 1.5 + i * 7.7, i * 2.3); vY = w * 1.05; vS = 0.; vPink = .35 * w; vA = 1.3 * exp(-.95 * uR) * mix(.55, 1., smoothstep(0., .3, w)) * smoothstep(2., 6.5, distance(p, cameraPosition)) * smoothstep(0., .25, u) * smoothstep(1., .6, u) * smoothstep(.2, 1.6, along) * smoothstep(0., .08, uR); }
    vW = p; vec4 c = viewMatrix * vec4(p, 1.); vA *= smoothstep(1., 4.5, -c.z); gl_Position = projectionMatrix * c; }`;
const VEIL_F =
  phone => `uniform float uLit, uT, uLeft; varying vec2 vQ; varying vec3 vW; varying float vY, vS, vA, vHue, vPink; ${VEIL(phone)}
  void main(){ vec4 c = veil(vQ, vY, uT * 1.7); vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), k = mix(c.rgb, vec3(.50, .22, 1.), vHue * .7); k = mix(k, vec3(1., .46, .74), vPink * .62);
    float edge_ = smoothstep(.04, .6, abs(dot(n, normalize(cameraPosition - vW)))); gl_FragColor = vec4(k * c.a * vA * edge_ * smoothstep(1., .25, abs(vS)) * uLit * uLeft, 1.); }`; // edge_：側著看的地方淡掉，不然疊起來會變成一條硬邊

// 劍上的光：花瓣聚成的長刃裡面那一條。永遠面向鏡頭，中間白、邊緣是極光的青與紫
const EDGE_V = `uniform vec3 uHilt, uAx; uniform float uLen; varying vec2 vU; void main(){ float u = uv.y, w = .46 * (1. - .82 * u * u); vec3 p = uHilt + uAx * u * uLen * 1.06; p += normalize(cameraPosition - p) * .3; vec3 s = normalize(cross(uAx, cameraPosition - p)); vU = vec2(uv.x * 2. - 1., u); gl_Position = projectionMatrix * viewMatrix * vec4(p + s * vU.x * w, 1.); }`;
const EDGE_F = `uniform float uA, uT; varying vec2 vU; float h(vec2 p){ return fract(sin(dot(p, vec2(12.7, 311.3))) * 4375.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
  void main(){ float x = abs(vU.x), y = vU.y, w = .75 + .5 * n(vec2(vU.x * 3., y * 7. - uT * 5.)), core = smoothstep(.13 * w, .0, x), rim = exp(-x * 5.2 / w) * smoothstep(1., .55, x), tip = smoothstep(1., .72, y) * smoothstep(0., .05, y); vec3 c = mix(vec3(1., .60, .76), mix(vec3(.24, .95, .78), vec3(.56, .42, 1.), n(vec2(y * 3. - uT * 1.3, 3.))), smoothstep(.12, .5, x)); gl_FragColor = vec4((c * rim * .8 + vec3(1., .93, .96) * core * 1.1) * tip * uA, 1.); }`;

const seeds = (n, k) =>
    new THREE.InstancedBufferAttribute(
      new Float32Array(n * k).map(() => Math.random()),
      k,
    ),
  u = v => ({ value: v });

// petal：花瓣的形狀（平常那批花瓣的幾何）；fog：{ color, density }；sky：天上細線的 uniforms；crown：樹冠的花
export function createFlowerFall({
  root,
  cap,
  phone = false,
  flash,
  camera,
  petal,
  fog,
  sky = null,
  crown = null,
  prefs = null,
  drain = null,
}) {
  const all = [],
    add = (o, name, order = 0) => {
      o.name = name;
      o.visible = false;
      o.frustumCulled = false;
      o.renderOrder = order;
      root.add(o);
      all.push(o);
      return o;
    },
    cloud = n => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', petal.attributes.position);
      g.setIndex(petal.index);
      g.setAttribute('aA', seeds(n, 4));
      g.setAttribute('aB', seeds(n, 4));
      g.instanceCount = n;
      return g;
    };
  const SOME = phone ? { low: 2600, mid: 3000, high: 3400 } : { low: 3600, mid: 7000, high: 8400 },
    N = SOME.high,
    hilt = new THREE.Vector3(),
    ax = new THREE.Vector3(0, 1, 0),
    org = new THREE.Vector3(),
    dir = new THREE.Vector3(0, 0, 1),
    cut = new THREE.Vector4(0, 0, 0, 99),
    mid = new THREE.Vector3(),
    foe = new THREE.Vector3(),
    shift = new THREE.Vector3(),
    wind = new THREE.Vector3(),
    tip = new THREE.Vector3();
  const T = u(0),
    G = u(0),
    R = u(-1),
    LEN = u(1),
    LIT = u(1),
    FC = u(fog.color),
    FD = u(0.034),
    HI = u(hilt),
    AX = u(ax),
    OR = u(org),
    DI = u(dir),
    CU = u(cut);
  const air = add(
    new THREE.Mesh(
      cloud(N),
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide, vertexShader: FALL_V(SPAN(phone)), fragmentShader: FALL_F,
        uniforms: {
          uT: T, uFallen: u(0), uDense: u(0), uG: G, uLen: LEN, uFat: u(1), uR: R, uAsp: u(1), uMid: u(mid), uShift: u(shift),
          uHilt: HI, uAx: AX, uOrg: OR, uDir: DI, uFoe: u(foe), uCut: CU, uFogC: FC, uFogD: FD, uLit: LIT,
        },
      }),
    ),
    'xiii-fall',
  );
  const carpet = add(
    new THREE.Mesh(
      new THREE.CircleGeometry(33.5, 48).rotateX(-PI / 2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
        vertexShader:
          'varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
        fragmentShader: CARPET_F.replace(
          'LAYER',
          phone ? '' : 'vec4 e = leaf(q * 11.3 + 1.9, 57., cov * .9); if (c.a < .5) c = e;',
        ),
        uniforms: { uCover: u(0), uPull: u(0), uHer: u(mid.clone()), uFogC: FC, uFogD: FD, uLit: u(0.62) },
      }),
    ),
    'xiii-carpet',
  );
  carpet.position.y = 0.022;
  const flocks = Array.from({ length: 3 }, (_, i) => {
    const m = add(
      new THREE.Mesh(
        cloud(phone ? 320 : 520),
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: FLOCK_V, fragmentShader: FLOCK_F,
          uniforms: {
            uK: u(0), uR: u(1), uRoll: u(0), uY: u(1), uA0: u(0), uA1: u(1), uTall: u(2), uTm: u(9), uHd: u(0.11), uLit: LIT,
          },
        }),
      ),
      'xiii-flock' + i,
      3,
    );
    return m;
  });
  let turn = 0;
  const beams = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
  const VEILS = phone ? 6 : 9,
    veils = add(
      new THREE.Mesh(
        sheet(VEILS, phone ? 18 : 28, phone ? 5 : 9),
        new THREE.ShaderMaterial({
          ...beams,
          vertexShader: VEIL_V(VEILS), fragmentShader: VEIL_F(phone),
          uniforms: {
            uT: T, uG: u(0), uLen: LEN, uR: R, uHilt: HI, uAx: AX, uOrg: OR, uDir: DI, uCut: CU, uLit: LIT, uLeft: u(1),
          },
        }),
      ),
      'xiii-veils',
      2,
    );
  const edge = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1, 1, 10),
      new THREE.ShaderMaterial({
        ...beams,
        vertexShader: EDGE_V, fragmentShader: EDGE_F, uniforms: { uHilt: HI, uAx: AX, uLen: LEN, uA: u(0), uT: T },
      }),
    ),
    'xiii-edge',
    3,
  );
  let fallen = 0,
    dense = 0,
    cover = 0,
    pull = 0,
    lift = 0,
    burst = 0;

  return {
    // 平常的花瓣要留幾成：這裡的花夠多了，再加上去只會看不清她；收到劍上時幾乎全空
    get air() {
      return 1 - 0.45 * min(1, dense * 1.4) - 0.5 * smooth(G.value);
    },
    get charge() {
      return edge.material.uniforms.uA.value;
    },
    get burst() {
      return burst;
    },
    get pull() {
      return smooth(G.value);
    },
    begin() {
      dense = cover = pull = burst = 0;
      G.value = 0;
      R.value = -1;
      shift.set(0, 0, 0);
      wind.set(0, 0, 0);
    },
    // 第 n 劍（1～12）：一群花跟著劍跑，滿場的花也往那個方向走
    sword(n, L, x, z, f) {
      const q = flocks[(turn = (turn + 1) % 3)],
        m = q.material.uniforms,
        s = sin(f),
        c = cos(f),
        k = (L.big ? 6.4 : 4) * (flash.calm ? 0.5 : 1);
      q.position.set(x, 0, z);
      q.rotation.y = f;
      q.visible = true;
      m.uK.value = L.k;
      m.uR.value = L.r;
      m.uRoll.value = L.roll ?? 0;
      m.uY.value = L.y;
      [m.uA0.value, m.uA1.value] = L.a ?? [0, 1];
      m.uTall.value = L.h ?? 2;
      m.uTm.value = 0;
      m.uHd.value = L.k === 1 ? 0.1 : 0.11;
      const g = L.a ? Math.sign(L.a[1] - L.a[0]) : 0,
        lx = L.k ? 0 : cos(L.roll) * g,
        ly = L.k ? 0.1 : sin(L.roll) * g,
        lz = L.k ? 1 : 0.35;
      wind.set((lx * c + lz * s) * k, ly * k * 0.8 + (L.slam || L.big ? 1.6 : 0), (-lx * s + lz * c) * k);
    },
    // 第十三劍落下。hit：接下它的人（沒有人接的時候，她把劍偏開，花從旁邊過去）
    release(x, z, f, hit) {
      const g = hit ? 0 : 0.36,
        d = f + g;
      org.set(x, 0, z);
      dir.set(sin(d), 0, cos(d));
      hit ? cut.set(hit.x, hit.z, 1, Math.hypot(hit.x - x, hit.z - z)) : cut.set(0, 0, 0, 99);
      R.value = 0;
      G.value = 0;
      veils.material.uniforms.uG.value = 0;
      pull = 0;
      cover = 0.12;
      dense = 0.5;
      burst = 1;
      wind.set(0, flash.calm ? 1 : 3, 0);
    },
    update(dt, g) {
      const b = g.boss,
        f = b.fin,
        p = g[b.target] ?? g.player,
        on = b.state === 'finale' && !!f,
        ph = on ? f.phase : '',
        n = on ? f.n : 0,
        raise = ph === 'raise',
        a = air.material.uniforms,
        cu = carpet.material.uniforms;
      T.value += ph === 'still' ? 0 : dt;
      LIT.value = flash.calm ? 0.7 : 1;
      a.uAsp.value = camera.aspect;
      air.geometry.instanceCount = Math.round(AMOUNT * (SOME[prefs?.density] ?? SOME.mid)); // 照設定裡的花瓣密度
      // 落得多快、多密；地上積了多少
      const dead = !on && !(b.bar === 3 && f),
        want = !on
          ? dead || g.over
            ? 0
            : 0.14
          : ph === 'still'
            ? 0.12
            : raise
              ? 1
              : n >= 13 || ph === 'caught' || ph === 'sheathe'
                ? 0.5
                : 0.26 + (0.74 * n) / 12,
        wet = !on
          ? dead || g.over
            ? 0
            : 0.2
          : ph === 'caught' || ph === 'sheathe'
            ? 0.34
            : ph === 'still'
              ? 0
              : min(1, 0.1 + n * 0.085);
      const forming = b.state === 'oath' && b.t > RE.cover && b.t < RE.clear + 0.6,
        grow = clamp((b.t - RE.cover - 0.15) / (RE.back - RE.cover - 0.15)) ** 0.85; // 她化成花瓣之後：空中的櫻花往庭院中央捲，極光垂下來收窄，聚成她（boss/fx/reform.mjs）
      dense += ((forming ? 0.9 : want) - dense) * ease(on && !raise ? 1.8 : raise || forming ? 5 : 0.7, dt);
      cover += (wet - cover) * ease(on ? 1.5 : 0.5, dt);
      fallen +=
        dt * (ph === 'still' ? 0 : ph === 'gap' && n >= 12 ? 0.8 : ph === 'swords' || ph === 'gap' ? 0.8 + n * 0.085 : 0.75);
      wind.multiplyScalar(Math.exp(-3 * dt));
      shift.addScaledVector(wind, dt);
      a.uFallen.value = fallen;
      a.uDense.value = dense;
      forming && b.to && b.t > RE.gone + 0.3 ? mid.set(b.to.x, 0, b.to.z) : mid.set((b.x + p.x) / 2, 0, (b.z + p.z) / 2);
      foe.set(b.x, 1.15 + (b.air || 0), b.z);
      // 第三條血：她把天上的光收進雙翼，用同一批光幕，收窄到她背後
      const taking = !on && b.bar === 2 && drain && drain.value > 0 && drain.value < 1 && !g.over;
      // 收：重劍蓄力時，近處的花先往她身上捲，落劍時甩開。十二劍之後慢慢開始捲，舉劍時一口氣收完，落劍前全部貼在劍上
      const heavy = ph === 'swords' && (n + 1) % 4 === 0 && f.dur - f.t < 0.8,
        early =
          ph === 'gap' && n >= 12
            ? 0.26 * smooth((f.t - 1) / 1)
            : ph === 'sheathe'
              ? 0.22 * smooth((f.t - 0.75) / 0.55)
              : heavy
                ? 0.36 * smooth((0.8 - f.dur + f.t) / 0.6)
                : 0,
        k = raise ? clamp((f.t - 0.02) / (f.dur - 0.3)) : 0;
      if (raise) G.value = max(G.value, 0.26 + 0.78 * k);
      else if (early) G.value = max(G.value, early);
      else G.value = max(0, G.value - dt * 1.5);
      pull = raise ? k : 0;
      cu.uPull.value = pull * 0.97;
      cu.uCover.value = cover;
      cu.uHer.value.set(b.x, 0, b.z);
      veils.material.uniforms.uG.value = raise
        ? 0.2 + 0.85 * clamp(f.t / (f.dur - 0.22))
        : ph === 'gap' && n >= 12
          ? 0.2 * smooth((f.t - 0.9) / 1.1)
          : ph === 'sheathe'
            ? 0.2 * smooth((f.t - 0.7) / 0.6)
            : taking
              ? drain.value * 1.08
              : 0;
      if (raise || edge.visible) {
        const s = cap.sword.group;
        s.updateWorldMatrix(true, false);
        hilt.set(0, 0.16, 0).applyMatrix4(s.matrixWorld);
        tip.set(0, cap.sword.tip, 0).applyMatrix4(s.matrixWorld);
        ax.copy(tip).sub(hilt).normalize();
      } else if (G.value > 0) {
        hilt.set(b.x, 1.2 + (b.air || 0), b.z);
        ax.set(0, 1, 0);
        LEN.value = 1;
      }
      if (taking) {
        hilt.set(b.x - sin(b.f) * 0.25, 1.05, b.z - cos(b.f) * 0.25);
        ax.set(0, 1, 0);
        LEN.value = 0.9;
      }
      const V = veils.material.uniforms;
      V.uLeft.value = 1;
      a.uFat.value = 1;
      if (forming && b.to) {
        hilt.set(b.to.x, 0.12, b.to.z);
        ax.set(0, 1, 0);
        LEN.value = 1.75;
        a.uFat.value = 2.5;
        if (b.t < RE.back) G.value = max(G.value, 0.1 + 0.94 * grow);
        V.uG.value = 0.06 + 1.02 * grow;
        V.uLeft.value = (1 - smooth((b.t - RE.back) / 0.6)) * 1.25;
      }
      if (raise) LEN.value = 1 + (phone ? 2.3 : 2.6) * smooth((k - 0.1) / 0.8);
      const E = edge.material.uniforms.uA;
      E.value = raise ? smooth((k - 0.05) / 0.8) * (flash.calm ? 0.55 : 1.1) : max(0, E.value - dt * 7);
      edge.visible = E.value > 0.01;
      if (R.value >= 0) {
        R.value += dt;
        if (R.value > 7.5) R.value = -1;
      }
      burst = max(0, burst - dt * 2.2);
      veils.visible = veils.material.uniforms.uG.value > 0 || (R.value >= 0 && R.value < 3.2);
      air.visible = dense > 0.01 || R.value >= 0 || G.value > 0;
      carpet.visible = cover > 0.015;
      for (const m of flocks)
        if (m.visible) {
          const q = m.material.uniforms.uTm;
          q.value += dt;
          m.visible = q.value < 1.7;
        }
      // 天上的線被抽走，落劍之後慢慢回來；樹冠一劍比一劍稀
      lift = raise ? max(lift, smooth(k)) : forming && b.t < RE.back ? max(lift, 0.75 * smooth(grow)) : max(0, lift - dt * 0.7);
      if (sky && lift > 0) sky.uGather.value = max(sky.uGather.value, lift);
      if (crown && b.bar === 3 && f) crown.count = Math.round(crown.count * (1 - 0.5 * min(1, on ? n / 12 : 1)));
    },
    clear() {
      for (const m of all) m.visible = false;
      dense = cover = pull = lift = burst = 0;
      G.value = 0;
      R.value = -1;
      edge.material.uniforms.uA.value = 0;
      for (const m of flocks) m.material.uniforms.uTm.value = 9;
    },
    dispose() {
      for (const m of all) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
