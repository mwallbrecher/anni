// "Sync loops": the timeline is one loop of the scene, but an `infinite` CSS animation repeats on its own
// duration – a 1.4 s row in a 1.8 s scene starts its next round at 1.4 s, and the rows drift apart on the page.
// This rewrites such an animation so the CSS itself loops on the scene: its duration becomes the scene's length,
// the rounds that fit play back to back from its delay (now inside the keyframes), and the rest of the loop
// holds. Then the page plays exactly what the timeline shows. Pure functions – the editor applies the result as
// an ordinary keyframe/timing edit, so it previews live, undoes, and Save writes it like any other change.

const EASING = 'animation-timing-function'; // a keyframe's own easing, not an animated property
const STEP = 0.01; // % – the finest offset anni writes (two decimals): a jump between rounds takes one step
const round2 = (x) => Math.round(x * 100) / 100;

/**
 * Whether an animation needs syncing to a loop of `L` ms, and why not. `timing` as in the model
 * (iterations 'infinite', duration/delay in ms); `delays`: the delays the page really runs it with.
 */
export function loopStatus(timing, L, delays = [timing.delay]) {
  const d = timing.duration;
  if (String(timing.iterations) !== 'infinite') return { sync: false, reason: 'once' }; // plays its rounds and stops: nothing repeats
  if (!(d > 0) || !(L > 0)) return { sync: false, reason: 'empty' };
  // Whole rounds per loop (back and forth counts as one): already repeats with the scene, a delay only shifts it.
  const reverse = !!timing.direction && timing.direction !== 'normal';
  const period = /alternate/.test(timing.direction || '') ? 2 * d : d;
  if (Math.abs(L / period - Math.round(L / period)) * period < 0.5) return { sync: false, reason: 'in-sync' };
  if (reverse) return { sync: false, reason: 'direction' };
  if (delays.some((x) => Math.abs(x - timing.delay) > 0.5)) return { sync: false, reason: 'delays' };
  return { sync: true, rounds: Math.max(1, Math.floor((L - timing.delay) / d + 1e-6)) };
}

/** Properties a keyframe list animates (a keyframe's own easing isn't one). */
export function animatedProps(keyframes) {
  const out = new Set();
  for (const b of keyframes) for (const d of b.decls) if (d.prop !== EASING) out.add(d.prop);
  return [...out];
}

/** Properties without a value at 0% or at 100% – there the element's own value applies, which the editor reads off the page. */
export function implicitProps(keyframes) {
  const at = (o) => new Set(keyframes.filter((b) => b.offsets.includes(o)).flatMap((b) => b.decls.map((d) => d.prop)));
  const start = at(0);
  const end = at(100);
  return animatedProps(keyframes).filter((p) => !start.has(p) || !end.has(p));
}

/**
 * The keyframes re-timed to one loop of `L` ms (the animation then runs with duration L, delay 0). `base`
 * gives the element's own value for each implicitProps() entry. Between two rounds whose end and start
 * differ, the jump the browser makes at a round boundary takes one 0.01 % step.
 */
export function loopKeyframes(keyframes, timing, L, base = {}) {
  const d = timing.duration;
  const delay = timing.delay || 0;
  const { rounds } = loopStatus(timing, L);
  // One entry per offset (a block listing several offsets is split up); later blocks win per property, as in CSS.
  const byOffset = new Map();
  for (const b of keyframes) {
    for (const o of b.offsets) {
      if (!(o >= 0 && o <= 100)) continue;
      if (!byOffset.has(o)) byOffset.set(o, new Map());
      for (const decl of b.decls) byOffset.get(o).set(decl.prop, { ...decl });
    }
  }
  // Start and end pose complete: the implicit 0% / 100% become explicit, they don't sit at the loop's ends any more.
  const props = animatedProps(keyframes);
  const pose = (o) => {
    if (!byOffset.has(o)) byOffset.set(o, new Map());
    const m = byOffset.get(o);
    for (const p of props) if (!m.has(p)) m.set(p, { prop: p, value: base[p] ?? '' });
    return new Map([...m].filter(([p]) => p !== EASING));
  };
  const start = pose(0);
  const end = pose(100);
  const same = [...start].every(([p, decl]) => end.get(p)?.value === decl.value && !!end.get(p)?.important === !!decl.important);
  const entries = [...byOffset].sort((a, b) => a[0] - b[0]);

  const out = new Map(); // rounded offset -> Map(prop -> decl)
  const put = (offset, decls) => {
    const key = Math.min(100, Math.max(0, offset));
    if (!out.has(key)) out.set(key, new Map());
    for (const [p, decl] of decls) out.get(key).set(p, decl);
  };
  const pct = (t) => round2((t / L) * 100);
  if (delay > 0) put(0, start); // waits in its start pose until its first round
  for (let k = 0; k < rounds; k++) {
    for (const [o, decls] of entries) {
      const t = delay + k * d + (o / 100) * d;
      if (o === 100 && k < rounds - 1 && same) continue; // the next round's 0% (with its easing) stands for it
      put(o === 0 && k > 0 && !same ? pct(t) + STEP : pct(t), decls);
    }
  }
  if (delay + rounds * d < L - 0.5) put(100, end); // holds its end pose until the loop starts over
  return [...out]
    .sort((a, b) => a[0] - b[0])
    .map(([offset, decls]) => ({ offsets: [round2(offset)], decls: [...decls.values()].map((x) => ({ ...x })) }));
}
