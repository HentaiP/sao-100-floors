import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T170 from '../../../demos/floor-041/three.module.min.js';
import * as T061 from '../../../demos/floor-061/vendor/three.module.js';
import { createGroundWarn, covers, LAND_TIME, CANCEL_TIME } from '../ground-warn.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ${b}`);

test('the area: edges belong to it, the sector turns with facing and works across the seam of the circle', () => {
  const round = { x: 2, z: -3, radius: 4 };
  assert.ok(covers(round, 6, -3) && covers(round, 2, -3) && !covers(round, 6.001, -3));
  for (const facing of [0, 1, Math.PI, -Math.PI, 3, 9]) for (const halfAngle of [.3, 1.1, 2.4]) {
    const area = { x: 2, z: -3, radius: 4, facing, halfAngle }, at = (turn, r = 3) => covers(area, 2 + r * Math.sin(facing + turn), -3 + r * Math.cos(facing + turn));
    for (const side of [-1, 1]) assert.ok(at(side * (halfAngle - .001)) && !at(side * (halfAngle + .001)));
    assert.ok(at(0, 3.999) && !at(0, 4.001));
  }
});

test('a point on either side line of a sector counts the same', () => {
  for (const facing of [0, .7, Math.PI / 2, Math.PI, -Math.PI, 5]) for (const halfAngle of [.3, Math.PI / 4, Math.PI / 2, 2.4]) for (const side of [-1, 1])
    assert.ok(covers({ x: 0, z: 0, radius: 3, facing, halfAngle }, Math.sin(facing + side * halfAngle), Math.cos(facing + side * halfAngle)), `${facing} ${halfAngle} ${side}`);
  const half = { x: 0, z: 0, radius: 3, facing: Math.PI, halfAngle: Math.PI / 2 };
  assert.ok(covers(half, 1, 0) && covers(half, -1, 0));
});

test('a ray for picking never hits the mark, shown or hidden', () => {
  const scene = new T170.Scene(), warn = createGroundWarn({ THREE: T170, scene }), ray = new T170.Raycaster(new T170.Vector3(0, 5, 0), new T170.Vector3(0, -1, 0));
  warn.show({ x: 0, z: 0, radius: 3 }); scene.updateMatrixWorld(true);
  assert.equal(ray.intersectObjects(scene.children, true).length, 0);
  warn.hide();
  assert.equal(ray.intersectObjects(scene.children, true).length, 0);
});

for (const [name, THREE] of [['r170 (floor 41, 85)', T170], [`r${T061.REVISION} (floor 61)`, T061]]) {
  test(`what is drawn is the area: ${name}`, () => {
    const scene = new THREE.Scene(), warn = createGroundWarn({ THREE, scene });
    const area = { x: 5, y: 1, z: -7, radius: 3.4, facing: 2.2, halfAngle: 1.1 };
    warn.show(area);
    warn.mesh.updateMatrixWorld();
    const { uHalfAngle } = warn.mesh.material.uniforms;
    // The rule of the shader for a point of the plane, against the rule for hits.
    for (let i = 0; i < 4000; i++) {
      const p = new THREE.Vector3(Math.random() * 2.04 - 1.02, 0, Math.random() * 2.04 - 1.02), r = Math.hypot(p.x, p.z), turn = Math.abs(Math.atan2(p.z, p.x));
      if (Math.abs(r - 1) < 1e-5 || Math.abs(turn - uHalfAngle.value) < 1e-5) continue;
      const drawn = r < 1 && turn < uHalfAngle.value;
      p.applyMatrix4(warn.mesh.matrixWorld);
      assert.equal(warn.covers(p.x, p.z), drawn);
      assert.equal(covers(area, p.x, p.z), drawn);
      near(p.y, 1.05);
    }
  });

  test(`its life: ${name}`, () => {
    const scene = new THREE.Scene(), warn = createGroundWarn({ THREE, scene }), u = warn.mesh.material.uniforms;
    assert.equal(warn.mesh.visible, false);
    warn.show({ x: 0, z: 0, radius: 2 });
    warn.progress(.4); warn.update(10);
    assert.ok(warn.active && warn.mesh.visible, 'only the floor ends it');
    near(u.uProgress.value, .4);
    warn.progress(7); near(u.uProgress.value, 1); warn.progress(NaN); near(u.uProgress.value, 1);
    warn.land();
    assert.ok(!warn.active && warn.mesh.visible && u.uFlash.value === 1);
    warn.update(LAND_TIME / 2); assert.ok(warn.mesh.visible);
    warn.update(LAND_TIME); assert.ok(!warn.mesh.visible && warn.area === null);
    warn.show({ x: 1, z: 1, radius: 3, color: '#4fb6ff' });
    assert.equal(u.uColor.value.getHexString(), '4fb6ff');
    near(u.uProgress.value, 0); near(u.uOpacity.value, 1);
    warn.cancel(); warn.update(CANCEL_TIME); assert.equal(warn.mesh.visible, false);
    warn.show({ x: 1, z: 1, radius: 3 });
    assert.equal(u.uColor.value.getHexString(), 'ff4030', 'the colour of one warning is not kept for the next');
    warn.dispose(); warn.dispose();
    assert.equal(scene.children.length, 0);
    warn.show({ x: 0, z: 0, radius: 1 }); assert.equal(warn.mesh.visible, false);
  });
}

test('without motion nothing flows or flashes, the filling stays', () => {
  const warn = createGroundWarn({ THREE: T170, scene: new T170.Scene(), calm: true }), u = warn.mesh.material.uniforms;
  warn.show({ x: 0, z: 0, radius: 2 }); warn.progress(.5); warn.land(); warn.update(.01);
  assert.equal(u.uFlow.value + u.uFlash.value, 0);
});

test('a wrong area is refused instead of drawn somewhere', () => {
  const warn = createGroundWarn({ THREE: T170, scene: new T170.Scene() });
  for (const bad of [{ x: 0, z: 0 }, { x: NaN, z: 0, radius: 1 }, { x: 0, z: 0, radius: 0 }, { x: 0, z: 0, radius: 1, halfAngle: 0 }]) assert.throws(() => warn.show(bad), /ground-warn/);
});

test('no import of three.js or of a floor, and the notice of the source comes along', () => {
  for (const file of ['ground-warn.js', 'ground-warn-core.js']) for (const [, from] of readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').matchAll(/from '([^']+)'/g)) assert.equal(from, './ground-warn-core.js');
  assert.match(readFileSync(new URL('../LICENSE.txt', import.meta.url), 'utf8'), /MIT License[\s\S]*Copyright \(c\) 2026 00GameDevs[\s\S]*Permission is hereby granted/);
});
