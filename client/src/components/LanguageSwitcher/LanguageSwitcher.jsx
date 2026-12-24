import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { MdLanguage, MdKeyboardArrowDown } from "react-icons/md";
import { followLanguage } from "../../seo/routeLocale";
import styles from "./LanguageSwitcher.module.css";

// Central registry of all supported languages.
// Add a new entry here to expose a new language across the entire app.
const LANGUAGES = [
  { code: "en", name: "English",    flag: "🇺🇸", native: "English"    },
  { code: "es", name: "Spanish",    flag: "🇪🇸", native: "Español"    },
  { code: "pt", name: "Portuguese", flag: "🇧🇷", native: "Português"  },
  { code: "fr", name: "French",     flag: "🇫🇷", native: "Français"   },
  { code: "it", name: "Italian",    flag: "🇮🇹", native: "Italiano"   },
  { code: "de", name: "German",     flag: "🇩🇪", native: "Deutsch"    },
  { code: "nl", name: "Dutch",      flag: "🇳🇱", native: "Nederlands" },
  { code: "ru", name: "Russian",    flag: "🇷🇺", native: "Русский"    },
  { code: "tr", name: "Turkish",    flag: "🇹🇷", native: "Türkçe"     },
  { code: "zh", name: "Chinese",    flag: "🇨🇳", native: "中文"        },
  { code: "ja", name: "Japanese",   flag: "🇯🇵", native: "日本語"      },
  { code: "ko", name: "Korean",     flag: "🇰🇷", native: "한국어"       },
  { code: "id", name: "Indonesian", flag: "🇮🇩", native: "Bahasa Indonesia" },
  { code: "vi", name: "Vietnamese", flag: "🇻🇳", native: "Tiếng Việt" },
];

// variant "bar": a compact pill with a floating list (the navbar, a page header).
// variant "menu": full width, and the list opens in place, inside a menu panel.
// variant "big": a white pill with the language's own name, for the middle of a page
// with no navbar (the start page, the first Play now screen).
const LanguageSwitcher = ({ variant = "bar" }) => {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);

  const currentLang =
    LANGUAGES.find((l) => l.code === i18n.language) ||
    LANGUAGES.find((l) => i18n.language.startsWith(l.code)) ||
    LANGUAGES[0];

  const handleSelect = (code) => {
    // Public pages have a URL per language (/es/faq); move to it once the
    // language has loaded, so the address can be shared and indexed.
    i18n.changeLanguage(code).then(() => followLanguage(code));
    setIsOpen(false);
  };

  // Close dropdown when the user clicks anywhere outside it
  useEffect(() => {
    const onOutsideClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutsideClick);
    return () => document.removeEventListener("mousedown", onOutsideClick);
  }, []);

  return (
    <div className={`${styles.wrapper} ${variant === "menu" ? styles.inMenu : variant === "big" ? styles.big : ""}`} ref={wrapperRef}>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Select language"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <MdLanguage className={styles.globe} data-ls="globe" />
        <span className={styles.flag}>{currentLang.flag}</span>
        <span className={styles.code}>{currentLang.code.toUpperCase()}</span>
        {variant !== "bar" && <span className={styles.native}>{currentLang.native}</span>}
        <MdKeyboardArrowDown
          className={`${styles.arrow} ${isOpen ? styles.arrowOpen : ""}`}
          data-ls="arrow"
        />
      </button>

      {isOpen && (
        <div className={styles.dropdown} role="listbox" aria-label="Language list">
          {LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              role="option"
              data-sound="select"
              aria-selected={lang.code === currentLang.code}
              className={`${styles.option} ${
                lang.code === currentLang.code ? styles.active : ""
              }`}
              onClick={() => handleSelect(lang.code)}
            >
              <span className={styles.optionFlag}>{lang.flag}</span>
              <span className={styles.optionNative}>{lang.native}</span>
              <span className={styles.optionName}>{lang.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;
