# Security, performance and scale

Checked on 1 December 2026. Part of the strategy set in this folder: start with
[README.md](README.md). Fixes are tracked in [TODO.md](TODO.md) under the ids shown here.

## Contents

1. [Summary](#1-summary)
2. [How this was checked](#2-how-this-was-checked)
3. [Security](#3-security)
4. [Performance](#4-performance)
5. [Scale](#5-scale)
6. [Reliability and operations](#6-reliability-and-operations)
7. [Risk register](#7-risk-register)

---

## 1. Summary

| Area | State | The one thing to do first |
|---|---|---|
| Security | Good foundations with three gaps that need fixing before anything else | SEC-001 to SEC-003 |
| Children's safety in the AI Teacher | No safety layer; almost all content is unreviewed | AIX-001 |
| Speed | The app code is carefully tuned; the **delivery** is not (old protocol, no CDN, no offline, large blocking downloads) | SPD-001, a half-day of server settings |
| Reliability | One process, manual deploys with downtime, no backups in the repository, no error tracking | OPS-001 and OPS-002 |
| Scale | Fine for hundreds of children at once; several things break at the second server process | OPS-004 before growth |

**What is already good and should be kept:**

- Google sign-ins are verified on the server against Google's certificates
  (`server/utils/firebaseToken.js`); the student session cookie is signed and `httpOnly`.
- The super admin has a strong password hash, a required second factor, lockout and
  12-hour sessions (`server/services/staffAuth.js`).
- The audit log is hash-chained and called from 144 places.
- The dangerous seed and delete endpoints on the 12 content modules are owner-only and
  tested (`server/test/integration/security.test.js`).
- In the routes sampled, every admin, teacher and parent lookup is scoped to the caller's
  own organisation or verified child. No classic "change the id in the URL" hole was found.
- The client has no `dangerouslySetInnerHTML`.
- The client already preloads pages on hover and touch, warms up the next pages when
  idle, has a lite mode for weak devices, and runs body tracking in a worker.

---

## 2. How this was checked

| Check | Result |
|---|---|
| Read of the server code (routes, controllers, middleware, models, services) | Findings below, with file paths |
| Read of the client code and the AI Teacher code | Findings below |
| Server test suite, run locally on Node 26 | **423 of 423 passed** on a clean run (61 s). An earlier run on a busy machine had failures in `admin-school.test.js` ("other side closed"): the suite is sensitive to load (QA-001) |
| `npm audit --omit=dev` | Server: 18 advisories (3 critical, 10 high). Client: 9 (1 critical, 5 high). Details in 3.4 |
| The production build in `client/dist` (built 27 November) | Sizes in section 4 |
| The live site, read-only: response headers, protocol, caching, timing | Results in section 4 |
| A local demo copy with made-up data, viewed at phone and desktop sizes | Notes in [FEATURE_IDEAS.md](FEATURE_IDEAS.md) |

**Not checked:** the live Nginx configuration file, the MongoDB Atlas backup settings,
which optional services (email, Stripe) are switched on in production, real frame rates
on a low-end Chromebook, and measured colour contrast. No penetration test was done.

---

## 3. Security

### 3.1 Fix first

Three issues affect the live service today. **This repository is public, so the details
are not written here.** They were given to the owner directly on 1 December 2026. Each
is a small change (hours, not days).

| Id | What must be true afterwards |
|---|---|
| **SEC-001** | A person can only get a learner session for an email address they have proved is theirs. Every sign-in method obeys this, and a test covers each one |
| **SEC-002** | A school or tutor can see a learner's existing data, or change what that learner is shown, only after the learner's family has accepted the link (this completes FND-012 and FND-021) |
| **SEC-003** | Every operator endpoint of the AI Teacher needs a staff sign-in, and the AI Teacher sits behind the same rate limiter as the rest of the API |

Once fixed, write them up here with the commit that fixed them.

**Status, 2 December 2026:** all three are fixed by PR #111 (merge `dcbbc0a`), deployed
on 2 December 2026; on the live site every AI Teacher operator path now answers 401
without a staff session. Production email is not configured yet, so emailed codes wait
in the Outbox: until it is, nobody can finish a password sign-up and password accounts
made before the fix cannot sign in (Google sign-in and class codes are unaffected).
Still open after that PR:
for SEC-002, a workspace that the learner has accepted still sees all of the learner's
activity, not only its own (FND-021), and a learner cannot leave a school's class
themselves; for SEC-003, the limit is per address, not per learner, because the AI
Teacher page does not sign in. Links made before the fix are kept as they are until the
owner decides the rule for them.

### 3.2 Findings

Severity: **High** = fix this quarter, **Medium** = plan it, **Low** = when nearby.

| # | Severity | Finding | Where | Fix |
|---|---|---|---|---|
| 1 | High | Sign-in tokens last 30 days, renew without limit, live in `localStorage`, and there is no server-side sign-out for learners, parents, teachers or admins. One script-injection bug would expose every token | `client/src/context/AuthContext.jsx`, `AdminAuthContext.jsx`; `server/controllers/sessionRenewController.js` | SEC-007 |
| 2 | High | No Content-Security-Policy, no HSTS and no security headers on the pages the site serves. The API sets some headers; the static site sets none (confirmed on the live site) | Nginx; `server/middleware/security.js` | SEC-004 |
| 3 | High | Erasure of a learner's data misses test attempts, teacher notes, moves between classes, messages, notifications, uploaded files and the Google account. Parents, teachers, admins and organisations have no deletion flow at all | `server/services/dataRights.js` | CMP-001 |
| 4 | High | The duplicated `Organization` record is written to two databases with no transaction and no repair job, so the two copies can drift | `server/controllers/adminController.js` | DATA-002 |
| 5 | Medium | The public contact form accepts a 10 MB file from anyone and writes it to the server's disk, with only the global rate limit. It can fill the disk | `server/routes/contact.js`, `server/middleware/upload.js` | SEC-005 |
| 6 | Medium | Uploads trust the file type the browser claims and keep the original extension, so an `.html` or `.svg` file could be stored in a folder that is served publicly | `server/middleware/upload.js` | SEC-005 |
| 7 | Medium | Nothing strips MongoDB operators from request bodies, and search boxes pass raw text into `$regex` | `server/controllers/authController.js`, `adminController.js`, `teacherController.js`, `superadminController.js` | SEC-006 |
| 8 | Medium | The server trusts numbers from the browser: session minutes and XP are added without limits, and whether an answer was right is asserted by the client | `server/controllers/dashboardController.js` | SEC-006 |
| 9 | Medium | Student passwords: minimum 6 characters, no reset flow, and the sign-up reply reveals whether an email is registered | `server/controllers/authController.js` | SEC-001 |
| 10 | Medium | Rate limits, the sign-out and suspension cache, and the staff lockout counter live in the memory of one process. They reset on every restart and stop working correctly with two processes | `server/server.js`, `server/middleware/platformGuard.js`, `server/services/staffAuth.js` | OPS-004 |
| 11 | Medium | Some route handlers have no error handling, so a database error can crash the whole server | for example `server/controllers/superadminAuthController.js` | OPS-002 |
| 12 | Low | Some error replies include the internal error message | `server/utils/questionController.js` | SEC-006 |
| 13 | Low | The platform guard lets a request through if the guard itself fails | `server/middleware/platformGuard.js` | OPS-002 |
| 14 | Low | Admin avatar upload always fails: `fileUrl` is used without being imported | `server/controllers/adminController.js:138` | QA-001 |
| 15 | Low | `nodemon`, a development tool, is installed in production | `server/package.json` | OPS-005 |

### 3.3 The AI Teacher

The AI Teacher is where a child types (or says) anything they like and gets an answer, so
it carries the most safety risk in the product.

| # | Severity | Finding | Where |
|---|---|---|---|
| 1 | High | There is no input filter, no output check and no handling of a child disclosing harm. Safety rests on one line of the model's instructions, and model refusals are deliberately dropped | `server/ai-assistant/lib/llm.mjs`, `lib/router.mjs` |
| 2 | High | 4,305 of 4,308 topic packs are unreviewed machine drafts and are served by default. Topic areas include faith, philosophy and law | `server/ai-assistant/packs/` |
| 3 | High | Every question a child asks is appended to a log file with no retention limit | `server/ai-assistant/lib/store.mjs` |
| 4 | Medium | Video results come from an unofficial YouTube search with no safe-search setting and no list of allowed channels. Wikipedia answers are open-topic with no age band | `server/ai-assistant/lib/videos.mjs`, `lib/router.mjs` |
| 5 | Medium | No rate limit (it is mounted before the limiter) and one speech process that handles one sentence at a time | `server/server.js`, `server/ai-assistant/lib/speech.mjs` |
| 6 | Medium | The proposed EU Kids Act would require a grown-up's switch before an under-13 can use a built-in chatbot, and would forbid it starting by itself ([COMPETITIVE_ANALYSIS.md](COMPETITIVE_ANALYSIS.md#83-the-legal-line-in-late-2026)) | Product design |

All six are covered by **AIX-001**. The recommendation on the AI Teacher's scope is in
[ARCHITECTURE.md](ARCHITECTURE.md#decision-5-narrow-the-ai-teacher).

### 3.4 Dependencies

`npm audit --omit=dev` on 1 December 2026:

| Package | Where | Severity | Note |
|---|---|---|---|
| mongoose 8.0.0–8.24.6 | server | Critical | An update within version 8 fixes it |
| multer ≤ 2.4.0 | server | High | Update to 2.5 |
| nodemailer ≤ 10.1.3 | server | High | Major-version update; test email sending |
| cloudinary < 2.7.0 | server | High | Major-version update |
| body-parser, qs, proxy-addr (inside Express 4.22.1) | server | High to critical | Update Express to the latest 4.x |
| sharp (inside `@huggingface/transformers` and `kokoro-js`) | server | High | No fix offered; these only run in the AI worker on trusted input |
| exceljs (via `uuid`) | server | Moderate | The only "fix" is a downgrade; leave and watch |
| react-router 7.18.2 | client | High | Update to 7.18.7 |
| i18next, i18next-http-backend | client | Moderate | Update |
| websocket-driver, @grpc/grpc-js (inside `firebase`) | client | Critical and high | Update `firebase`; only its auth part is used |

Fix under **OPS-005**, and add an audit step to CI so this list cannot grow unseen.

### 3.5 Children's data: four things to say plainly

1. **Speaking questions send the child's voice to Google in Chrome.** The Speak module
   uses the browser's built-in speech recognition (`client/src/hooks/useSpeech.js`), and
   Chrome sends that audio to Google's servers. `docs/learning/README.md` already admits
   this. It needs to be in the privacy policy and the impact assessment, and it is the
   strongest reason for AIX-003 (speech recognition on the device).
2. **Camera frames stay on the device.** Verified: only measurements are uploaded, and
   only when the switch is on (`client/src/ar/core/telemetry.js`). Keep this true, and
   keep saying it.
3. **Emotion recognition from a camera is prohibited in education settings under the EU
   AI Act** (Article 5(1)(f)). The camera games do not do this. Never add it, including
   as "engagement detection".
4. **The puppy's pictures and clips are made with no child's data** (PUP-002). They
   are generated ahead of time on Replicate from the developer's machine; no child's
   name, photo, voice or drawing is ever sent, and the child's name is added in the app
   as text and voice. The Replicate token lives only in `REPLICATE_API_TOKEN` in that
   developer's environment: never in the repository (which is public), CI, the server or
   a log. A token pasted into a chat, ticket or document counts as exposed: rotate it in
   the Replicate account and use the new one.

### 3.6 Where security should be in six months

- Every route passes through one permission function with a regression suite (FND-020,
  FND-002).
- Short-lived tokens in `httpOnly` cookies, with real sign-out (SEC-007).
- A strict Content-Security-Policy, enforced after a report-only period (SEC-004).
- Validation schemas on every write endpoint (SEC-006).
- Backups restored in a drill once a quarter (OPS-001).
- An impact assessment, a data-processing agreement and a public security page (CMP-002).

---

## 4. Performance

### 4.1 Measured today

**Delivery (the live site, 1 December 2026):**

| Measure | Found | Should be |
|---|---|---|
| Protocol | HTTP/1.1 only | HTTP/2, then HTTP/3 |
| Compression | gzip, compressed on each request | Brotli, compressed once at build time |
| Content delivery network | None: every file comes from one server | A CDN for static files |
| `Cache-Control` on hashed files under `/assets/` | One year, immutable | Correct already |
| `Cache-Control` on HTML, translations, body-tracking files | None (the browser re-checks every file on every visit) | Short for HTML; long for the rest, with versioned names |
| Web app manifest and service worker | None (those addresses return the app's HTML) | Both |
| Time to first byte of the start page, from the test machine | 0.5–0.65 s, of which about 0.33 s is connection set-up | Under 0.2 s with a CDN |

**What a child's device downloads before the first screen works** (from `client/dist`):

| Piece | Raw | gzip |
|---|---|---|
| App code (`index`) | 180 KB | 61 KB |
| React, router, Redux, i18next (`vendor`) | 341 KB | 109 KB |
| Icon sets | 161 KB | 50 KB |
| Animation library (framer-motion) | 131 KB | 42 KB |
| Firebase (needed only to sign in with Google) | 95 KB | 28 KB |
| Narrator, sounds and 20 small chunks | about 75 KB | about 30 KB |
| **JavaScript total: 27 files** | **985 KB** | **about 323 KB** |
| Stylesheets | 147 KB | about 50 KB |
| Translations, loaded before anything is drawn: interface (242 KB) and the public pages' copy (108 KB) | 350 KB | about 94 KB |

On HTTP/1.1 a browser opens at most six connections to a site, so those 30-plus files
queue behind each other.

**Heavy pieces that load on the wrong pages:**

| Piece | Size | Problem |
|---|---|---|
| Charts (recharts) | 488 KB | The dashboard kit's index file re-exports the charts, so about 45 chunks pull them in, including pages with no chart |
| Camera games (all 12 engines, the catalogue and the tracking code in one chunk) | 488 KB | Loaded by the plain Games menu and by the student dashboard |
| Student dashboard | about 1.17 MB extra | It pulls both of the above |
| Body-tracking engine and models | 11.7 MB + 4.4–7.8 MB | Fetched when a camera game starts; cached afterwards, but with no `Cache-Control` |

**Files shipped that nothing uses** (about 11 MB in total): `public/boy-reading.png`
(2.0 MB), `public/dashboardbg.png` (1.8 MB), about 7 MB under `src/assets`. The site's
share image, `public/logo.png`, is 1.4 MB.

**The server:**

| Measure | Found |
|---|---|
| Writes per answered question | 2 requests from the browser, 4 database writes |
| Database reads without a limit | 482 `.find(` calls against 81 `.limit(` |
| Missing indexes on hot paths | `Student.email`, `Organization.adminUid`, the super-admin `Organization.adminOrgId`, `StudentRound` sort key |
| Polling | Social inbox every 8–45 s, unread counts every 25 s, family dashboard every 60 s |
| API caching | `no-store` on everything |

### 4.2 Why it feels slow, most important first

1. **Delivery.** HTTP/1.1, no CDN and no Brotli tax every visitor, most of all families
   far from the server and on mobile networks. This is settings work, not code.
2. **Nothing is kept for next time.** Without a service worker, every visit starts from
   the network, and translations and body-tracking files are re-checked each time.
3. **The translations block the first paint.** About 94 KB (gzip) of text must arrive and
   be parsed before React draws anything, and 108 KB of it is the public pages' copy,
   which a signed-in child never sees.
4. **The first load carries passengers.** Firebase, the animation library and five icon
   sets load on every page.
5. **Heavy chunks leak** into pages that do not need them (the table above).
6. **Voice waits on the server.** Each sentence is requested from one speech process that
   speaks one sentence at a time. The first child to hear a sentence waits for it to be
   made.
7. **Progress can vanish.** If the connection drops, answers and round results are sent
   once and lost silently (`client/src/store/slices/dashboardSlice.js`). To a child this
   is the worst kind of slow: work that did not count.

### 4.3 Budgets to hold

Set these in CI (SPD-008) so they cannot slip. The "good" thresholds for the three Core
Web Vitals are Google's published ones.

| Budget | Today | Target |
|---|---|---|
| JavaScript before the first screen (gzip) | about 323 KB | ≤ 150 KB |
| Blocking translations (gzip) | about 94 KB | ≤ 25 KB |
| Largest Contentful Paint, mid-range phone on 4G, 75th percentile | not measured | ≤ 2.5 s |
| Interaction to Next Paint, 75th percentile | not measured | ≤ 200 ms |
| Cumulative Layout Shift | not measured | ≤ 0.1 |
| Tap "Continue" to first question, repeat visit | not measured | ≤ 1 s |
| Voice starts after a question appears (bank content) | depends on the server queue | ≤ 300 ms |
| Camera game: tracking rate on a school Chromebook | not measured | ≥ 24 per second, with the picture at 60 |
| Repeat visit with no network | blank | Home, the last round and settings open |

### 4.4 The fix list, in order

| Order | Fix | Effort | Expected gain |
|---|---|---|---|
| 1 | **SPD-001** Server settings: HTTP/2, Brotli, cache headers, delete unused files, shrink the share image | Half a day | Faster first visit for everyone; about 11 MB less to deploy |
| 2 | **SPD-003** Split translations by area; load Firebase only at sign-in; trim the shell | 3–5 days | First load roughly halves |
| 3 | **SPD-004** Stop the chart and camera-game chunks leaking | 2–3 days | The student dashboard loses about 1 MB |
| 4 | **SPD-002** A CDN for static files | 1 day | Connection time falls for visitors far from the server |
| 5 | **SPD-006** Never lose an answer: a local outbox | 1 week | No silent loss of progress |
| 6 | **SPD-007** Installable, with an offline shell | 1 week | Repeat visits open at once |
| 7 | **SPD-009** Voice for the question bank made ahead of time and served as files | 1 week | Voice starts at once; the speech server stops being a bottleneck |
| 8 | **SPD-005** One API client with a cache | 1–2 weeks | Fewer spinners; pages reuse what is already loaded |
| 9 | **SPD-008** Budgets and real-user measurement in CI | 3 days | Keeps the gains |

### 4.5 Smoothness while playing

- The code already respects reduced motion, has a lite mode, and keeps body tracking off
  the main thread. Keep those.
- Remaining risks, none measured on a real low-end device yet: 61 `backdrop-filter`
  (blur) rules, a question card that re-renders every second while the Warrior clock
  runs (`client/src/components/QuestionCard/QuestionCard.jsx`), and a lite-mode test
  (4 GB and 4 cores) that mid-range Chromebooks pass while still struggling.
- Buy or borrow one cheap school Chromebook and one cheap Android tablet and make them
  the reference devices (SPD-008). Nothing replaces holding the real thing.

---

## 5. Scale

The honest picture: the API is light and one small server will carry it a long way. The
limits are elsewhere.

| Learners active in a month | What breaks first | What to do before then |
|---|---|---|
| **Up to about 1,000** (today's shape) | Nothing in the API. The speech process, if many children hear new sentences at once | SPD-009 (voice made ahead of time) |
| **About 10,000** | Reads without limits and missing indexes; four writes per answer; polling every few seconds from every open tab; one process | DATA-003 (indexes and paging), OPS-004 (safe with two processes), UX-007 (push updates instead of polling) |
| **About 100,000** | One server; rollups written inside the request; three separate database clusters; the AI worker sharing the API's machine | ENT-005 (scale-out plan): stateless API on two or more machines, rollups in a job, one database cluster, the AI worker on its own machine |

**Things that only work with one process today** (fix under OPS-004): rate limiters, the
sign-out and suspension cache, in-process caches, request metrics, the tail of the audit
hash chain, the staff lockout counter, the job scheduler in `server/services/jobs.js`, a
bare timer in `server/routes/teacherTests.js`, and uploads on local disk.

**Cost.** Staying on one server plus a free CDN tier and object storage keeps running
costs in the tens of euros a month up to roughly 10,000 monthly learners. The first
real cost step is a second machine for the AI worker.

---

## 6. Reliability and operations

| # | Finding | Fix |
|---|---|---|
| 1 | No backup or restore procedure in the repository, across three database clusters. Whether Atlas backups are on could not be checked | OPS-001 |
| 2 | No health endpoint. `/api/status` is the incident banner and answers 200 even when the database is down | OPS-002 |
| 3 | Logs are plain `console` lines (143 places), with no request ids and no access log. No error tracker. No handlers for uncaught errors | OPS-002 |
| 4 | Shutdown exits at once without finishing requests in flight | OPS-002 |
| 5 | Deploy is by hand, as `root`, over SSH: pull, install, build on the production server, restart. Every deploy has downtime, and there is no rollback and no staging | OPS-003 |
| 6 | The GitHub "deploy" workflow publishes to GitHub Pages, not to the real server. Lighthouse in CI checks only the public start page, not the learner's screens | OPS-003, SPD-008 |
| 7 | The client's 27 unit-test files are never run by CI | QA-001 |
| 8 | Email that fails once is never retried | OPS-004 |
| 9 | Monitoring is an in-memory buffer inside the same process it watches | OPS-002 |
| 10 | The example in `server/test/integration/dev-server.js` uses port 5061, which Node's `fetch` and Chrome both refuse as unsafe, so the demo server reports "did not start" | QA-001 |

---

## 7. Risk register

Likelihood and impact: H = high, M = medium, L = low.

| Id | Risk | L | I | Mitigation | Backlog |
|---|---|---|---|---|---|
| R-01 | A child's learning data is read by someone who should not see it | M | H | The three fix-first items, then the permission suite | SEC-001–003, FND-002 |
| R-02 | The AI Teacher says something unsafe to a child, or a child discloses harm and nothing happens | M | H | Reviewed content only, a safety layer, a grown-up's switch | AIX-001 |
| R-03 | Data loss with no way back | L | H | Backups and a restore drill | OPS-001 |
| R-04 | A regulator or a school's data-protection officer asks for documents that do not exist | M | H | Impact assessment, agreements, complete erasure | CMP-001, CMP-002 |
| R-05 | New EU rules (Kids Act, Digital Fairness Act) require changes to the AI Teacher or to reward mechanics | M | M | Build only from the "safe" list; give grown-ups the switches | LOOP-00x, AIX-001 |
| R-06 | The team builds more features and the core loop stays unfinished | H | H | The roadmap's order; a stop on new surface until Phase 2 is done | [ROADMAP.md](ROADMAP.md) |
| R-07 | Children run out of fresh questions at their level and stop coming back | H | H | Generated variants and a content pipeline | CNT-001, CNT-002 |
| R-08 | Nobody knows whether children come back, so nothing can be improved | H | M | First-party measures of return and learning | OPS-008 |
| R-09 | A bad deploy takes the site down during school hours | M | M | Built in CI, switch-over without downtime, one-step rollback | OPS-003 |
| R-10 | A dependency with a known hole is exploited, or a poisoned package is installed | L | H | Update now; audit and pinned installs in CI | OPS-005 |
| R-11 | Ownership of the code is unclear at a sale or an investment (contributors' rights, licences of generated assets) | M | H | Written assignments; an asset and licence list | BIZ-004 |
| R-12 | A claim such as "helps dyslexia" is challenged with no evidence behind it | M | M | A small independent study; careful wording until then | CMP-003 |
| R-13 | Unreviewed, machine-written content teaches something wrong | M | M | Review queues; a "reviewed" badge; reviewed-only by default | AIX-001, CNT-002 |
| R-14 | Speech features send children's voices to a third party without clear notice | H | M | Say it in the policy now; move recognition onto the device | CMP-002, AIX-003 |
| R-15 | One person holds all the operational knowledge and access | H | M | Runbooks, a second person with access, secrets in a manager | OPS-003 |
| R-16 | A slow or broken experience on school Chromebooks loses a pilot | M | M | Reference devices and budgets | SPD-008 |
