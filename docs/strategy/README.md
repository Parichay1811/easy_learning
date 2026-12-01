# Learnigo strategy: read this first

Written on 1 December 2026. This folder is a review of the whole product (code, live
site, market and technology) and a plan for making Learnigo the product its owner
described: "smooth, fast, easy, interactive and wow", one that children "always come
back" to.

Nothing in the product was changed to write it.

## Contents

1. [The short version](#1-the-short-version)
2. [Three places where this plan disagrees with the brief](#2-three-places-where-this-plan-disagrees-with-the-brief)
3. [Where the product stands](#3-where-the-product-stands)
4. [What to do this week](#4-what-to-do-this-week)
5. [The documents](#5-the-documents)
6. [How this was researched, and its limits](#6-how-this-was-researched-and-its-limits)

---

## 1. The short version

**Learnigo is further along than most products its size, and held back by a short list
of things that are not features.**

- **The opening is real.** No competitor found combines curriculum content, body
  tracking in a plain browser and no hardware. Learnigo's design rules (no rankings of
  children, no punished streaks, no currency, no open chat) are where UK and EU law is
  heading. It is free for families and in 14 languages, against English-first products
  at $60–$170 a year.
- **Three security gaps need closing before anything else.** They are small fixes.
  Their details were given to the owner privately because this repository is public.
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
- **The AI Teacher is the largest risk and the weakest advantage.** 4,305 of its 4,308
  topic packs are unreviewed machine drafts, it has no safety layer, and as an open
  tutor it is behind free products from much larger companies. Narrowed to the child's
  own lessons, it becomes something those products are not.
- **Nobody is measuring whether children come back.** Until that exists, the goal
  cannot be steered.
- **The plan is to finish and connect, not to add.** Fix the foundations, make it
  fast, give a visit a shape and a reason for tomorrow, then build the two or three
  things no competitor has: answering by moving, a classroom projector mode, and a
  companion the child teaches.

**Potential, stated plainly:** a calm, play-first learning product for children who
learn differently, usable on any school Chromebook with no hardware, in the child's own
language, that families get free and schools can trust. That position is open today.
What it needs is evidence and trust documents as much as code.

---

## 2. Three places where this plan disagrees with the brief

The brief asked for honest challenge. These are the three that matter.

### "Addictive" is the wrong goal

A product children cannot put down is what regulators are now acting against, and what
Learnigo's own rules forbid. The mechanics that cause compulsion also hit hardest the
children Learnigo is for. The goal this plan works to is: **a child wants to come back,
finishes in ten minutes feeling good, and their grown-up is glad they did.** It is
safer, it is what parents and schools buy, and it can be measured. The design is in
[FEATURE_IDEAS.md](FEATURE_IDEAS.md#2-the-return-loop).

### More AI is not the answer; less, and safer, is

The brief asks for agents and autonomous intelligence. For a product children use, the
right place for a language model is **offline**: drafting questions, checking
translations, reviewing content, with a person approving. At run time a child should
meet reviewed content, a learning engine that explains its choices, and voice that
starts at once. See
[ARCHITECTURE.md](ARCHITECTURE.md#decision-5-narrow-the-ai-teacher).

### No rewrite, and no enterprise features yet

None of the limits found comes from the choice of framework or database. A move to
another framework or to PostgreSQL would spend months and change nothing a child sees.
Single sign-on, LTI and store apps each cost weeks and bring no child back; build them
when a paying school asks. What was turned down, and why, is in
[TECHNOLOGY_RESEARCH.md](TECHNOLOGY_RESEARCH.md#7-do-not-adopt).

---

## 3. Where the product stands

| Area | Today | The gap | First step |
|---|---|---|---|
| **Security** | Verified sign-in, signed cookies, an audit log, scoped routes | Three gaps to fix first; tokens in `localStorage`; no security headers on pages | SEC-001 to SEC-004 |
| **AI Teacher** | 4,308 packs, search, a small model, server voice | Unreviewed content, no safety layer, English only | AIX-001 |
| **Speed** | Careful app code: pages preloaded, a lite mode, tracking in a worker | Delivery: HTTP/1.1, no CDN, 323 KB of script and 94 KB of translations before the first screen | SPD-001, SPD-003 |
| **Offline** | Camera-game history kept on the device | No service worker; lesson answers lost on a dropped connection | SPD-006, SPD-007 |
| **The game** | Worlds, a "what next", growth badges, friends and teams | Five kinds of level; a dead-end round; two homes; nothing the child owns | LOOP-001 to LOOP-004 |
| **Content** | 1,970 audited questions, 96 skills | Thin per level; science stops at level 4–5; no multiplication | CNT-001, CNT-002 |
| **Camera games** | About 70 games on 12 engines, declared as data | They do not feed learning; prompts are English only; they ignore Comfort settings | AIX-005 |
| **Speaking** | Works where the browser has a recogniser | Not in Safari or Firefox; in Chrome the audio goes to Google | AIX-003, and say so in the policy now |
| **Grown-ups' side** | Parent, teacher, school and platform dashboards | Two of each console; billing untested | UX-002, BIZ-001 |
| **Operations** | 423 passing server tests, CI | Deploys by hand with downtime; no backups in the repository; no error tracking | OPS-001 to OPS-003 |
| **Trust** | A privacy policy; data export and erasure | No impact assessment, data agreement or evidence page; erasure incomplete | CMP-001 to CMP-003 |
| **Measurement** | Cookieless page counts | Nothing on whether children return or learn | OPS-008 |

The full findings are in [SECURITY_AND_PERFORMANCE.md](SECURITY_AND_PERFORMANCE.md) and
[ARCHITECTURE.md](ARCHITECTURE.md#2-where-the-architecture-holds-the-product-back).

---

## 4. What to do this week

In this order. The first four together are about two days of work.

1. **Close the three fix-first gaps**, starting with the two stopgaps that take an hour
   (SEC-001, SEC-003).
2. **Decide whether this repository stays public.** It is public today and
   `server/package.json` declares an ISC licence, which reads as permission to reuse
   the server code (BIZ-004).
3. **Delivery settings** (SPD-001): HTTP/2, Brotli, cache headers, delete about 11 MB
   of unused files.
4. **Backups** (OPS-001): confirm they are on, and record one restore.
5. **Make the tests trustworthy** (QA-001), then take the package updates that break
   nothing (OPS-005).
6. **Start measuring return** (OPS-008). It needs four weeks of data before any change
   to the game can be judged.
7. **Book the calendar work:** signatures for ownership, a legal review of the trust
   documents, an animator for the companion, and a partner for a small study.

Then follow [ROADMAP.md](ROADMAP.md).

---

## 5. The documents

| Document | What it answers |
|---|---|
| **README.md** (this page) | What matters, and what to do first |
| [COMPETITIVE_ANALYSIS.md](COMPETITIVE_ANALYSIS.md) | Who else is out there, where Learnigo can win, what makes children return, and where the legal line is |
| [FEATURE_IDEAS.md](FEATURE_IDEAS.md) | The return loop, the feature catalogue from essential to moonshot, and the scores behind the choices |
| [ARCHITECTURE.md](ARCHITECTURE.md) | What exists, where it holds the product back, the target, and 15 decisions with what was turned down |
| [TECHNOLOGY_RESEARCH.md](TECHNOLOGY_RESEARCH.md) | Every recommended technology with its maturity, licence and cost; a comparison matrix; what not to adopt |
| [SECURITY_AND_PERFORMANCE.md](SECURITY_AND_PERFORMANCE.md) | Findings, measured numbers, budgets, the scale plan and the risk register |
| [TODO.md](TODO.md) | 84 items in six priorities, each with what to do, why, with what, and how to know it is done |
| [ROADMAP.md](ROADMAP.md) | Seven phases, two parallel tracks, what depends on what, and what to stop doing |

**Where each requested deliverable is:**

| Deliverable | Where |
|---|---|
| 1. Executive summary | This page, section 1 |
| 2. Gap analysis | This page, section 3; ARCHITECTURE.md section 2 |
| 3. Technology catalogue | TECHNOLOGY_RESEARCH.md sections 2–5 |
| 4. Competitive intelligence | COMPETITIVE_ANALYSIS.md |
| 5. Feature catalogue | FEATURE_IDEAS.md section 3 |
| 6. Architecture and diagrams | ARCHITECTURE.md sections 1, 3 and 4 |
| 7. Technology comparison matrix | TECHNOLOGY_RESEARCH.md section 6 |
| 8. Prioritised backlog | TODO.md; scores in FEATURE_IDEAS.md section 6 |
| 9. Roadmap | ROADMAP.md |
| 10. Security, performance, scale | SECURITY_AND_PERFORMANCE.md sections 3–5 |
| 11. Risk register | SECURITY_AND_PERFORMANCE.md section 7 |
| 12. Immediate next steps | This page, section 4 |

**How this fits the two backlogs that already exist.** [docs/todo/](../todo/README.md)
plans the grown-ups' side and
[docs/learning/GAME-ROADMAP.md](../learning/GAME-ROADMAP.md) plans the game. Both stay.
TODO.md here covers what cuts across them and says which of their items each of its
own items closes.

---

## 6. How this was researched, and its limits

**What was done on 1 December 2026:**

- The server, the client and the AI Teacher were each read through, with findings tied
  to files.
- The server tests were run: 423 of 423 passed on a clean run. An earlier run on a busy
  machine had failures in one file, so the suite is sensitive to load.
- `npm audit` and `npm outdated` were run on both packages.
- The production build was measured, file by file.
- The live site's response headers, protocol, caching and timing were checked,
  read-only.
- A local demo copy with made-up data was opened as a learner at phone and desktop
  sizes, and the screens were looked at.
- Competitors, technology and regulation were researched on the web. The proposed EU
  Kids Act was checked against the European Commission's own pages.

**Limits to keep in mind:**

- The web-search allowance ran out part-way. Later checks were direct reads of primary
  pages. Each document marks what could not be confirmed.
- Prices and release dates were correct on the day and will drift.
- No real low-end device was used; frame rates and battery use are not measured.
- The live server's configuration file, the database's backup settings and which
  optional services are switched on in production were not seen.
- Nothing here is legal advice. The regulatory notes are a guide to which questions to
  ask a lawyer.
- The scores in FEATURE_IDEAS.md are judgements, written down so they can be argued
  with.
- No real usage data was available. Every claim about what children will do is a
  hypothesis until OPS-008 has measured it.

**Keeping it alive.** Tick items in TODO.md in the pull request that ships them. Review
this page each quarter, and update the dates in ROADMAP.md when a phase leaves its exit
conditions behind.
