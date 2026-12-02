import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AnimatePresence } from "framer-motion";
import { useCalmMotion } from "../../utils/useCalmMotion";
import * as FramerMotion from "framer-motion";
import { FaArrowLeft, FaStar, FaRedo, FaTimes, FaHome, FaCompass, FaRegClock, FaChevronDown, FaSignInAlt, FaPlay } from "react-icons/fa";
import { useQuestionRound } from "../../hooks/useQuestionRound";
import QuestionCard from "../QuestionCard/QuestionCard";
import ExplainCard from "../QuestionCard/ExplainCard";
import ResumePrompt from "./ResumePrompt";
import ClockMenu from "./ClockMenu";
import Momentum from "../Momentum/Momentum";
import BreakCard from "../BreakCard/BreakCard";
import { breakOffer, lastStretch, noteStretch } from "../../utils/breakTriggers";
import { noteRoundDone, showModeSwitch } from "../../utils/roundsPlayed";
import RoundComplete from "../RoundComplete/RoundComplete";
import VideoBackground from "../VideoBackground/VideoBackground";
import ProgressBar from "../ProgressBar/ProgressBar";
import ModeToggle from "../ModeToggle/ModeToggle";
import WarriorTimer from "../WarriorTimer/WarriorTimer";
import Mascot from "../Mascot/Mascot";
import { companion } from "../../companion/bus";
import { ComfortSettingsButton } from "../settings/ComfortSettings";
import { fieldLabel } from "../settings/prefText";
import PlacementSheet from "../Placement/PlacementSheet";
import { needsPlacement } from "../Placement/placementApi";
import { useVoiceBarHost } from "../VoiceBar/useNarration";
import { sfx } from "../../utils/sounds";
import { backTargetFor } from "../../utils/navMemory";
import { signedIn } from "../journey/journeyApi";
import { useAuth } from "../../context/AuthContext";
import { firebaseConfigured } from "../../firebase/auth";
import { sessionFor } from "../../utils/session";
import { loginFor } from "../../utils/returnTo";
import styles from "./ModulePlayer.module.css";

const COMPACT_QUERY = "(max-width: 359px), (orientation: landscape) and (max-height: 500px)";

function useCompactHud() {
  const [compact, setCompact] = useState(() => typeof window !== "undefined" && window.matchMedia?.(COMPACT_QUERY).matches);
  useEffect(() => {
    const mql = window.matchMedia?.(COMPACT_QUERY);
    if (!mql) return undefined;
    const on = (e) => setCompact(e.matches);
    mql.addEventListener("change", on);
    return () => mql.removeEventListener("change", on);
  }, []);
  return compact;
}

/**
 * One question round (Listen, Read, Write or Speak) as a game screen: a HUD
 * along the top (back, the module, Practice/Warrior, progress, the clock,
 * stars) and the question card filling the rest — one screen, no scrolling,
 * on every device.
 *
 * In Warrior the Normal clock runs unless the learner chose More time or No
 * clock. The bar shows it as a button (the running clock, or "No clock") that
 * opens its menu (ClockMenu.jsx: Normal / More time / No clock), so the choice
 * is where the clock is, not only in Comfort settings. When it runs out the
 * question closes as "Time's up" (QuestionCard `locked`): no star, the right
 * answer, then Next.
 *
 *   <ModulePlayer module="listen" warriorSeconds={30} icon={FaHeadphones} accent="#3d9bff" />
 *
 * `extra` adds an optional side panel ({ label, icon, render(reset) }): shown
 * beside the card on big screens and behind a HUD button elsewhere.
 */
export default function ModulePlayer(props) {
  const access = useLessonAccess();
  if (access === "in") return <ModuleRound {...props} />;
  return <SignInToPlay accent={props.accent} waiting={access === "wait"} />;
}

// Rounds need a signed-in learner (the questions and the learning engine are behind
// sign-in): "in", "out", or "wait" while the Google sign-in is still being checked.
function useLessonAccess() {
  const { user } = useAuth() || {};
  if (sessionFor("student") || user) return "in";
  if (user === null || !firebaseConfigured) return "out";
  return "wait";
}

