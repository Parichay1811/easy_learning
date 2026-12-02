import { Fragment, useMemo, useState } from "react";
import { narrate } from "../../utils/narrator";
import { tokenize, wordList, findWords, bareWord, syllablePieces } from "../../utils/readAlong";
import { usePrefs } from "../settings/usePrefs";
import { useSpokenWord } from "./useNarration";
import styles from "./ReadAlongText.module.css";

/**
 * Text that follows the teacher's voice (read-along, utils/readAlong.js):
 *  - the word she is saying now lights up, when the sentence she is saying is
 *    part of this text (it only ever moves forward through a sentence);
 *  - tapping a word says just that word (it does not change what Replay says);
 *  - with the "Syllable dots" comfort setting, English words show a light dot
 *    between their syllables (other languages are shown whole).
 * Spaces and line breaks are kept exactly as written.
 *
 *   <p className={styles.caption}><ReadAlongText text={sentence} lang="en-US" /></p>
 *
 * Props: text; lang (the language the words are in: the voice for a tapped
 * word, and English syllables or none); follow (light up the spoken word,
 * default true); tap (tap a word to hear it, default true); syllables (force
 * the dots on or off; default: the learner's setting).
 */
export default function ReadAlongText({ text, lang = "en-US", follow = true, tap = true, syllables }) {
  const prefs = usePrefs();
  const spoken = useSpokenWord();
  const [tapped, setTapped] = useState(-1);
  const tokens = useMemo(() => tokenize(text), [text]);
  const words = useMemo(() => tokens.filter((t) => t.word >= 0), [tokens]);
  const part = useMemo(() => wordList(spoken.text), [spoken.text]);
  const english = String(lang || "").slice(0, 2).toLowerCase() === "en";
  const dots = english && (syllables ?? prefs.syllables);

  // The word to light: a tapped one while it is said, else the spoken one.
  // A one-word sentence (a word tapped somewhere else) is not followed, so the
  // same word elsewhere on the page does not light up with it.
  let now = tapped;
  if (now < 0 && follow && spoken.word >= 0 && (part.length > 1 || words.length === 1)) {
    const at = findWords(words, part);
    if (at >= 0 && spoken.word < part.length) now = at + spoken.word;
  }

  const onClick = (e) => {
    if (!tap) return;
    const el = e.target.closest?.("[data-w]");
    if (!el) return;
    const i = Number(el.getAttribute("data-w"));
    const word = bareWord(words[i]?.text);
    if (!word) return;
    setTapped(i);
    narrate(word, { lang, user: true, replay: false }).finally(() => setTapped((t) => (t === i ? -1 : t)));
  };

  // Each word's syllables (null: shown whole).
  const pieces = useMemo(() => tokens.map((t) => {
    if (!dots || t.word < 0) return null;
    const p = syllablePieces(t.text, lang);
    return p.some((x) => x.dot) ? p : null;
  }), [tokens, dots, lang]);
  const split = pieces.some(Boolean);

  const shown = tokens.map((t, k) => {
    if (t.word < 0) return <Fragment key={k}>{t.text}</Fragment>;
    const inner = pieces[k]
      ? pieces[k].map((p, i) => (
        <Fragment key={i}>
          {p.dot && <span className={styles.dot} aria-hidden="true">·</span>}
          {p.text}
        </Fragment>
      ))
      : t.text;
    return (
      <span key={k} data-w={t.word} data-now={t.word === now ? "" : undefined} className={`${styles.word} ${pieces[k] ? styles.split : ""} ${tap ? styles.tap : ""} ${t.word === now ? styles.now : ""}`}>
        {inner}
      </span>
    );
  });

  // Split into syllables, the words are shown in pieces: screen readers get
  // the plain text instead, so they still read whole words. Tapping a word is
  // for pointers and touch; by keyboard, Read to me (or Space) reads the text.
  return (
    <span onClick={onClick} data-readalong="">
      {split ? (
        <>
          <span aria-hidden="true">{shown}</span>
          <span className={styles.srOnly}>{text}</span>
        </>
      ) : shown}
    </span>
  );
}
