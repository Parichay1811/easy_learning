import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { narrate, stopNarration } from "../../utils/narrator";
import { companion } from "../../companion/bus";
import { sfx } from "../../utils/sounds";
import { useCalmMotion } from "../../utils/useCalmMotion";
import s from "./BreakCard.module.css";

const STRETCH = [
  ["reach", "Reach up high, as tall as a tree!", "🙆"],
  ["toes", "Now touch your toes, slowly.", "🙇"],
  ["arms", "Make big circles with your arms.", "🔄"],
  ["march", "March on the spot: knees up!", "🚶"],
  ["shake", "Shake it all out: hands, arms, feet!", "🌀"],
];
const MOVE_S = 6; // 5 moves x 6 s = 30 seconds
const BREATHS = 4;
const HALF_S = 4; // breathe in 4 s, out 4 s

/**
 * A movement break or the calm corner (MOV-003), offered between questions with
 * "Not now". The stretch is 30 seconds of simple moves with the companion; the calm
 * corner is four slow breaths. Each step is read aloud and shown in words. onDone()
 * closes it either way.
 */
export default function BreakCard({ kind, onDone, last = false }) {
  const { t, i18n } = useTranslation();
  const calm = useCalmMotion();
  const [phase, setPhase] = useState("offer"); // offer | doing | done
  const [step, setStep] = useState(0);
  const firstRef = useRef(null);
  const say = (text) => narrate(text, { lang: i18n.language });
  // `last`: the round's last question is already answered, so what comes next is the round's end.
  const doneText = last
    ? t("breaks.doneSayLast", "Well done! Ready to finish the round?")
    : t("breaks.doneSay", "Well done! Ready for the next question?");

  useEffect(() => { firstRef.current?.focus(); }, [phase]);
  useEffect(() => () => stopNarration(), []);
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onDone(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onDone]);

  // The exercise: one step at a time, each said aloud.
  useEffect(() => {
    if (phase !== "doing") return undefined;
    const n = kind === "stretch" ? STRETCH.length : BREATHS * 2;
    if (step >= n) {
      sfx.star?.();
      companion.signal("success", { size: "big" });
      say(doneText);
      const done = setTimeout(() => setPhase("done"), 0);
      return () => clearTimeout(done);
    }
    if (kind === "stretch") {
      const [id, text] = STRETCH[step];
      say(t(`breaks.move.${id}`, text));
      companion.signal("success");
    } else {
      say(step % 2 === 0 ? t("breaks.in", "Breathe in…") : t("breaks.out", "And breathe out…"));
    }
    const id = setTimeout(() => setStep((x) => x + 1), (kind === "stretch" ? MOVE_S : HALF_S) * 1000);
    return () => clearTimeout(id);
    // Only when the step or phase changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, step]);

  const title = kind === "stretch" ? t("breaks.stretchTitle", "Time to stretch?") : t("breaks.calmTitle", "A calm moment?");
  const offerText = kind === "stretch"
    ? t("breaks.stretchOffer", "You've been working hard. Let's move for 30 seconds with your puppy!")
    : t("breaks.calmOffer", "Tricky ones are how we learn. Shall we take four slow breaths together?");

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="break-title">
      <div className={s.card}>
        <h2 id="break-title" className={s.title}>{title}</h2>
        {phase === "offer" && (
          <>
            <p className={s.text}>{offerText}</p>
            <div className={s.actions}>
              <button type="button" className={s.secondary} onClick={onDone} data-sound="tab">{t("breaks.notNow", "Not now")}</button>
              <button ref={firstRef} type="button" className={s.primary} onClick={() => { sfx.select?.(); setStep(0); setPhase("doing"); }} data-sound="none">
                {kind === "stretch" ? t("breaks.letsMove", "Let's move!") : t("breaks.letsBreathe", "Yes, let's breathe")}
              </button>
            </div>
          </>
        )}
        {phase === "doing" && kind === "stretch" && STRETCH[step] && (
          <div className={s.move} aria-live="polite">
            <span className={s.moveIcon} aria-hidden="true">{STRETCH[step][2]}</span>
            <p className={s.big}>{t(`breaks.move.${STRETCH[step][0]}`, STRETCH[step][1])}</p>
            <div className={s.dots} aria-hidden="true">{STRETCH.map((m, i) => <span key={m[0]} className={`${s.dot} ${i <= step ? s.dotOn : ""}`} />)}</div>
          </div>
        )}
        {phase === "doing" && kind === "calm" && step < BREATHS * 2 && (
          <div className={s.move} aria-live="polite">
            <span className={`${s.circle} ${calm ? "" : step % 2 === 0 ? s.grow : s.shrink}`} aria-hidden="true" />
            <p className={s.big}>{step % 2 === 0 ? t("breaks.in", "Breathe in…") : t("breaks.out", "And breathe out…")}</p>
            <p className={s.text}>{t("breaks.breathCount", { defaultValue: "Breath {{n}} of {{total}}", n: Math.floor(step / 2) + 1, total: BREATHS })}</p>
          </div>
        )}
        {phase === "doing" && (
          <button type="button" className={s.link} onClick={onDone} data-sound="tab">{t("breaks.stop", "Stop and go back")}</button>
        )}
        {phase === "done" && (
          <>
            <p className={s.text}>{doneText}</p>
            <button ref={firstRef} type="button" className={s.primary} onClick={onDone} data-sound="none">{t("breaks.ready", "Let's go!")}</button>
          </>
        )}
      </div>
    </div>
  );
}
