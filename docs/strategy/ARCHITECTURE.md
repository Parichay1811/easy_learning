# Architecture: today and where to take it

Written on 1 December 2026 from a read of the code, a build, a test run and a check of
the live site. Part of the strategy set in this folder: start with
[README.md](README.md).

This document does not replace [docs/design-guide.md](../design-guide.md), which is the
day-to-day guide for changing the code. It records what the architecture is, where it
holds the product back, and the decisions that would fix that. **No architecture was
changed while writing it.**

## Contents

1. [What exists today](#1-what-exists-today)
2. [Where the architecture holds the product back](#2-where-the-architecture-holds-the-product-back)
3. [Where to take it](#3-where-to-take-it)
4. [Decisions](#4-decisions)
5. [Area by area](#5-area-by-area)
6. [Order of change](#6-order-of-change)

---

## 1. What exists today

```mermaid
flowchart TB
  subgraph Device["Browser"]
    SPA["React app: one page application, 57 routes"]
    AIP["AI Teacher page: plain modules in an iframe"]
    VW["Vision worker: body and hand tracking"]
    LS[("localStorage: six sign-in tokens, settings, camera-game history")]
  end
  NG["Nginx on one server: HTTP/1.1, gzip"]
  API["Express API: one PM2 process"]
  AIW["AI worker, a child process: voice, search, a small language model"]
  D1[("Atlas cluster: learning data and question bank")]
  D2[("Atlas cluster: organisations and staff")]
  D3[("Atlas cluster: platform")]
  FB["Firebase: Google sign-in"]
  CL["Cloudinary: logos"]
  DISK[("Server disk: uploads, voice cache, question log")]
  SPA --> NG
  AIP --> NG
  NG -->|"/api"| API
  API --> AIW
  API --> D1
  API --> D2
  API --> D3
  SPA --> FB
  API --> CL
  API --> DISK
  AIW --> DISK
```

| Part | Size and shape (measured) |
|---|---|
| Client | React 19, Vite 8, plain JavaScript. 608 source files, about 109,000 lines. 57 routes in one flat table; 46 pages load on demand. Two Redux reducers; the rest is component state and small stores |
| Camera games | About 70 games declared as data over 12 engines (`client/src/ar/`, about 28,800 lines). Tracking runs in a worker. Results are kept on the device first |
| Server | Express 4, Mongoose 8, CommonJS. 42 route files, 68 controllers, 94 models, 64 services, about 48,500 lines without the AI worker |
| Learning engine | `server/services/learning/` (23 files): mastery as a moving average, review in six fixed steps, a level policy, a two-question probe, misconceptions, a decision log |
| AI Teacher | A separate Node process. 4,308 topic packs (3 reviewed), a search index of about 90,000 phrasings, a 0.8-billion-parameter model, server-side voice. On the production server it runs in its small profile: no language model and no voice input |
| Content | 1,970 questions across 12 files, 96 skills, levels 0–8. Maths and science are translated into 13 languages; the English subject is not |
| Data | Three MongoDB databases on three clusters, joined in application code by email strings |
| Tests | 423 server tests (all pass on a clean run), 17 AI test files, 27 client test files that CI never runs. No browser tests |
| Delivery | One server. Deploys are by hand over SSH with downtime |

**What is unusually good for a product this size:** verified sign-in, a hash-chained
audit log, a rule engine that explains its own decisions, camera games as data, a
comfort system applied globally, pages preloaded on hover and touch, a lite mode for
weak devices, and written design rules with tests behind them.

---

## 2. Where the architecture holds the product back

| # | Limit | Effect on a child or a customer | Fix |
|---|---|---|---|
| 1 | Delivery: old protocol, no CDN, nothing cached for offline | Slow first visit; a blank page with no network | Decisions 2 and 4 |
| 2 | Answers are sent once and forgotten if the network drops | Progress vanishes silently | Decision 3 |
| 3 | 11 API helpers with three error styles and no cache | Spinners on every page change; an expired sign-in shows "Is the server running?" | Decision 3 |
| 4 | Learner data is keyed by an email string, across three databases | The fix-first security items; every join is hand-written; a child with no email needs a workaround | Decision 9 |
| 5 | Five kinds of "level" and three reward systems | The game does not add up for the child | Decision 8, and LOOP-001 |
| 6 | Camera games and AI Teacher quizzes do not feed the learning engine | A third of the product earns the child nothing | Decision 8 |
| 7 | The AI Teacher is broad, unreviewed and unguarded | Safety and trust risk | Decision 5 |
| 8 | Voice is made on request by one process | The first child to hear a sentence waits | Decision 6 |
| 9 | The companion is pre-made video | It cannot grow, wear what the child unlocks, or speak | Decision 7 |
| 10 | State lives in the memory of one process | A second process cannot be added safely | Decision 12 |
| 11 | Hand deploys, no backups in the repository, no error tracking | A bad release or a lost database has no way back | Decision 13 |
| 12 | Two admin consoles, two super-admin consoles, two interface kits | Double the upkeep; one console is untranslated | UX-002 |
| 13 | The organisation record is written to two databases with no transaction | The two copies can drift | Decision 10 |
| 14 | 1,970 questions, about 18 per level in each module | A child sees repeats within days | CNT-001 |

Number 14 is content, not architecture, but it limits the product more than most of
the rows above it. It is in this table so it is not missed.

---

## 3. Where to take it

The target is the same stack, made fast, safe and connected. It can be reached in
steps, and each step ships by itself.

```mermaid
flowchart TB
  subgraph Device["Child's or adult's device"]
    APP["App shell: small and cached"]
    SW["Service worker: shell, translations, voice files, tracking models"]
    OUT[("Outbox: answers, rounds, camera sessions")]
    QC["One API client with a cache"]
    W1["Vision worker"]
    W2["Speech worker (later)"]
  end
  CDN["CDN: static files only"]
  NG["Nginx: HTTP/2, HTTP/3, Brotli"]
  subgraph Server["API: stateless, two or more processes"]
    GATE["Sign-in, permissions, validation, rate limits"]
    MOD["Modules: identity, learning, content, together, messages, organisations, billing"]
    EVI["Evidence: one way in for every activity"]
    LIVE["Live updates: Server-Sent Events"]
    JOBS["One scheduler and an outbox relay"]
  end
  AIW["AI worker: reviewed lessons, safety checks, voice for new text only"]
  DB[("MongoDB Atlas, EU region")]
  OBJ[("Object storage: uploads, voice files, backups")]
  OBS["Error tracker, logs, outside uptime check"]
  APP --> CDN
  APP --> QC
  OUT --> QC
  QC --> NG
  NG --> GATE
  GATE --> MOD
  MOD --> EVI
  EVI --> DB
  MOD --> DB
  JOBS --> DB
  LIVE --> APP
  MOD --> AIW
  AIW --> OBJ
  MOD --> OBJ
  MOD --> OBS
```

**How one answer travels** in the target design:

```mermaid
sequenceDiagram
  participant C as Child
  participant A as App
  participant O as Outbox
  participant S as API
  participant E as Learning engine
  C->>A: taps an answer
  A->>C: marks it at once, on the device
  A->>O: saves the answer with a unique key
  O->>S: sends it when online, as one request
  S->>E: records the evidence and updates mastery
  S-->>O: confirms, and ignores the same key if it arrives twice
  O-->>A: removes the saved copy
  Note over A,S: With no network the round carries on and the outbox sends later
```

**How every activity counts** in the target design:

```mermaid
flowchart LR
  R["Lesson round"] --> EV
  G["Camera game"] --> EV
  Q["AI Teacher quiz"] --> EV
  T["Teacher's test"] --> EV
  SH["A Short's 'now you try'"] --> EV
  EV["Evidence event: learner, skill, item, outcome, help used, weight, source"] --> ENG["Learning engine"]
  ENG --> M["Mastery, reviews, level"]
  ENG --> P["Player: level, unlocks, collections"]
  ENG --> RO["Daily rollups for the dashboards"]
```

---

## 4. Decisions

Each decision has the reason and the alternative that was turned down. The technology
behind each is compared in [TECHNOLOGY_RESEARCH.md](TECHNOLOGY_RESEARCH.md).

### Decision 1: Keep the stack

**Decide:** stay on a React single-page application, Express and MongoDB.

**Why:** none of the limits in section 2 comes from the choice of framework or
database. A rewrite would spend months and change nothing a child sees.

**Turned down:** Next.js or another framework; PostgreSQL; splitting into services.

### Decision 2: Fix delivery before code

**Decide:** HTTP/2 (then HTTP/3), files compressed with Brotli at build time, correct
cache headers, and a CDN on a separate cookieless hostname for static files. The API
stays on the origin server in the EU.

**Why:** these are settings, they take hours, and every visitor gains. Keeping the API
off the CDN means children's data never passes through it.

**Cost:** half a day, then a day for the CDN.

**Turned down:** putting the whole site, including the API, behind a US-owned proxy.
It would work, but it adds a processor of children's data for little gain.

### Decision 3: One API client with a cache, and an outbox

**Decide:** replace the 11 hand-written helpers with one client that handles sign-in
expiry, retries and errors in one way, on top of a query cache. Writes that must not be
lost (answers, round results, camera sessions) go through a local outbox with a unique
key each; the server ignores a key it has already seen.

**Why:** it removes the silent loss of progress, most spinners, and a whole class of
inconsistent error screens. The server already tolerates late answers
(`roundId` and `position` are sent with each one).

**Cost:** one to two weeks for the client, a week for the outbox. Migrate one area at
a time, starting with the learner's round.

**Turned down:** a sync engine. They need PostgreSQL, a service to run, or a paid tier,
and the need is a queue, not live replication.

### Decision 4: An installable web app, not native apps

**Decide:** add a manifest and a service worker. Cache the shell, translations, voice
files and tracking models. School Chromebooks can have it installed by the school's
administrator.

**Why:** one codebase, no store review, and Chromebooks are the main school device.

**Turned down for now:** store apps. Apple's and Google's rules for children's apps
say an app must be more than a wrapped website, and both restrict analytics. Wrap it
only when a buyer needs a store listing (ENT-007).

### Decision 5: Narrow the AI Teacher

**Decide:**

1. Serve **reviewed** packs only by default. Unreviewed packs go behind a review queue.
2. Drop topic areas that have nothing to do with the product (faith, philosophy, law)
   from what children can reach.
3. Tie the teacher to the child's learning: "explain this question", "show me why",
   "test me on what I just learned".
4. Add a safety layer on what the child sends and what comes back, with a fixed,
   kind reply and a signpost to a grown-up when a child discloses harm.
5. Give grown-ups the switch, off by default for under-13s, and never start it
   automatically.
6. Require a staff sign-in on its operator endpoints, rate-limit it, and keep its
   question log for a fixed short period.
7. Only allow videos from a list of approved channels, or remove videos.

**Why:** it is the riskiest part of the product (see
[SECURITY_AND_PERFORMANCE.md](SECURITY_AND_PERFORMANCE.md#33-the-ai-teacher)), and as
an open-ended tutor it is behind free products from much larger companies. As a helper
tied to the child's own lessons it is something those products cannot be. The proposed
EU Kids Act and England's product-safety standards for generative AI both point the
same way: no implied personhood, no automatic start, a grown-up's control.

**Cost:** one to two weeks. Most of it is switching things off.

**Turned down:** growing it into an open tutor on a larger model.

### Decision 6: Voice as files, made ahead of time

**Decide:** every line that is known in advance (questions, hints, feedback, guide
lines, lesson steps) is turned into an audio file at build or migration time, named by
a hash of the text, voice and model version, and served like any other static file.
The speech process only speaks text that is new, such as a child's name.

**Why:** voice starts at once, works offline once cached, and the single speech
process stops being a bottleneck. The same build step can produce word timings for
read-along (AIX-002).

**Cost:** about a week. Storage is modest: about 20,000 short clips.

**Turned down:** a faster speech server. It treats the symptom.

### Decision 7: The companion becomes a rigged character

**Decide:** rebuild the puppy as one rigged character (Rive), driven by app state:
moods, mouth movement with the voice, items the child has unlocked, and growth.

**Why:** the retention plan depends on a companion that is the child's own
([FEATURE_IDEAS.md](FEATURE_IDEAS.md#2-the-return-loop)). Video clips cannot do that:
each variation would be a new set of videos.

**Cost:** an animator for about a week, and a week of code. Keep the video companion
until the new one is ready.

**Turned down:** more generated video; a full game engine.

**Revised, 2 December 2026.** The owner chose to build the puppy's growth and story
with pictures and clips generated on Replicate, extending the pipeline that already
makes today's companion (`tools/companion/`). That works because growth stages and
chapters are fixed content: about 12 clips per stage and three pictures and a clip per
chapter, generated once and reviewed (PUP-002 to PUP-004). What video still cannot do
is show every item a child picks on every move, so worn items are overlays on stills in
"my world" and the reward moment. The Rive rig stays the option if smooth moods and
worn items in motion become important. Nothing is generated while a child uses the app,
and nothing about a child is sent to Replicate.

### Decision 8: One evidence contract for every activity

**Decide:** every activity that can show learning sends the same event:
`learner, skill, item, outcome, help used, weight, source`. Lesson rounds send full
weight; camera games and AI Teacher quizzes send a lower weight. The engine is the only
writer of mastery, level and unlocks. A new kind of activity plugs in by sending
events; nothing else changes.

**Why:** this is the piece that joins the product into one game (G-101, G-401, G-403).
It is also the extension point: the camera-game registry
(`client/src/ar/engines/registry.js`) and the question-widget registry
(`client/src/components/QuestionWidgets/widgetRegistry.js`) are already plug-in
systems on the client. The evidence contract is the matching plug-in point on the
server.

**Cost:** one to two weeks, mostly mapping camera games to skills.

**Turned down:** a general plug-in framework for third parties. Nobody is asking for
one.

### Decision 9: One identity per person, with a learner id

**Decide:** in stages: (a) give every learner a stable id and write it alongside the
email on new records; (b) move reads to the id; (c) one account per person with
several memberships (FND-010). Before that, move tokens out of `localStorage` into
`httpOnly` cookies with real sign-out (SEC-007).

**Why:** the email key is behind the fix-first security items, makes a change of email
dangerous, and does not fit children who have no email.

**Cost:** large; plan it as its own project after the fix-first items. Consider Better
Auth at stage (c), not before.

**Turned down:** swapping the sign-in library now. Five sign-in flows work today.

### Decision 10: One source of truth for organisations; three databases for now

**Decide:** make the organisations database the only place an organisation is written,
and have the platform console read from it (FND-016). Leave the three databases in
place.

**Why:** the duplicated record is the real hazard. Merging databases is risky and buys
little today.

### Decision 11: Server-Sent Events for live updates

**Decide:** replace polling (every 8 to 60 seconds, from every open tab) with one
event stream per signed-in tab. The stream says "something changed"; the page fetches
it through the cache from Decision 3.

**Why:** less load, instant badges and team bars, no new server. Needs HTTP/2 and
cookie sign-in first.

**Turned down:** WebSockets, until a live classroom quiz (G-514) needs two-way traffic.

### Decision 12: One scheduler, and state that survives a restart

**Decide:** one scheduler that takes a lease in the database; rate limits, the
sign-out list and lockouts kept in MongoDB; uploads in object storage; email retried
from the existing outbox.

**Why:** it makes a second process safe, which is the precondition for deploys with no
downtime and for any growth.

**Turned down:** Redis and a job-queue product. Nothing needs them yet.

### Decision 13: Releases built in CI

**Decide:** CI builds the client and packages the server. A release is copied to a
new folder on the server, a link is switched, and the processes reload one at a time.
Rollback is switching the link back. A staging copy runs on the same server with its
own database. Move to containers when a second server is added.

**Why:** no downtime, no compilers on the production server, and a way back.

### Decision 14: Types and schemas at the seams

**Decide:** no TypeScript rewrite. Write schemas once for everything that crosses
between client and server (API requests, the evidence event, the question format), and
turn on type checking of JavaScript, with JSDoc, for those files and for new modules.

**Why:** most bugs of this kind happen at the seams. The answer checker already exists
twice, once on each side, held together by a parity test.

### Decision 15: First-party measurement only

**Decide:** measure return, learning and speed from Learnigo's own data and its own
endpoint. No third-party analytics, session replay or advertising tools on any page a
child uses.

**Why:** it matches the decision already taken in November 2026, regulators' guidance,
and store rules for children's apps. The daily rollups (`LearnerDay`) already hold what
is needed.

---

## 5. Area by area

| Area | Today | Target | Backlog |
|---|---|---|---|
| **Client structure** | Flat route table; navbar and background chosen from hard-coded path lists | Layout routes per area (learner, grown-up, public) | UX-002 |
| **Client data** | Raw `fetch` in 46 files | One client, one cache, an outbox | SPD-005, SPD-006 |
| **Client weight** | About 323 KB (gzip) of script and 94 KB of translations before the first screen | 150 KB and 25 KB | SPD-003, SPD-004 |
| **Server structure** | Controllers by role; 12 copy-pasted content route files | Modules by subject area; content routes from the one registry | DATA-003 |
| **AI and agents** | An open teacher at run time; machine-written packs | A narrow teacher at run time; agents used offline to draft and check content, with a human review queue | AIX-001, CNT-002 |
| **Data storage** | Three clusters, email keys, 482 reads against 81 limits, missing indexes | Learner ids, one source for organisations, indexes, paging, numbered migrations | DATA-001–003 |
| **Events** | Four database writes inside each answer request | One write for the answer and one event; rollups made by a job | DATA-003 |
| **Live updates** | Polling | Server-Sent Events | UX-007 |
| **Search** | A built command palette that is not mounted; regex search on lists | The palette in every grown-up dashboard; Atlas Search or Meilisearch only if the question bank outgrows regex | UX-006 |
| **Caching** | `no-store` on every API reply; an in-process cache | Client cache; cached static files and voice; short caching on public read-only replies | SPD-001, SPD-005, SPD-009 |
| **Extension points** | Game engines and question widgets are registries | Add the evidence contract | Decision 8 |
| **Public API** | `/api/v1/learners` and `/api/v1/daily-summaries` behind API keys; no documentation | Documented from the schemas; webhooks from the outbox | ENT-004 |
| **Observability** | `console` lines and an in-memory buffer | JSON logs, an error tracker, a health endpoint, an outside uptime check, real-user speed measures | OPS-002, SPD-008 |
| **Security** | See [SECURITY_AND_PERFORMANCE.md](SECURITY_AND_PERFORMANCE.md) | Cookies with sign-out, a strict content policy, schemas on every write, one permission function | SEC-001–007 |
| **Testing** | Server tests only | Client unit tests in CI, journeys per role in a browser, accessibility checks, a size budget | QA-001–003 |
| **Deployment** | By hand, with downtime | Built in CI, no downtime, rollback, staging | OPS-003 |
| **Accessibility** | Strong settings, uneven dialogs and focus handling, no automated checks | WCAG 2.2 AA with checks in CI; comfort settings shared with the camera games | UX-003 |
| **Cost** | One server | One server, a CDN, object storage; a second server for the AI worker at about 10,000 monthly learners | [Scale](SECURITY_AND_PERFORMANCE.md#5-scale) |

---

## 6. Order of change

The order that avoids rework. The full plan is in [ROADMAP.md](ROADMAP.md).

```mermaid
flowchart LR
  A["Fix-first security, backups, health"] --> B["Delivery settings and CDN"]
  B --> C["Smaller first load"]
  C --> D["One API client and cache"]
  D --> E["Outbox: never lose an answer"]
  E --> F["Installable, offline shell"]
  A --> G["One progression model and the evidence contract"]
  G --> H["Reward moment, today's adventure"]
  H --> I["Companion and world that grow"]
  G --> J["Camera games and quizzes count"]
  A --> K["Tokens in cookies, sign-out"]
  K --> L["Live updates"]
  K --> M["Learner ids, one identity"]
  D --> L
```

Three things must not be reordered:

1. **Security and backups before growth.** More users on today's gaps means more harm.
2. **The API client before the outbox and live updates.** Both build on it.
3. **The progression model before any new reward.** Rewards built on five kinds of
   level would have to be rebuilt.
