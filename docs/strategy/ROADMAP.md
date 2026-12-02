# Roadmap

Written on 1 December 2026. Part of the strategy set in this folder: start with
[README.md](README.md). Every id here is defined in [TODO.md](TODO.md).

## Contents

1. [The plan in one picture](#1-the-plan-in-one-picture)
2. [How long this really takes](#2-how-long-this-really-takes)
3. [Two tracks that can run side by side](#3-two-tracks-that-can-run-side-by-side)
4. [The phases](#4-the-phases)
5. [What depends on what](#5-what-depends-on-what)
6. [What to stop doing](#6-what-to-stop-doing)
7. [Dates outside our control](#7-dates-outside-our-control)

---

## 1. The plan in one picture

```mermaid
gantt
  title Learnigo phases, assuming two people
  dateFormat YYYY-MM-DD
  axisFormat %b %Y
  section Foundation
  Phase 1 Safe and solid            :p1, 2026-12-02, 2027-02-15
  section The product
  Phase 2 Fast, and a complete loop :p2, 2027-01-18, 2027-05-15
  Phase 3 Premium experience        :p3, 2027-05-01, 2027-08-15
  section Intelligence and edge
  Phase 4 Smarter                   :p4, 2027-07-15, 2027-10-31
  Phase 5 Differentiation           :p5, 2027-09-01, 2028-01-31
  section Scale
  Phase 6 Enterprise, on demand     :p6, 2027-11-01, 2028-04-30
  Phase 7 Experiments               :p7, 2027-06-01, 2028-04-30
  section Evidence
  Study planned, run and published  :ev, 2027-02-01, 2027-12-15
```

| Phase | Goal in one line | Leaves the phase when |
|---|---|---|
| 1. Safe and solid | Nothing known can leak, break silently or be lost | The fix-first items are closed; a restore drill is recorded; return is being measured |
| 2. Fast, and a complete loop | A child opens it at once, plays a shaped visit, and has a reason for tomorrow | Budgets met on the reference Chromebook; adventures finished ≥ 70%; no repeats within 14 days |
| 3. Premium experience | It looks and feels like one polished product, for every child | One design system; accessibility checks green; the companion is the child's own |
| 4. Smarter | The engine and the tools learn from data and save adults' time | A written comparison picks the scheduling method; speaking works in every browser or has a clear fallback |
| 5. Differentiation | Things no competitor has | Projector mode used by real classes; answer-by-moving live; a study result published |
| 6. Enterprise, on demand | A larger school can say yes | Whatever the first such customer needs, and no more |
| 7. Experiments | Find the next big thing cheaply | Each experiment has either graduated or been stopped |

---

## 2. How long this really takes

The backlog has 89 items. Adding up the effort estimates:

| Priority | Items | Work, for one developer with a coding agent |
|---|---|---|
| P0 | 14 | about 10–14 weeks |
| P1 | 23 | about 34–40 weeks |
| P2 | 26 | about 40–52 weeks |
| P3 | 11 | about 20–25 weeks |
| P4 and P5 | 15 | only when asked for, or as experiments |

So P0 and P1 together are roughly eleven months for one person, or six months for
two working on the two tracks in section 3. The dates above assume two. With one
person, double them, and protect Phase 1 and the first half of Phase 2 above all else.

Some work is not engineering and runs on the calendar: signatures (BIZ-004), legal
review (CMP-002), an animator (LOOP-004), a person to review every generated picture
and clip of the puppy's story (PUP-002 to 004), reviewers for translations (CNT-005),
and a study (CMP-003). Start each early, because none can be hurried at the end.

---

## 3. Two tracks that can run side by side

The two tracks touch different files, so two people (or one person and an agent in a
separate worktree) rarely collide.

| | Track A: the platform | Track B: the game |
|---|---|---|
| **Files** | `server/` middleware, auth, jobs; Nginx; CI; `client/src/api/`; the build | `server/services/learning/`; `client/src/pages/` for learners; `client/src/components/`; content |
| **Phase 1** | SEC-001, 002, 003, 004 · OPS-001, 002, 005 · SPD-001 · QA-001 · CMP-001 | AIX-001 · OPS-008 · CMP-002 (drafting) · BIZ-004 |
| **Phase 2** | SPD-002 to 009 · OPS-003 · SEC-005, 006 · BIZ-001 | LOOP-001, 002, 003, 005, 006 · PUP-001, 002 · CNT-001, 002 · UX-001 |
| **Phase 3** | SEC-007 · OPS-004 · DATA-003 · UX-007 · QA-002 · SPD-010, 011 | LOOP-004 · PUP-003, 004, 005 · UX-002 to 006 · AIX-002 · CNT-005 |
| **Shared files, edit with care** | `client/src/App.jsx`, `server/server.js`, the navbar | the same |

---

## 4. The phases

### Phase 1: Safe and solid

*Foundation and architectural improvements. December 2026 to mid-February 2027.*

**The first week, in this order:**

1. Switch password sign-up off, and block the AI Teacher's operator paths at Nginx
   (the stopgaps in SEC-001 and SEC-003). An hour.
2. Decide whether the repository stays public (BIZ-004).
3. SPD-001: delivery settings. Half a day, and every visitor feels it.
4. OPS-001: turn on backups and record one restore.
5. QA-001: tests you can trust, so the rest can be changed safely.
6. OPS-005, step 1: the package updates that break nothing.

**Then:**

| Order | Items | Why here |
|---|---|---|
| 1 | SEC-001, SEC-003 in full; SEC-002 | A child's data must not be reachable by the wrong person |
| 2 | AIX-001 | The AI Teacher is the riskiest surface |
| 3 | OPS-002, then OPS-005 (Node 24, Express 5) | See problems; stand on supported software |
| 4 | SEC-004 in report-only mode | It needs two quiet weeks before enforcing |
| 5 | CMP-001, then CMP-002 | Erasure first, so the documents can describe it truthfully |
| 6 | OPS-008 | Start the baseline now; it needs four weeks of data before Phase 2 can be judged |

**Leaves the phase when:**

- An outside check of the three fix-first items passes.
- A restore drill is recorded with its time.
- `npm audit` shows nothing high or critical outside the allow-list.
- The safety test set for the AI Teacher passes in CI.
- The console shows return on day 1, 7 and 30.

### Phase 2: Fast, and a complete loop

*Feature completeness. Mid-January to mid-May 2027.*

| Order | Track A | Track B |
|---|---|---|
| 1 | SPD-008 (budgets first, so every later gain is kept) · SPD-004 · SPD-003 | LOOP-001 (the spine everything else needs) · UX-001 · PUP-002 tooling (it needs nothing) |
| 2 | SPD-002 · OPS-003 | LOOP-002 · CNT-002 · PUP-001 (the story bible and growth rules) |
| 3 | SPD-005 (learner area) | LOOP-003 · CNT-001 |
| 4 | SPD-006 · SPD-009 | LOOP-006 |
| 5 | SPD-007 · SEC-005 · SEC-006 | LOOP-005 |
| 6 | BIZ-001 | CMP-003: plan the study and find the partner |

**Leaves the phase when:**

- On the reference Chromebook: first load ≤ 150 KB of script, Largest Contentful Paint
  ≤ 2.5 s, tap response ≤ 200 ms.
- Home opens with the network off after one visit; ten answers given offline arrive
  exactly once.
- A learner lands on one home, plays a three-stop adventure, and is told it is a good
  place to stop.
- Repeat rate under 5%.
- Return on day 7 is above the Phase 1 baseline, with no guardrail measure worse.

### Phase 3: Premium experience

*Mid-May to mid-August 2027.*

| Order | Items | Note |
|---|---|---|
| 1 | QA-002 | Screenshot tests first: the design-system work is safe only behind them |
| 2 | UX-002 | Tokens, one kit, retire the two legacy consoles |
| 3 | LOOP-004 · PUP-003 | The puppy grows on screen; worn items are overlays. Book the animator only if the Rive option is kept |
| 4 | UX-003 · CNT-005 | Accessibility and translation quality |
| 5 | AIX-002 | Read-along, on the voice files from SPD-009 |
| 6 | SEC-007, then UX-007 | Cookies first; live updates need them |
| 7 | UX-005 · UX-006 · UX-004 (one world) · PUP-004 (that world's 12 chapters) | Motion, shortcuts, the first explorable map and its story |
| 8 | PUP-005 | Friendly puppy contests, on Together |
| Alongside | OPS-004 · DATA-003 · OPS-006 · OPS-007 · SPD-010 · SPD-011 | |

**Leaves the phase when:**

- No hard-coded colour outside the token files; both legacy consoles are gone.
- No serious accessibility finding on the 15 key screens.
- 60% of new learners customise their companion in week one, and 70% see it grow
  within three visits.
- One world's story chapters are live in all 14 languages.
- No sign-in token in `localStorage`.

### Phase 4: Smarter

*Advanced intelligence and automation. Mid-July to October 2027.*

| Order | Items | Note |
|---|---|---|
| 1 | AIX-005 | Camera games feed the engine: the base for Phase 5 |
| 2 | AIX-006 | In shadow mode first; it needs the data gathered since Phase 1 |
| 3 | AIX-008 · AIX-007 | Use what the engine already knows |
| 4 | AIX-003 | Starts with a spike on the reference devices |
| 5 | DATA-002 · QA-003 | |
| 6 | AIX-004 | Stories, through the review pipeline |

**Leaves the phase when:** a written comparison on real data has chosen the scheduling
method; a camera game moves a skill; speaking either works on the device in every
browser, or the fallback is plainly declared.

### Phase 5: Differentiation

*September 2027 to January 2028.*

| Order | Items | Note |
|---|---|---|
| 1 | MOV-001 | The way into classrooms; it also feeds the study |
| 2 | MOV-002 · MOV-003 | The feature nobody else has |
| 3 | LOOP-007 · LOOP-008 | The companion gets a purpose; families join the game |
| 4 | CNT-004 · BIZ-002 · BIZ-003 | Small, and they open channels |
| 5 | CNT-003 | Ages 9–14 |
| Throughout | CMP-003 | Run the study; publish the result |

**Leaves the phase when:** real classes use projector mode each week; a round can be
played by reaching; a study result is published, whatever it says.

### Phase 6: Enterprise, on demand

*From November 2027, and only when a customer needs it.*

DATA-001 comes first, because single sign-on and roster sync (ENT-001) build on it.
After that, build what the first larger school asks for, in the order they ask: ENT-003,
ENT-001, ENT-002, ENT-004, ENT-006, ENT-005, ENT-007.

**Rule:** no enterprise item starts without a named customer who has said they need it.

### Phase 7: Experiments

*From mid-2027, one at a time, each limited to two weeks before a decision.*

| Order | Experiment | Can start once |
|---|---|---|
| 1 | MOON-005 Air-writing | AIX-005 is done |
| 2 | MOON-001 Reading coach on the device | AIX-003's spike says the model runs |
| 3 | MOON-003 Move together | AIX-005 is done |
| 4 | MOON-002 AI Teacher in the browser | SPD-007 and SPD-009 are done |
| 5 | MOON-007 The child's drawing | LOOP-004 is done |
| 6 | MOON-006 A self-tuning engine | Thousands of active learners, and legal advice |
| 7 | MOON-004 Reading ruler that follows the eyes | Last: the evidence is weakest |

Each has a written reason to stop in [TODO.md](TODO.md). Stopping an experiment is a
result, not a failure.

---

## 5. What depends on what

```mermaid
flowchart TB
  SEC1["SEC-001 Prove the email"] --> SEC2["SEC-002 Family accepts"]
  SEC3["SEC-003 Lock AI operator paths"] --> AIX1["AIX-001 AI Teacher safety"]
  QA1["QA-001 Trustworthy tests"] --> OPS5["OPS-005 Updates, Node 24"]
  OPS2["OPS-002 Health and logs"] --> OPS3["OPS-003 Ship from CI"]
  SPD1["SPD-001 Delivery settings"] --> SPD2["SPD-002 CDN"]
  SPD1 --> SEC4["SEC-004 Headers and policy"]
  SPD8["SPD-008 Budgets"] --> SPD3["SPD-003 Halve first load"]
  SPD5["SPD-005 One API client"] --> SPD6["SPD-006 Never lose an answer"]
  SPD6 --> SPD7["SPD-007 Installable, offline"]
  SPD2 --> SPD9["SPD-009 Voice as files"]
  SPD9 --> AIX2["AIX-002 Read-along"]
  L1["LOOP-001 One progression model"] --> L2["LOOP-002 Reward moment"]
  L2 --> L3["LOOP-003 Today's adventure"]
  L1 --> L4["LOOP-004 Companion and world"]
  L1 --> AIX5["AIX-005 Camera games count"]
  AIX5 --> MOV2["MOV-002 Answer by moving"]
  AIX5 --> MOV1["MOV-001 Projector mode"]
  L4 --> L7["LOOP-007 Teach the puppy"]
  L1 --> P1["PUP-001 Puppy story and growth"]
  P2["PUP-002 Generated, reviewed art"] --> P3["PUP-003 Puppy grows on screen"]
  P1 --> P3
  P3 --> P4["PUP-004 Story chapters"]
  UX4 --> P4
  P3 --> P5["PUP-005 Puppy contests"]
  CNT2["CNT-002 Content pipeline"] --> CNT1["CNT-001 Enough questions"]
  CNT2 --> AIX4["AIX-004 Stories"]
  OPS8["OPS-008 Measure return"] --> L3
  OPS8 --> AIX6["AIX-006 Scheduling"]
  OPS8 --> CMP3["CMP-003 Evidence"]
  SEC4 --> SEC7["SEC-007 Cookies and sign-out"]
  SEC7 --> UX7["UX-007 Live updates"]
  SPD5 --> UX7
  SEC7 --> D1["DATA-001 One identity"]
  SEC2 --> D1
  D1 --> ENT1["ENT-001 Single sign-on"]
  QA2["QA-002 Browser tests"] --> UX2["UX-002 Design system"]
  UX2 --> UX4["UX-004 World maps"]
  AIX1 --> AIX8["AIX-008 Misconception coach"]
  AIX3["AIX-003 Speaking on device"] --> M1["MOON-001 Reading coach"]
```

Every item ships by itself behind a flag or a route, so each can be tested and
released as it is finished. None needs a "big bang".

---

## 6. What to stop doing

Until Phase 2 has left its exit conditions behind:

- **No new subjects, worlds or areas of the product.** There are 57 routes already.
- **No new AI Teacher packs.** 4,305 wait for review.
- **No new camera games.** About 70 exist and none counts towards learning yet.
- **No new dashboards or reports for grown-ups**, beyond the open items that unblock a
  sale.
- **No enterprise features** without a named customer.

Most of what holds the product back is unfinished connection between things that
exist, and little of it is missing features. The grown-ups' roadmap in
[docs/todo/](../todo/README.md) still has 60 open items; take from it only what a
phase above names.

---

## 7. Dates outside our control

| Date | What | What it means here |
|---|---|---|
| 3 December 2026 | Public feedback on the proposed EU Kids Act closes | Read the proposal against the AI Teacher and Shorts (AIX-001) |
| In force now | UK Children's Code; EU AI Act ban on inferring emotions in education; duty to say a chatbot is an AI (since 2 August 2026) | AIX-001 adds the "I am a computer program" line |
| 31 March 2027 | Lemon Squeezy shuts down | Do not choose it for payments |
| 2 December 2027 | EU AI Act duties for "high-risk" education systems apply | Take legal advice by September 2027 on whether an engine that places learners and steers their learning is covered (AIX-006, MOON-006) |
| When adopted | EU Kids Act and Digital Fairness Act | Building only from the "safe" list in [COMPETITIVE_ANALYSIS.md](COMPETITIVE_ANALYSIS.md#84-what-this-means-for-learnigo) means no rework |
