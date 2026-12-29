import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import * as FramerMotion from "framer-motion";
import { AnimatePresence } from "framer-motion";
import { FaArrowLeft, FaStar, FaRegStar, FaCamera, FaRedo, FaHeart, FaCheck } from "react-icons/fa";
import QuestionCard from "../components/QuestionCard/QuestionCard";
import VideoBackground from "../components/VideoBackground/VideoBackground";
import ProgressBar from "../components/ProgressBar/ProgressBar";
import Mascot from "../components/Mascot/Mascot";
import LanguageSwitcher from "../components/LanguageSwitcher/LanguageSwitcher";
import { ComfortSettingsButton } from "../components/settings/ComfortSettings";
import { useVoiceBarHost } from "../components/VoiceBar/useNarration";
import { useCalmMotion } from "../utils/useCalmMotion";
import { sfx, haptic } from "../utils/sounds";
import { newGame, roundOf, chooseSubject, updateRound, currentQuestion, answerDemo, nextDemo, demoProgress, rememberDemo, lastDemo } from "./demoRound";
import { PLAY_SUBJECTS } from "./sampleQuestions";
import { comfortChosen } from "./comfort";
import { useDeviceVoice } from "./useDeviceVoice";
import { stopNarration } from "../utils/narrator";
import { PlayCamera } from "./pages";
import ComfortChoices from "./ComfortChoices";
import mp from "../components/ModulePlayer/ModulePlayer.module.css";
import s from "./PlayPage.module.css";

// Where a visit to /play starts: back from the camera game, the end screen; the
// first time on this device, the three comfort choices; otherwise "What shall we play?".
function firstStage(state) {
  if (state?.after === "camera" && roundOf(lastDemo())) return "end";
  return comfortChosen() ? "pick" : "comfort";
}

const SUBJECT_PIC = { english: "🔤", maths: "🔢", science: "🔬" };

/**
 * "Play now" (/play, LOOP-006): a short round with no account. The child picks English,
 * maths or science and can change it at any moment; five bundled questions (sampleQuestions.js) on the real question card, an optional camera
 * game (/play/camera), then "Keep your stars: ask a grown-up".
 *
 * Nothing is sent to the server: the questions are part of the site, answers are
 * marked on the device (QuestionCard + demoRound.js), nothing is logged, nothing
 * goes in the outbox, and the voice is this device's own (useDeviceVoice).
 */
export default function PlayPage() {
  useDeviceVoice();
  const navigate = useNavigate();
  const location = useLocation();
  const reduce = useCalmMotion();
  const [stage, setStage] = useState(() => firstStage(location.state));
  const [game, setGame] = useState(() => (stage === "end" ? lastDemo() : newGame()));
  const round = roundOf(game);
  const setRound = (fn) => setGame((g) => updateRound(g, fn));
  useEffect(() => { rememberDemo(game); }, [game]);
  // The question card shows the teacher's words itself, and a panel's words are on the
  // panel: the floating caption bar steps aside here (a question's last line must not
  // hang on over the end screen).
  useVoiceBarHost(true);

  // A subject, from the first choice, the buttons over the questions or the end screen.
  const play = (subject) => {
    sfx.select();
    stopNarration();
    setGame((g) => chooseSubject(g, subject));
    setStage("round");
  };
  const toStart = () => { sfx.back(); navigate("/"); };

  let body;
  if (stage === "comfort") {
    body = <ComfortChoices onDone={() => setStage("pick")} />;
  } else if (stage === "pick") {
    body = <SubjectPick onPick={play} onLeave={toStart} />;
  } else if (stage === "round") {
    body = (
      <DemoRound
        round={round}
        onAnswer={(outcome) => setRound((r) => answerDemo(r, outcome))}
        onNext={() => {
          const next = nextDemo(round);
          setRound(() => next);
          if (next.done) {
            // The last question's words are not read on over the next screen.
            stopNarration();
            PlayCamera.preload();
            setStage("camera");
          }
        }}
        onSubject={play}
        onLeave={toStart}
      />
    );
  } else if (stage === "camera") {
    body = <CameraOffer stars={round.stars} onPlay={() => { sfx.enter(); navigate("/play/camera"); }} onSkip={() => { sfx.tap(); setStage("end"); }} />;
  } else {
    body = <DemoEnd round={round} onSubject={play} onStart={toStart} onGrownUp={() => { sfx.enter(); haptic("select"); navigate("/parent-login?from=play"); }} />;
  }

  return (
    <div className={`${mp.stage} ${s.stage}`} style={{ "--accent": "linear-gradient(135deg, #ffb347, #ff7a3d)" }}>
      <VideoBackground />
      <div className={mp.shade} aria-hidden="true" />
      <AnimatePresence mode="wait" initial={false}>
        <FramerMotion.motion.div
          key={stage}
          className={`${s.step} ${stage === "round" ? "" : s.panelStep}`}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -16 }}
          transition={{ duration: 0.25 }}
        >
          {body}
        </FramerMotion.motion.div>
      </AnimatePresence>
    </div>
  );
}

