// Body motion for the companion, layered over the filmed performance: hops with
// anticipation and squash-and-stretch, travel along an arc, entrances, exits and a
// lean towards what the dog is looking at. Web Animations API only (transform and
// opacity: compositor-friendly, no layout).
import { hopKeyframes } from "./geometry";

const ease = { out: "cubic-bezier(.22,.9,.3,1)", inOut: "cubic-bezier(.45,0,.25,1)", spring: "cubic-bezier(.34,1.56,.64,1)" };

/** A hop in place. `size` "small" (a right answer) or "big" (a round, a badge). */
export function hop(body, shadow, size = "small") {
  const big = size === "big";
  const up = big ? -22 : -9; // % of the frame height
  const dur = big ? 760 : 460;
  const frames = [
    { transform: "translateY(0) scale(1,1)", offset: 0 },
    { transform: "translateY(0) scale(1.06,0.92)", offset: 0.16, easing: ease.out }, // anticipation: crouch
    { transform: `translateY(${up}%) scale(0.95,1.07)`, offset: 0.5, easing: "cubic-bezier(.3,0,.7,1)" }, // stretch at take-off, apex
    { transform: "translateY(0) scale(1.08,0.9)", offset: 0.78, easing: ease.out }, // landing squash
    { transform: "translateY(0) scale(0.99,1.01)", offset: 0.9 },
    { transform: "translateY(0) scale(1,1)", offset: 1 },
  ];
  const a = body.animate(frames, { duration: dur, composite: "add" });
  shadow?.animate(
    [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.08)", opacity: 1, offset: 0.16 }, { transform: `scale(${big ? 0.6 : 0.82})`, opacity: big ? 0.45 : 0.75, offset: 0.5 }, { transform: "scale(1.1)", opacity: 1, offset: 0.78 }, { transform: "scale(1)", opacity: 1 }],
    { duration: dur },
  );
  return a.finished.catch(() => {});
}

/** Lean towards a side (-1 left .. 1 right) for `ms`, then back. Natural for a look. */
export function lean(body, dir, ms = 2200) {
  if (!dir) return Promise.resolve();
  const r = 3.2 * Math.sign(dir);
  const x = 2.2 * Math.sign(dir);
  return body
    .animate(
      [
        { transform: "rotate(0deg) translateX(0)" },
        { transform: `rotate(${r}deg) translateX(${x}%)`, offset: 0.25, easing: ease.inOut },
        { transform: `rotate(${r}deg) translateX(${x}%)`, offset: 0.75, easing: ease.inOut },
        { transform: "rotate(0deg) translateX(0)" },
      ],
      { duration: ms, composite: "add" },
    )
    .finished.catch(() => {});
}

/**
 * Travel from rect a to rect b (viewport coordinates) along an arc, with a crouch
 * before take-off and a squash on landing. `el` is position:fixed with its box = a.
 */
export function travel(el, a, b) {
  const path = hopKeyframes(a, b);
  const dist = Math.hypot(b.left - a.left, b.top - a.top);
  const flight = Math.max(420, Math.min(900, 300 + dist * 0.55));
  const crouch = 150;
  const land = 220;
  const total = crouch + flight + land;
  const frames = [];
  const at = (ms) => ms / total;
  const box = (r, sx = 1, sy = 1) => `translate(${r.left - a.left}px, ${r.top - a.top}px) scale(${(r.width / a.width) * sx}, ${(r.height / a.height) * sy})`;
  frames.push({ transform: box(a), offset: 0 });
  frames.push({ transform: box(a, 1.07, 0.9), offset: at(crouch), easing: "linear" });
  path.forEach((p, i) => {
    if (i === 0) return;
    // stretch on the way up, round at the top, a little stretch on the way down
    const t = p.t;
    const s = t < 0.15 ? [0.94, 1.08] : t > 0.85 ? [0.97, 1.04] : [1, 1];
    frames.push({ transform: box(p, s[0], s[1]), offset: at(crouch + flight * t), easing: "linear" });
  });
  frames.push({ transform: box(b, 1.09, 0.88), offset: at(crouch + flight + land * 0.4), easing: ease.out });
  frames.push({ transform: box(b), offset: 1 });
  el.style.transformOrigin = "0 0";
  return el.animate(frames, { duration: total, fill: "forwards" }).finished.catch(() => {});
}

