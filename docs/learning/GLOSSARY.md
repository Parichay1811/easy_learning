# What the numbers mean

One page for children, parents and teachers (LOOP-001, G-101). Every learner screen
uses these names, and they all come from one place: `GET /api/learn/player`
(`server/services/learning/player.js`).

| Name | For a child | For a grown-up | Where it comes from |
|---|---|---|---|
| **Player level** | "How far you have come in your learning." | Learning XP in steps of 100. XP comes only from learning: 10 for a right answer first time with no hint, 5 for a right answer after help, 50 for each skill mastered, 10 for each discovery, 5 for each review remembered. Never from minutes or days. | `SkillMastery`, `LearnerProfile.growth` |
| **World level** | "Which level you play at in English, Maths or Science." | The level 0–8 of a subject that the engine (or a grown-up) sets. It goes up only on right answers and never goes down by itself. | `LearnerProfile.levels` |
| **Zone** | "How deep into a world you have been." | The highest journey stage 0–5 with a right answer in that subject. | `services/learning/journey.js` |
| **Area stars** | "Your stars for Listen, Read, Write and Speak in each world." | 0 to 3 from the average score of rounds in that skill area: 33 %, 66 % and 84 %. | `StudentActivity` sessions, `utils/moduleStars.js` |
| **Mastered** | "A skill you really know: right on different questions, and still right on a later day." | Mastery of 0.85 or more, a review box of 2 or more, and right answers on at least two different questions (one at stage 2 or above where the skill has one). | `services/learning/mastery.js` |
| **Trophies** | "Special awards for how you learn." | The growth badges: earned by mastering, remembering, discovering and choosing challenges, each with its evidence. | `StudentAchievement` ids starting `growth_` |
| **Badges** | "Awards for trying things." | The earlier lesson badges (first step, bookworm…). Kept; no new streak, time-of-day or XP badges. | `StudentAchievement` (other ids) |
| **Your puppy** | "Your puppy grows when you master skills, and never gets smaller." | Five stages from skills mastered and the skill areas they cover. | `PuppyState`, `services/learning/puppy.js`, [PUPPY-STORY.md](PUPPY-STORY.md) |

**Nobody loses a level.** Before 2 December 2026 the player level was total XP from
rounds ÷ 100. The first time a learner's player view is built, that earlier XP is kept
(`PlayerState.legacyXp`) and the level shown is the higher of the two, so no child sees
their level fall.

**Not the same as "mastery" in the grown-ups' analytics.** The school and teacher charts
use accuracy bands (`server/utils/metrics.js`: under 50 %, 50–79 %, 80 % and over). They
describe how answers went, not whether a skill is mastered as above. Renaming them is
still to do (LOOP-001 step 4).
