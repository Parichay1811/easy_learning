import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { narrate, stopNarration } from "../utils/narrator";
import { sfx } from "../utils/sounds";
import { skillName } from "../components/learning/levels";
import { posterOf, sendTeach } from "./puppyApi";
import { markOk, needsReason, replyKind, marksBody, cap } from "./teach";
import s from "./puppy.module.css";

/**
 * Teach the puppy (LOOP-007, docs/learning/PUPPY-STORY.md "Teaching the puppy"). The puppy
 * tried three questions of a skill the child mastered and got some wrong the way children
 * do. The child is the teacher: they mark each answer right or not quite and, for a wrong
 * one, pick why. The puppy replies kindly straight away; at the end the marks go to the
 * server, where all of them right counts as a review. A mistake changes nothing.
 *   lesson: { skill, name, items } from GET /api/learn/teach
 *   onDone(result) after the server answered; onClose() any time.
 */
export default function TeachPuppy({ lesson, name, stage, onDone, onClose }) {
  const { t, i18n } = useTranslation();
  const items = lesson.items;
  const [i, setI] = useState(-1); // -1 the puppy asks for help, 0..2 the items, 3 the end
  const [marks, setMarks] = useState([]);
  const [result, setResult] = useState(null);
  const [failed, setFailed] = useState(false);
  const closeRef = useRef(null);
  // The puppy's name, or "your puppy" in the middle of a sentence (cap() starts a sentence with it).
  const who = name || t("puppy.teach.yourPuppy", "your puppy");
  const skill = skillName(t, { id: lesson.skill, name: lesson.name });
  const item = items[i];
  const mark = marks[i];
  const marked = Boolean(mark) && !needsReason(mark);
  const end = i >= items.length;

  const say = useCallback((text, lang) => narrate(text, { lang: lang || i18n.language }), [i18n.language]);

  // What the puppy says now (also shown in its speech bubble).
  const optionText = (k) => item?.options?.[k] ?? "";
  let line;
  if (i < 0) line = t("puppy.teach.oops", { defaultValue: "Oops, can you help me? I tried some {{skill}} questions. You are the teacher!", skill });
  else if (end) {
    if (!result) line = failed ? t("puppy.teach.failed", "Hmm, that did not send. Try again in a moment.") : t("puppy.teach.sending", "Let me remember all that…");
    else if (result.allRight) line = t("puppy.teach.learned", { defaultValue: "You taught me {{skill}}! Thank you, teacher.", skill });
    else line = t("puppy.teach.helped", "Thank you for helping me! We can practise this again whenever you like.");
  } else if (!marked) line = t("puppy.teach.think", { defaultValue: "I think it is {{answer}}. Am I right?", answer: optionText(item.answer) });
  else {
    const kind = replyKind(item, mark);
    if (kind === "proud") line = t("puppy.teach.proud", "Yay, I got it right! Thank you for checking.");
    else if (kind === "thanks") line = t("puppy.teach.thanks", "Oh, I see now! Thank you, teacher.");
    else line = t("puppy.teach.again", { defaultValue: "Let's look again together. The answer is {{answer}}.", answer: optionText(item.correct) });
  }

  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => () => stopNarration(), []);
  // Read the puppy's line whenever it changes.
  useEffect(() => { say(line); }, [line, say]);
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const setMark = (m) => {
    setMarks((all) => { const next = [...all]; next[i] = m; return next; });
    if (m.mark === "right" || m.reason) {
      if (markOk(item, m)) sfx.correct?.(); else sfx.tap?.();
    } else sfx.tap?.();
  };

  const finish = async () => {
    setI(items.length);
    setFailed(false);
    const r = await sendTeach(lesson.skill, marksBody(items, marks), i18n.language);
    if (r.ok) {
      setResult(r);
      if (r.allRight) sfx.levelUp?.();
      onDone?.(r);
    } else setFailed(true);
  };
  const next = () => { if (i + 1 < items.length) { sfx.forward?.(); setI(i + 1); } else finish(); };

  const hearQuestion = () => say([item.instruction, item.heard, item.prompt].filter(Boolean).join(" "), item.lang);

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="teach-title">
      <div className={`${s.player} ${s.teach}`}>
        <div className={s.playerHead}>
          <h2 id="teach-title" className={s.playerTitle}>{t("puppy.teach.titleSkill", { defaultValue: "Teach {{name}}: {{skill}}", name: who, skill })}</h2>
          <button ref={closeRef} type="button" className={s.close} onClick={onClose} aria-label={t("puppy.close", "Close")} data-sound="tab">×</button>
        </div>

        <div className={s.teachPuppy}>
          <img className={s.teachPic} src={posterOf(stage)} alt="" />
          <p className={s.bubble} aria-live="polite">
            <span>{line}</span>
            <button type="button" className={s.hear} onClick={() => narrate(line, { lang: i18n.language, user: true })} aria-label={t("puppy.readToMe", "Read it to me")} data-sound="none">🔊</button>
          </p>
        </div>

        {item && (
          <div className={s.teachItem}>
            <div className={s.teachQuestion}>
              <div>
                {item.instruction && <p className={s.small}>{item.instruction}</p>}
                {item.heard && <p className={s.teachHeard} lang={item.audioLang}>“{item.heard}”</p>}
                <p className={s.teachPrompt} lang={item.lang}>{item.prompt}</p>
              </div>
              <button type="button" className={s.hear} onClick={hearQuestion} aria-label={t("puppy.teach.hearQuestion", "Read the question to me")} data-sound="none">🔊</button>
            </div>
            <ul className={s.teachOptions} aria-label={t("puppy.teach.options", "The answers to choose from")}>
              {item.options.map((o, k) => {
                const puppys = k === item.answer;
                const shown = marked && k === item.correct;
                return (
                  <li key={k} lang={item.lang} className={`${s.teachOption} ${puppys ? s.teachPicked : ""} ${shown ? s.teachCorrect : ""}`}>
                    {puppys && <span aria-hidden="true">🐾 </span>}
                    {o}
                    {puppys && <span className={s.srOnly}> {t("puppy.teach.puppysPick", { defaultValue: "({{name}}'s answer)", name: who })}</span>}
                  </li>
                );
              })}
            </ul>

            {!mark && (
              <div className={s.teachMarks} role="group" aria-label={t("puppy.teach.isItRight", { defaultValue: "Is {{name}} right?", name: who })}>
                <button type="button" className={s.markRight} onClick={() => setMark({ mark: "right" })} data-sound="none">✓ {t("puppy.teach.right", "Right")}</button>
                <button type="button" className={s.markWrong} onClick={() => setMark({ mark: "wrong" })} data-sound="none">✗ {t("puppy.teach.notQuite", "Not quite")}</button>
              </div>
            )}

            {mark && needsReason(mark) && (
              <div className={s.teachReasons} role="group" aria-labelledby="teach-why">
                <p id="teach-why" className={s.teachWhy}>{t("puppy.teach.why", { defaultValue: "Why did {{name}} get it wrong?", name: who })}</p>
                {item.reasons.map((r) => (
                  <button key={r} type="button" className={s.reason} onClick={() => setMark({ mark: "wrong", reason: r })} data-sound="none">{r}</button>
                ))}
                <button type="button" className={s.link} onClick={() => setMark({ mark: "right" })} data-sound="tab">{t("puppy.teach.rightAfterAll", "Oh, it was right after all")}</button>
              </div>
            )}

            {marked && !markOk(item, mark) && item.reason && (
              <p className={s.small}>{t("puppy.teach.whyWas", { defaultValue: "Why it was wrong: {{reason}}", reason: item.reason })}</p>
            )}
          </div>
        )}

        {end && result && (
          <div className={s.teachEnd}>
            {result.reviewed && <p className={s.small}>{t("puppy.teach.reviewed", "That counts as a review for you too.")}</p>}
            <p className={s.small}>{t("puppy.teach.count", { defaultValue: "Skills you taught {{name}}: {{count}}", name: who, count: result.taught?.count ?? 0 })}</p>
            {result.taught?.newlyHelper && <p className={s.helperNew}>⭐ {cap(t("puppy.teach.helperNew", { defaultValue: "{{name}} is a little teacher now!", name: who }))}</p>}
          </div>
        )}

        <div className={s.playerNav}>
          <div className={s.dots} aria-hidden="true">{items.map((_, k) => <span key={k} className={`${s.dot} ${k === i ? s.dotOn : ""}`} />)}</div>
          <div className={s.navButtons}>
            {i < 0 && <button type="button" className={s.primary} onClick={() => { sfx.forward?.(); setI(0); }} data-sound="none">{t("puppy.teach.start", "Let's check")}</button>}
            {item && marked && <button type="button" className={s.primary} onClick={next} data-sound="none">{i + 1 < items.length ? t("puppy.next", "Next") : t("puppy.teach.finish", "Finish")}</button>}
            {end && failed && <button type="button" className={s.secondary} onClick={finish} data-sound="tab">{t("puppy.teach.retry", "Try again")}</button>}
            {end && (result || failed) && <button type="button" className={s.primary} onClick={onClose} data-sound="tab">{t("puppy.done", "Done")}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
