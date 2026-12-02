# The puppy's story

The story bible for PUP-001 to PUP-005 ([docs/strategy/TODO.md](../strategy/TODO.md)).
Why the story works this way is in
[FEATURE_IDEAS.md § 2.6](../strategy/FEATURE_IDEAS.md#26-the-storyline-grow-your-puppy).
The prompts that make the pictures are in `tools/companion/story.json`; how to make them
is at the end of this file.

## The story in one paragraph

A small puppy arrives and the child names it. Every skill the child masters, the puppy
learns too. The more the child achieves, the bigger and more capable the puppy grows,
through five stages from a tiny pup to a hero dog. Each world tells its part of the
story in short chapters; the next chapter opens when the child has learned what it
needs. Friends' puppies meet in friendly contests.

## Rules that never change

- **Growth comes only from learning**: skills mastered, from the engine's evidence.
  Never from days, minutes or anything bought.
- **Nothing is ever taken away.** When the child is away the puppy naps. When they come
  back it wakes up glad and recaps the last chapter. Size, powers and items stay.
- **The puppy is always happy, curious or proud.** Never sad, hungry, guilty, needy or
  worried, and it never says "I missed you".
- **Contests have a winner on the day and no ranking.** Losing takes nothing away; each
  child's card shows their own best. Only friends and classmates the family allowed.
- **No words in any picture or clip**, so one set serves all 14 languages. Narration
  comes from the voice files, in the child's language.
- **No people in the pictures.** Every character is an animal or a friendly creature.

## The five stages

| Stage | Name | How it looks | Reached by (to tune in PUP-001) |
|---|---|---|---|
| s1 | Tiny pup | Today's puppy: golden fur, cream blaze, floppy brown ears, blue bandana with a yellow star | Start |
| s2 | Curious pup | A little older and taller, same bandana | First skills mastered (aim: second or third visit) |
| s3 | Brave explorer | A young dog with a small brown satchel | Skills in at least two skill areas |
| s4 | Clever companion | Almost grown, with a small golden medal | Skills in all four skill areas |
| s5 | Hero dog | Grown, with a short blue hero cape fastened by a yellow star | Mastery across a whole world |

Every stage is edited from the one before, so it is clearly the same dog. Its ears are
always soft and floppy.

## The four powers

| Skill area | Power | How it shows |
|---|---|---|
| Listen | Super ears | It tilts its head and listens, tiny musical notes in the air |
| Read | Picture sense | What it looks at glows softly |
| Write | Paw-pencil | It draws glowing curvy lines and shapes with a chunky pencil |
| Speak | Clear voice | Its mouth is open and tiny colourful sparkles float in front of it |

Each power grows with mastery in its skill area and shows in chapters and contests.

## The 36 chapters

Three worlds × four skill areas × three chapters. Each chapter is three pictures and
one 5-second clip. The stage shown is the one the puppy is likely to have reached when
the chapter opens; chapters are shown as moments in the story.

| Id | World | Skill | Title | What the puppy learns | Stage shown |
|---|---|---|---|---|---|
| english-listen-1 | English Kingdom | Listen 1 | The bell and the drum | different things make different sounds | Tiny pup |
| english-listen-2 | English Kingdom | Listen 2 | Bells that sound the same | rhyming sounds match | Brave explorer |
| english-listen-3 | English Kingdom | Listen 3 | The sound trail | listening for where a sound starts | Clever companion |
| english-read-1 | English Kingdom | Read 1 | Picture signs | signs tell you where to go | Tiny pup |
| english-read-2 | English Kingdom | Read 2 | The glowing storybook | pictures and words tell a story | Brave explorer |
| english-read-3 | English Kingdom | Read 3 | The treasure map | following steps in order | Clever companion |
| english-write-1 | English Kingdom | Write 1 | Lines in the sand | drawing straight and curly lines | Tiny pup |
| english-write-2 | English Kingdom | Write 2 | Tracing shapes | tracing shapes carefully | Brave explorer |
| english-write-3 | English Kingdom | Write 3 | A card for a friend | making marks that mean something | Clever companion |
| english-speak-1 | English Kingdom | Speak 1 | Hello, guard frog | saying hello clearly | Tiny pup |
| english-speak-2 | English Kingdom | Speak 2 | The tricky-word parrot | saying a hard word slowly, then quickly | Brave explorer |
| english-speak-3 | English Kingdom | Speak 3 | Story time at the castle | telling a story to others | Clever companion |
| maths-listen-1 | Maths Galaxy | Listen 1 | Counting beeps | counting sounds | Tiny pup |
| maths-listen-2 | Maths Galaxy | Listen 2 | Star rhythm | hearing and copying a pattern | Brave explorer |
| maths-listen-3 | Maths Galaxy | Listen 3 | The number song | counting on | Clever companion |
| maths-read-1 | Maths Galaxy | Read 1 | Dots in the stars | seeing how many without counting | Tiny pup |
| maths-read-2 | Maths Galaxy | Read 2 | Biggest to smallest | putting things in order by size | Brave explorer |
| maths-read-3 | Maths Galaxy | Read 3 | The star map home | using a map with shapes | Clever companion |
| maths-write-1 | Maths Galaxy | Write 1 | Comet shapes | drawing shapes | Tiny pup |
| maths-write-2 | Maths Galaxy | Write 2 | Pattern blocks | making a repeating pattern | Brave explorer |
| maths-write-3 | Maths Galaxy | Write 3 | Sharing space snacks | sharing fairly | Clever companion |
| maths-speak-1 | Maths Galaxy | Speak 1 | Counting with Zib | counting aloud | Tiny pup |
| maths-speak-2 | Maths Galaxy | Speak 2 | Countdown | counting backwards | Brave explorer |
| maths-speak-3 | Maths Galaxy | Speak 3 | Explaining the puzzle | explaining how you solved it | Clever companion |
| science-listen-1 | Science Lab | Listen 1 | Rain on the leaves | noticing sounds in nature | Tiny pup |
| science-listen-2 | Science Lab | Listen 2 | Heartbeat | the heart beats faster after moving | Brave explorer |
| science-listen-3 | Science Lab | Listen 3 | Night sounds | animals make sounds at night | Clever companion |
| science-read-1 | Science Lab | Read 1 | How a seed grows | reading a picture chart | Tiny pup |
| science-read-2 | Science Lab | Read 2 | What will the weather be? | using pictures to plan | Brave explorer |
| science-read-3 | Science Lab | Read 3 | Bugs up close | looking closely to find out | Clever companion |
| science-write-1 | Science Lab | Write 1 | The growing notebook | recording what you see | Tiny pup |
| science-write-2 | Science Lab | Write 2 | Weather stickers | keeping a simple record | Brave explorer |
| science-write-3 | Science Lab | Write 3 | Float or sink? | testing and marking results | Clever companion |
| science-speak-1 | Science Lab | Speak 1 | Why does ice float? | saying what you found out | Tiny pup |
| science-speak-2 | Science Lab | Speak 2 | The cloud friend | explaining a cycle in steps | Brave explorer |
| science-speak-3 | Science Lab | Speak 3 | The science fair | presenting to an audience | Clever companion |

## Contests

| Id | Contest | What happens |
|---|---|---|
| race | Buddy race | Two friends answer the same round; each puppy runs with its child's right answers |
| relay | Team relay | A class or team fills one track together; every puppy's powers add up |
| show | Puppy show | The teacher runs it; every puppy shows a power and every puppy gets a medal |

## Teaching the puppy (LOOP-007)

After a skill is mastered, the child can teach it to the puppy: **My puppy → Teach your
puppy → Teach it**. The child is the teacher.

1. The puppy says "Oops, can you help me?" It has tried three questions of the skill.
2. For each one it says what it thinks. The child marks it **Right** or **Not quite**.
3. For a wrong answer the child picks why, from two or three reasons. The puppy answers
   kindly straight away: proud when it was right, thankful when the child found the
   mistake, and "let's look again together" (with the right answer) when the mark was
   not quite it. Never a telling-off.

**How the puppy gets things wrong.** Only from the content: a wrong option whose
`distractor_insight` explains the mix-up (an insight that is only "a random guess" or
"unrelated" is used only when the question has nothing better). The true reason is that
insight; the other reasons are insights of the same question's other wrong answers, then
of other questions of the skill, with near-duplicates dropped so there is one right
choice. The puppy is wrong on two of the three questions (one when the skill has only one
question with an explained wrong answer) and never on all three. A skill needs three
single-choice questions (tap, true/false, drag to the blank) to be taught; spoken and
typed skills cannot be taught yet. At most six skills are offered at once, the ones not
taught yet first (`config.teach`).

**What it counts for.** Teaching is review evidence only, and never counts against the
child:

- **Every mark right**: if the skill's review had come due, it counts as a review
  remembered: the skill moves up one Leitner box (the same rule as a right answer on a
  due skill, `spacing.schedule`), and the weekly journal and growth counters count one
  review remembered. A review not due yet moves nothing (spacing is the point). The skill
  is added to the puppy's `taught` list.
- **Any mark not right**: nothing changes at all: no skill row, profile, journal or
  puppy field is written.
- Mastery, levels, the target band and the answer history are never touched: marking
  the puppy's answers is not answering a question, so it does not go through
  `engine.processAnswer`.

**How it helps the puppy grow.** `PuppyState.taught` keeps the different skills taught
(each counts once; never taken away). After three different skills
(`config.puppy.teachBeat`) the puppy becomes a **little teacher**: a story beat shown as a
"Little teacher" badge next to its stage and a line on the page. Stages, powers and
chapters keep their rules: they still come only from skills mastered, so teaching never
changes the stage. Nothing about teaching reads dates or time.

API: `GET /api/learn/teach?lang=` (the skills, each with three prepared items: the
question, the puppy's answer, whether it is right, the reasons) and
`POST /api/learn/teach/:skill` (the child's marks; the server works the truth out again
from the questions). Code: `server/services/learning/teach.js`,
`client/src/puppy/TeachPuppy.jsx`, `client/src/puppy/teach.js`.

**Known limits.** The insights were written for grown-ups in English ("off-by-one
addition error"), so the reasons read a little grown-up and stay English in every
language. Writing child-friendly, translated reasons is content work for later.

## Growth moments

Four short clips on a green background, one for each step (s1→s2 … s4→s5): the puppy
sits, a swirl of soft golden sparkles wraps around it, and it grows into the next
stage. Then a card says what it learned and which skills the child mastered.

## How the pictures and clips are made

Everything is made ahead of time in `tools/companion/` and reviewed by a person before
it reaches the site. Nothing is generated while a child uses the app, and nothing about
a child is ever sent to Replicate.

```
cd tools/companion
node story.mjs stages --only s2 --takes 3      # stage portraits on green; review, then:
node story.mjs use                             # copy picks from story-selection.json
node story.mjs scenes --takes 1                # 108 chapter pictures
node story.mjs contests --takes 3
node story.mjs clips --kind growth|contests|chapters|companion
python3 sheet.py out.jpg <files...>            # contact sheets for review
```

Add `--plan` to see the jobs and cost without running anything, and `--budget N` to stop
a run that would cost more. The token is read from `REPLICATE_API_TOKEN` or the
git-ignored `tools/companion/.env`; never commit it. Outputs land in
`tools/companion/.work/story/` with a JSON note per file (model, prompt, seed,
prediction id, cost). Picks are recorded in `tools/companion/story-selection.json`.

**What review caught the first time** (December 2026), and the prompt rules that fixed
it:

- Any mention of glowing ears gave the puppy pointy, fox-like ears. Never mention the
  ears; the identity says they are always soft and floppy.
- "Speaking" and "explaining" produced speech bubbles full of nonsense letters. Speech is
  shown as tiny sparkles, with "no speech bubbles".
- Signs, charts and boards drew nonsense writing. Ask for "simple pictures only, no
  writing".
- A ring of light above the head looked like a halo. Do not use it.
- Scenes with friends sometimes lost the friends: use the `add_characters` mode.
- A few pictures showed two copies of the puppy, or people. Check every picture.
