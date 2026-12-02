import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import * as FramerMotion from "framer-motion";
import { useCalmMotion } from "../../utils/useCalmMotion";
import { useTranslation } from "react-i18next";
import { FaStar, FaRegStar, FaTrophy, FaRedo, FaArrowLeft, FaPlay } from "react-icons/fa";
import { GiCrossedSwords } from "react-icons/gi";
import Mascot, { FloatingButterflies } from "../Mascot/Mascot";
import { sfx, haptic } from "../../utils/sounds";
import { narrate } from "../../utils/narrator";
import { getSpeechLang } from "../../utils/speechLang";
import { warriorPassMark } from "../../utils/warrior";
import { loadFeedback, pickSummary } from "../../utils/feedbackLines";
import { useAuth } from "../../context/AuthContext";
import styles from "./RoundComplete.module.css";
import { useGuide } from "../guide/useGuide";
import { journeyFetch, signedIn } from "../journey/journeyApi";
import { actionHref, msgText, kindTitle, badgeName, badgeIcon } from "../journey/words";
import { adventureTag, reportStop } from "../adventure/adventureApi";

const CONFETTI = Array.from({ length: 14 }, (_, i) => i);

// The end of a round (LOOP-002, G-102): the mascot celebrates, the stars land one by
// one, a card says what the child can do now (from the engine's replies: skills
// mastered, skills getting stronger), new badges appear here in place, and there is one
// clear next step (the first of "What next?", /api/learn/next), with play again and back
// beside it. Focus stays inside the screen; Escape goes back.
// `learned`: the engine's reply for each question this round; `badges`: badges won.
// `challenge`: a mini challenge (a few questions one step up) ended: said as such, praise for trying.
// Warrior rounds: the pass mark is 60% of the round (utils/warrior.js), and
// `best` / `newBest` compare the round with the learner's own best (never with others).
export default function RoundComplete({ module: mod, subject, mode, stars, total = 10, best = null, newBest = false, onPlayAgain, onBack, challenge = false, learned = [], badges = [] }) {
  const { t, i18n } = useTranslation();
  const guide = useGuide();
  const { user } = useAuth() || {};
  const reduce = useCalmMotion();
  const isPractice = mode !== "warrior";
  const passMark = warriorPassMark(total);
  const passed = !isPractice ? stars >= passMark : null;
  const slots = Math.max(total, stars);
  // `total` leaves out questions the microphone could not hear (never marked wrong); 0 when it heard none.
  const unheardNote = t("questionCard.uncertainNote", "Nothing is marked wrong when the microphone can't hear you.");

  // One fanfare when the round ends (guarded: StrictMode runs effects twice in development).
  const played = useRef(false);
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    sfx.levelUp();
    haptic("success");
  }, []);
  // The teacher sums the round up in her own voice, after the fanfare: how it went
  // (one of fifty lines for how well it went) and what to try next (one of fifty,
  // matched to the score: something new, another go, or a gentle retry). The same
  // words show on screen for anyone listening without sound. If the lines cannot
  // be loaded, the short built-in sentence is said instead.
  const [coach, setCoach] = useState(null);
  useEffect(() => {
    let on = true;
    let id = 0;
    const correct = Math.min(stars, total);
    const speak = (text, lang) => { id = setTimeout(() => { if (on) narrate(text, { lang }); }, 900); };
    const lang = getSpeechLang(i18n.language || "en");
    loadFeedback(i18n.language || "en").then(() => {
      if (!on) return;
      const s = pickSummary({ lang: i18n.language || "en", name: user?.name, correct, total });
      if (s) { setCoach(s); speak([s.result, s.next], lang); return; }
      // Nothing to count: every question was skipped because the microphone could not hear.
      const line = total === 0 ? unheardNote : isPractice || passed
        ? t("roundComplete.say", { defaultValue: "You finished the round! You got {{count}} stars. Keep it up!", count: stars })
        : t("roundComplete.sayAlmost", { defaultValue: "Good effort, warrior! {{count}} stars this time. Shall we try again?", count: stars });
      speak(line, lang);
    });
    return () => { on = false; clearTimeout(id); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // What the child can do now: skills this round made mastered, else the ones that grew most.
  const { nowMastered, stronger } = useMemo(() => {
    const bySkill = new Map();
    for (const l of learned) if (l && l.name && l.counted !== false) bySkill.set(l.skill || l.name, l);
    const all = [...bySkill.values()];
    const now = all.filter((l) => l.newlyMastered).slice(0, 3);
    const grew = now.length ? [] : all.filter((l) => (l.mastery || 0) > 0).sort((a, b) => (b.mastery || 0) - (a.mastery || 0)).slice(0, 2);
    return { nowMastered: now, stronger: grew };
  }, [learned]);

  // The one next step: the engine's first recommendation.
  const navigate = useNavigate();
  const location = useLocation();
  // A stop of today's adventure (?adventure=<id>.<stop>, LOOP-003): the round is told to the
  // server, and the one next step is back to the adventure on Home. A round where nothing
  // could be heard (total 0) does not finish the stop: it is not a learning day either.
  const [advTag] = useState(() => adventureTag(location.search));
  const [next, setNext] = useState(() => (advTag ? { href: "/home", title: t("adventure.backTo", "Back to my adventure"), adventure: true } : null));
  useEffect(() => { if (advTag && total > 0) reportStop(advTag, "round"); }, [advTag, total]);
  useEffect(() => {
    if (!signedIn() || challenge || advTag) return undefined;
    let on = true;
    journeyFetch(`/learn/next?lang=${encodeURIComponent(i18n.language || "en")}`).then((r) => {
      if (!on || !r.ok) return;
      const first = (r.items || []).map((it) => ({ ...it, href: actionHref(it.action, it.kind) })).find((it) => it.href);
      if (first) setNext({ href: first.href, title: msgText(t, first.title, kindTitle(t, first.kind)) });
    });
    return () => { on = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const goNext = () => {
    sfx.forward?.();
    if (`${location.pathname}${location.search}` === next.href) onPlayAgain();
    else navigate(next.href);
  };

  // Keep focus inside the screen; Escape goes back.
  const panelRef = useRef(null);
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") { e.preventDefault(); onBack(); return; }
      if (e.key !== "Tab" || !panelRef.current) return;
      const f = [...panelRef.current.querySelectorAll("button, [href], [tabindex]:not([tabindex='-1'])")].filter((el) => !el.disabled);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!panelRef.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onBack]);

  // Badges belong to answers: a round with nothing heard shows none.
  const shownBadges = total > 0 ? (Array.isArray(badges) ? badges : []).filter((b) => b && b.id).slice(0, 3) : [];

  const subtitle = `${challenge ? t("journey.challenge.title", "Mini challenge") : t(`subjectPage.modules.${mod}.label`, { defaultValue: mod })} · ${t(`subjectPage.${subject}.label`, { defaultValue: subject })}`;

  return (
    <FramerMotion.motion.div
      className={styles.backdrop}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="round-complete-title"
    >
      <FloatingButterflies count={3} />
      {!reduce && (
        <div className={styles.confetti} aria-hidden="true" data-decorative="">
          {CONFETTI.map((i) => (
            <span key={i} className={styles.bit} style={{ "--x": `${(i * 37) % 100}%`, "--d": `${(i % 7) * 0.18}s`, "--h": `${(i * 53) % 360}` }} />
          ))}
        </div>
      )}

      <FramerMotion.motion.div
        ref={panelRef}
        className={`${styles.panel} ${!isPractice ? (passed ? styles.won : styles.almost) : ""}`}
        initial={reduce ? { opacity: 0 } : { scale: 0.8, y: 50, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
      >
        <div className={styles.hero}>
          <Mascot size={110} mood={isPractice || passed ? "cheer" : "wave"} className={styles.mascot} />
          <div className={styles.heading}>
            {!isPractice && <GiCrossedSwords className={styles.swords} aria-hidden="true" />}
            <h1 id="round-complete-title" className={styles.title}>
              {isPractice
                ? (challenge ? t("journey.challenge.doneTitle", "Challenge finished!") : t("roundComplete.title"))
                : passed
                  ? t("roundComplete.warriorPassed")
                  : t("roundComplete.warriorAlmost", { defaultValue: "So close, warrior!" })}
            </h1>
            <p className={styles.sub}>
              {isPractice
                ? subtitle
                : passed
                  ? t("roundComplete.conquered")
                  : t("roundComplete.neededToPass", { count: passMark })}
            </p>
          </div>
        </div>

        <div className={styles.body}>
          <div className={styles.starsBlock}>
            {total > 0 && <p className={styles.caption}>{t("roundComplete.correctAnswers")}</p>}
            <div className={styles.stars}>
              {Array.from({ length: slots }).map((_, i) => (
                <FramerMotion.motion.span
                  key={i}
                  className={i < stars ? styles.starOn : styles.starOff}
                  initial={reduce ? false : { scale: 0, rotate: -30 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.35 + i * 0.07, type: "spring", stiffness: 420, damping: 14 }}
                >
                  {i < stars ? <FaStar /> : <FaRegStar />}
                </FramerMotion.motion.span>
              ))}
            </div>
            {total > 0
              ? <p className={styles.score}>{stars} / {total}</p>
              : <p className={styles.passing}>{unheardNote}</p>}
            {!isPractice && <p className={styles.passing}>{t("roundComplete.passingMark", { count: passMark })}</p>}
          </div>

          {coach && (
            <FramerMotion.motion.div
              className={styles.coach}
              data-coach={coach.tier}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
            >
              <p className={styles.coachResult}>{coach.result}</p>
              <p className={styles.coachNext}>{coach.next}</p>
            </FramerMotion.motion.div>
          )}

          {(nowMastered.length > 0 || stronger.length > 0) && (
            <FramerMotion.motion.div
              className={styles.learned}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
              data-learned={nowMastered.length ? "mastered" : "stronger"}
            >
              <p className={styles.learnedTitle}>
                {nowMastered.length ? t("roundComplete.canNow", "You can do this now:") : t("roundComplete.stronger", "Getting stronger:")}
              </p>
              <ul className={styles.learnedList}>
                {(nowMastered.length ? nowMastered : stronger).map((l) => (
                  <li key={l.skill || l.name}><span aria-hidden="true">{nowMastered.length ? "🏅" : "📈"}</span> {l.name}</li>
                ))}
              </ul>
            </FramerMotion.motion.div>
          )}

          {shownBadges.length > 0 && (
            <FramerMotion.motion.ul
              className={styles.badges}
              initial={reduce ? false : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 1 }}
              aria-label={t("roundComplete.newBadges", "New badges")}
            >
              {shownBadges.map((b) => (
                <li key={b.id} className={styles.badge}>
                  <span className={styles.badgeIcon} aria-hidden="true">{badgeIcon(b)}</span>
                  <span>{badgeName(t, b)}</span>
                </li>
              ))}
            </FramerMotion.motion.ul>
          )}

          {/* Beat your own best: only ever compared with the learner's own rounds. */}
          {!isPractice && (newBest || best) && (
            <FramerMotion.motion.div
              className={styles.bonus}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
              data-personal-best={newBest ? "new" : "kept"}
            >
              <span className={styles.bonusLine}>
                <FaTrophy aria-hidden="true" />{" "}
                {newBest
                  ? t("roundComplete.newBest", "New personal best!")
                  : t("roundComplete.yourBest", { defaultValue: "Your best so far: {{stars}} of {{total}}", stars: best.stars, total: best.total })}
              </span>
            </FramerMotion.motion.div>
          )}

          <div className={styles.actions}>
            <button type="button" className={styles.backBtn} onClick={() => { sfx.back(); onBack(); }} data-sound="none">
              <FaArrowLeft aria-hidden="true" /> {t("roundComplete.back")}
            </button>
            <button
              type="button"
              className={next ? styles.backBtn : `${styles.againBtn} ${mode === "warrior" ? styles.againWarrior : ""}`}
              onClick={() => { sfx.select(); onPlayAgain(); }}
              data-companion-look={next ? undefined : ""}
              data-sound="none"
              autoFocus={!next}
              {...(next ? {} : guide("round.again", "Well done! Tap the button to play again.", { order: 3 }))}
            >
              <FaRedo aria-hidden="true" /> {t("roundComplete.playAgain")}
            </button>
            {next && (
              <button type="button" className={styles.againBtn} onClick={goNext} data-companion-look data-sound="none" autoFocus
                {...(next.adventure
                  ? guide("round.adventure", "Well done! Tap the orange button for your adventure.", { order: 3 })
                  : guide("round.next", "Well done! Tap the orange button for your next quest.", { order: 3 }))}>
                <FaPlay aria-hidden="true" />
                <span className={styles.nextLabel}>{next.adventure ? null : <small>{t("roundComplete.nextQuest", "Next quest")}</small>}{next.title}</span>
              </button>
            )}
          </div>
        </div>
      </FramerMotion.motion.div>
    </FramerMotion.motion.div>
  );
}
