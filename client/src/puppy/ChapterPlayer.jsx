import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { narrate, stopNarration } from "../utils/narrator";
import { sfx } from "../utils/sounds";
import { useLiteMode } from "../utils/useLiteMode";
import { chapterWords } from "./story";
import s from "./puppy.module.css";

/**
 * One chapter of the puppy's story (PUP-004): three pictures, each with a line read
 * aloud, and the chapter's 5-second clip on the second picture. It ends on "a good place
 * to stop" and never plays the next chapter by itself. onDone() is called once the
 * child reaches the end (the server marks it watched); onClose() any time.
 */
export default function ChapterPlayer({ chapter, name, onDone, onClose }) {
  const { t, i18n } = useTranslation();
  const lite = useLiteMode();
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const closeRef = useRef(null);
  const words = chapterWords(t, chapter.id, name);
  const base = `/story/chapters/${chapter.id}`;
  const last = i === 3; // 0..2 pictures, 3 = the end card

  const say = useCallback((text) => narrate(text, { lang: i18n.language }), [i18n.language]);

  useEffect(() => { closeRef.current?.focus(); }, []);
  // Read the new page's line (and at the end, mark the chapter watched) when the page changes.
  useEffect(() => {
    if (i < 3) say(words.lines[i]);
    else {
      say(t("puppy.stopHere", "That's a great place to stop. See you next time!"));
      onDone?.();
    }
    // Only when the page changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  const go = (k) => { setPlaying(false); setI(k); };
  useEffect(() => () => stopNarration(), []);
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && i < 3) go(i + 1);
      if (e.key === "ArrowLeft" && i > 0) go(i - 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [i, onClose]);

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="chapter-title">
      <div className={s.player}>
        <div className={s.playerHead}>
          <h2 id="chapter-title" className={s.playerTitle}>{words.title}</h2>
          <button ref={closeRef} type="button" className={s.close} onClick={onClose} aria-label={t("puppy.close", "Close")} data-sound="tab">×</button>
        </div>

        {!last ? (
          <figure className={s.frame}>
            {i === 1 && playing && !lite ? (
              <video className={s.media} src={`${base}/clip.mp4`} poster={`${base}/2.webp`} autoPlay muted playsInline onEnded={() => setPlaying(false)} />
            ) : (
              <img className={s.media} src={`${base}/${i + 1}.webp`} alt={words.lines[i]} />
            )}
            {i === 1 && !lite && !playing && (
              <button type="button" className={s.playClip} onClick={() => { sfx.tap?.(); setPlaying(true); }} aria-label={t("puppy.watch", "Watch it move")} data-sound="none">▶</button>
            )}
            <figcaption className={s.caption}>
              <span>{words.lines[i]}</span>
              <button type="button" className={s.hear} onClick={() => narrate(words.lines[i], { lang: i18n.language, user: true })} aria-label={t("puppy.readToMe", "Read it to me")} data-sound="none">🔊</button>
            </figcaption>
          </figure>
        ) : (
          <div className={s.endCard}>
            <img src={`${base}/3.webp`} alt="" className={s.endPic} />
            <p className={s.endText}>{t("puppy.stopHere", "That's a great place to stop. See you next time!")}</p>
          </div>
        )}

        <div className={s.playerNav}>
          <div className={s.dots} aria-hidden="true">{[0, 1, 2].map((k) => <span key={k} className={`${s.dot} ${k === i ? s.dotOn : ""}`} />)}</div>
          <div className={s.navButtons}>
            {i > 0 && <button type="button" className={s.secondary} onClick={() => go(i - 1)} data-sound="tab">{t("puppy.back", "Back")}</button>}
            {!last
              ? <button type="button" className={s.primary} onClick={() => go(i + 1)} data-sound="tab">{t("puppy.next", "Next")}</button>
              : <button type="button" className={s.primary} onClick={onClose} data-sound="tab">{t("puppy.done", "Done")}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
