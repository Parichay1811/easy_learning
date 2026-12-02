// The companion's stage: one dog for the whole app.
//
// Pages say where the dog may sit with <Mascot> (a "spot" in their own layout). The
// stage picks the best spot, moves the dog's element INTO that spot (so it scrolls
// with the page natively and sits under dialogs and cards like any element), and when
// the best spot changes it lifts the dog into a fixed layer and WALKS it to the new
// spot: it stands up, trots over (its own stage's walk cycle, facing the way it goes)
// and sits. Every clip comes from the stage's own folder (base): a grown dog never
// borrows the puppy's walk. The puppy (s1) has a filmed stand-up and sit-down; the
// grown stages have only the walk, and cross-fade between it and the seated pose under
// a little hop. On a narrow screen, before the walk clips are downloaded, or while the
// voice speaks, it hops along an arc instead; a leap across most of the screen is a
// blink (out here, in there). Wherever it was going, it lands in its place as it is
// when it gets there. It never takes clicks (pointer-events: none).
//
// The performance is chosen by brain.js; clips play through AlphaVideo.js; body
// motion (hops, lean, entrances) comes from motion.js.
import { AlphaVideo } from "./AlphaVideo";
import { createBrain } from "./brain";
import { companion, getSpots, getSpot, onSpots, setLive } from "./bus";
import { fitFrame, pickSpot, gazeTowards, visibleShare, planMove, rectDrift, mirrorFor } from "./geometry";
import * as motion from "./motion";
import { onNarration } from "../utils/narrator";
import { dogSfx } from "../utils/sounds";
import { phoneScreen, lightDecor } from "../utils/useLiteMode";
import css from "./companion.module.css";

const LOOK_SELECTOR = "[data-companion-look]";
const GUIDE_SELECTOR = "[data-companion-guide]";
const GUIDE_AFTER_MS = 10_000;
const FLOAT_WAIT_MS = 900; // between pages: wait this long for the next page's spot
const MOVES = ["standUp", "walk", "sitDown"]; // the walk is needed; the other two only where filmed
const WALK_PACE = 1.5; // body widths a second at which the filmed walk cycle's paws do not slide
// Quiet sounds that go with what the dog does (utils/sounds.js dogSfx): each at the moment it
// belongs to, so the sound and the picture feel like one thing.
const HOP_MS = { small: 460, big: 760 }; // motion.hop's durations
const CLIP_SOUNDS = {
  hello: [[0.5, "yip"]],
  tilt: [[0.35, "hm"]],
  comfort: [[0.3, "soft"]],
  cheer: [[0.25, "sparkle"]],
  sleepy: [[0.9, "yawn"]],
  point: [[1.3, "tap"]],
  play: [[1.6, "tap"], [2.4, "sparkle"]], // the paw goes up to the butterfly, then the wiggle
};

// A place counts only if it can be seen and has a size: a place a layout folds to
// 0 x 0 on a phone (the lesson card's buddy corner) must not keep the dog waiting
// for it, floating where it was lifted, over the page.
// Returns the place's rectangle on screen, or null when it cannot be seen (one read of
// the layout per place).
const shownRect = (el) => {
  if (!el?.isConnected) return null;
  if (typeof el.checkVisibility === "function") {
    if (!el.checkVisibility({ visibilityProperty: true })) return null;
  } else {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return null;
  }
  const r = el.getBoundingClientRect();
  return r.width > 1 && r.height > 1 ? r : null;
};
const shown = (el) => shownRect(el) !== null;

// Data: a page loads only the clips it plays (idle, and hello on arrival: about 0.5 MB;
// fetching every likely reaction ahead made each first page 1.6 to 2.7 MB). Every other
// performance loads the first time it is wanted: the clip on screen holds until the new
// one can draw, so a reaction is a moment late, never a blank. On a roomy screen this
// stage's walk (about 0.5 MB) follows once the page has been quiet a while, so the next
// page change can be a walk; a phone never walks and fetches nothing ahead, nor does a
// slow connection. (Save-Data turns the whole companion off: CompanionStage.)
const WALK_AHEAD_MS = 8000;
const slowLink = () => { try { return /(^|-)2g|3g/.test(navigator.connection?.effectiveType || ""); } catch { return false; } };
const PHONE_MAX_VIDEOS = 6;
// On a phone the dog breathes (one idle or ambient clip, about 4 s), then holds that last
// picture still for a while: a clip decodes and draws 24 frames a second, and with
// nothing happening that was most of a phone's main-thread work on every page. Anything
// that happens (a tap, an answer, the voice, a new page) ends the rest at once.
const PHONE_REST_MS = 10_000;

