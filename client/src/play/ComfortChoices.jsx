import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FaPlay } from "react-icons/fa";
import Mascot from "../components/Mascot/Mascot";
import LanguageSwitcher from "../components/LanguageSwitcher/LanguageSwitcher";
import { setPrefs } from "../utils/learnerPrefs";
import { narrate } from "../utils/narrator";
import { getSpeechLang } from "../utils/speechLang";
import { sfx } from "../utils/sounds";
import { COMFORT_KEYS, COMFORT_OPTIONS, comfortFrom, comfortPatch, applyComfort } from "./comfort";
import s from "./PlayPage.module.css";

// The pictures on the answers (decoration: each answer has its words too).
const PICTURE = {
  words: { big: "Aa", small: "aa" },
  voice: { on: "🔊", off: "🔇" },
  motion: { lots: "🎉", calm: "🌙" },
};

/**
 * Before the first "Play now" round on a device: three playful questions, one tap
 * each, already answered with how things are now. Each tap changes the setting at
 * once (the words grow, the voice says hello), so the child sees what it does.
 * "Let's play!" keeps them (comfort.js) and starts the round.
 */
export default function ComfortChoices({ onDone }) {
  const { t, i18n } = useTranslation();
  const [choices, setChoices] = useState(() => comfortFrom());

  const text = {
    words: { q: t("play.comfort.words", "Big or small words?"), big: t("play.comfort.big", "Big"), small: t("play.comfort.small", "Small") },
    voice: { q: t("play.comfort.voice", "Voice on or off?"), on: t("play.comfort.on", "On"), off: t("play.comfort.off", "Off") },
    motion: { q: t("play.comfort.motion", "Lots of moving or calm?"), lots: t("play.comfort.lots", "Lots of moving"), calm: t("play.comfort.calm", "Calm") },
  };

  const choose = (key, value) => {
    sfx.tap();
    const next = { ...choices, [key]: value };
    setChoices(next);
    setPrefs(comfortPatch({ [key]: value }));
    if (key === "voice" && value === "on") {
      narrate(t("play.comfort.voiceHello", "Hello! I can read to you."), { user: true, lang: getSpeechLang(i18n.language || "en") });
    }
  };

  const start = () => {
    applyComfort(choices);
    onDone();
  };

  return (
    <section className={s.panel} aria-labelledby="play-comfort-title">
      <div className={s.panelHead}>
        <Mascot size={72} mood="wave" butterfly={false} />
        <h1 id="play-comfort-title" className={s.panelTitle}>{t("play.comfort.title", "How do you like to play?")}</h1>
      </div>
      <LanguageSwitcher variant="big" />
      {COMFORT_KEYS.map((key) => (
        <div key={key} className={s.choice} role="group" aria-labelledby={`play-comfort-${key}`}>
          <h2 id={`play-comfort-${key}`} className={s.choiceQ}>{text[key].q}</h2>
          <div className={s.choiceRow}>
            {COMFORT_OPTIONS[key].map((value) => (
              <button
                key={value}
                type="button"
                className={`${s.option} ${choices[key] === value ? s.optionOn : ""}`}
                aria-pressed={choices[key] === value}
                onClick={() => choose(key, value)}
                data-sound="none"
              >
                <span className={`${s.optionPic} ${key === "words" ? s[`pic_${value}`] : ""}`} aria-hidden="true">{PICTURE[key][value]}</span>
                <span className={s.optionText}>{text[key][value]}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <button type="button" className={s.primary} onClick={start} data-sound="none" autoFocus>
        <FaPlay aria-hidden="true" /> {t("play.comfort.go", "Let's play!")}
      </button>
      <p className={s.small}>{t("play.comfort.later", "You can change these any time in Comfort settings.")}</p>
    </section>
  );
}
