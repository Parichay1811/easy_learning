import { useEffect, useState } from "react";
import mascotImg from "../assets/dash/mascot.webp";
import { savedStage, companionBase, posterOf, STAGE_EVENT } from "../puppy/puppyApi";
import { stillBox } from "./geometry";

// The still picture of the learner's own puppy, at its growth stage (PUP-003), for
// <Mascot>: the tiny pup's picture for s1, the stage's poster for a grown dog, placed
// in the box exactly where that stage's live clip will sit (manifest "body"), so the
// live dog takes over without a jump and the still is never another stage's dog.
const manifests = new Map();
function manifestOf(stage) {
  if (!manifests.has(stage)) {
    manifests.set(stage, fetch(`${companionBase(stage)}manifest.json`, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  }
  return manifests.get(stage);
}

/** { src, style } for the still, or null while a grown stage's manifest loads. */
export function useStageStill() {
  const [stage, setStage] = useState(savedStage);
  const [fit, setFit] = useState(null); // { stage, style }
  useEffect(() => {
    const changed = (e) => setStage(e.detail);
    window.addEventListener(STAGE_EVENT, changed);
    return () => window.removeEventListener(STAGE_EVENT, changed);
  }, []);
  useEffect(() => {
    if (stage === "s1") return undefined;
    let live = true;
    // Without its manifest (offline), the poster still shows, fitted whole into the box.
    // The frame size in the address: a re-cropped set never meets an old poster in the cache.
    manifestOf(stage).then((m) => {
      if (!live) return;
      const ok = m?.body && m.width && m.height;
      setFit({ stage, style: ok ? stillBox(m.body, m) : undefined, src: ok ? `${posterOf(stage)}?v=${m.width}x${m.height}` : posterOf(stage) });
    });
    return () => { live = false; };
  }, [stage]);
  if (stage === "s1") return { src: mascotImg, style: undefined };
  return fit?.stage === stage ? { src: fit.src, style: fit.style } : null;
}