// `arrive: "fade"`: the first arrival fades in where it is (a new growth stage taking
// over from the one before) instead of bounding in.
export function startCompanion({ base = "/companion/", onState, arrive } = {}) {
  let stopped = false;
  let manifest = null;
  let player = null;
  let hostId = null; // spot the dog is in
  let floating = null; // viewport rect while between spots
  let moving = false;
  let everHosted = false; // has the dog been in a place yet this visit? (the first arrival bounds in; later ones may trot in)
  let arrivedOnce = false; // the first arrival of this stage's dog has happened (see `arrive`)
  let walking = false; // a filmed move (stand, walk, sit) owns the clips until it ends
  let again = false;
  let dance = null; // { id } while a butterfly is coming over to play
  let parkedTimer = 0;
  let guideTimer = 0;
  let doorTimer = 0;
  let walkAheadTimer = 0;
  let io = null;
  let ro = null;
  let roRaf = 0;
  let visible = true;
  const brain = createBrain();
  const offs = [];
  const phone = phoneScreen(); // decided at the start: a turned phone is still a phone
  // Rest between breaths on a phone, unless the learner chose "Full movement" (utils/useLiteMode.js lightDecor).
  const restful = phone && lightDecor();
  // localStorage.learnigo_companion_debug = "1" logs what the brain hears and decides.
  const debug = (() => { try { return localStorage.getItem("learnigo_companion_debug") === "1"; } catch { return false; } })();
  const log = (...a) => { if (debug) console.warn("[companion]", ...a); };
  const state = (s) => onState?.(s);

  // --- the dog's element (built once, moved between spots) ---
  const layer = document.createElement("div");
  layer.className = css.layer;
  layer.setAttribute("aria-hidden", "true");
  const dog = document.createElement("div");
  dog.className = css.dog;
  dog.dataset.companion = "dog";
  const shadow = document.createElement("div");
  shadow.className = css.shadow;
  const body = document.createElement("div");
  body.className = css.body;
  const canvas = document.createElement("canvas");
  canvas.className = css.canvas;
  const poster = new Image();
  poster.className = css.poster;
  poster.alt = "";
  poster.decoding = "async";
  poster.draggable = false;
  body.append(poster, canvas);
  dog.append(shadow, body);
  document.body.appendChild(layer);

  const frameRectIn = (spotRect) => fitFrame(spotRect, manifest.body, manifest);

  // Size the dog inside a spot (spot-relative coordinates) and size the canvas buffer.
  function fitInto(spotEl) {
    const r = spotEl.getBoundingClientRect();
    const f = frameRectIn({ left: 0, top: 0, width: r.width, height: r.height });
    Object.assign(dog.style, { position: "absolute", left: `${f.left}px`, top: `${f.top}px`, width: `${f.width}px`, height: `${f.height}px`, transform: "" });
    sizeCanvas(f.width);
  }
  function sizeCanvas(w) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.min(manifest.width, Math.round(w * dpr));
    player?.resize(cw, Math.round((cw * manifest.height) / manifest.width));
  }

  function host(spot) {
    dog.getAnimations().forEach((a) => a.cancel());
    spot.el.appendChild(dog);
    fitInto(spot.el);
    hostId = spot.id;
    everHosted = true;
    floating = null;
    spot.el.dataset.companionHost = "true";
    layer.style.zIndex = ""; // back under dialogs once it has landed (it was above a door)
    // Fallback places (the answer sheet on a phone) fold away while the dog is in a main place.
    document.documentElement.dataset.companionMain = spot.fallback ? "false" : "true";
    observe(spot.el);
    follow(spot.el);
    state({ host: spot.id });
  }

  // The place can change size without the window changing (a size in vh when a phone's
  // address bar slides, a container query, fonts arriving, a card growing): the dog is
  // fitted again whenever its place's box changes, and when the place folds away
  // (display: none at this width) the stage looks for another.
  function follow(el) {
    ro?.disconnect();
    if (typeof ResizeObserver !== "function") return;
    ro = new ResizeObserver(() => {
      if (roRaf) return;
      roRaf = requestAnimationFrame(() => {
        roRaf = 0;
        if (stopped || moving || dog.parentElement !== el) return;
        if (shownRect(el)) fitInto(el);
        else schedule();
      });
    });
    ro.observe(el);
  }

  function unhostMarker() {
    ro?.disconnect();
    const s = hostId && getSpot(hostId);
    if (s?.el) delete s.el.dataset.companionHost;
    delete document.documentElement.dataset.companionMain;
  }

  // Lift the dog out of its spot into the fixed layer at the same place on screen.
  function lift() {
    const r = dog.getBoundingClientRect();
    unhostMarker();
    hostId = null;
    dog.getAnimations().forEach((a) => a.cancel());
    Object.assign(dog.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, transform: "" });
    layer.appendChild(dog);
    floating = r.width ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
    return floating;
  }

  function park() {
    unhostMarker();
    hostId = null;
    floating = null;
    dog.getAnimations().forEach((a) => a.cancel());
    dog.remove();
    io?.disconnect(); // its last place coming back into view must not wake a dog that is away
    player?.pause();
    state({ host: null });
  }

  // Fixed-layer placement at a viewport rect (where a walk starts off screen).
  function placeFixed(r) {
    dog.getAnimations().forEach((a) => a.cancel());
    Object.assign(dog.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, transform: "" });
    if (dog.parentElement !== layer) layer.appendChild(dog);
    floating = { left: r.left, top: r.top, width: r.width, height: r.height };
  }

  // --- walking: stand up, trot over, sit down (docs/companion/INTERACTIONS.md) ---
  let soundTimers = [];
  const clearSounds = () => { soundTimers.forEach(clearTimeout); soundTimers = []; };
  const later = (ms, fn) => soundTimers.push(setTimeout(fn, ms));
  function hop(size = "small") {
    if (!dog.isConnected) return;
    motion.hop(body, shadow, size);
    dogSfx.hop(size);
    setTimeout(() => dogSfx.land(size), HOP_MS[size] * 0.78); // the landing squash (not cleared with the clip's sounds)
  }
  // Walking needs room: on a phone-sized screen the dog hops between places (and pops out
  // when a page has none), so it never trots across a narrow screen's header or content.
  const roomy = () => innerWidth >= 700;
  // This stage's own move clips (s2-s5 have a walk but no filmed stand-up or sit-down).
  const film = (id) => Boolean(manifest?.clips?.[id]);
  const canWalk = () => Boolean(roomy() && player && film("walk") && player.canPlay(MOVES.filter(film)));
  // The walk is filmed facing one way (manifest "facing", right by default); going the
  // other way, the whole picture is mirrored. Seated, it is never mirrored.
  const face = (dir) => { canvas.style.transform = mirrorFor(dir, manifest?.clips?.walk?.facing) ? "scaleX(-1)" : ""; };
  const unface = () => { canvas.style.transform = ""; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // Play one clip through, resolving when it ends (a stalled video never strands the dog).
  function perform(id, { rate = 1, fade = 120 } = {}) {
    return new Promise((resolve) => {
      clearTimeout(clipTimer);
      const ms = ((manifest.clips[id]?.duration || 1) / rate) * 1000;
      let t = 0;
      const done = () => { clearTimeout(t); resolve(true); };
      t = setTimeout(done, ms + 700);
      state({ clip: id, kind: "move" });
      log("move", id, rate.toFixed(2));
      if (id === "standUp") dogSfx.stand();
      if (id === "sitDown") later(ms * 0.7, () => dogSfx.sit()); // the turn is over: it settles
      player.play(id, { rate, fade, onEnd: done }).catch(() => { clearTimeout(t); resolve(false); });
    });
  }

  // From viewport rect a to b. Up on its feet first unless it is already walking in.
  async function walkBetween(a, b, { stand = true } = {}) {
    walking = true;
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const filmed = film("standUp");
    if (stand && filmed) {
      face(dx < 0 ? -1 : 1);
      await perform("standUp", { rate: 1.3 });
    } else if (stand) {
      // No filmed stand-up (a grown stage): a crouch, and the walk fades in as it springs up.
      hop("small");
      await wait(110);
    }
    face(dx < 0 ? -1 : 1);
    if (stopped) return;
    const w = (a.width + b.width) / 2;
    const dist = Math.hypot(dx, b.top + b.height - (a.top + a.height));
    const ms = Math.max(650, Math.min(2000, 380 + dist * 0.8));
    const pace = dist / w / (ms / 1000);
    clearTimeout(clipTimer);
    state({ clip: "walk", kind: "move" });
    const rate = Math.max(0.8, Math.min(1.7, pace / WALK_PACE));
    player.play("walk", { loop: true, fade: filmed || !stand ? 110 : 160, rate }).catch(() => {});
    const stopSteps = dogSfx.stepper(rate); // a soft footfall with each step of the filmed trot
    await motion.walk(dog, a, b, ms, { bounds: pace > WALK_PACE * 1.8 ? Math.max(1, Math.round(ms / 420)) : 0 });
    stopSteps();
  }

  // Arrived: turn to face the learner and sit (the film ends on the resting pose).
  async function sitHere() {
    if (film("sitDown")) {
      // Quicker when the voice started speaking during the walk: the talk is waiting.
      await perform("sitDown", { rate: brain.state.speaking ? 1.7 : 1.15 });
      unface();
      hop("small"); // settles in
    } else {
      // No filmed sit-down (a grown stage): its own seated pose fades in over the walk
      // as it hops into place; the picture turns back to the learner on the landing.
      state({ clip: "idle", kind: "move" });
      hop("small");
      player.play("idle", { fade: 180 }).catch(() => {});
      await wait(300);
      unface();
    }
    walking = false;
  }

  // The target spot's frame must hold still for a few frames (page transitions animate).
  function settled(spot, ms = 700) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      let last = null;
      let same = 0;
      const tick = () => {
        if (stopped || !spot.el.isConnected) return resolve(null);
        const r = spot.el.getBoundingClientRect();
        if (last && Math.abs(r.left - last.left) < 0.5 && Math.abs(r.top - last.top) < 0.5 && Math.abs(r.width - last.width) < 0.5) same += 1;
        else same = 0;
        last = r;
        if (same >= 3 || performance.now() - t0 > ms) return resolve(r);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  async function moveTo(spot) {
    moving = true;
    clearTimeout(parkedTimer);
    // Its page went away (a new page, the door of light): it walks over. A move within
    // the same page (into a lesson's answer sheet) stays a quick hop: a reaction must
    // not take three seconds.
    const newPage = !hostId;
    const from = hostId ? lift() : floating;
    const r = await settled(spot);
    if (stopped) return;
    if (!r) { moving = false; return reconcile(); }
    const to = frameRectIn(r);
    const vw = innerWidth;
    const plan = planMove({
      from, to, vw, vh: innerHeight, newPage, everHosted,
      canWalk: canWalk(),
      // While the voice speaks the dog hurries (a hop) so it is there to talk with it.
      busy: walking || brain.state.speaking,
    });
    log("travel", plan);
    let walked = false;
    let landed = true;
    if (plan === "walk" || plan === "hop" || plan === "walkIn") {
      let start = from;
      if (plan === "walkIn") {
        // Coming back from off screen (its page was away): it trots in from the nearer side of the window.
        // A first arrival, such as a page opened straight into a lesson, bounds in instead ("appear").
        const side = to.left + to.width / 2 < vw / 2 ? -1 : 1;
        start = { ...to, left: side < 0 ? -to.width * 1.05 : vw + to.width * 0.05 };
        placeFixed(start);
      } else if (!dog.isConnected) layer.appendChild(dog);
      sizeCanvas(Math.max(start.width, to.width));
      player?.resume();
      if (plan === "hop") {
        later(150, () => dogSfx.hop("small")); // after the crouch
        await motion.travel(dog, from, to);
        dogSfx.land("small");
      } else {
        await walkBetween(start, to, { stand: plan === "walk" });
        walked = true;
      }
      if (stopped) return;
      landed = await land(spot, to);
    } else if (plan === "blink") {
      await motion.vanish(dog);
      if (stopped) return;
      landed = hostable(spot);
      if (landed) { host(spot); motion.enter(body, shadow); dogSfx.pop(); } else park();
    } else {
      landed = hostable(spot);
      if (landed) {
        host(spot);
        if (arrive === "fade" && !arrivedOnce) motion.appear(body);
        else { motion.enter(body, shadow); dogSfx.pop(); }
      }
    }
    if (stopped) return;
    arrivedOnce = true;
    player?.resume();
    if (walked) await sitHere();
    if (stopped) return;
    moving = false;
    if (landed) arrived(spot, walked);
    else if (walked) beat(false); // the walk held the clips: the performance goes on where it stands
    if (again || !landed) { again = false; reconcile(); }
  }

  // Its place is still on the page (it can go while the dog travels: a new page, a closed sheet).
  const hostable = (spot) => Boolean(spot?.el?.isConnected && getSpot(spot.id)?.el === spot.el && shownRect(spot.el));
  // The dog's box on screen right now (mid-move transforms included).
  const rectNow = () => { const r = dog.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };

  // Arriving from a walk or a hop at `to`, where its place was when it set off: into
  // the place as it is NOW. The page may have scrolled or the card grown on the way;
  // a short glide covers the difference, so it never jumps when it sits. When the
  // place has gone, it stays where it stands (fixed) and looks for the next one.
  async function land(spot, to) {
    if (!hostable(spot)) { placeFixed(rectNow()); return false; }
    const now = frameRectIn(spot.el.getBoundingClientRect());
    if (rectDrift(to, now) > 1.5 && visibleShare(now, innerWidth, innerHeight) > 0) {
      placeFixed(to);
      await motion.glide(dog, to, now);
      if (stopped) return false;
      if (!hostable(spot)) { placeFixed(rectNow()); return false; }
    }
    host(spot);
    return true;
  }

  // `restart`: a filmed move held the clips, so the performance loop starts again here.
  function arrived(spot, restart = false) {
    const mood = spot.mood;
    let interrupt;
    if (mood === "cheer") interrupt = brain.dispatch({ type: "success", size: "big" });
    else if (mood === "think") interrupt = brain.dispatch({ type: "curious" });
    else interrupt = brain.dispatch({ type: "arrive" });
    // A walk clip still on (it walked off the last page and bounded in here) never plays
    // on in its seat: the seated performance starts again.
    const inMove = MOVES.includes(player?.cur);
    if (interrupt || restart || inMove) beat(Boolean(interrupt || inMove));
    armGuide();
  }

  function leave() {
    if (!hostId && !floating) return;
    const el = dog;
    const wasVisible = el.isConnected && visibleShare(el.getBoundingClientRect(), innerWidth, innerHeight) > 0.1;
    if (!wasVisible) return park();
    if (canWalk() && !walking) {
      // Nowhere to sit on this page: it gets up and trots off the nearer side.
      const r = hostId ? lift() : el.getBoundingClientRect();
      const side = r.left + r.width / 2 < innerWidth / 2 ? -1 : 1;
      const end = { left: side < 0 ? -r.width * 1.1 : innerWidth + r.width * 0.1, top: r.top, width: r.width, height: r.height };
      moving = true;
      walkBetween({ left: r.left, top: r.top, width: r.width, height: r.height }, end).then(() => {
        walking = false;
        unface();
        moving = false;
        if (!stopped && !hostId) park();
        if (again) { again = false; reconcile(); }
      });
      return;
    }
    if (hostId) lift();
    moving = true;
    dogSfx.pop();
    motion.exit(el).then(() => {
      moving = false;
      if (!stopped && !hostId) park();
      if (again) { again = false; reconcile(); }
    });
  }

  // Many things ask for a fresh look at the same moment (a page mounts several places,
  // a scroll ends): one look per frame is enough.
  let reconcileRaf = 0;
  function schedule() {
    if (reconcileRaf || stopped) return;
    reconcileRaf = requestAnimationFrame(() => { reconcileRaf = 0; reconcile(); });
  }

  function reconcile() {
    if (stopped || !manifest) return;
    if (moving) { again = true; return; }
    const spots = getSpots().map((s) => {
      const rect = shownRect(s.el);
      return { ...s, rect, hidden: !rect };
    });
    const id = pickSpot(spots, hostId, innerWidth, innerHeight);
    if (id && id === hostId) {
      const s = getSpot(id);
      if (s?.el) fitInto(s.el);
      return;
    }
    if (id) return moveTo(getSpot(id));
    // No place on this page and the dog is not on screen (a page opened straight onto one
    // without a place): its video stays paused until it has somewhere to be.
    if (!hostId && !floating && !dog.isConnected) player?.pause();
    if (hostId || floating) {
      clearTimeout(parkedTimer);
      parkedTimer = setTimeout(() => { if (!stopped && !moving) { const again2 = getSpots().some((s) => shown(s.el)); if (!again2) leave(); else reconcile(); } }, hostId ? 250 : FLOAT_WAIT_MS);
    }
  }

  // --- pause when nobody can see it ---
  function observe(el) {
    io?.disconnect();
    if (!("IntersectionObserver" in window)) return;
    io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!visible) player?.pause();
      else if (!document.hidden) player?.resume();
    });
    io.observe(el);
  }
  const onVisibility = () => { if (document.hidden) player?.pause(); else if (visible && (hostId || floating)) player?.resume(); };
  document.addEventListener("visibilitychange", onVisibility);
  offs.push(() => document.removeEventListener("visibilitychange", onVisibility));

  // --- the performance loop ---
  let clipTimer = 0;
  function beat(interrupt = false) {
    if (stopped || !player || walking) return;
    const b = brain.choose();
    log("beat", b.clip, b.kind, interrupt ? "interrupt" : "", JSON.stringify(b.cues || {}), b.keep ? "keep" : "");
    const dur = (manifest.clips[b.clip]?.duration || 3) * 1000;
    if (b.cues?.hop) hop(b.cues.hop);
    if (b.cues?.lean && dog.isConnected) motion.lean(body, b.cues.lean, dur * 0.85);
    if (b.keep) return;
    state({ clip: b.clip, kind: b.kind });
    clearTimeout(clipTimer);
    clearSounds();
    for (const [at, name] of CLIP_SOUNDS[b.clip] || []) later(at * 1000, () => dogSfx[name]());
    if (dance && b.clip !== "play") { companion.signal("butterflyFree", { id: dance.id }); dance = null; }
    // Nothing going on (idle or ambient) on a phone: hold the last picture a while before the next breath.
    const rest = restful && (b.kind === "idle" || b.kind === "ambient");
    const next = rest ? () => { clipTimer = setTimeout(() => beat(false), PHONE_REST_MS); } : () => beat(false);
    player
      .play(b.clip, { fade: interrupt ? 180 : 0, onEnd: next })
      .then(() => {
        // The butterfly that came to play follows the path the film's own butterfly took.
        if (b.clip === "play" && dance) { companion.signal("butterflyGo", { id: dance.id, startAt: performance.now() }); }
      })
      .catch(() => {
        // Video refused (iOS Low Power Mode, data saver...): keep the still image, retry
        // on the next tap. The dog still hops and moves with the body motion.
        clipTimer = setTimeout(() => beat(false), dur);
      });
  }

  // --- signals from the app, the voice, and the learner ---
  offs.push(companion.on((evt) => {
    // "Look at this element" (a new question, new content): the stage knows where both are.
    if (evt.type === "door") {
      // A full-screen transition (the entry "door of light") is about to cover the page:
      // lift the dog above it so it never blinks out, with a little hop into the light.
      if (hostId) lift();
      layer.style.zIndex = "9001";
      clearTimeout(doorTimer);
      doorTimer = setTimeout(() => { layer.style.zIndex = ""; }, 3000);
      hop("small");
      return;
    }
    if (evt.type === "butterflyVisit") {
      // A butterfly wants to come over. If the dog is free to play, it gets a path:
      // to where the filmed butterfly enters the picture, then along its flight.
      const track = manifest?.clips?.play?.track;
      // The play clip is not fetched ahead: the first visit asks for it, a later one plays.
      if (track?.length && player && !player.canPlay(["play"])) player.preload(["play"]);
      log("butterflyVisit", JSON.stringify({ dance: !!dance, track: !!track?.length, hostId: !!hostId, moving, walking, connected: dog.isConnected, brain: brain.canPlay(), clip: !!player?.canPlay(["play"]) }));
      if (!dance && track?.length && hostId && !moving && !walking && dog.isConnected && brain.canPlay() && player?.canPlay(["play"])) {
        dance = { id: evt.id };
        companion.signal("butterflyDance", { id: evt.id, at: danceAt, start: track[0][0], end: track[track.length - 1][0] });
      }
      return;
    }
    if (evt.type === "butterflyReady") {
      if (dance?.id === evt.id && hostId && !walking && brain.dispatch({ type: "play" })) beat(true);
      else { companion.signal("butterflyFree", { id: evt.id }); if (dance?.id === evt.id) dance = null; }
      return;
    }
    if (evt.type === "butterflyDone") { if (dance?.id === evt.id) dance = null; return; }
    if (evt.type === "butterflyDance" || evt.type === "butterflyGo" || evt.type === "butterflyFree") return;
    if (evt.type === "lookAt") { log("lookAt", hostId ? "hosted" : "not hosted"); if (evt.el && hostId) look(evt.el, "attend"); return; }
    const i = brain.dispatch(evt);
    log("signal", evt.type, evt.size || "", i ? "interrupt" : "waits");
    if (i) beat(true);
  }));
  offs.push(onNarration((e) => {
    if (e.type === "start") { if (brain.dispatch({ type: "speakStart" })) beat(true); }
    else if (e.type === "end" || e.type === "blocked" || e.type === "unavailable") { if (brain.dispatch({ type: "speakEnd" })) beat(true); }
  }));

  let lastLook = { el: null, at: 0 };
  let lastMove = 0;
  let pointerRaf = 0;
  const onPointer = (e) => {
    if (e.pointerType === "touch") return;
    if (pointerRaf) return;
    pointerRaf = requestAnimationFrame(() => {
      pointerRaf = 0;
      const now = performance.now();
      if (now - lastMove > 1000) { lastMove = now; brain.dispatch({ type: "activity" }); }
      if (!hostId || !dog.isConnected) return;
      const near = nearest(e.clientX, e.clientY, 90);
      if (near && (near !== lastLook.el || now - lastLook.at > 15_000)) {
        lastLook = { el: near, at: now };
        look(near, "attend");
      }
    });
  };
  const onQuiet = () => brain.dispatch({ type: "quiet" });
  const onFocus = (e) => {
    const el = e.target?.closest?.(LOOK_SELECTOR);
    if (el && hostId) look(el, "attend");
    brain.dispatch({ type: "activity" });
  };
  const onDown = () => { clearTimeout(guideTimer); brain.dispatch({ type: "activity" }); player?.resume(); };
  addEventListener("pointermove", onPointer, { passive: true });
  addEventListener("scroll", onQuiet, { passive: true, capture: true });
  addEventListener("wheel", onQuiet, { passive: true });
  addEventListener("touchmove", onQuiet, { passive: true });
  addEventListener("keydown", onQuiet, { passive: true });
  addEventListener("focusin", onFocus);
  addEventListener("pointerdown", onDown, { passive: true });
  offs.push(() => {
    removeEventListener("pointermove", onPointer);
    removeEventListener("scroll", onQuiet, { capture: true });
    removeEventListener("wheel", onQuiet);
    removeEventListener("touchmove", onQuiet);
    removeEventListener("keydown", onQuiet);
    removeEventListener("focusin", onFocus);
    removeEventListener("pointerdown", onDown);
  });

  // Where the film's butterfly is at time t (s) of the "play" clip, on screen now.
  function danceAt(t) {
    const tr = manifest.clips.play.track;
    const r = dog.getBoundingClientRect();
    let i = 1;
    while (i < tr.length - 1 && tr[i][0] < t) i += 1;
    const [t0, x0, y0] = tr[i - 1];
    const [t1, x1, y1] = tr[i];
    const k = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 0;
    return { x: r.left + (x0 + (x1 - x0) * k) * r.width, y: r.top + (y0 + (y1 - y0) * k) * r.height, scale: r.width / 160 };
  }

  function nearest(x, y, within) {
    let best = null;
    let bestD = within;
    document.querySelectorAll(LOOK_SELECTOR).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const dx = Math.max(r.left - x, 0, x - r.right);
      const dy = Math.max(r.top - y, 0, y - r.bottom);
      const d = Math.hypot(dx, dy);
      if (d < bestD) { bestD = d; best = el; }
    });
    return best;
  }

  function look(el, type) {
    const g = gazeTowards(dog.getBoundingClientRect(), el.getBoundingClientRect());
    if (g.dir === "center") return;
    const i = brain.dispatch({ type, dir: g.dir });
    log(type, g.dir, i ? "interrupt" : "declined", JSON.stringify(brain.state));
    if (i) beat(true);
  }

  // A gentle "over there" towards the page's main action, once, if the learner seems unsure.
  function armGuide() {
    clearTimeout(guideTimer);
    guideTimer = setTimeout(() => {
      if (stopped || !hostId) return;
      const el = [...document.querySelectorAll(GUIDE_SELECTOR)].find((x) => visibleShare(x.getBoundingClientRect(), innerWidth, innerHeight) > 0.8);
      if (el) look(el, "guide");
    }, GUIDE_AFTER_MS);
  }

  // --- spots coming and going ---
  offs.push(onSpots((change) => {
    if (change?.removed && change.removed === hostId) {
      // The page that held the dog is going away (cleanup runs before the DOM goes):
      // keep the dog where it is on screen, and look for the next page's spot.
      lift();
    }
    if (change?.mood && change.updated === hostId) {
      const m = change.mood;
      const interrupt = m === "cheer" ? brain.dispatch({ type: "success", size: "big" }) : m === "think" ? brain.dispatch({ type: "curious" }) : m === "wave" ? brain.dispatch({ type: "greet" }) : false;
      if (interrupt) beat(true);
    }
    schedule();
  }));
  // Scrolling and resizing: look again once things have stopped moving, and never
  // more than once in a frame (see schedule above). Passive: scrolling never waits.
  let scrollT = 0;
  let layoutW = innerWidth;
  let layoutH = innerHeight;
  const onScroll = () => { clearTimeout(scrollT); scrollT = setTimeout(schedule, 160); };
  const onResize = () => {
    // A phone's address bar sliding in or out changes only the height, and by a
    // little: the places move with the page, so there is nothing to look at again.
    const w = innerWidth;
    const h = innerHeight;
    const barOnly = w === layoutW && Math.abs(h - layoutH) < Math.max(140, layoutH * 0.2);
    layoutW = w;
    layoutH = h;
    if (!barOnly) onScroll();
  };
  addEventListener("resize", onResize, { passive: true });
  addEventListener("scroll", onScroll, { passive: true, capture: true });
  offs.push(() => { removeEventListener("resize", onResize); removeEventListener("scroll", onScroll, { capture: true }); cancelAnimationFrame(reconcileRaf); });

  // --- start ---
  fetch(`${base}manifest.json`, { cache: "no-cache" }) // revalidated: it names the clips and their sizes
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`manifest ${r.status}`))))
    .then((m) => {
      if (stopped) return;
      manifest = m;
      poster.src = `${base}${m.poster}?v=${m.width}x${m.height}`; // a re-cropped set never meets an old poster
      try {
        player = new AlphaVideo(canvas, {
          base,
          manifest: m,
          maxVideos: phone ? PHONE_MAX_VIDEOS : undefined,
          onFirstFrame: () => {
            if (stopped) return;
            dog.dataset.live = "true";
            setLive(true);
            state({ live: true });
            // The walk ahead, on a roomy screen only (see WALK_AHEAD_MS above).
            if (phone || slowLink() || !film("walk")) return;
            if (debug && localStorage.getItem("learnigo_companion_nopreload") === "1") return; // tests: cold switches
            walkAheadTimer = setTimeout(() => {
              const go = () => { if (!stopped && roomy()) player?.preload(MOVES.filter(film)); };
              if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 4000 });
              else go();
            }, WALK_AHEAD_MS);
          },
          onFail: () => stop(),
        });
      } catch {
        return stop();
      }
      sizeCanvas(160);
      if (debug) window.__companion = { player, brain, signal: (t, d) => companion.signal(t, d) };
      beat(false);
      reconcile();
    })
    .catch(() => stop());

  // `handoff`: another stage's dog starts at once (the puppy grew), so the places stay
  // empty for it instead of the still pictures flashing in between the two.
  function stop({ handoff = false } = {}) {
    if (stopped) return;
    stopped = true;
    clearTimeout(parkedTimer);
    clearTimeout(guideTimer);
    clearTimeout(doorTimer);
    clearTimeout(walkAheadTimer);
    clearTimeout(clipTimer);
    clearSounds();
    clearTimeout(scrollT);
    io?.disconnect();
    cancelAnimationFrame(roRaf);
    offs.forEach((f) => f());
    unhostMarker();
    player?.dispose();
    dog.remove();
    layer.remove();
    if (!handoff) setLive(false);
    state({ live: false, stopped: true });
  }

  return { stop, get brain() { return brain; } };
}
