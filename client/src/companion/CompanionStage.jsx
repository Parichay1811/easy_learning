import { useEffect, useRef, useState } from "react";
import { saveData, useLiteMode } from "../utils/useLiteMode";
import { setLive } from "./bus";
import { savedStage, companionBase, STAGE_EVENT } from "../puppy/puppyApi";

// Mount once, inside the router and outside the error boundary (the companion can
// then come and comfort the learner on the error screen).
//
// Off, and every <Mascot> shows the still picture as before, in lite mode
// (utils/useLiteMode.js): the learner asked for less movement or fewer distractions,
// the device asks for reduced motion or is a weak one, or the browser asks to save
// data. Everything still works without it.
//
// The companion's code (the stage, the WebGL player, the butterflies) is fetched only
// when it is going to run, after the page has drawn.
export default function CompanionStage() {
  const lite = useLiteMode();
  const on = !lite && !saveData() && typeof window !== "undefined" && !window.__LEARNIGO_NO_COMPANION__;
  // The puppy's growth stage (PUP-003): a grown puppy plays its own clip set
  // (public/companion/<stage>/). Remembered on this device; puppyApi announces changes.
  const [stage, setStage] = useState(savedStage);
  useEffect(() => {
    const changed = (e) => setStage(e.detail);
    window.addEventListener(STAGE_EVENT, changed);
    return () => window.removeEventListener(STAGE_EVENT, changed);
  }, []);

  // The stage the dog on screen was started for: a change of stage hands over from one
  // dog to the next (no still pictures flashing in between; the new one fades in).
  const started = useRef(null);
  useEffect(() => () => setLive(false), []);

  useEffect(() => {
    if (!on) { started.current = null; setLive(false); return undefined; }
    // What the dog is doing, as data-* on <html> (tests and debugging read it).
    const root = document.documentElement.dataset;
    root.companionStage = stage;
    const grew = started.current !== null && started.current !== stage;
    started.current = stage;
    let gone = false;
    let dog = null;
    let flock = null;
    // Each on its own: if one chunk does not arrive, the other still plays (and without
    // either, the still pictures stay).
    import("./stage")
      .then(({ startCompanion }) => {
        if (gone) return;
        dog = startCompanion({
          base: companionBase(stage),
          arrive: grew ? "fade" : undefined,
          onState: (st) => {
            if (gone) return;
            if ("live" in st) root.companionLive = String(st.live);
            if (st.clip) { root.companionClip = st.clip; root.companionBeat = st.kind; }
          },
        });
      })
      .catch(() => { if (!gone) setLive(false); }); // no dog after all: the stills come back
    import("./butterflies")
      .then(({ startButterflies }) => { if (!gone) flock = startButterflies(); })
      .catch(() => {});
    return () => {
      gone = true;
      // Handing over: if the next run is off (lite mode) or never starts, it, or the
      // unmount above, says the companion is gone and the still pictures come back.
      dog?.stop({ handoff: true });
      flock?.stop();
      delete root.companionStage;
      delete root.companionLive;
      delete root.companionClip;
      delete root.companionBeat;
    };
  }, [on, stage]);

  return null;
}
