import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { onChange, pending } from "../../utils/outbox";
import s from "./OutboxNote.module.css";

/**
 * While answers wait on this device to be sent (utils/outbox.js, SPD-006), a small calm
 * note says they are safe. Never an error: nothing has gone wrong for the child.
 */
export default function OutboxNote() {
  const { t } = useTranslation();
  const [n, setN] = useState(pending);
  useEffect(() => onChange(setN), []);
  if (!n) return null;
  return (
    <p className={s.note} role="status">
      <span aria-hidden="true">💾</span>
      {t("outbox.saved", "Your answers are saved on this device. They will be sent when the internet is back.")}
    </p>
  );
}
