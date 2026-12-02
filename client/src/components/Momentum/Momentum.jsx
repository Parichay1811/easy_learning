import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { sfx, haptic } from "../../utils/sounds";
import { useCalmMotion } from "../../utils/useCalmMotion";
import s from "./Momentum.module.css";

const MARKS = [3, 5, 8, 10, 15, 20];

/**
 * Momentum inside a round (G-103, LOOP-002): at 3, 5, 8, 10… right answers in a row, a
 * short "3 in a row!" with a rising run of notes. Positive only: a miss shows nothing
 * and the count simply starts again. Announced politely to screen readers.
 */
export default function Momentum({ streak }) {
  const { t } = useTranslation();
  const calm = useCalmMotion();
  const [shown, setShown] = useState(null);
  const last = useRef(0);

  useEffect(() => {
    if (!MARKS.includes(streak) || streak === last.current) return undefined;
    last.current = streak;
    sfx.streak?.(streak);
    haptic?.("success");
    const show = setTimeout(() => setShown(streak), 0);
    const hide = setTimeout(() => setShown(null), 1800);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, [streak]);
  useEffect(() => { if (streak === 0) last.current = 0; }, [streak]);

  return (
    <div className={s.wrap} aria-live="polite">
      {shown && (
        <p key={shown} className={`${s.pill} ${calm ? s.calm : ""}`}>
          <span aria-hidden="true">{shown >= 10 ? "🌟" : shown >= 5 ? "🔥" : "✨"}</span>
          {t("momentum.inARow", { defaultValue: "{{count}} in a row!", count: shown })}
        </p>
      )}
    </div>
  );
}
