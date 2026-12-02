// The login cards just made (FND-011), ready to print: a preview of every card and a Print
// button. Teachers (Add students → Login cards) and school admins (People) both use it.
// The page printed is the preview itself (an iframe), so what you see is what you get:
// on paper, A4 sheets with 8 cards each to cut out.
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaPrint } from "react-icons/fa";
import { Button } from "../dashboard";
import { cardSheetHtml, PICTURE_WORDS } from "./cardSheetHtml";
import s from "./LoginCardSheet.module.css";

export default function LoginCardSheet({ cards, heading = "", signInUrl = "" }) {
  const { t, i18n } = useTranslation();
  const frame = useRef(null);
  const [height, setHeight] = useState(320);
  const html = useMemo(() => cardSheetHtml({
    cards, heading, signInUrl, lang: i18n.language || "en",
    title: t("loginCards.printTitle", { defaultValue: "Learnigo login cards" }),
    labels: {
      myCode: t("parent.card.myCode", { defaultValue: "My code" }),
      myPictures: t("parent.card.myPictures", { defaultValue: "My pictures, in order" }),
      howTo: t("loginCards.howTo", { defaultValue: "Go to {{link}} and tap “I have a class code”" }),
      words: Object.fromEntries(Object.entries(PICTURE_WORDS).map(([id, word]) => [id, t(`managedLogin.pic.${id}`, { defaultValue: word })])),
    },
  }), [cards, heading, signInUrl, t, i18n.language]);

  // Grow the preview to its content, so the dialog scrolls and not a box inside it.
  const fit = () => {
    const doc = frame.current?.contentDocument;
    if (doc?.body) setHeight(Math.min(2400, doc.documentElement.scrollHeight + 4));
  };
  const print = () => {
    const w = frame.current?.contentWindow;
    if (!w) return;
    w.focus();
    w.print();
  };

  return (
    <div className={s.wrap}>
      <p className={s.warn} role="note">
        {t("loginCards.onceNote", { defaultValue: "Print the cards now, or save them as a PDF. To keep children safe, Learnigo keeps no readable copy of the codes. If a card is lost, make a new one: the old card then stops working." })}
      </p>
      <div className={s.bar}>
        <Button icon={FaPrint} onClick={print}>{t("loginCards.print", { count: cards.length, defaultValue: "Print {{count}} cards", defaultValue_one: "Print the card" })}</Button>
        <span className={s.hint}>{t("loginCards.printHint", { defaultValue: "A4, 8 cards a page. Cut along the dashed lines." })}</span>
      </div>
      <iframe ref={frame} className={s.preview} style={{ height }} srcDoc={html} onLoad={fit}
        title={t("loginCards.previewTitle", { defaultValue: "Preview of the login cards" })} />
    </div>
  );
}
