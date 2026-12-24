// 揮劍打到東西：每一擊只算一次、背後的不算、太遠的不算
import test from 'node:test';
import assert from 'node:assert/strict';
const { createProps, nearest } = await import('../core/props.mjs'),
  { CFG } = await import('../rules/config.mjs');
const make = list => {
  const log = [];
  return {
    log,
    props: createProps({
      list,
      CFG,
      fx: { spark: () => log.push('spark') }, arc: { shower: () => log.push('shower') },
      sfx: () => {},
      height: () => 0,
      calm: () => false,
    }),
  };
};
const swing = (props, p, sec = 1) => {
  for (let t = 0; t < sec; t += 1 / 60) {
    p.t = t;
    props.update(p, false);
  }
};
test('一次揮劍只落一次花', () => {
  const { log, props } = make([{ x: 0, z: 1.5, r: 0.5, kind: 'tree' }]);
  swing(props, { x: 0, z: 0, f: 0, state: 'attack', combo: 0, t: 0 });
  assert.deepEqual(log, ['shower']);
});
test('水平四方斬四擊，就有四次火星', () => {
  const { log, props } = make([{ x: 0, z: 1.5, r: 0.1, kind: 'steel' }]);
  swing(props, { x: 0, z: 0, f: 0, state: 'skill', skill: 'horizontal_square', combo: 0, t: 0 }, 2.5);
  assert.equal(log.length, CFG.skills.horizontal_square.hits.length);
});
test('背後與太遠的不算；打鬥中不算', () => {
  const p = { x: 0, z: 0, f: 0 };
  assert.equal(nearest([{ x: 0, z: -1.2, r: 0.3 }], p), null);
  assert.equal(nearest([{ x: 0, z: 4, r: 0.3 }], p), null);
  const { log, props } = make([{ x: 0, z: 1, r: 0.3, kind: 'steel' }]);
  for (let t = 0; t < 1; t += 1 / 60) props.update({ ...p, state: 'attack', combo: 0, t }, true);
  assert.equal(log.length, 0);
});
