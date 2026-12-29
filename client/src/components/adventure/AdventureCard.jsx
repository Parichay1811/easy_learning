import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  FaSun, FaPlay, FaCamera, FaLightbulb, FaCheck, FaVolumeUp, FaFlagCheckered,
} from "react-icons/fa";
import { narrate } from "../../utils/narrator";
import { getSpeechLang } from "../../utils/speechLang";
import { sfx } from "../../utils/sounds";
import { safeHref } from "../journey/words";
import { chooseWarmup, pickTomorrow } from "./adventureApi";
import { useGuide } from "../guide/useGuide";
import { line, lineLang, word } from "./words";
import WeekDots from "./WeekDots";
import s from "./adventure.module.css";

const STOP_ICON = { warmup: FaSun, main: FaPlay, choice: FaFlagCheckered };
const OPTION_ICON = { camera: FaCamera, discovery: FaLightbulb, round: FaPlay };

// Says server lines out loud, in the language they are really in. `user`: the learner
// pressed Listen (said even when the voice is off); otherwise the narrator's own
// setting decides (utils/narrator.js respects the learner's voice preference).
function useSay() {
  const { t, i18n } = useTranslation();
  return (msgs, { user = false } = {}) => {
    const list = (Array.isArray(msgs) ? msgs : [msgs]).filter(Boolean);
    const words = list.map((m) => (typeof m === "string" ? m : line(t, m))).filter(Boolean);
    if (!words.length) return;
    const first = list.find((m) => typeof m === "object");
    narrate(words, { lang: getSpeechLang(first ? lineLang(i18n, first) : i18n.language), user });
  };
}

function ListenButton({ onClick, label }) {
  return (
    <button type="button" className={s.listen} onClick={(e) => { e.preventDefault(); e.stopPropagation(); sfx.tap(); onClick(); }} aria-label={label} title={label} data-sound="none">
      <FaVolumeUp aria-hidden="true" />
    </button>
  );
}

