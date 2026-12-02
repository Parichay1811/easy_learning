# Feature ideas

Written on 1 December 2026. Part of the strategy set in this folder: start with
[README.md](README.md). Every idea here that is worth building has an id in
[TODO.md](TODO.md).

The owner's goal, in their words: the site should be "smooth, fast, easy, interactive
and wow", and children should "always come back". This document is organised around
that goal.

## Contents

1. [What the learner's screens are like today](#1-what-the-learners-screens-are-like-today)
2. [The return loop](#2-the-return-loop)
3. [The catalogue](#3-the-catalogue)
4. [First visit and hundredth visit](#4-first-visit-and-hundredth-visit)
5. [Raising the experience](#5-raising-the-experience)
6. [Scoring and decisions](#6-scoring-and-decisions)

---

## 1. What the learner's screens are like today

A local demo copy was opened as a learner at phone size (390 px) and desktop size
(1400 px): Home, a subject, a reading round, the games menu, the camera-games hub, the
learner's dashboard, Together, Shorts and the AI Teacher.

**Already strong:**

- One clear next step on Home: a large orange button, the puppy greeting the child by
  name, and a pointing hand.
- A round is calm and legible: one question on a board, large answer buttons, "Read to
  me" and "Hint" always in reach.
- The learner's dashboard already has "What next?", a daily discovery and badges
  described as "for how you learn, not how long".
- The camera-games hub starts with "Set Up My Space" and groups games by what they
  practise.

**What gets in the way:**

| # | Seen | Why it matters | Backlog |
|---|---|---|---|
| 1 | There are two homes. Home has "Start where you left off"; the dashboard has "Continue" and "What next?" | A child has to learn two places that do the same job | LOOP-003 |
| 2 | On a phone, a banner, the navbar and the round's own header take about a third of the screen before the question appears | The question is the point; it should own the screen | UX-001 |
| 3 | On a phone, Home shows three world cards side by side and their text is cut off | The first screen looks cramped | UX-001 |
| 4 | When no voice is available, the caption panel covers the bottom quarter of a phone screen, on top of the world cards | The fallback hides the main actions | UX-001 |
| 5 | On desktop, the third button in the dashboard's welcome card is cut off | A visible flaw on the first card | UX-001 |
| 6 | Every round shows a Practice / Warrior switch in its header | A choice a young child must read past every time | LOOP-002 |
| 7 | The learner's dashboard has a lot of small text, for example "Each stop is a different kind of thinking" | Heavy for a child who finds reading hard | LOOP-003 |
| 8 | A round ends on "Play again" and "Back" | The moment a child most wants a reward is a dead end. The roadmap already says so (G-102) | LOOP-002 |
| 9 | A level of one module typically holds 20 to 50 questions: two to five rounds | Repeats arrive within days | CNT-001 |

---

## 2. The return loop

### 2.1 "Addictive" is the wrong target, and a risky one

A product that children cannot put down is what regulators in the UK and the EU are now
acting against, and it is what Learnigo's own guardrails forbid
([COMPETITIVE_ANALYSIS.md](COMPETITIVE_ANALYSIS.md#83-the-legal-line-in-late-2026)).
The mechanics that produce compulsion (streaks that punish, pull-back notifications,
random rewards, rewards for time spent) also hit hardest the children Learnigo is for.

The target that is both safe and better for the business is this:

> **A child wants to come back, finishes in ten minutes feeling good, and their
> grown-up is glad they did.**

Parents and schools choose Learnigo. A child who asks to play, and a parent who sees it
end calmly, is what earns the next visit and the recommendation.

### 2.2 Why children come back to anything

Five reasons hold across the research and the products that last:

1. **Something is unfinished and they care how it ends.** A story, a path, a
   collection.
2. **Something there is theirs.** A character they made, a place they decorated.
3. **It feels good and never feels bad.** Quick, generous feedback; nothing lost.
4. **Someone they like is there.** A friend, a team, a teacher who noticed.
5. **A grown-up makes room for it.** A routine, a reminder to the parent, a task from
   the teacher.

Learnigo has pieces of 3 and 4 (Together), a start on 2 (the puppy), and almost
nothing for 1 and 5 yet.

### 2.3 One visit, start to finish

```mermaid
flowchart LR
  O["Open: instant, the companion remembers yesterday"] --> T["Today's adventure: three short steps"]
  T --> R["Each step: quick feedback, positive momentum"]
  R --> W["Reward moment: what you learned, what you unlocked"]
  W --> I["Make it yours: place it, dress the companion, pick tomorrow"]
  I --> S["A good place to stop"]
  S -.->|"next day"| O
```

| Step | What the child sees | What makes it work | Backlog |
|---|---|---|---|
| **Open** | The app opens at once. The companion says "Yesterday we found out why ice floats. Ready for the bridge?" One button | Opening from cache; voice from files; one home | SPD-007, SPD-009, LOOP-003 |
| **Today's adventure** | A path with three stops: a warm-up of things nearly forgotten (easy wins), the main quest at the edge of what they can do, and a choice of a camera game or a discovery | The engine already knows all three (`/api/learn/next`, reviews, discovery). This arranges them | LOOP-003 |
| **In a round** | "Three in a row!" with rising sound; the companion reacts; a miss is never punished | Positive-only momentum (G-103) | LOOP-002 |
| **Reward moment** | The bar fills, stars land, and a card says what is now true: "You can read words with *sh*". A new item appears | Evidence the engine already records, shown at the right moment (G-102) | LOOP-002, LOOP-001 |
| **Make it yours** | Put the new sticker in your world. Give the companion its scarf. Choose tomorrow's quest from two | Ownership, and an appointment the child made themselves | LOOP-004 |
| **Stop** | "That's a great place to stop. See you next time." A quiet "one more?" underneath, never pushed | The UK code asks for exactly this | LOOP-003 |

### 2.4 What brings them back, without pulling

| Trigger | How | Why it is safe | Backlog |
|---|---|---|---|
| The story is not finished | Each world has short chapters that move forward with progress, never with the calendar | Nothing expires | UX-004 |
| Tomorrow's quest is chosen | The child picks one of two before leaving | Their choice, no penalty for missing it | LOOP-003 |
| Their world is growing | Unlocks come from skills mastered, reviews remembered and misconceptions cleared | Rewards follow learning, not time | LOOP-004 |
| A friend played | "Mia finished your buddy round" waits on Home | Already built; shown in the app only | (Together) |
| "Days you learned this week" | Seven dots that fill. Three filled is celebrated. Nothing is ever taken away | Not a streak: no loss, no daily demand | LOOP-003 |
| A grown-up's routine | The parent picks days and a time and gets the reminder on **their** device | No notification is ever sent to the child | LOOP-005 |
| A proud moment | After a real milestone the parent gets a card to share, with one question to ask their child | Praise from a person works where points do not | LOOP-005 |
| The weekly story | A short email to the parent on Sunday | Already planned (PAR-070) | LOOP-005 |
| A teacher noticed | One tap for a teacher to celebrate a child's comeback | Already planned (G-503) | LOOP-005 |

### 2.5 How to know it is working

None of this can be improved without measuring it, and today nothing measures it
(OPS-008). Use Learnigo's own data only.

| Measure | Definition | First target |
|---|---|---|
| **North star: learning weeks** | Learners with 3 or more learning days this week **and** at least one skill moved forward | Grow week on week |
| Return | Of new learners, the share back on day 1, day 7 and day 30 | Set after four weeks of data. For comparison, education apps in general: about 25%, 9% and 4% |
| Adventure finished | Share of started adventures that reach "a good place to stop" | 70% |
| Reviews remembered | Share of spaced reviews answered right first time | 80–90%, the engine's own target band |
| **Guardrail:** session length | Median minutes per visit, under-9s | At or under 15 |
| **Guardrail:** late play | Visits inside the family's quiet hours | 0 |
| **Guardrail:** grown-up's view | "Is Learnigo good for your child?" asked in the weekly email | 9 in 10 yes |

If return goes up and a guardrail gets worse, the change is rolled back.

### 2.6 The storyline: grow your puppy

*Added 2 December 2026 at the owner's request.* This gives the return loop its story:
the companion puppy is the child's own, it grows as the child learns, and it learns
what the child learns.

**The story in one paragraph.** A small puppy arrives and the child names it. Every
skill the child masters, the puppy learns too: it learns to hear rhymes when the child
does, to read a sign, to write its name with a paw, to say a hard word clearly. The more
the child achieves, the bigger and more capable the puppy grows, through five stages
from a tiny pup to a grown hero dog. Each world tells its part of the story in short
chapters, and the next chapter opens when the child has learned what it needs.

| Part | How it works | Backlog |
|---|---|---|
| **Growth** | Five stages. A stage is reached by skills mastered, from the evidence the engine already records, never by days, minutes or stars bought | PUP-001, PUP-003 |
| **Powers** | One power per skill area, each growing with mastery there: big ears (Listen), a glowing book (Read), a paw-pencil (Write), a clear bark (Speak). Powers show in contests and in the story | PUP-001 |
| **Chapters** | 3 worlds × 4 skills × 3 chapters = 36 short chapters: three pictures and one 5-second clip of the puppy learning, narrated in the child's language. They open with progress, end at a good place to stop, and never play the next one on their own | PUP-004 |
| **Growth moment** | When a stage is reached: a short clip of the puppy growing, then "Your puppy grew! It learned to read signs because you mastered *sh* words" | PUP-003 |
| **Competing with others** | Friendly contests with friends and classmates the family allowed (section 3.4): a buddy race, a team relay, a puppy show. A race has a winner on the day; no ranking is kept, nothing is lost by losing, and each child's card shows their own best | PUP-005 |
| **Pictures and video** | Generated ahead of time with Replicate (`prunaai/p-image-edit`, `prunaai/z-image-turbo`, `prunaai/p-video`), reviewed by a person, then served as files. Nothing is generated while a child is using the app | PUP-002 |

**When the child skips days.** The owner asked for the puppy to become less powerful
when days are skipped. This plan recommends against it and does not include it:

| | Owner's proposal | Adopted instead |
|---|---|---|
| Skipped days | The puppy loses power | The puppy naps. Size, powers and items are never taken away |
| Coming back | The child earns back what was lost | The puppy wakes up glad, recaps the last chapter ("Last time we learned to read signs!") and the visit starts as usual |
| Why | It is meant to bring children back every day | It brings them back for the story and the puppy, without loss or guilt |

The reasons:

1. **It is the mechanic the rules name.** The European Commission's Kids Act proposal
   lists streaks that penalise absence among the practices to ban, and the UK
   Children's Code (standard 13, nudge techniques) is against designs that push
   children to stay or return. A companion that weakens while the child is away works
   the same way as a streak that resets.
2. **The children it would hurt most are Learnigo's.** Loss aversion turns into worry
   for many children with ADHD or anxiety. A young child rarely controls which days they
   can play: illness, holidays and family plans decide.
3. **It contradicts the plan's own rules.** "A companion that is sad or hungry when the
   child is away" and "a daily streak" are already rejected (section 6.4), and LOOP-004
   has a test that fails if any unlock rule reads dates or days in a row.
4. **Parents and schools buy Learnigo.** A product that makes children anxious about
   missing a day is easy to criticise in a review, and hard to sell to a school.

If the owner still wants it, get legal advice first and make it a family setting that
is off by default. The rest of the storyline does not depend on it.

---

## 3. The catalogue

Status: **Built**, **Part** (partly built) or **New**.

### 3.1 Essential: needed for a complete product

| Idea | What the user gets | Status | Backlog |
|---|---|---|---|
| Progress is never lost | Answers are saved on the device and sent when the network returns | New | SPD-006 |
| Opens at once, installs like an app | Home, the last round and settings open with no network | New | SPD-007 |
| One progress story | One level, one set of names, one glossary for child, parent and teacher | Part | LOOP-001 |
| A round that ends well | A reward moment and a next step | Part | LOOP-002 |
| Enough questions | No repeat within two weeks at a child's level | New | CNT-001 |
| A proper sign-in prompt | A signed-out visitor sees "Sign in to play", not "Is the server running?" | New | LOOP-006 |
| A safe AI Teacher | Reviewed content, a safety layer, a grown-up's switch | New | AIX-001 |
| Trust documents | An impact assessment, a data agreement and a security page a school can read | New | CMP-002 |
| Delete my data, fully | Erasure that covers everything, for adults and organisations too | Part | CMP-001 |
| Paying works | A tutor can pay by card; a school can pay by invoice | Part | BIZ-001 |

### 3.2 Advanced: makes the product much better

| Idea | What the user gets | Status | Backlog |
|---|---|---|---|
| Read-along | Each word lights up as it is spoken; tap any word to hear it | New | AIX-002 |
| Speaking in every browser | Speaking questions work on iPad and Firefox, with the voice kept on the device | New | AIX-003 |
| Camera games count | A phonics game moves the same skill as a phonics round | New | AIX-005 |
| Comfort settings everywhere | The font, contrast and motion a child chose also apply in camera games | Part | UX-003 |
| Dark mode and three looks | Playful, Quest and Focus on shared design tokens | New | UX-002 |
| Live updates | Team bars and badges move at once, without polling | New | UX-007 |
| Practice packs to print | A parent prints a sheet built from the child's tricky skills | New | CNT-004 |
| Search and shortcuts for grown-ups | A command palette in every dashboard | Part (built, not mounted) | UX-006 |

### 3.3 Intelligent: adapts, predicts, automates

| Idea | What the user gets | Status | Backlog |
|---|---|---|---|
| A misconception coach | After the same mistake twice, a short drawn explanation of that exact mistake | Part (the engine detects it) | AIX-008 |
| Patterns to watch | Parents and teachers see patterns such as b/d swaps, as things to watch and never as a diagnosis. 452 questions already carry this tag and nothing reads it | New | AIX-008 |
| Reviews just before forgetting | Spaced review that learns each child's memory | Part (fixed steps today) | AIX-006 |
| Question difficulty learned from answers | Each question's real difficulty, so placement and rounds fit better | New | AIX-006 |
| Comfort suggestions | "You tap Read to me a lot. Shall I read every question?" Always a suggestion, never automatic | New | UX-003 |
| The weekly story | A parent's week in a few true sentences, with one thing to do at home | Part | LOOP-005 |
| Drafting help for teachers | Variants of a question at three levels; a translated copy; a group formed by shared mistake | New | AIX-007 |
| Who needs me today | A teacher's first screen names three children and why | Part | AIX-007 |
| Stories made for the child | A short story using only letter patterns they know, about a topic they love, reviewed before it is shown | New | AIX-004 |

### 3.4 Innovative: sets Learnigo apart

| Idea | What the user gets | Status | Backlog |
|---|---|---|---|
| **Answer by moving** | Any multiple-choice question from the bank can be answered by reaching for it on camera. The 1,970 questions become movement games, and children who need to move can learn that way | New | MOV-002 |
| **Classroom projector mode** | A teacher runs a camera game on the class screen with no pupil accounts: a movement break that teaches | New | MOV-001 |
| **Grow your puppy** | The puppy grows through five stages and gains a power for each skill area as the child masters skills; it never shrinks. Its story moves on in chapters where it learns what the child learned | New | PUP-001, PUP-003, PUP-004 |
| **Friendly puppy contests** | A buddy race, a team relay and a puppy show with friends and classmates the family allowed. A winner on the day, no ranking kept, nothing lost | New | PUP-005 |
| **Teach the puppy** | After mastering a skill, the child "teaches" it to the companion by explaining and correcting its mistakes. Teaching is one of the strongest ways to learn | New | LOOP-007 |
| Movement breaks inside lessons | After a few questions, a 30-second stretch with the companion; no camera needed | New | MOV-003 |
| A calm corner | A breathing exercise with the puppy, offered after three misses in a row. Triggered by answers, never by reading the child's face | New | MOV-003 |
| Family quests | A grown-up and a child fill one bar together | New | LOOP-008 |
| A dose that is published | "Ten minutes, three days a week" stated plainly, and the dashboard shows it | New | CMP-003 |

### 3.5 Delight: small and memorable

| Idea | Backlog |
|---|---|
| The companion has a name the child chose, and says the child's name | LOOP-004 |
| Stars fly to the counter with a rising note; a soft buzz on Android | LOOP-002 |
| A world card grows into its round instead of a page change | UX-005 |
| Keys 1, 2, 3 answer; space reads aloud; H gives a hint | UX-006 |
| A surprise "golden moment" for a real comeback: unexpected, earned, never random | LOOP-002 |
| The child's stick figure from the camera appears in their world for a moment | AIX-005 |
| A certificate to print when a zone is finished | LOOP-008 |
| "Show a grown-up": a full-screen proud card to hold up | LOOP-005 |
| Skill cards that show the evidence: "8 right in a row on two days" | LOOP-004 |

### 3.6 Enterprise: for schools and groups of schools

| Idea | Status | Backlog |
|---|---|---|
| Sign in with the school's Google or Microsoft account; rosters synced | New | ENT-001 |
| Share to Google Classroom; launch from the school's learning system | New | ENT-002 |
| A second factor for staff; school policies; audit exports | Part | ENT-003 |
| A documented API, webhooks, learning-record export | Part | ENT-004 |
| An accessibility statement and a security certificate | New | ENT-006 |
| A home-and-school licence; a therapist's view of movement measures | New | BIZ-003 |

Build these when a paying school asks. Each one costs weeks and none brings a child
back.

### 3.7 Moonshots: ambitious and plausible

| Idea | Why it could redefine the product | Main risk | Backlog |
|---|---|---|---|
| **A reading coach on the device** | A child reads aloud and the device follows along, in their own language, with the voice never leaving it. The free products from large companies send audio to the cloud | Recognition accuracy on young children | MOON-001 |
| **Move together** | Two children, or a child and a grandparent, play the same camera game in different homes. Only stick-figure points are sent, never video | Timing over the network; needs a grown-up's consent flow | MOON-003 |
| An AI Teacher that runs wholly in the browser | No server cost, works offline, nothing leaves the device | Models are too large for school devices today | MOON-002 |
| Air-writing | Trace a letter in the air and see how it was formed | Recognition quality | MOON-005 |
| A reading ruler that follows the eyes | The line being read is highlighted | Webcam accuracy is poor; must never be presented as screening | MOON-004 |
| An engine that tunes itself | Thresholds learned from data instead of chosen by hand, with an opt-in research programme | Needs users and a research partner | MOON-006 |
| The child's drawing comes alive | A drawing held up to the camera becomes a character in their world | Content checks | MOON-007 |

---

## 4. First visit and hundredth visit

### A child

| | First visit | Hundredth visit |
|---|---|---|
| **Today** | Splash, five role cards, a sign-in form, then Home | Home and a dashboard that say similar things; repeats in the question bank |
| **Should be** | "Play now" with no account: one small adventure with sample questions and one camera game. Then "Keep your stars: ask a grown-up" | A world that is theirs, chapters still to open, harder quests, skills to teach the puppy, friends' rounds waiting |
| **Backlog** | LOOP-006 | LOOP-004, LOOP-007, UX-004, CNT-001 |

Trying before signing up is also the right order legally: the grown-up creates the
account, which is where consent belongs.

### A parent

| | First visit | Hundredth visit |
|---|---|---|
| **Today** | A three-step wizard that can be skipped | Deep analytics, a lot of tabs |
| **Should be** | Two minutes: add the child, pick the days and time, pick a comfort preset, see what to expect in week one | One sentence about the week, one thing to do at home, a sheet to print |
| **Backlog** | LOOP-005, LOOP-006 | LOOP-005, CNT-004 |

### A teacher

| | First visit | Hundredth visit |
|---|---|---|
| **Today** | Sign up, make a group, upload questions | Many tools across several screens |
| **Should be** | A camera game on the class screen within five minutes, with no accounts. Then a class code | "Who needs me today", one-tap celebrate, drafting help, a command palette |
| **Backlog** | MOV-001 | AIX-007, UX-006 |

---

## 5. Raising the experience

| Theme | What to do | Backlog |
|---|---|---|
| **Onboarding** | Play before sign-up; comfort set-up as play ("Which looks best to you?"); placement as a first adventure | LOOP-006 |
| **Screens that know the context** | One main action per screen (already the rule); offer movement when a camera is present; a quiet "saved on this device" note when offline | SPD-006, MOV-002 |
| **Interactive pictures** | The journey as a map to explore; skill cards; a parent's view that drills from a sentence to the answers behind it | UX-004, LOOP-004 |
| **Personal dashboards** | A child's world; a parent's week in a sentence; a teacher's three children | LOOP-003, LOOP-005, AIX-007 |
| **Small interactions** | The reward moment; press states with sound; shared-element page changes. Every one obeys the motion setting | LOOP-002, UX-005 |
| **Automation** | The weekly email writes itself; reviews schedule themselves; a teacher's task gives each child their own level | LOOP-005, AIX-006, AIX-007 |
| **Shortcuts** | The command palette that already exists, mounted in every dashboard; number keys in rounds | UX-006 |
| **Working together live** | Team bars that move as answers come in; a quiz party on the class screen | UX-007, G-514 |
| **Accessibility** | Checks in CI; one dialog component; a skip link everywhere; colour tints and a reading ruler; comfort settings in camera games | UX-003 |
| **Errors that recover** | An expired sign-in asks again in place and keeps the round; the outbox retries; a friendly screen with a way on | SPD-005, SPD-006 |
| **Showing more only when needed** | Hide Practice / Warrior until a child has finished a few rounds; presets first, details behind "More"; a summary before a table | LOOP-002, UX-001 |

---

## 6. Scoring and decisions

### 6.1 How the scores work

Every idea first passes the guardrails in
[GAME-ROADMAP.md](../learning/GAME-ROADMAP.md) ("the game must never"). Ideas that fail
are not scored; they are listed in 6.4.

Each remaining idea is scored 1 to 10 on eight measures, where **10 is always the good
end**. For effort, 10 means very little work. For upkeep, 10 means almost none.

Score = (3 × user impact + innovation + 2 × advantage + 2 × feasibility + scale +
2 × long-term value + 2 × effort + upkeep) ÷ 14.

The weights favour what a user feels and what the team can actually finish.

### 6.2 The matrix

| Recommendation | Backlog | Impact | Innov. | Advant. | Feasib. | Scale | Long-term | Effort | Upkeep | Score |
|---|---|---|---|---|---|---|---|---|---|---|
| Fix-first security | SEC-001–003 | 9 | 1 | 3 | 10 | 8 | 10 | 9 | 9 | **7.8** |
| The reward moment | LOOP-002 | 9 | 5 | 6 | 9 | 9 | 8 | 7 | 8 | **7.8** |
| The puppy grows with the child | PUP-001, PUP-003 | 9 | 7 | 8 | 7 | 8 | 9 | 5 | 5 | **7.5** |
| Today's adventure, one home | LOOP-003 | 9 | 6 | 7 | 7 | 8 | 9 | 5 | 6 | **7.4** |
| Answer by moving | MOV-002 | 8 | 9 | 9 | 6 | 8 | 8 | 5 | 6 | **7.4** |
| Delivery settings | SPD-001 | 7 | 1 | 3 | 10 | 9 | 8 | 10 | 9 | **7.3** |
| Read-along | AIX-002 | 8 | 6 | 7 | 7 | 9 | 8 | 6 | 7 | **7.3** |
| One progression model | LOOP-001 | 8 | 3 | 5 | 8 | 8 | 10 | 6 | 7 | **7.1** |
| The first five minutes | LOOP-006 | 9 | 5 | 6 | 7 | 8 | 8 | 6 | 6 | **7.1** |
| Voice made ahead of time | SPD-009 | 8 | 4 | 5 | 8 | 10 | 8 | 6 | 7 | **7.1** |
| Grown-ups bring children back | LOOP-005 | 8 | 4 | 6 | 8 | 8 | 8 | 6 | 6 | **7.0** |
| Enough questions | CNT-001 | 9 | 5 | 7 | 6 | 9 | 10 | 3 | 5 | **7.0** |
| Backups, health and error tracking | OPS-001, OPS-002 | 7 | 1 | 2 | 10 | 8 | 10 | 8 | 8 | **7.0** |
| Classroom projector mode | MOV-001 | 7 | 7 | 8 | 7 | 7 | 7 | 6 | 7 | **7.0** |
| Trust pack | CMP-002 | 6 | 1 | 7 | 9 | 8 | 10 | 6 | 7 | **7.0** |
| AI Teacher safety and scope | AIX-001 | 8 | 2 | 4 | 8 | 8 | 9 | 7 | 7 | **6.9** |
| Camera games count | AIX-005 | 7 | 5 | 7 | 7 | 8 | 8 | 6 | 7 | **6.9** |
| Halve the first load | SPD-003, SPD-004 | 8 | 2 | 4 | 8 | 9 | 8 | 7 | 7 | **6.9** |
| A companion and a world that grow | LOOP-004 | 9 | 6 | 7 | 6 | 8 | 9 | 3 | 5 | **6.9** |
| Never lose an answer | SPD-006 | 8 | 3 | 5 | 7 | 8 | 9 | 6 | 6 | **6.8** |
| Measure return and learning | OPS-008 | 6 | 2 | 4 | 9 | 8 | 10 | 7 | 7 | **6.8** |
| Teach the puppy | LOOP-007 | 7 | 8 | 7 | 7 | 8 | 7 | 5 | 6 | **6.8** |
| Generated story art, reviewed | PUP-002 | 6 | 4 | 6 | 8 | 9 | 8 | 7 | 6 | **6.8** |
| Evidence programme | CMP-003 | 6 | 3 | 9 | 6 | 8 | 10 | 4 | 7 | **6.7** |
| Story chapters: the puppy learns too | PUP-004 | 8 | 7 | 7 | 6 | 8 | 8 | 4 | 5 | **6.7** |
| A content pipeline with review | CNT-002 | 7 | 4 | 6 | 7 | 8 | 9 | 5 | 5 | **6.6** |
| Friendly puppy contests | PUP-005 | 7 | 6 | 6 | 7 | 8 | 7 | 6 | 6 | **6.6** |
| Installable, with an offline shell | SPD-007 | 7 | 3 | 5 | 7 | 9 | 8 | 6 | 6 | **6.5** |
| Better scheduling of reviews | AIX-006 | 6 | 5 | 5 | 7 | 9 | 8 | 6 | 7 | **6.5** |
| On-device reading coach | MOON-001 | 9 | 10 | 9 | 3 | 7 | 9 | 1 | 3 | **6.5** |
| World maps and story | UX-004 | 8 | 5 | 6 | 6 | 8 | 8 | 3 | 5 | **6.3** |
| Speaking on the device | AIX-003 | 7 | 7 | 7 | 5 | 8 | 8 | 3 | 4 | **6.1** |
| Move together | MOON-003 | 7 | 10 | 9 | 4 | 6 | 7 | 2 | 4 | **6.1** |
| Ship from CI | OPS-003 | 5 | 1 | 2 | 9 | 8 | 9 | 6 | 8 | **6.0** |
| Design system, dark mode, accessibility | UX-002, UX-003 | 7 | 2 | 4 | 7 | 9 | 9 | 3 | 6 | **6.0** |
| Stories made for the child | AIX-004 | 7 | 8 | 7 | 5 | 7 | 7 | 3 | 4 | **6.0** |
| One API client with a cache | SPD-005 | 6 | 1 | 2 | 8 | 8 | 9 | 4 | 8 | **5.8** |
| AI Teacher fully in the browser | MOON-002 | 6 | 9 | 7 | 4 | 10 | 7 | 2 | 4 | **5.8** |
| Billing that works | BIZ-001 | 4 | 1 | 3 | 8 | 8 | 8 | 6 | 6 | **5.5** |
| One account per person | DATA-001 | 5 | 1 | 3 | 5 | 9 | 9 | 2 | 7 | **5.0** |
| Native apps now | ENT-007 | 5 | 2 | 4 | 6 | 8 | 5 | 3 | 3 | **4.6** |
| Single sign-on and roster sync | ENT-001 | 4 | 1 | 4 | 6 | 8 | 6 | 3 | 4 | **4.5** |
| Google Classroom, LTI, xAPI | ENT-002, ENT-004 | 3 | 1 | 3 | 6 | 8 | 5 | 3 | 4 | **4.0** |
| An open-ended AI chat tutor | rejected | 5 | 4 | 2 | 5 | 5 | 3 | 3 | 2 | **3.7** |
| A rewrite on another framework | rejected | 2 | 1 | 1 | 5 | 7 | 3 | 1 | 5 | **2.8** |
| A move to PostgreSQL | rejected | 1 | 1 | 1 | 5 | 8 | 4 | 1 | 5 | **2.8** |

The scores are judgements, written down so they can be argued with. The order matters
more than the decimals.

### 6.3 What the scores say

**Quick wins: high score, little work. Do first.**
Fix-first security · delivery settings · the reward moment · AI Teacher safety and
scope · backups, health and error tracking · halve the first load · measure return and
learning.

**Foundations: they score in the middle because nobody sees them, and everything else
stands on them.**
One progression model · enough questions · never lose an answer · the trust pack · a
content pipeline · ship from CI · one API client · one account per person (large;
schedule it after the first two phases).

**The differentiators worth the effort.**
Today's adventure · the puppy grows with the child · answer by moving · read-along ·
classroom projector mode · a companion and a world that grow · teach the puppy · camera
games count. The puppy's story chapters and friendly contests follow once the puppy can
grow.

**High-risk experiments: try small, with a clear test for stopping.**
The on-device reading coach · move together · speaking on the device · stories made
for the child · an AI Teacher in the browser.

**Deferred until a customer asks.**
Single sign-on and roster sync · Google Classroom, LTI and xAPI · native apps ·
certifications.

**Rejected.**
A rewrite on another framework · a move to PostgreSQL · an open-ended AI chat tutor.

### 6.4 Rejected whatever they would score

These would score well on effort and short-term return. They fail the guardrails, the
law or both.

| Idea | Why not |
|---|---|
| A daily streak, with or without "freezes" | Punishes absence; named in the EU guidelines and the Kids Act proposal |
| Push notifications to children | "Designed to pull the child back" is the wording of the proposed ban |
| Leaderboards of children | A written Learnigo rule; evidence of harm to those at the bottom |
| Coins, a shop, mystery boxes | A written Learnigo rule; named as risks to minors by the European Commission |
| A companion that is sad or hungry when the child is away | Guilt as a mechanic |
| A puppy that loses power or size when days are skipped | Penalises absence, like a streak; the owner asked for it, and section 2.6 explains why it is left out |
| Rewards for minutes played | Rewards time, not learning; the UK code forbids rewarding longer play |
| Autoplay of the next short or the next round | Already avoided; keep it that way |
| An AI Teacher with a memory of the child, a persona and "I" statements | England's product-safety standards and the Kids Act proposal both rule out implied personhood and emotional dependence |
| Reading the child's face for mood or attention | Prohibited in education under the EU AI Act |
| Advertising, tracking pixels, session replay on children's pages | Already decided against in November 2026 |