// A signed-out visitor on a lesson page (LOOP-006): "Sign in to play", and back to
// this lesson afterwards (utils/returnTo.js). Or play the short round with no account.
function SignInToPlay({ accent = "#6c63ff", waiting }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const reduce = useCalmMotion();
  const [backTo] = useState(() => backTargetFor(pathname));
  return (
    <FramerMotion.motion.div
      className={styles.stage}
      style={{ "--accent": accent }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduce ? 0.15 : 0.3 }}
    >
      <VideoBackground />
      <div className={styles.shade} aria-hidden="true" />
      <div className={styles.message}>
        <Mascot size={120} mood={waiting ? "idle" : "wave"} />
        {waiting ? (
          <p className={styles.messageText} role="status">{t("modules.loadingQ")}</p>
        ) : (
          <>
            <h1 className={styles.messageTitle}>{t("modules.signIn.title", "Sign in to play")}</h1>
            <p className={styles.messageText}>{t("modules.signIn.text", "Sign in and your stars are kept. You come straight back here.")}</p>
            <div className={styles.messageActions}>
              <button type="button" className={styles.primaryBtn} onClick={() => { sfx.enter(); navigate(loginFor(`${pathname}${search}`)); }} data-sound="none">
                <FaSignInAlt aria-hidden="true" /> {t("modules.signIn.button", "Sign in")}
              </button>
              <button type="button" className={styles.retryBtn} onClick={() => { sfx.tap(); navigate("/play"); }} data-sound="none">
                <FaPlay aria-hidden="true" /> {t("modules.signIn.tryFirst", "Play a quick game first")}
              </button>
              <button type="button" className={styles.backBtn} onClick={() => { sfx.back(); navigate(backTo || "/"); }} data-sound="none">
                <FaArrowLeft aria-hidden="true" /> {t("modules.back")}
              </button>
            </div>
          </>
        )}
      </div>
    </FramerMotion.motion.div>
  );
}

