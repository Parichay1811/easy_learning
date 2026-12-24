import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FaArrowLeft, FaPaw, FaLock } from "react-icons/fa";
import "../components/dashboard/tokens.css";
import VideoBackground from "../components/VideoBackground/VideoBackground";
import { words } from "../pages/together/words";
import { sfx } from "../utils/sounds";
import { langOf } from "../components/journey/journeyApi";
import { skillName } from "../components/learning/levels";
import { usePuppy, nameThePuppy, sawGrowth, sawChapter, posterOf, fetchTeach, STAGES } from "./puppyApi";
import { WORLDS, AREAS, chapterWords } from "./story";
import GrowthMoment from "./GrowthMoment";
import ChapterPlayer from "./ChapterPlayer";
import TeachPuppy from "./TeachPuppy";
import s from "./puppy.module.css";

const POWER_ICON = { listen: "👂", read: "📖", write: "✏️", speak: "💬" };
const CONTESTS = [
  { id: "race", to: "/together" },
  { id: "relay", to: "/together?tab=team" },
  { id: "show", to: null },
];

/**
 * "My puppy" (PUP-001, PUP-003 to PUP-005): the child's puppy, its name, how it grows,
 * its powers, the story chapters it has opened, and its contests. Growth comes only from
 * skills mastered; nothing here is ever taken away (docs/learning/PUPPY-STORY.md).
 */
