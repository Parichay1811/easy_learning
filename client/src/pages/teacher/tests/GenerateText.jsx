// "Generate questions with an AI assistant": the teacher says what they need and gets a text to
// copy into any assistant. Its answer fits the import below (server/utils/questionTemplate.js).
// Nothing is sent anywhere from here, and the teacher reads every question before importing.
import { useState } from "react";
import { FaCopy, FaMagic } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/dashboard";
import { useT, INTERACTION_LABELS } from "./api";
import s from "./tests.module.css";

const GRADES = ["K-2", "3-5", "6-8", "9-10", "11-12", "adult"];
const COUNTS = [5, 10, 20, 30, 50, 100];
const LANGS = ["en", "de", "es", "fr", "it", "pt", "nl", "ru", "tr", "id", "vi", "ja", "ko", "zh"];
const langName = (code, inLang) => { try { return new Intl.DisplayNames([inLang], { type: "language" }).of(code); } catch { return code; } };

export default function GenerateText({ api, module, subject, onLocked }) {
  const tt = useT();
  const { i18n } = useTranslation();
  const ui = (i18n.language || "en").slice(0, 2);
  const [f, setF] = useState({ topic: "", count: 20, gradeBand: "3-5", difficulty: "", types: [], language: LANGS.includes(ui) ? ui : "en" });
  const [out, setOut] = useState("");
  const [note, setNote] = useState(null);
  const set = (patch) => { setF((x) => ({ ...x, ...patch })); setOut(""); setNote(null); };
  const toggle = (k) => set({ types: f.types.includes(k) ? f.types.filter((x) => x !== k) : [...f.types, k] });

  const make = async (e) => {
    e.preventDefault();
    setNote(null);
    const r = await api.post("/bank/prompt", { ...f, module, subject, count: Number(f.count), language: langName(f.language, "en") });
    if (r.locked) { onLocked(r.locked); return; }
    if (!r.ok) { setNote({ bad: true, text: r.message }); return; }
    setOut(r.prompt);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(out); setNote({ text: tt("gen.copied", "Copied. Paste it into your AI assistant, then paste its answer into Questions below.") }); }
    catch { setNote({ bad: true, text: tt("gen.copyFail", "Select the text and copy it yourself.") }); }
  };

  return (
    <section className={s.card} aria-labelledby="gen-h">
      <h2 id="gen-h">{tt("gen.title", "Generate questions with an AI assistant")}</h2>
      <p className={s.small}>{tt("gen.sub", "Say what you need and copy the text into any AI assistant, such as Claude, ChatGPT or Gemini. Paste its whole answer below. Read the questions before you import them: an AI can make mistakes.")}</p>
      <form onSubmit={make}>
        <div className={s.row} style={{ marginTop: 12 }}>
          <label className={s.field} style={{ flex: "2 1 260px" }}><span>{tt("gen.topic", "Topic")}</span><input type="text" maxLength={200} required value={f.topic} onChange={(e) => set({ topic: e.target.value })} placeholder={tt("gen.topicPh", "for example: adding fractions")} /></label>
          <label className={s.field}><span>{tt("gen.count", "How many")}</span><select value={f.count} onChange={(e) => set({ count: e.target.value })}>{COUNTS.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <label className={s.field}><span>{tt("gen.grade", "Grades")}</span><select value={f.gradeBand} onChange={(e) => set({ gradeBand: e.target.value })}>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></label>
          <label className={s.field}><span>{tt("gen.level", "Difficulty")}</span><select value={f.difficulty} onChange={(e) => set({ difficulty: e.target.value })}><option value="">{tt("gen.mixed", "Easy to hard")}</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <label className={s.field}><span>{tt("gen.lang", "Language")}</span><select value={f.language} onChange={(e) => set({ language: e.target.value })}>{LANGS.map((l) => <option key={l} value={l}>{langName(l, ui)}</option>)}</select></label>
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: "12px 0" }}>
          <legend className={s.small}>{tt("gen.types", "Question types (pick none and we choose)")}</legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", marginTop: 6 }}>
            {Object.keys(INTERACTION_LABELS).map((k) => (
              <label key={k} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 32 }}><input type="checkbox" checked={f.types.includes(k)} onChange={() => toggle(k)} />{tt(`type.${k}`, INTERACTION_LABELS[k])}</label>
            ))}
          </div>
        </fieldset>
        <Button type="submit" variant="soft" icon={FaMagic} disabled={!f.topic.trim()}>{tt("gen.make", "Make the text")}</Button>
      </form>
      {out && (
        <div style={{ marginTop: 12 }}>
          <label className={s.field}><span>{tt("gen.out", "Text for your AI assistant")}</span><textarea readOnly rows={8} value={out} onFocus={(e) => e.target.select()} style={{ fontFamily: "ui-monospace, monospace" }} /></label>
          <div className={s.actions} style={{ marginTop: 8 }}><Button icon={FaCopy} onClick={copy}>{tt("gen.copy", "Copy the text")}</Button></div>
        </div>
      )}
      {note && <p role={note.bad ? "alert" : "status"} className={`${s.notice} ${note.bad ? s.noticeError : s.noticeGood}`} style={{ marginTop: 10 }}>{note.text}</p>}
    </section>
  );
}
