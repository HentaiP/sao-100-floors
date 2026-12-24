// 第 93 層內共用的小工具。沒有依賴，瀏覽器和 Node 都能用。
export const { sin, cos, tan, min, max, PI, atan, atan2, hypot, exp, round, abs, floor, pow, sqrt } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = x => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export const ease = (rate, dt) => 1 - exp(-dt * rate); // 每秒靠近的速率 → 這一格要走的比例，和格數無關
export const wrap = a => atan2(sin(a), cos(a)); // 角度收到 -π 到 π
export const clockText = t => `${floor(t / 60)}:${String(floor(t % 60)).padStart(2, '0')}`;
export const hash = (a, b = 0) => {
  const v = sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - floor(v);
};
export const lehmer = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