/** One stop, as a row: its number (or a tick) and icon, its name and line, Listen; a choice adds two options. */
function Stop({ stop, n, isNext, doneLine, onSubject, busy }) {
  const { t } = useTranslation();
  const guide = useGuide();
  // The guide points at the next stop (the words a pointing hand says, at most eight).
  const guideProps = isNext ? guide("home.adventure", "Tap the orange stop to start.", { order: 1 }) : {};
  if (isNext && onSubject) guideProps["data-guide-above"] = ""; // not over the subject buttons
  const say = useSay();
  const Icon = STOP_ICON[stop.id] || FaPlay;
  const text = stop.done ? line(t, doneLine) : line(t, stop.line);
  const body = (
    <>
      <span className={s.badge} aria-hidden="true">{stop.done ? <FaCheck /> : <Icon />}<small>{stop.done ? null : n}</small></span>
      <span className={s.stopText}>
        <span className={s.stopLabel}>{line(t, stop.label)}</span>
        <span className={s.stopLine}>{text}</span>
      </span>
    </>
  );
  const sayIt = () => say([stop.label, stop.done ? doneLine : stop.line], { user: true });
  const listen = <ListenButton onClick={sayIt} label={`${word(t, "adventure.listen")}: ${line(t, stop.label)}`} />;
  const rowProps = { className: s.stop, "data-done": stop.done || undefined, "data-next": isNext || undefined, "data-stop": stop.id };

  if (stop.kind === "choice") {
    return (
      <li {...rowProps} {...guideProps}>
        <div className={s.stopRow}>{body}{listen}</div>
        <div className={s.options}>
          {stop.options.map((o) => {
            const OIcon = OPTION_ICON[o.kind] || FaPlay;
            const href = safeHref(o.action?.href);
            if (!href) return null;
            return (
              <Link key={o.kind} to={href} className={s.option} data-kind={o.kind} data-chosen={stop.chosen === o.kind || undefined}
                onClick={() => sfx.forward()} aria-label={line(t, o.line)} title={line(t, o.line)} data-sound="none">
                <OIcon aria-hidden="true" />
                <span>{word(t, `adventure.option.${o.kind}`)}</span>
              </Link>
            );
          })}
        </div>
      </li>
    );
  }
  const href = safeHref(stop.action?.href);
  return (
    <li {...rowProps}>
      <div className={s.stopRow}>
        <Link to={href || "/home"} className={s.stopLink} onClick={() => sfx.forward()} data-sound="none" {...guideProps}
          aria-label={`${line(t, stop.label)}. ${text}`}>
          {body}
        </Link>
        {listen}
      </div>
      {/* The warm-up is the learner's own choice: a subject, kept for the next days too. */}
      {onSubject && !stop.done && stop.subjects?.length > 1 && (
        <div className={s.subjects} role="group" aria-label={word(t, "adventure.warmupSubject")}>
          {stop.subjects.map((x) => (
            <button key={x} type="button" className={s.subject} data-subject={x} aria-pressed={stop.subject === x} disabled={busy} onClick={() => onSubject(x)} data-sound="none">
              {t(`subjectPage.${x}.label`, { defaultValue: x })}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

/** All three done: a good place to stop, then tomorrow's quest from two. */
function EndCard({ adventure, onChange }) {
  const { t } = useTranslation();
  const say = useSay();
  const end = adventure.end;
  const [busy, setBusy] = useState(false);
  const pick = async (id) => {
    if (busy) return;
    setBusy(true);
    sfx.select();
    const next = await pickTomorrow(adventure.id, id);
    setBusy(false);
    if (next) {
      onChange(next);
      say(next.end?.pickedLine);
    }
  };
  return (
    <div className={s.end} data-adventure-end="">
      <div className={s.endHead}>
        <span className={s.endIcon} aria-hidden="true"><FaFlagCheckered /></span>
        <h3 className={s.endTitle}>{line(t, end.title)}</h3>
        <ListenButton onClick={() => say([end.title, end.picked ? end.pickedLine : end.pick], { user: true })} label={word(t, "adventure.listen")} />
      </div>
      {end.picked ? (
        <p className={s.endLine}>{line(t, end.pickedLine)}</p>
      ) : (
        <>
          <p className={s.endLine}>{line(t, end.pick)}</p>
          <div className={s.picks} role="group" aria-label={line(t, end.pick)}>
            {end.options.map((o) => (
              <button key={o.id} type="button" className={s.pick} onClick={() => pick(o.id)} disabled={busy} data-sound="none">
                {line(t, o.line)}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Today's adventure on Home (LOOP-003): three stops (warm up, main quest, you choose),
 * the end card when all three are done, and the week's dots. Every line is short and can
 * be heard; the end card is said once when it first appears.
 *
 *   <AdventureCard adventure={a} onChange={setA} />
 */
export default function AdventureCard({ adventure, onChange }) {
  const { t } = useTranslation();
  const say = useSay();
  const said = useRef(false);
  const [busy, setBusy] = useState(false);
  const setSubject = async (subject) => {
    sfx.select();
    setBusy(true);
    const next = await chooseWarmup(adventure.id, subject);
    setBusy(false);
    if (next) onChange(next);
  };
  // The end card is said once a visit (the greeting above says the rest).
  useEffect(() => {
    if (!adventure.done || adventure.end?.picked || said.current) return undefined;
    said.current = true;
    const id = setTimeout(() => say([adventure.end?.title, adventure.end?.pick]), 1800);
    return () => clearTimeout(id);
  }, [adventure.done]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className={s.card} aria-label={word(t, "adventure.title")} data-adventure={adventure.id}>
      {adventure.done ? (
        <EndCard adventure={adventure} onChange={onChange} />
      ) : (
        <ol className={s.stops} aria-label={word(t, "adventure.stopsLabel")}>
          {adventure.stops.map((stop, i) => (
            <Stop key={stop.id} stop={stop} n={i + 1} isNext={adventure.next === stop.id} doneLine={adventure.doneLine}
              onSubject={stop.id === "warmup" && onChange ? setSubject : undefined} busy={busy} />
          ))}
        </ol>
      )}
      <WeekDots week={adventure.week} />
    </section>
  );
}