/**
 * Walk from rect a to rect b (viewport coordinates) in `ms`. The legs, the bob of each
 * step and the wagging tail are the filmed walk cycle; this only carries the body:
 * a straight trot that picks up speed over the first steps and slows into the last
 * (a trapezoid speed profile, not a slide), growing or shrinking between the two
 * places. `bounds` > 0 adds that many low bounds for a long, quick trip (a happy run).
 * `el` is position:fixed with its box = a.
 */
export function walk(el, a, b, ms, { bounds = 0 } = {}) {
  const up = 0.18; // share of the time spent getting up to speed
  const down = 0.24; // and slowing down
  const v = 1 / (1 - up / 2 - down / 2);
  const along = (t) => (t < up ? (v * t * t) / (2 * up) : t > 1 - down ? 1 - (v * (1 - t) * (1 - t)) / (2 * down) : v * (up / 2 + (t - up)));
  const frames = [];
  const N = 32;
  for (let i = 0; i <= N; i += 1) {
    const t = i / N;
    const s = along(t);
    const w = a.width + (b.width - a.width) * s;
    const h = a.height + (b.height - a.height) * s;
    const x = a.left + (b.left - a.left) * s;
    const lift = bounds ? Math.abs(Math.sin(Math.PI * bounds * s)) * h * 0.07 * Math.sin(Math.PI * Math.min(1, s * 1.15)) : 0;
    const y = a.top + (b.top - a.top) * s - lift;
    frames.push({ transform: `translate(${x - a.left}px, ${y - a.top}px) scale(${w / a.width}, ${h / a.height})`, offset: t });
  }
  el.style.transformOrigin = "0 0";
  return el.animate(frames, { duration: ms, fill: "forwards", easing: "linear" }).finished.catch(() => {});
}

/**
 * A short, eased slide from rect a to rect b (viewport coordinates): the last few
 * pixels when its place moved while it travelled (the page scrolled, a card grew).
 * `el` is position:fixed with its box = a.
 */
export function glide(el, a, b, ms = 200) {
  const box = (r) => `translate(${r.left - a.left}px, ${r.top - a.top}px) scale(${r.width / a.width}, ${r.height / a.height})`;
  el.style.transformOrigin = "0 0";
  return el.animate([{ transform: box(a) }, { transform: box(b) }], { duration: ms, easing: ease.out, fill: "forwards" }).finished.catch(() => {});
}

/** Gone in a blink (a leap too long to show): a crouch, then it shrinks away and fades. */
export function vanish(el) {
  el.style.transformOrigin = "50% 96%";
  return el
    .animate(
      [
        { transform: "translateY(0) scale(1,1)", opacity: 1 },
        { transform: "translateY(0) scale(1.06,0.92)", opacity: 1, offset: 0.35 },
        { transform: "translateY(-6%) scale(0.6,0.6)", opacity: 0 },
      ],
      { duration: 260, easing: ease.inOut, fill: "forwards" },
    )
    .finished.catch(() => {});
}

/** Fade in where it already is (a new growth stage takes over the same place). */
export function appear(body) {
  return body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: ease.out }).finished.catch(() => {});
}

/** Arrive in a spot where the dog was not: it bounds up from just below, and settles. */
export function enter(body, shadow) {
  body.animate(
    [
      { transform: "translateY(26%) scale(0.86, 0.8)", opacity: 0 },
      { transform: "translateY(-6%) scale(0.96, 1.06)", opacity: 1, offset: 0.55, easing: ease.out },
      { transform: "translateY(0) scale(1.06, 0.93)", offset: 0.78 },
      { transform: "translateY(0) scale(1, 1)", opacity: 1 },
    ],
    { duration: 620, easing: "linear" },
  );
  shadow?.animate([{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "scale(1)" }], { duration: 520, easing: ease.out });
}

/** Leave (no place to be on this page): a small hop down and out of sight. */
export function exit(el) {
  el.style.transformOrigin = "50% 96%"; // a travel or walk left it at the corner
  return el
    .animate(
      [
        { transform: "translateY(0) scale(1,1)", opacity: 1 },
        { transform: "translateY(0) scale(1.06,0.92)", offset: 0.2 },
        { transform: "translateY(-8%) scale(0.96,1.05)", offset: 0.45 },
        { transform: "translateY(30%) scale(0.85,0.85)", opacity: 0 },
      ],
      { duration: 480, easing: ease.inOut, fill: "forwards" },
    )
    .finished.catch(() => {});
}