export default function PuppyPage() {
  const { t, i18n } = useTranslation();
  const w = useMemo(() => words(t), [t]);
  const navigate = useNavigate();
  const { puppy, loading, error, set, reload } = usePuppy();
  const [open, setOpen] = useState(null);
  const [naming, setNaming] = useState(false);
  // Teach the puppy (LOOP-007): the skills the child can teach, and the lesson being taught.
  const [teach, setTeach] = useState(null);
  const [lesson, setLesson] = useState(null);
  const lang = langOf(i18n.language);
  const loadTeach = useCallback(() => fetchTeach(lang).then((r) => setTeach(r.ok ? r : null)), [lang]);
  const hasPuppy = Boolean(puppy);
  useEffect(() => { if (hasPuppy) loadTeach(); }, [hasPuppy, loadTeach]);

  const stageName = (id) => t(`puppy.stage.${id}`, { s1: "Tiny pup", s2: "Curious pup", s3: "Brave explorer", s4: "Clever companion", s5: "Hero dog" }[id]);
  const areaName = (a) => w.module?.(a) || a;
  const worldName = (x) => w.subject?.(x) || x;
  const name = puppy?.name || "";

  const pickName = async (n) => {
    sfx.tap?.();
    const r = await nameThePuppy(n);
    if (r.ok) { set(r.puppy); setNaming(false); }
  };
  const doneGrowing = async () => {
    const r = await sawGrowth(puppy.stage.id);
    if (r.ok) set(r.puppy);
  };
  // A lesson finished: a new lesson next time, and the puppy's "taught" count.
  const doneTeaching = () => { loadTeach(); reload(); };
  const doneChapter = async (id) => {
    const r = await sawChapter(id);
    if (r.ok) set(r.puppy);
  };

  const nextLine = () => {
    const n = puppy?.next;
    if (!n) return t("puppy.allGrown", "Your puppy is fully grown. Keep learning to open every chapter!");
    const parts = [];
    if (n.moreSkills) parts.push(t("puppy.needSkills", { defaultValue_one: "master {{count}} more skill", defaultValue_other: "master {{count}} more skills", count: n.moreSkills }));
    if (n.moreAreas) parts.push(t("puppy.needAreas", { defaultValue_one: "try {{count}} more kind of practice (listen, read, write or speak)", defaultValue_other: "try {{count}} more kinds of practice (listen, read, write, speak)", count: n.moreAreas }));
    if (n.wholeWorld) parts.push(t("puppy.needWorld", "master a skill in all four kinds of practice in one world"));
    return t("puppy.nextLine", { defaultValue: "To grow into a {{stage}}: {{what}}.", stage: stageName(n.stage), what: parts.join(t("puppy.and", " and ")) });
  };

  return (
    <>
      <div className={s.page}>
        <VideoBackground />
        <div className={s.shade} aria-hidden="true" />
        <div className={s.scroll}>
          <main className={s.column}>
            <div className={s.hud}>
              <button type="button" className={s.back} onClick={() => { sfx.back?.(); navigate(-1); }} aria-label={t("puppy.back", "Back")} data-sound="none"><FaArrowLeft aria-hidden="true" /></button>
              <span className={s.hudIcon} aria-hidden="true"><FaPaw /></span>
              <h1 className={s.hudTitle}>{name ? t("puppy.titleNamed", { defaultValue: "{{name}}'s story", name }) : t("puppy.title", "My puppy")}</h1>
            </div>

            {loading && <p className={s.card}>{t("puppy.loading", "Fetching your puppy…")}</p>}
            {!loading && !puppy && (
              <p className={s.card}>{error === 401 || error === "offline" ? t("puppy.signIn", "Sign in to meet your puppy.") : t("puppy.error", "Your puppy is napping. Try again in a moment.")}</p>
            )}

            {puppy && (
              <>
                <section className={`${s.card} ${s.hero}`} aria-labelledby="puppy-name">
                  <img className={s.heroPic} src={posterOf(puppy.stage.id)} alt={t("puppy.picAlt", { defaultValue: "Your puppy, a {{stage}}", stage: stageName(puppy.stage.id) })} />
                  <div className={s.heroText}>
                    <h2 id="puppy-name" className={s.heroName}>{name || t("puppy.yourPuppy", "Your puppy")}</h2>
                    <p className={s.badges}>
                      <span className={s.stageBadge}>{stageName(puppy.stage.id)}</span>
                      {puppy.taught?.helper && <span className={s.helperBadge}>⭐ {t("puppy.teach.helper", "Little teacher")}</span>}
                    </p>
                    <p className={s.next}>{nextLine()}</p>
                    {(!name || naming) ? (
                      <div className={s.names} role="group" aria-label={t("puppy.pickName", "Pick a name for your puppy")}>
                        <p className={s.small}>{t("puppy.pickName", "Pick a name for your puppy")}</p>
                        {puppy.names.map((n) => (
                          <button key={n} type="button" className={`${s.nameChip} ${n === name ? s.nameOn : ""}`} onClick={() => pickName(n)} data-sound="none">{n}</button>
                        ))}
                      </div>
                    ) : (
                      <button type="button" className={s.link} onClick={() => setNaming(true)} data-sound="tab">{t("puppy.rename", "Change the name")}</button>
                    )}
                  </div>
                </section>

                <section className={s.card} aria-labelledby="puppy-teach">
                  <h2 id="puppy-teach" className={s.h2}>{t("puppy.teach.title", "Teach your puppy")}</h2>
                  <p className={s.small}>{t("puppy.teach.text", { defaultValue: "{{name}} wants to learn what you know. Check its answers and help it when it gets one wrong.", name: name || t("puppy.yourPuppy", "Your puppy") })}</p>
                  <ol className={s.how} aria-label={t("puppy.teach.howTitle", "How it works")}>
                    <li>{t("puppy.teach.how1", "Master a skill in your lessons.")}</li>
                    <li>{t("puppy.teach.how2", "Tap “Teach it”. Your puppy answers 3 questions about it.")}</li>
                    <li>{t("puppy.teach.how3", "Tap “Right” or “Not quite” for each answer. If it is wrong, choose why.")}</li>
                  </ol>
                  {teach && teach.skills.length > 0 && (
                    <ul className={s.teachList}>
                      {teach.skills.map((k) => (
                        <li key={k.skill} className={s.teachSkill}>
                          <span className={s.teachSkillText}>
                            <span className={s.teachSkillName}>{skillName(t, { id: k.skill, name: k.name })}</span>
                            <span className={s.chapterMeta}>
                              {worldName(k.subject)}
                              {k.taught && <b className={s.taughtChip}>{t("puppy.teach.taught", "Taught")}</b>}
                            </span>
                          </span>
                          <button type="button" className={s.secondary} onClick={() => { sfx.open?.(); setLesson(k); }} data-sound="none">{t("puppy.teach.teachIt", "Teach it")}</button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {teach && !teach.skills.length && (
                    <p className={s.small}>{teach.mastered
                      ? t("puppy.teach.noneYet", "Nothing to teach just now. Master another skill and come back!")
                      : t("puppy.teach.masterFirst", "Master a skill first, then you can teach it to your puppy.")}</p>
                  )}
                  {teach && (teach.taught?.count || 0) > 0 && (
                    <p className={s.small}>{teach.taught.helper
                      ? t("puppy.teach.helperText", { defaultValue: "You taught {{name}} {{count}} skills, so it is a little teacher now!", name: name || t("puppy.teach.yourPuppy", "your puppy"), count: teach.taught.count })
                      : t("puppy.teach.toHelper", { defaultValue: "Skills taught: {{count}} of {{need}}. Teach {{need}} different skills and {{name}} becomes a little teacher.", name: name || t("puppy.teach.yourPuppy", "your puppy"), count: teach.taught.count, need: teach.taught.need })}</p>
                  )}
                </section>

                <section className={s.card} aria-labelledby="puppy-stages">
                  <h2 id="puppy-stages" className={s.h2}>{t("puppy.stagesTitle", "How your puppy grows")}</h2>
                  <ol className={s.stages}>
                    {STAGES.map((id, k) => {
                      const got = k <= puppy.stage.index;
                      return (
                        <li key={id} className={`${s.stage} ${got ? s.stageGot : s.stageLater}`}>
                          <img src={posterOf(id)} alt="" loading="lazy" />
                          <span>{got ? stageName(id) : t("puppy.later", "Later")}</span>
                        </li>
                      );
                    })}
                  </ol>
                  <p className={s.small}>{t("puppy.never", "Your puppy grows when you master skills. It never gets smaller, even if you take a break: it just has a nap.")}</p>
                </section>

                <section className={s.card} aria-labelledby="puppy-powers">
                  <h2 id="puppy-powers" className={s.h2}>{t("puppy.powersTitle", "Powers")}</h2>
                  <ul className={s.powers}>
                    {AREAS.map((a) => (
                      <li key={a} className={s.power}>
                        <span className={s.powerIcon} aria-hidden="true">{POWER_ICON[a]}</span>
                        <span className={s.powerName}>{t(`puppy.power.${a}`, { listen: "Super ears", read: "Picture sense", write: "Paw-pencil", speak: "Clear voice" }[a])}</span>
                        <span className={s.powerArea}>{areaName(a)}</span>
                        <span className={s.powerDots} role="img" aria-label={t("puppy.powerLevel", { defaultValue: "Level {{n}} of 3", n: puppy.powers[a] })}>
                          {[1, 2, 3].map((k) => <span key={k} className={`${s.powerDot} ${k <= puppy.powers[a] ? s.powerDotOn : ""}`} />)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className={s.card} aria-labelledby="puppy-story">
                  <h2 id="puppy-story" className={s.h2}>{t("puppy.storyTitle", "The story")}</h2>
                  <p className={s.small}>{t("puppy.storyText", "Each chapter opens when you master skills in that world. Your puppy learns what you learned!")}</p>
                  {WORLDS.map((world) => (
                    <div key={world} className={s.world}>
                      <h3 className={s.h3}>{worldName(world)}</h3>
                      <div className={s.chapters}>
                        {AREAS.flatMap((a) => [1, 2, 3].map((n) => puppy.chapters.find((c) => c.id === `${world}-${a}-${n}`))).filter(Boolean).map((c) => {
                          const wds = chapterWords(t, c.id, name);
                          return c.open ? (
                            <button key={c.id} type="button" className={s.chapter} onClick={() => { sfx.forward?.(); setOpen(c); }} data-sound="none">
                              <img src={`/story/chapters/${c.id}/1.webp`} alt="" loading="lazy" />
                              <span className={s.chapterTitle}>{wds.title}</span>
                              <span className={s.chapterMeta}>{areaName(c.area)} · {c.n}{!c.seen && <b className={s.newBadge}>{t("puppy.new", "New")}</b>}</span>
                            </button>
                          ) : (
                            <div key={c.id} className={`${s.chapter} ${s.locked}`} aria-label={t("puppy.lockedAria", { defaultValue: "Locked chapter: {{area}} {{n}}", area: areaName(c.area), n: c.n })}>
                              <span className={s.lock} aria-hidden="true"><FaLock /></span>
                              <span className={s.chapterMeta}>{areaName(c.area)} · {c.n}</span>
                              <span className={s.small}>{t("puppy.lockedHint", { defaultValue_one: "Master {{count}} more skill here to open it", defaultValue_other: "Master {{count}} more skills here to open it", count: Math.max(1, c.needs - c.have) })}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </section>

                <section className={s.card} aria-labelledby="puppy-contests">
                  <h2 id="puppy-contests" className={s.h2}>{t("puppy.contestsTitle", "Puppy contests")}</h2>
                  <p className={s.small}>{t("puppy.contestsText", "Friendly contests with your friends and class. Everyone keeps what they earned, and nobody is ranked.")}</p>
                  <div className={s.contests}>
                    {CONTESTS.map((c) => {
                      const title = t(`puppy.contest.${c.id}`, { race: "Buddy race", relay: "Team relay", show: "Puppy show" }[c.id]);
                      const text = t(`puppy.contest.${c.id}Text`, { race: "Play a round with a friend: both puppies race to the finish.", relay: "Your team fills the track together.", show: "Your teacher can hold a puppy show where every puppy gets a medal." }[c.id]);
                      const body = (
                        <>
                          <img src={`/story/contests/${c.id}.webp`} alt="" loading="lazy" />
                          <span className={s.chapterTitle}>{title}</span>
                          <span className={s.small}>{text}</span>
                        </>
                      );
                      return c.to
                        ? <button key={c.id} type="button" className={s.contest} onClick={() => { sfx.forward?.(); navigate(c.to); }} data-sound="none">{body}</button>
                        : <div key={c.id} className={s.contest}>{body}</div>;
                    })}
                  </div>
                </section>
              </>
            )}
          </main>
        </div>
      </div>

      {puppy?.grew && <GrowthMoment grew={puppy.grew} stageName={stageName(puppy.stage.id)} name={name} onDone={doneGrowing} />}
      {lesson && puppy && !puppy.grew && <TeachPuppy lesson={lesson} name={name} stage={puppy.stage.id} onDone={doneTeaching} onClose={() => setLesson(null)} />}
      {open && !puppy?.grew && <ChapterPlayer chapter={open} name={name} onDone={() => doneChapter(open.id)} onClose={() => setOpen(null)} />}
    </>
  );
}
