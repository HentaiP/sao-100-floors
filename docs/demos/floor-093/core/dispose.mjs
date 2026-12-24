// 離開一張地圖時，釋放這個群組底下所有的形狀、材質與貼圖。標了 userData.shared 的是各地圖共用的，留著
export function disposeTree(root) {
  const seen = new Set(),
    drop = x => {
      if (x && !x.userData?.shared && !seen.has(x)) {
        seen.add(x);
        x.dispose?.();
      }
    };
  root.traverse(o => {
    drop(o.geometry);
    if (o.isInstancedMesh) o.dispose();
    if (o.isSkinnedMesh) drop(o.skeleton);
    for (const m of [o.material].flat()) {
      if (!m) continue;
      for (const k in m) if (m[k]?.isTexture) drop(m[k]);
      for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture) drop(u.value);
      drop(m);
    }
  });
  root.removeFromParent();
}
