# Learnigo strategy: read this first

Written on 1 December 2026, updated on 2 December 2026. This folder is a review of the
whole product (code, live site, market and technology) and a plan for making Learnigo
the product its owner described: "smooth, fast, easy, interactive and wow", one that
children "always come back" to.

## Contents

1. [The short version](#1-the-short-version)
2. [What has happened since the review](#2-what-has-happened-since-the-review)
3. [Three places where this plan disagrees with the brief](#3-three-places-where-this-plan-disagrees-with-the-brief)
4. [Where the product stands](#4-where-the-product-stands)
5. [The puppy's story](#5-the-puppys-story)
6. [What to do next](#6-what-to-do-next)
7. [The documents](#7-the-documents)
8. [How this was researched, and its limits](#8-how-this-was-researched-and-its-limits)

---

## 1. The short version

**Learnigo is further along than most products its size, and held back by a short list
of things that are not features.**

- **The opening is real.** No competitor found combines curriculum content, body
  tracking in a plain browser and no hardware. Learnigo's design rules (no rankings of
  children, no punished streaks, no currency, no open chat) are where UK and EU law is
  heading. It is free for families and in 14 languages, against English-first products
  at $60–$170 a year.
- **The three most urgent security gaps are closed.** They were found on 1 December and
  fixed, tested and deployed on 2 December (section 2).
- **Production email does not work.** Nothing has ever been sent: invitations, digests
  and, since the security fix, the codes that confirm an email address all wait in the
  Outbox. This is now the most urgent item.
- **The site is slow for reasons that are settings, not code.** The live server speaks
  an old protocol, has no CDN, compresses on every request and caches nothing for
  offline use. Half a day of server settings helps every visitor.
- **A child's progress can vanish.** An answer is sent once; if the connection drops,
  it is lost silently.
- **Children will run out of questions.** One level of one module typically holds 20
  to 50 questions: two to five rounds. Nothing brings a child back to questions they
  have seen.
- **The game does not add up yet.** There are five kinds of "level" and three reward
  systems, a round ends on "Play again", and about 70 camera games earn the child
  nothing in the main game. The game roadmap already says most of this.
- **The AI Teacher is the largest remaining risk and the weakest advantage.** 4,305 of
  its 4,308 topic packs are unreviewed machine drafts and it has no safety layer. As an
  open tutor it is behind free products from much larger companies; narrowed to the
  child's own lessons, it becomes something those products are not.
- **Nobody is measuring whether children come back.** Until that exists, the goal
  cannot be steered.
- **The story is the puppy's.** The child's puppy grows through five stages as they
  master skills, learns in 36 short chapters what the child learned, and meets friends'
  puppies in friendly contests. Its pictures and clips are already generated and
  reviewed, ready for the screens that will show them (section 5).
- **The plan is to finish and connect, not to add.** Fix the foundations, make it
  fast, give a visit a shape and a reason for tomorrow, then build the things no
  competitor has: the puppy that grows with the child, answering by moving, and a
  classroom projector mode.

**Potential, stated plainly:** a calm, play-first learning product for children who
learn differently, usable on any school Chromebook with no hardware, in the child's own
language, that families get free and schools can trust. That position is open today.
What it needs is evidence and trust documents as much as code.

---

## 2. What has happened since the review

| Date | What | Where |
|---|---|---|
| 1 Dec | Review written; three urgent security gaps reported to the owner privately | This folder |
| 2 Dec | **SEC-001 to SEC-003 fixed and deployed.** Password accounts get a session only after a code sent to the address comes back; an email a school or teacher types waits until the learner accepts; the AI Teacher's operator paths need a staff session. 447 of 447 server tests pass; the live site was checked after deploying | PR #111; [SECURITY_AND_PERFORMANCE.md § 3.1](SECURITY_AND_PERFORMANCE.md#31-fix-first) |
| 2 Dec | **Production email found switched off.** No message has ever been sent. Until it is set up, nobody can finish a password sign-up and the 11 older password accounts cannot sign in; Google sign-in and class codes are unaffected | Section 6, step 1 |
| 2 Dec | **The puppy's storyline added to the plan** at the owner's request, with five backlog items (PUP-001 to PUP-005) | [FEATURE_IDEAS.md § 2.6](FEATURE_IDEAS.md#26-the-storyline-grow-your-puppy) |
| 2 Dec | **The story's pictures and clips generated** on Replicate and reviewed | Section 5 |

Still open from the security work: a workspace the learner accepted still sees all of
their activity, not only its own (FND-021); a learner cannot leave a school's class
themselves; school links made before the fix need a rule from the owner; and sign-in
tokens issued before the fix stay valid for up to 30 days unless the signing secret is
changed.

---

## 3. Three places where this plan disagrees with the brief

The brief asked for honest challenge. These are the three that matter.

### "Addictive" is the wrong goal

A product children cannot put down is what regulators are now acting against, and what
Learnigo's own rules forbid. The mechanics that cause compulsion also hit hardest the
children Learnigo is for. The goal this plan works to is: **a child wants to come back,
finishes in ten minutes feeling good, and their grown-up is glad they did.** It is
safer, it is what parents and schools buy, and it can be measured. The design is in
[FEATURE_IDEAS.md](FEATURE_IDEAS.md#2-the-return-loop).

For the same reason the puppy never loses power when a child skips days, although the
owner asked for it. The European Commission's Kids Act proposal names streaks that
penalise absence, the UK Children's Code is against nudges that pull children back, and
the game roadmap already says the companion is "never sad or hungry when the learner is
away". When a child is away the puppy naps, and it wakes up glad. If the owner still
wants the decline, the plan asks for legal advice first and a family setting that is
off by default ([FEATURE_IDEAS.md § 2.6](FEATURE_IDEAS.md#26-the-storyline-grow-your-puppy)).

### More AI is not the answer; less, and safer, is

The brief asks for agents and autonomous intelligence. For a product children use, the
right place for a model is **offline**: drafting questions, checking translations,
reviewing content and making pictures, with a person approving. The puppy's story is
made exactly this way. At run time a child should meet reviewed content, a learning
engine that explains its choices, and voice that starts at once. See
[ARCHITECTURE.md](ARCHITECTURE.md#decision-5-narrow-the-ai-teacher).

### No rewrite, and no enterprise features yet

None of the limits found comes from the choice of framework or database. A move to
another framework or to PostgreSQL would spend months and change nothing a child sees.
Single sign-on, LTI and store apps each cost weeks and bring no child back; build them
when a paying school asks. What was turned down, and why, is in
[TECHNOLOGY_RESEARCH.md](TECHNOLOGY_RESEARCH.md#7-do-not-adopt).

---

## 4. Where the product stands

| Area | Today | The gap | First step |
|---|---|---|---|
| **Security** | Verified sign-in, emailed codes for password accounts, consent before a workspace sees a learner, staff-only AI operator paths, an audit log | Tokens in `localStorage`; no security headers on pages; workspaces not yet limited to their own activity | SEC-004, SEC-007, FND-021 |
| **Email** | An Outbox records every message | Nothing is sent: no mail server is configured | Section 6, step 1 |
| **AI Teacher** | 4,308 packs, search, a small model, server voice | Unreviewed content, no safety layer, English only | AIX-001 |
| **Speed** | Careful app code: pages preloaded, a lite mode, tracking in a worker | Delivery: HTTP/1.1, no CDN, 323 KB of script and 94 KB of translations before the first screen | SPD-001, SPD-003 |
| **Offline** | Camera-game history kept on the device | No service worker; lesson answers lost on a dropped connection | SPD-006, SPD-007 |
| **The game** | Worlds, a "what next", growth badges, friends and teams | Five kinds of level; a dead-end round; two homes; nothing the child owns | LOOP-001 to LOOP-004 |
| **The puppy** | Growth rules, "My puppy" page, growth moment, 36 chapters and the buddy race built (not yet deployed) | Chapter lines in English only; team relay and puppy show have no game yet; thresholds untuned | PUP-004, PUP-005, CNT-005 |
| **Content** | 1,970 audited questions, 96 skills | Thin per level; science stops at level 4–5; no multiplication | CNT-001, CNT-002 |
| **Camera games** | About 70 games on 12 engines, declared as data | They do not feed learning; prompts are English only; they ignore Comfort settings | AIX-005 |
| **Speaking** | Works where the browser has a recogniser | Not in Safari or Firefox; in Chrome the audio goes to Google | AIX-003, and say so in the policy now |
| **Grown-ups' side** | Parent, teacher, school and platform dashboards | Two of each console; billing untested | UX-002, BIZ-001 |
| **Operations** | 447 passing server tests, CI on every pull request | Deploys by hand; no backups in the repository; no error tracking | OPS-001 to OPS-003 |
| **Trust** | A privacy policy; data export and erasure | No impact assessment, data agreement or evidence page; erasure incomplete | CMP-001 to CMP-003 |
| **Measurement** | Cookieless page counts | Nothing on whether children return or learn | OPS-008 |

The full findings are in [SECURITY_AND_PERFORMANCE.md](SECURITY_AND_PERFORMANCE.md) and
[ARCHITECTURE.md](ARCHITECTURE.md#2-where-the-architecture-holds-the-product-back).

---

## 5. The puppy's story

The story bible is [docs/learning/PUPPY-STORY.md](../learning/PUPPY-STORY.md). In short:

- **Five stages:** Tiny pup, Curious pup, Brave explorer (a satchel), Clever companion (a
  medal) and Hero dog (a blue cape). Each is reached by skills mastered, never by days.
- **Four powers**, one per skill area: super ears, picture sense, a paw-pencil and a
  clear voice.
- **36 chapters**, three for each skill area in each world (English Kingdom, Maths
  Galaxy, Science Lab), in which the puppy learns what the child just learned.
- **Three contests:** a buddy race, a team relay and a puppy show. A winner on the day,
  no ranking, and nothing lost by losing.

**What has been generated** (2 December 2026, with `prunaai/p-image-edit` and
`prunaai/p-video` on Replicate, from the existing pipeline in `tools/companion/`):

| Set | Count |
|---|---|
| Stage portraits | 4 new stages, each edited from the one before |
| Chapter pictures | 108 (3 per chapter), each looked at by a person |
| Chapter clips | 36 (5 seconds each, one per chapter) |
| Contest scenes | 3 pictures and 3 clips |
| Growth moments | 4 clips, one for each step up |
| Companion moves for the grown stages | 40 (10 moves for each of the 4 new stages) |

Review mattered. The first takes gave the puppy pointy ears whenever its ears were
mentioned, drew nonsense letters on signs and in speech bubbles, dropped friends from
scenes, and twice showed two puppies or people. One clip multiplied the puppy and
another let a giant puppy slide into the frame. The prompts were changed, about 60
pictures and 3 clips were made again, and every picture and a start, middle and end
frame of every clip were looked at. The rules that came out of it are in the story
bible.

Generation cost about $10. Nothing about any child is sent to Replicate, and nothing is
generated while a child uses the app. The web-ready files, a manifest and a gallery
page are in `tools/companion/.work/story/export/`, which git ignores. The code that
uses them is written and tested but not deployed: the growth rules and API (PUP-001), a
"My puppy" page with the growth moment, the companion at the child's stage, the 36
chapters (PUP-003, PUP-004) and the buddy race at the end of a round with a friend
(PUP-005). The chapters' lines are in English only so far, and the licence for the two
PrunaAI models should be confirmed before it goes live.

---

## 6. What to do next

In this order.

1. **Switch on production email.** Add the mail server settings (`SMTP_URL` or
   `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`, and `MAIL_FROM`) to the server's
   environment and restart the API. Then send one test message and check the Outbox
   shows it as sent. Until then, password sign-up cannot finish and invitations never
   arrive.
2. **Decide whether this repository stays public.** It is public today and
   `server/package.json` declares an ISC licence, which reads as permission to reuse
   the server code (BIZ-004).
3. **Rotate the Replicate token**, because it was pasted into a chat, and keep the new
   one only in `tools/companion/.env` (git-ignored) or the shell.
4. **Delivery settings** (SPD-001): HTTP/2, Brotli, cache headers, delete about 11 MB
   of unused files. Half a day.
5. **Backups** (OPS-001): confirm they are on, and record one restore.
6. **Make the tests trustworthy** (QA-001), then take the package updates that break
   nothing (OPS-005).
7. **Start measuring return** (OPS-008). It needs four weeks of data before any change
   to the game can be judged.
8. **Decide the two open rules:** what happens to school links made before the security
   fix, and whether to end sign-in tokens issued before it.
9. **Book the calendar work:** signatures for ownership, a legal review of the trust
   documents, a person to review the puppy's pictures as the story grows, and a partner
   for a small study.

Then follow [ROADMAP.md](ROADMAP.md).

---

## 7. The documents

| Document | What it answers |
|---|---|
| **README.md** (this page) | What matters, what has changed, and what to do next |
| [COMPETITIVE_ANALYSIS.md](COMPETITIVE_ANALYSIS.md) | Who else is out there, where Learnigo can win, what makes children return, and where the legal line is |
| [FEATURE_IDEAS.md](FEATURE_IDEAS.md) | The return loop, the puppy's storyline, the feature catalogue from essential to moonshot, and the scores behind the choices |
| [ARCHITECTURE.md](ARCHITECTURE.md) | What exists, where it holds the product back, the target, and 15 decisions with what was turned down |
| [TECHNOLOGY_RESEARCH.md](TECHNOLOGY_RESEARCH.md) | Every recommended technology with its maturity, licence and cost (including Replicate and the three PrunaAI models); a comparison matrix; what not to adopt |
| [SECURITY_AND_PERFORMANCE.md](SECURITY_AND_PERFORMANCE.md) | Findings, measured numbers, budgets, the scale plan and the risk register |
| [TODO.md](TODO.md) | 89 items in six priorities, each with what to do, why, with what, and how to know it is done |
| [ROADMAP.md](ROADMAP.md) | Seven phases, two parallel tracks, what depends on what, and what to stop doing |
| [../learning/PUPPY-STORY.md](../learning/PUPPY-STORY.md) | The puppy's stages, powers, 36 chapters and contests, and how its pictures are made |

**Where each requested deliverable is:**

| Deliverable | Where |
|---|---|
| 1. Executive summary | This page, section 1 |
| 2. Gap analysis | This page, section 4; ARCHITECTURE.md section 2 |
| 3. Technology catalogue | TECHNOLOGY_RESEARCH.md sections 2–5 |
| 4. Competitive intelligence | COMPETITIVE_ANALYSIS.md |
| 5. Feature catalogue | FEATURE_IDEAS.md section 3 |
| 6. Architecture and diagrams | ARCHITECTURE.md sections 1, 3 and 4 |
| 7. Technology comparison matrix | TECHNOLOGY_RESEARCH.md section 6 |
| 8. Prioritised backlog | TODO.md; scores in FEATURE_IDEAS.md section 6 |
| 9. Roadmap | ROADMAP.md |
| 10. Security, performance, scale | SECURITY_AND_PERFORMANCE.md sections 3–5 |
| 11. Risk register | SECURITY_AND_PERFORMANCE.md section 7 |
| 12. Immediate next steps | This page, section 6 |

**How this fits the two backlogs that already exist.** [docs/todo/](../todo/README.md)
plans the grown-ups' side and
[docs/learning/GAME-ROADMAP.md](../learning/GAME-ROADMAP.md) plans the game. Both stay.
TODO.md here covers what cuts across them and says which of their items each of its
own items closes.

---

## 8. How this was researched, and its limits

**What was done on 1 and 2 December 2026:**

- The server, the client and the AI Teacher were each read through, with findings tied
  to files.
- The server tests were run: 423 of 423 passed on a clean run before the security work,
  447 of 447 after it. An earlier run on a busy machine had failures in one file, so
  the suite is sensitive to load.
- `npm audit` and `npm outdated` were run on both packages.
- The production build was measured, file by file.
- The live site's response headers, protocol, caching and timing were checked,
  read-only, and checked again after the security deploy.
- A local demo copy with made-up data was opened as a learner at phone and desktop
  sizes, and the screens were looked at.
- Competitors, technology and regulation were researched on the web. The proposed EU
  Kids Act was checked against the European Commission's own pages; the Replicate models
  against their model pages and their published input schemas.

**Limits to keep in mind:**

- The web-search allowance ran out part-way. Later checks were direct reads of primary
  pages. Each document marks what could not be confirmed.
- Prices and release dates were correct on the day and will drift.
- No real low-end device was used; frame rates and battery use are not measured.
- The live server's configuration file and the database's backup settings were not
  seen.
- No licence is shown for `prunaai/p-image-edit` or `prunaai/p-video`; confirm with
  PrunaAI before the pictures go on the site.
- Nothing here is legal advice. The regulatory notes are a guide to which questions to
  ask a lawyer.
- The scores in FEATURE_IDEAS.md are judgements, written down so they can be argued
  with.
- No real usage data was available. Every claim about what children will do is a
  hypothesis until OPS-008 has measured it.

**Keeping it alive.** Tick items in TODO.md in the pull request that ships them. Review
this page each quarter, and update the dates in ROADMAP.md when a phase leaves its exit
conditions behind.
