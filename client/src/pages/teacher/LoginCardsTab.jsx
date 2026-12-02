// Add students → "No email? Login cards" (FND-011, TCH-011). Young learners without an email
// get a card: a 6-character code and 3 pictures, typed and tapped at Login → "I have a class
// code". The teacher types names to make new learners, or picks students already in the group
// (a first card, or a new card for a lost one). The cards are shown once, to print.
// Server: GET/POST /api/teacher/groups/:id/login-cards, POST …/login-cards/renew.
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaIdCard, FaRedo } from "react-icons/fa";
import { Button } from "../../components/dashboard";
import LoginCardSheet from "../../components/family/LoginCardSheet";
import { shortLink } from "../../components/family/cardSheetHtml";
import { useLoad, useTeacherApi } from "./teacherApi";
import { limitText } from "./teacherShared";
import { parseNames } from "./loginCardNames";
import s from "./teacher.module.css";

const SKIP_TEXT = {
  email: "signs in with their email",
  pending: "has an email invite waiting",
  family: "has a card from their family",
  inactive: "has left",
  disabled: "their account is switched off",
};

export default function LoginCardsTab({ group, onDone }) {
  const { t, i18n } = useTranslation();
  const T = (k, d, o) => t(`teacher.cards.${k}`, { defaultValue: d, ...o });
  const { get, send } = useTeacherApi();
  const q = useLoad(() => get(`/groups/${group._id}/login-cards`), [group._id]);
  const [names, setNames] = useState("");
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [made, setMade] = useState(null); // { cards, skipped, signInUrl }
  const learners = useMemo(() => parseNames(names), [names]);
  const d = q.data;

  const finish = (r) => {
    setMade({ cards: r.cards || [], skipped: r.skipped || [], signInUrl: r.signInUrl || d?.signInUrl || "" });
    setPicked([]); setNames("");
    q.reload();
    onDone?.();
  };
  const create = async () => {
    setBusy(true); setErr(null);
    const r = await send("POST", `/groups/${group._id}/login-cards`, { learners });
    setBusy(false);
    if (r.ok) finish(r); else setErr(r);
  };
  const renew = async () => {
    const replacing = (d?.students || []).filter((x) => picked.includes(x.id) && x.signIn === "card").length;
    if (replacing && !window.confirm(T("renewConfirm", "{{count}} of them already have a card. Their old cards stop working as soon as the new ones are made. Go on?", { count: replacing }))) return;
    setBusy(true); setErr(null);
    const r = await send("POST", `/groups/${group._id}/login-cards/renew`, { studentIds: picked });
    setBusy(false);
    if (r.ok) finish(r); else setErr(r);
  };

  if (made) {
    return (
      <div className={s.form}>
        {made.cards.length > 0 ? (
          <p className={s.success} role="status">{T("made", "{{count}} login cards are ready.", { count: made.cards.length, defaultValue_one: "1 login card is ready." })}</p>
        ) : (
          <p className={s.note} role="status">{T("noneMade", "No cards were made.")}</p>
        )}
        {made.skipped.map((x) => (
          <p key={x.studentId} className={s.note}>{T("skipped", "{{name}}: no card, {{why}}.", { name: x.name, why: t(`teacher.cards.why.${x.reason}`, { defaultValue: SKIP_TEXT[x.reason] || x.reason }) })}</p>
        ))}
        {made.cards.length > 0 && <LoginCardSheet cards={made.cards} heading={`${group.emoji || ""} ${group.name}`.trim()} signInUrl={made.signInUrl} />}
        <div className={s.row}>
          <Button variant="soft" onClick={() => setMade(null)}>{T("back", "Back to login cards")}</Button>
        </div>
      </div>
    );
  }

  if (q.loading && !d) return <p className={s.muted}>{t("teacher.loading", { defaultValue: "Loading…" })}</p>;
  if (q.error) return <p className={s.error} role="alert">{q.error}</p>;

  const rows = (d?.students || []).filter((x) => ["card", "none", "family"].includes(x.signIn));
  const withEmail = (d?.students || []).length - rows.length;
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const statusOf = (x) => {
    if (x.signIn === "none") return T("st.none", "No way to sign in yet");
    if (x.signIn === "family") return T("st.family", "Has a card from their family. Only the parent can replace it.");
    return x.lastLoginAt
      ? T("st.used", "Has a login card · last signed in {{date}}", { date: new Date(x.lastLoginAt).toLocaleDateString(i18n.language) })
      : T("st.unused", "Has a login card · not used yet");
  };

  return (
    <div className={s.form}>
      <p style={{ margin: 0 }}>
        {T("intro", "For young learners without an email. Each child gets a card with a code and 3 pictures, and signs in at {{link}} with “I have a class code”.", { link: shortLink(d?.signInUrl) })}
      </p>
      {err && (
        <div className={s.error} role="alert">
          {limitText(t, err)}
          {(err.rows || []).map((r) => <div key={r.row}>{T("rowProblem", "Line {{row}}: {{message}}", { row: r.row, message: r.message })}</div>)}
        </div>
      )}

      <section aria-labelledby="lc-new-h" className={s.form}>
        <h3 id="lc-new-h" style={{ margin: 0, fontSize: "1rem" }}>{T("newTitle", "New learners")}</h3>
        {d?.canCreate ? (
          <>
            <label className={s.field}>
              <span>{T("namesLabel", "Names, one per line")}</span>
              <textarea className={s.textarea} rows={5} value={names} onChange={(e) => setNames(e.target.value)} placeholder={"Mira, 6\nTom\nAisha, 7"} />
              <small>{T("namesHelp", "Add the age after a comma if you like. First names are enough: the name is printed on the card. Up to {{max}} at a time.", { max: d.max })}</small>
            </label>
            <div className={s.row}>
              <Button icon={FaIdCard} onClick={create} disabled={busy || !learners.length || learners.length > d.max}>
                {learners.length ? T("create", "Make {{count}} login cards", { count: learners.length, defaultValue_one: "Make 1 login card" }) : T("createNone", "Make login cards")}
              </Button>
              {learners.length > d.max && <span className={s.muted}>{T("tooMany", "Up to {{max}} at a time.", { max: d.max })}</span>}
            </div>
          </>
        ) : (
          <p className={s.note}>{T("policy", "Your school adds new students. You can still make cards for students already in this group.")}</p>
        )}
      </section>

      <section aria-labelledby="lc-have-h" className={s.form}>
        <h3 id="lc-have-h" style={{ margin: 0, fontSize: "1rem" }}>{T("haveTitle", "Already in this group")}</h3>
        {!rows.length ? (
          <p className={s.muted} style={{ margin: 0 }}>{T("noneHere", "Nobody in this group needs a card.")}</p>
        ) : (
          <ul className={s.personList}>
            {rows.map((x) => (
              <li key={x.id} className={s.personRow}>
                <label className={s.row} style={{ flex: 1 }}>
                  <input type="checkbox" style={{ width: 22, height: 22 }} disabled={x.signIn === "family"} checked={picked.includes(x.id)} onChange={() => toggle(x.id)} />
                  <span className={s.personMain}><strong>{x.name}</strong><span>{statusOf(x)}</span></span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {withEmail > 0 && <p className={s.small + " " + s.muted} style={{ margin: 0 }}>{T("withEmail", "{{count}} students sign in with their email.", { count: withEmail, defaultValue_one: "1 student signs in with their email." })}</p>}
        {rows.length > 0 && (
          <div className={s.row}>
            <Button variant="soft" icon={FaRedo} onClick={renew} disabled={busy || !picked.length}>
              {T("renew", "Make cards for {{count}} selected", { count: picked.length })}
            </Button>
            <span className={s.muted}>{T("renewHelp", "Lost a card? Make a new one. The old card stops working.")}</span>
          </div>
        )}
      </section>
    </div>
  );
}