function ModuleRound({ module, warriorSeconds = 30, icon, accent = "#6c63ff", loadingKey = "modules.loadingQ", extra }) {
  const { subject } = useParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useTranslation();
  // Where Back goes: the page the learner came from (the dashboard, a discovery…), else Home.
  const [backTo] = useState(() => backTargetFor(pathname));
  const reduce = useCalmMotion();
  const compactHud = useCompactHud();
  const [extraOpen, setExtraOpen] = useState(false);
  const [extraKey, setExtraKey] = useState(0);

  const round = useQuestionRound({ module, subject, warriorSeconds });
  const [query] = useSearchParams();
  const wantsChallenge = query.get("challenge") === "1";
  const {
    data, status, noOrgQuestions, current, idx, mode, setMode, timeLeft, roundDone, roundResult,
    totalScore, recordAnswer, advance, handlePlayAgain, retry, paused, userPaused, togglePause, clockRunning, timedOut,
    warriorSeconds: clockSeconds, noClock, learn, choicePool, voiceBusy, answered,
    resumeOffer, acceptResume, startFresh, starting, explainNow, doneExplaining, newBadges, challenge, learned, streak, missRun,
  } = round;
  // Badges earned in the round appear in the round's end screen (LOOP-002), never mid-question.
  // Each finished round is counted on this device: the Practice / Warrior switch waits for three.
  useEffect(() => { if (roundDone) noteRoundDone(); }, [roundDone]);

  // A movement break or the calm corner (MOV-003): offered after an answer, never in a
  // Warrior round (it has its own clock), at most one of each a round.
  const [breakKind, setBreakKind] = useState(null);
  const offeredRef = useRef({});
  useEffect(() => { if (idx === 0 && !answered) offeredRef.current = {}; }, [idx, answered]);
  useEffect(() => {
    if (!answered || roundDone || mode === "warrior") return undefined;
    const kind = breakOffer({ answered: idx + 1, total: data.length, missRun, offered: offeredRef.current, lastStretchAt: lastStretch() });
    if (!kind) return undefined;
    offeredRef.current = { ...offeredRef.current, [kind]: true };
    if (kind === "stretch") noteStretch();
    const id = setTimeout(() => setBreakKind(kind), 900); // after the answer's own feedback
    return () => clearTimeout(id);
  }, [answered]); // eslint-disable-line react-hooks/exhaustive-deps
  // The question card shows the teacher's words in place (and has its own
  // Read to me / pause), so the floating caption bar steps aside here.
  useVoiceBarHost(true);

  // The first time in a subject (when it was not already asked on Home):
  // "Where would you like to start?". A new level fetches a new round.
  const [placementOpen, setPlacementOpen] = useState(false);
  // The question waits until we know: it is not read aloud behind the sheet.
  const [placementChecked, setPlacementChecked] = useState(false);
  useEffect(() => {
    let alive = true;
    needsPlacement(subject)
      .then((v) => { if (alive) setPlacementOpen(v); })
      .catch(() => {})
      .finally(() => { if (alive) setPlacementChecked(true); });
    return () => { alive = false; };
  }, [subject]);
  const placement = placementOpen && (
    <PlacementSheet
      subject={subject}
      module={module}
      onDone={(lv) => { setPlacementOpen(false); if (lv != null) retry(); }}
      onClose={() => setPlacementOpen(false)}
    />
  );

  // The Warrior clock's menu (open from the clock in the bar; Warrior only).
  const [clockMenu, setClockMenu] = useState(false);
  const clockSlotRef = useRef(null);
  const closeClockMenu = useCallback(() => setClockMenu(false), []);
  const clockOpen = clockMenu && mode === "warrior" && !roundDone;
  // Left Warrior or finished the round with the menu open: it does not come back by itself.
  if (clockMenu && !clockOpen) setClockMenu(false);

  // The stars counter gives a little hop when it goes up.
  const [bumpKey, setBumpKey] = useState(0);
  const lastScore = useRef(totalScore);
  useEffect(() => {
    if (totalScore > lastScore.current) {
      const id = setTimeout(() => setBumpKey((k) => k + 1), 350);
      lastScore.current = totalScore;
      return () => clearTimeout(id);
    }
    lastScore.current = totalScore;
    return undefined;
  }, [totalScore]);

  // A new question: the companion turns to look at it (when it sits beside the card).
  const slotRef = useRef(null);
  const questionKey = current?.id || idx;
  useEffect(() => {
    const id = setTimeout(() => { if (slotRef.current) companion.signal("lookAt", { el: slotRef.current }); }, 700);
    return () => clearTimeout(id);
  }, [questionKey]);

  const leave = () => (backTo ? navigate(backTo) : navigate("/home", { state: { openSubject: subject } }));
  const goBack = () => { sfx.back(); leave(); };
  const moduleLabel = challenge
    ? t("journey.challenge.title", "Mini challenge")
    : t(`subjectPage.modules.${module}.label`, { defaultValue: module });
  const subjectLabel = t(`subjectPage.${subject}.label`, { defaultValue: subject });
  const Icon = icon;

  const backButton = (
    <button type="button" className={styles.backBtn} onClick={goBack} data-sound="none" aria-label={t("modules.back")}>
      <FaArrowLeft aria-hidden="true" />
      <span className={styles.backText}>{t("modules.back")}</span>
    </button>
  );

  const shell = (children) => (
    <FramerMotion.motion.div
      className={styles.stage}
      style={{ "--accent": accent }}
      initial={reduce ? { opacity: 0 } : { opacity: 0, x: 60 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: -60 }}
      transition={{ duration: 0.35 }}
    >
      <VideoBackground />
      <div className={styles.shade} aria-hidden="true" />
      {children}
      {placement}
    </FramerMotion.motion.div>
  );

  if (starting || status === "loading" || status === "idle" || status === "failed" || data.length === 0 || !current) {
    const failed = status === "failed";
    const empty = !failed && status !== "loading" && status !== "idle" && data.length === 0;
    return shell(
      <div className={styles.message}>
        <Mascot size={120} mood={failed || empty ? "think" : "idle"} />
        <p className={styles.messageText} role="status">
          {failed
            ? t("modules.serverErr")
            : empty
              ? (wantsChallenge
                ? t("journey.challenge.none", "There's no mini challenge ready right now. Keep exploring and one will come.")
                : t(noOrgQuestions ? "modules.noOrgQuestions" : "modules.noQuestions"))
              : t(loadingKey)}
        </p>
        <div className={styles.messageActions}>
          {(failed || empty) && backButton}
          {/* Nothing here: somewhere else to go, not only Back. */}
          {empty && signedIn() && (
            <button type="button" className={styles.retryBtn} onClick={() => { sfx.tap(); navigate("/dashboard"); }} data-sound="none">
              <FaHome aria-hidden="true" /> {t("journey.backToday", "Back to Today")}
            </button>
          )}
          {empty && (
            <button type="button" className={styles.retryBtn} onClick={() => { sfx.tap(); navigate("/home"); }} data-sound="none">
              <FaCompass aria-hidden="true" /> {t("journey.exploreMore", "Explore something new")}
            </button>
          )}
          {failed && (
            <button type="button" className={styles.retryBtn} onClick={() => { sfx.tap(); retry(); }} data-sound="none">
              <FaRedo aria-hidden="true" /> {t("modules.retry")}
            </button>
          )}
        </div>
      </div>
    );
  }

  const isLast = idx === data.length - 1;
  const ExtraIcon = extra?.icon;

  return shell(
    <>
      <header className={`${styles.hud} ${mode === "warrior" ? styles.hudWarrior : ""}`}>
        {backButton}
        <div className={styles.title}>
          <span className={styles.titleIcon} aria-hidden="true">{Icon && <Icon />}</span>
          <span className={styles.titleText}>
            <span className={styles.moduleName}>{moduleLabel}</span>
            <span className={styles.subjectName}>{subjectLabel}</span>
          </span>
        </div>
        {/* A mini challenge is never a Warrior round: no switch there. */}
        {!challenge && !wantsChallenge && showModeSwitch(mode) && (
          <div className={styles.modeSlot}>
            <ModeToggle mode={mode} onChange={setMode} compact={compactHud} />
          </div>
        )}
        <div className={styles.progressSlot}>
          <ProgressBar current={resumeOffer ? resumeOffer.position + 1 : idx + 1} total={data.length} />
        </div>
        {/* The Warrior clock: Normal unless the learner chose otherwise. Either way it
            is a button that opens the clock's own menu (normal / more time / no clock). */}
        {mode === "warrior" && (
          <div className={styles.timerSlot} ref={clockSlotRef}>
            {noClock ? (
              <button
                type="button"
                className={styles.clockOff}
                onClick={() => setClockMenu((o) => !o)}
                aria-haspopup="dialog"
                aria-expanded={clockOpen}
                aria-label={`${fieldLabel(t, "timer")}: ${t("modules.noClock", "No clock")}`}
                title={`${fieldLabel(t, "timer")}: ${t("modules.noClock", "No clock")}`}
                data-sound={clockOpen ? "close" : "open"}
              >
                <FaRegClock className={styles.clockIcon} aria-hidden="true" />
                <span>{t("modules.noClock", "No clock")}</span>
                <FaChevronDown className={styles.clockCaret} aria-hidden="true" />
              </button>
            ) : (
              <WarriorTimer
                total={clockSeconds}
                left={timeLeft}
                running={clockRunning}
                // While its menu is open the clock simply waits (the number stands still);
                // "Paused" is for a clock the learner paused, or a hidden page.
                paused={clockOpen ? userPaused : paused}
                timedOut={timedOut}
                waiting={voiceBusy && !timedOut}
                onTogglePause={togglePause}
                onOpenMenu={() => setClockMenu((o) => !o)}
                menuOpen={clockOpen}
              />
            )}
          </div>
        )}
        {extra && (
          <button
            type="button"
            className={styles.extraBtn}
            onClick={() => setExtraOpen((o) => !o)}
            aria-expanded={extraOpen}
            aria-label={extra.label}
            title={extra.label}
            data-sound={extraOpen ? "close" : "open"}
          >
            {ExtraIcon && <ExtraIcon aria-hidden="true" />}
          </button>
        )}
        <ComfortSettingsButton variant="hud" className={styles.settingsBtn} />
        <div className={styles.stars} aria-label={t("modules.starsLabel", { defaultValue: "{{count}} stars", count: totalScore })}>
          <span key={bumpKey} className={bumpKey ? styles.bump : ""}><FaStar className={styles.starIcon} aria-hidden="true" /></span>
          <span className={styles.starCount}>{totalScore}</span>
        </div>
      </header>

      <main className={`${styles.arena} ${extra ? styles.withExtra : ""}`}>
        {clockOpen && (
          <ClockMenu
            baseSeconds={warriorSeconds}
            anchorRef={clockSlotRef}
            onClose={closeClockMenu}
            canPause={!noClock && !answered && !timedOut && !resumeOffer && !explainNow}
            paused={userPaused}
            left={timeLeft}
            onTogglePause={togglePause}
          />
        )}
        {extra && (
          <aside className={`${styles.extra} ${extraOpen ? styles.extraOpen : ""}`} aria-label={extra.label}>
            <button type="button" className={styles.extraClose} onClick={() => setExtraOpen(false)} aria-label={t("modules.close", { defaultValue: "Close" })} data-sound="close">
              <FaTimes aria-hidden="true" />
            </button>
            {extra.render(extraKey)}
          </aside>
        )}
        {/* Wide screens: the companion sits beside the card, watches and reacts (companion/). */}
        <div className={`${styles.buddy} ${extra ? styles.buddyRight : ""}`} aria-hidden="true">
          <Mascot size="var(--buddy-size)" butterfly={false} priority={1} />
        </div>
        <div className={styles.slot} ref={slotRef}>
          <AnimatePresence mode="wait" initial={false}>
            <FramerMotion.motion.div
              key={resumeOffer ? "resume" : explainNow ? `explain-${current.id || idx}` : current.id || idx}
              className={styles.cardWrap}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 36, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -28, scale: 0.98 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* An unfinished round first asks "carry on?"; an idea that keeps
                  tripping the learner up is explained before its question. */}
              {!placementChecked || placementOpen ? null : resumeOffer ? (
                <ResumePrompt position={resumeOffer.position} total={resumeOffer.total} onCarryOn={acceptResume} onFresh={startFresh} />
              ) : explainNow ? (
                <ExplainCard explain={explainNow} lang={current.lang} onReady={doneExplaining} />
              ) : (
                <QuestionCard
                  question={current}
                  subject={subject}
                  module={module}
                  mode={mode}
                  locked={mode === "warrior" && timedOut}
                  onAnswered={recordAnswer}
                  onNext={advance}
                  isLast={isLast}
                  learn={learn}
                  choicePool={choicePool}
                />
              )}
            </FramerMotion.motion.div>
          </AnimatePresence>
        </div>
      </main>

      <AnimatePresence>
        {roundDone && (
          <RoundComplete
            module={module} subject={subject || "general"} mode={roundResult.mode || mode}
            stars={roundResult.stars} total={roundResult.total} challenge={challenge}
            best={roundResult.best} newBest={roundResult.newBest}
            learned={learned} badges={newBadges}
            onPlayAgain={() => { handlePlayAgain(); setExtraKey((k) => k + 1); }}
            onBack={leave}
          />
        )}
      </AnimatePresence>
      {!roundDone && <Momentum streak={streak} />}
      {breakKind && !roundDone && <BreakCard kind={breakKind} last={answered && idx >= data.length - 1} onDone={() => setBreakKind(null)} />}
    </>
  );
}