// What shall we play? One tap starts; the same three stay over the questions.
function SubjectPick({ onPick, onLeave }) {
  const { t } = useTranslation();
  return (
    <section className={s.panel} aria-labelledby="play-pick-title">
      <div className={s.panelHead}>
        <Mascot size={72} mood="wave" butterfly={false} />
        <h1 id="play-pick-title" className={s.panelTitle}>{t("play.pick.title", "What shall we play?")}</h1>
      </div>
      <div className={s.pickList}>
        {PLAY_SUBJECTS.map((x) => (
          <button key={x} type="button" className={s.pick} data-subject={x} onClick={() => onPick(x)} data-sound="none">
            <span className={s.pickPic} aria-hidden="true">{SUBJECT_PIC[x]}</span>
            <span>{t(`subjectPage.${x}.label`)}</span>
          </button>
        ))}
      </div>
      <p className={s.small}>{t("play.pick.change", "You can change it any time.")}</p>
      <button type="button" className={s.secondary} onClick={onLeave} data-sound="none">
        <FaArrowLeft aria-hidden="true" /> {t("play.end.start", "Back to start")}
      </button>
    </section>
  );
}

// English / Maths / Science over the questions: change at any moment, nothing is lost.
function SubjectTabs({ subject, onSubject }) {
  const { t } = useTranslation();
  return (
    <div className={s.tabs} role="group" aria-label={t("play.pick.title", "What shall we play?")}>
      {PLAY_SUBJECTS.map((x) => (
        <button key={x} type="button" className={s.tab} data-subject={x} aria-pressed={x === subject} onClick={() => { if (x !== subject) onSubject(x); }} data-sound="none">
          <span aria-hidden="true">{SUBJECT_PIC[x]}</span> {t(`subjectPage.${x}.label`)}
        </button>
      ))}
    </div>
  );
}

// The questions: the real question card in the lesson's own frame (ModulePlayer's
// look), with a back button, where the child is, comfort settings and the stars.
function DemoRound({ round, onAnswer, onNext, onSubject, onLeave }) {
  const { t } = useTranslation();
  const reduce = useCalmMotion();
  const q = currentQuestion(round);
  const { at, total } = demoProgress(round);
  // The stars counter hops when it goes up.
  const [bump, setBump] = useState(0);
  const seen = useRef(round.stars);
  useEffect(() => {
    if (round.stars <= seen.current) { seen.current = round.stars; return undefined; }
    seen.current = round.stars;
    const id = setTimeout(() => setBump((k) => k + 1), 350);
    return () => clearTimeout(id);
  }, [round.stars]);
  if (!q) return null;

  return (
    <>
      <header className={mp.hud}>
        <button type="button" className={mp.backBtn} onClick={onLeave} data-sound="none" aria-label={t("modules.back")}>
          <FaArrowLeft aria-hidden="true" />
          <span className={mp.backText}>{t("modules.back")}</span>
        </button>
        <div className={mp.title}>
          <span className={mp.titleText}>
            <span className={mp.moduleName}>{t("play.round.title", "Quick game")}</span>
            <span className={mp.subjectName}>{t(`subjectPage.${round.subject}.label`)}</span>
          </span>
        </div>
        <div className={mp.progressSlot}>
          <ProgressBar current={at} total={total} />
        </div>
        <div className={s.lang}><LanguageSwitcher /></div>
        <ComfortSettingsButton variant="hud" className={mp.settingsBtn} />
        <div className={mp.stars} aria-label={t("modules.starsLabel", { defaultValue: "{{count}} stars", count: round.stars })}>
          <span key={bump} className={bump ? mp.bump : ""}><FaStar className={mp.starIcon} aria-hidden="true" /></span>
          <span className={mp.starCount}>{round.stars}</span>
        </div>
      </header>
      <SubjectTabs subject={round.subject} onSubject={onSubject} />
      <main className={mp.arena}>
        <div className={mp.buddy} aria-hidden="true">
          <Mascot size="var(--buddy-size)" butterfly={false} priority={1} />
        </div>
        <div className={mp.slot}>
          <AnimatePresence mode="wait" initial={false}>
            <FramerMotion.motion.div
              key={q.id}
              className={mp.cardWrap}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 36, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -28, scale: 0.98 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              <QuestionCard
                question={q}
                subject={round.subject}
                module={q.module}
                mode="practice"
                onAnswered={onAnswer}
                onNext={onNext}
                isLast={at === total}
              />
            </FramerMotion.motion.div>
          </AnimatePresence>
        </div>
      </main>
    </>
  );
}

