import { useTranslation } from "react-i18next";
import { FaStar, FaVolumeUp } from "react-icons/fa";
import { narrate } from "../../utils/narrator";
import { getSpeechLang } from "../../utils/speechLang";
import { sfx } from "../../utils/sounds";
import { line, lineLang, word } from "./words";
import s from "./adventure.module.css";

// The day's first letter in the learner's language ("M", "T"…).
function letter(date, lang) {
  try { return new Date(`${date}T12:00:00Z`).toLocaleDateString(lang || undefined, { weekday: "narrow", timeZone: "UTC" }); } catch { return ""; }
}

/**
 * "Days you learned this week" (LOOP-003): seven dots, Monday first, that only fill.
 * A day without learning looks exactly like a day still to come: nothing marks it, and
 * nothing counts days in a row. Three days or more earn a cheer.
 *
 *   <WeekDots week={adventure.week} />
 */
export default function WeekDots({ week }) {
  const { t, i18n } = useTranslation();
  if (!week || !Array.isArray(week.days)) return null;
  const title = line(t, week.title);
  const cheer = week.celebrate ? line(t, week.line) : "";
  const sayIt = () => {
    sfx.tap();
    narrate([title, cheer].filter(Boolean), { lang: getSpeechLang(lineLang(i18n, week.title)), user: true });
  };
  return (
    <div className={s.week} data-celebrate={week.celebrate || undefined}>
      <div className={s.weekHead}>
        <span className={s.weekTitle}>{title}</span>
        <button type="button" className={s.listen} onClick={sayIt} aria-label={`${word(t, "adventure.listen")}: ${title}`} data-sound="none">
          <FaVolumeUp aria-hidden="true" />
        </button>
      </div>
      <ol className={s.dots} aria-label={word(t, "adventure.week.label")}>
        {week.days.map((d) => (
          <li key={d.date} className={s.dot} data-learned={d.learned || undefined} data-today={d.today || undefined}
            aria-label={[letter(d.date, i18n.language), d.today ? word(t, "adventure.week.today") : "", d.learned ? word(t, "adventure.week.learned") : ""].filter(Boolean).join(", ")}>
            <span className={s.dotMark} aria-hidden="true">{d.learned ? <FaStar /> : null}</span>
            <span className={s.dotDay} aria-hidden="true">{letter(d.date, i18n.language)}</span>
          </li>
        ))}
      </ol>
      {cheer && <p className={s.cheer}>{cheer}</p>}
    </div>
  );
}
