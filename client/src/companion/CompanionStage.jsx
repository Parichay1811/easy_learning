import { useEffect, useState } from "react";
import { saveData, useLiteMode } from "../utils/useLiteMode";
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

  useEffect(() => {
    if (!on) return undefined;
    // What the dog is doing, as data-* on <html> (tests and debugging read it).
    const root = document.documentElement.dataset;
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
          onState: (st) => {
            if (gone) return;
            if ("live" in st) root.companionLive = String(st.live);
            if (st.clip) { root.companionClip = st.clip; root.companionBeat = st.kind; }
          },
        });
      })
      .catch(() => {});
    import("./butterflies")
      .then(({ startButterflies }) => { if (!gone) flock = startButterflies(); })
      .catch(() => {});
    return () => {
      gone = true;
      dog?.stop();
      flock?.stop();
      delete root.companionLive;
      delete root.companionClip;
      delete root.companionBeat;
    };
  }, [on, stage]);

  return null;
}
