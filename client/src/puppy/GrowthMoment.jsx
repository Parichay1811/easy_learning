import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLiteMode } from "../utils/useLiteMode";
import { sfx, haptic } from "../utils/sounds";
import { narrate } from "../utils/narrator";
import { STAGES, posterOf } from "./puppyApi";
import s from "./puppy.module.css";

/**
 * The puppy grows (PUP-003): the growth clips from the stage the child last saw to the
 * stage they reached (story/growth/<from>-<to>.mp4, keyed like the companion), then a
 * card saying what happened. In lite mode, or when video cannot play, the two stills
 * are shown instead. Shown once: onDone() tells the server it was watched.
 */
export default function GrowthMoment({ grew, stageName, name, onDone }) {
  const { t, i18n } = useTranslation();
  const lite = useLiteMode();
  const canvasRef = useRef(null);
  const buttonRef = useRef(null);
  const [phase, setPhase] = useState(lite ? "card" : "growing");

  useEffect(() => {
    if (phase !== "growing") return undefined;
    let player = null;
    let gone = false;
    const steps = [];
    for (let i = STAGES.indexOf(grew.from); i < STAGES.indexOf(grew.to); i++) steps.push(`${STAGES[i]}-${STAGES[i + 1]}`);
    const toCard = () => { if (!gone) setPhase("card"); };
    (async () => {
      try {
        const [{ AlphaVideo }, manifest] = await Promise.all([
          import("../companion/AlphaVideo"),
          fetch("/story/growth/manifest.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error("no manifest")))),
        ]);
        if (gone || !canvasRef.current) return;
        player = new AlphaVideo(canvasRef.current, { base: "/story/growth/", manifest, onFail: toCard });
        player.resize(manifest.width, manifest.height);
        const playNext = async (k) => {
          if (gone) return;
          if (k >= steps.length) { setTimeout(toCard, 400); return; }
          if (!manifest.clips[steps[k]]) { playNext(k + 1); return; }
          await player.play(steps[k], { onEnd: () => playNext(k + 1) });
        };
        sfx.enter?.();
        await playNext(0);
      } catch {
        toCard();
      }
    })();
    // Never stuck: the card comes after at most 12 seconds.
    const guard = setTimeout(toCard, 12000);
    return () => { gone = true; clearTimeout(guard); player?.dispose?.(); };
  }, [phase, grew.from, grew.to]);

  useEffect(() => {
    if (phase !== "card") return;
    haptic?.("success");
    buttonRef.current?.focus();
    narrate(t("puppy.grew", { defaultValue: "{{name}} grew! Now it is a {{stage}}.", name: name || t("puppy.yourPuppy", "Your puppy"), stage: stageName }), { lang: i18n.language });
  }, [phase, t, i18n.language, name, stageName]);

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="puppy-grew-title">
      <div className={s.growCard}>
        {phase === "growing" ? (
          <canvas ref={canvasRef} className={s.growCanvas} aria-hidden="true" />
        ) : (
          <div className={s.growPics} aria-hidden="true">
            <img src={posterOf(grew.from)} alt="" className={s.growBefore} />
            <span className={s.growArrow}>→</span>
            <img src={posterOf(grew.to)} alt="" className={s.growAfter} />
          </div>
        )}
        <h2 id="puppy-grew-title" className={s.growTitle}>
          {t("puppy.grewTitle", { defaultValue: "{{name}} grew!", name: name || t("puppy.yourPuppy", "Your puppy") })}
        </h2>
        <p className={s.growText}>{t("puppy.grewText", { defaultValue: "Because you mastered new skills, your puppy is now a {{stage}}.", stage: stageName })}</p>
        <button ref={buttonRef} type="button" className={s.primary} onClick={onDone} disabled={phase === "growing"} data-sound="none">
          {phase === "growing" ? t("puppy.growing", "Growing…") : t("puppy.hooray", "Hooray!")}
        </button>
        {phase === "growing" && (
          <button type="button" className={s.link} onClick={() => setPhase("card")} data-sound="tab">{t("puppy.skip", "Skip")}</button>
        )}
      </div>
    </div>
  );
}