// The optional last stop: one camera game. Skipping it is as good as playing it.
function CameraOffer({ stars, onPlay, onSkip }) {
  const { t } = useTranslation();
  return (
    <section className={s.panel} aria-labelledby="play-camera-title">
      <div className={s.panelHead}>
        <Mascot size={72} mood="cheer" butterfly={false} />
        <div>
          <p className={s.kicker}>
            {stars === 0 ? t("play.camera.kickerNone", "Well played!")
              : stars === 1 ? t("play.camera.kickerOne", "1 star so far!")
                : t("play.camera.kicker", { defaultValue: "{{count}} stars so far!", count: stars })}
          </p>
          <h1 id="play-camera-title" className={s.panelTitle}>{t("play.camera.title", "Bonus game!")}</h1>
        </div>
      </div>
      <p className={s.lead}>{t("play.camera.text", "Pop balloons with your hands. This game uses the camera.")}</p>
      <p className={s.small}>{t("play.camera.private", "The camera picture stays on this device. Nothing is recorded.")}</p>
      <div className={s.actions}>
        <button type="button" className={s.primary} onClick={onPlay} data-sound="none" autoFocus>
          <FaCamera aria-hidden="true" /> {t("play.camera.play", "Play with the camera")}
        </button>
        <button type="button" className={s.secondary} onClick={onSkip} data-sound="none">
          {t("play.camera.skip", "No thanks")}
        </button>
      </div>
    </section>
  );
}

// The end of the demo: the stars, "Keep your stars: ask a grown-up" (the parent's
// sign-up, where a grown-up makes the child's own picture sign-in), and what a
// real account adds.
function DemoEnd({ round, onSubject, onStart, onGrownUp }) {
  const { t } = useTranslation();
  const total = round?.questions.length || 0;
  const stars = round?.stars || 0;
  const played = useRef(false);
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    sfx.levelUp();
  }, []);
  const adds = [
    t("play.end.adds.stars", "Your stars are kept."),
    t("play.end.adds.next", "New games are picked just for you."),
    t("play.end.adds.grownUp", "Your grown-up can see how you are doing."),
    t("play.end.adds.comfort", "Your comfort choices come with you."),
  ];
  return (
    <section className={s.panel} aria-labelledby="play-end-title">
      <div className={s.panelHead}>
        <Mascot size={80} mood="cheer" butterfly={false} />
        <h1 id="play-end-title" className={s.panelTitle}>
          {stars === 0 ? t("play.end.titlePlayed", "You played the whole game!")
            : stars === 1 ? t("play.end.titleOne", "You got 1 star!")
              : t("play.end.title", { defaultValue: "You got {{count}} stars!", count: stars })}
        </h1>
      </div>
      {total > 0 && (
        <div className={s.starRow} role="img" aria-label={t("modules.starsLabel", { defaultValue: "{{count}} stars", count: stars })}>
          {Array.from({ length: total }, (_, i) => (i < stars
            ? <FaStar key={i} className={s.starOn} aria-hidden="true" />
            : <FaRegStar key={i} className={s.starOff} aria-hidden="true" />))}
        </div>
      )}
      <button type="button" className={s.primary} onClick={onGrownUp} data-sound="none" autoFocus>
        <FaHeart aria-hidden="true" /> {t("play.end.keep", "Keep your stars: ask a grown-up")}
      </button>
      <div className={s.adds}>
        <h2 className={s.addsTitle}>{t("play.end.addsTitle", "With your own account:")}</h2>
        <ul className={s.addsList}>
          {adds.map((line) => (
            <li key={line}><FaCheck className={s.tick} aria-hidden="true" /> {line}</li>
          ))}
        </ul>
      </div>
      <h2 className={s.addsTitle}><FaRedo aria-hidden="true" /> {t("play.end.again", "Play again")}</h2>
      <div className={s.tabs} role="group" aria-label={t("play.end.again", "Play again")}>
        {PLAY_SUBJECTS.map((x) => (
          <button key={x} type="button" className={s.tab} data-subject={x} onClick={() => onSubject(x)} data-sound="none">
            <span aria-hidden="true">{SUBJECT_PIC[x]}</span> {t(`subjectPage.${x}.label`)}
          </button>
        ))}
      </div>
      <div className={s.actions}>
        <button type="button" className={s.secondary} onClick={onStart} data-sound="none">
          <FaArrowLeft aria-hidden="true" /> {t("play.end.start", "Back to start")}
        </button>
      </div>
      <p className={s.small}>{t("play.end.nothingSent", "For grown-ups: nothing from this game was sent anywhere. Only the comfort choices are kept, on this device.")}</p>
    </section>
  );
}
