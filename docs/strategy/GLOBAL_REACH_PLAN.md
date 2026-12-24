# Learnigo: Global Reach Plan

**Written:** 10 December 2026
**Horizon:** 13 weeks, 14 December 2026 to 14 March 2027
**Based on:** Google Search Console exports (web search, 28 Sep to 7 Dec 2026): chart, countries, devices, pages, queries, search appearance. Plus a read of `client/src/seo/registry.js`, `public/robots.txt`, `DEPLOY.md`, `marketing/PLAN.md` and the `client/src/play/` folder.
**Status:** plan only. Nothing in the code, copy, config or servers was changed to write this. Every action below is a proposal for you to approve.

---

## 1. The short version

**Learnigo was invisible until the week of 22 November. Since then it has had 2,000 to 2,600 impressions a week, but only about 2% become clicks.**

- **The technical foundation worked.** The jump lines up with the 23 November merge of static pages in 14 languages, the sitemap and hreflang (PR #97), and the 26 November indexing fixes (PR #106). Reach has stopped being a "can Google find us" problem. It is now a "do we show up for words people actually type, and do other sites vouch for us" problem.
- **One pattern already works: "[subject] games" in the searcher's own language.** In Japan, `理科ゲーム` (science games) and `算数ゲーム` (maths games) produce 23 of the 26 clicks Search Console attributes to named queries, at a 7.8% click rate for Japan overall. The same query shape exists in German, Dutch, Italian, French, Spanish and Vietnamese in the data, but those pages rank at positions 28 to 90. Copying the Japan pattern is the cheapest big win.
- **Most impressions come from pages that match the weakest intent.** The 104 "learning tools" (gift and toy) pages get 56% of all impressions at a 1.8% click rate. The 34 "who we help" pages get 379 impressions and no clicks. Subject and games pages get 8% and 6%.
- **Ranking higher on the queries we already rank for will not move the numbers much.** Pages whose average position is 5 to 10 collect only about 12 impressions each: they rank on rare queries. Reach needs more queries with real demand (see §2.4).
- **Nobody outside the site is vouching for it yet.** The site is ten weeks old, three weeks into being indexed, and nothing in the repo or in `marketing/` plans links from other sites, associations, directories or communities. Authority is the biggest unaddressed lever.
- **A no-account "Play now" page exists and is invisible to search.** `/play` and `/play/camera` are in the app, but not in the SEO registry, so they are `noindex`. They only have five English questions today. For "science games" and "maths games" searchers, a try-it-now page in their language is the strongest possible landing page.

**The plan in one line:** measure properly, fix the leaks, copy the Japan pattern into the next five languages, make "try without an account" a public page, translate the parent-problem guides, then spend the rest of the quarter earning links and listings in the markets that respond.

### What to do in week 1 (all small)

1. Add one Search Console property per language folder (`/ja/`, `/pt/`, `/it/` and the rest). It gives per-language reports without grouping by hand.
2. Verify the site in Bing Webmaster Tools, Yandex Webmaster and Naver Search Advisor.
3. Export the reports this data set lacks: Page indexing, Links, Core Web Vitals, device by country, and query by page for the top 20 pages.
4. Take a baseline from the site's own Website visits console (Analytics, Growth) and fill the blanks in §4.
5. In URL Inspection, check `/index.html`, `/home`, `/ja/home` and `/ja/parent-login` (§5, WS1).
6. Read what a logged-out visitor gets after clicking `/ja/subject/science`, and decide whether to build the try-it-now landing (§5, WS3).
7. Start the weekly scorecard (§4), the same eight numbers every Monday.

---

## 2. Where we are

### 2.1 Trend

| Week | Impressions | Clicks | CTR | Avg position |
|---|---:|---:|---:|---:|
| 28 Sep to 21 Nov (8 weeks) | 8 to 33 a week | 1 in total | 0% | 14 to 19 |
| 22 to 28 Nov | 1,958 | 45 | 2.3% | 22.9 |
| 29 Nov to 5 Dec | 2,587 | 57 | 2.2% | 23.4 |
| 6 to 7 Dec (2 days) | 274 | 12 | 4.4% | 16.3 |
| **Total** | **4,990** | **115** | **2.3%** | |

Two days is too short to call a trend. Treat the 4.4% as a hint, not a result.

### 2.2 By language folder (grouped from page URLs)

| Language | Clicks | Impressions | CTR | Avg position | URLs seen |
|---|---:|---:|---:|---:|---:|
| English | 14 | 894 | 1.6% | 24.0 | 48 |
| Italian | 16 | 883 | 1.8% | 14.3 | 22 |
| German | 9 | 541 | 1.7% | 17.6 | 30 |
| French | 2 | 503 | 0.4% | 43.5 | 24 |
| Spanish | 10 | 480 | 2.1% | 34.2 | 21 |
| Dutch | 5 | 431 | 1.2% | 32.1 | 25 |
| **Japanese** | **33** | 425 | **7.8%** | 15.6 | 26 |
| Portuguese | 17 | 334 | 5.1% | 16.7 | 21 |
| Russian | 5 | 222 | 2.3% | 12.9 | 18 |
| Chinese | 2 | 135 | 1.5% | 11.5 | 24 |
| Turkish | 3 | 101 | 3.0% | 14.8 | 16 |
| Vietnamese | 1 | 82 | 1.2% | 13.3 | 17 |
| Indonesian | 0 | 57 | 0% | 12.9 | 12 |
| Korean | 0 | 42 | 0% | 11.0 | 13 |

Per-page sums run about 3% above the chart totals. Search Console rounds and anonymises. Use these as indicative.

### 2.3 By page type (language prefix removed)

| Page type | URLs | Impressions | Clicks | CTR |
|---|---:|---:|---:|---:|
| Learning tools (gift and tool guides) | 104 | 2,819 | 51 | 1.8% |
| Learning differences | 63 | 498 | 1 | 0.2% |
| Who we help | 34 | 379 | 0 | 0% |
| **Subject pages** (english, maths, science) | 24 | 349 | 29 | **8.3%** |
| **Games** | 14 | 292 | 18 | **6.2%** |
| Start page | 14 | 248 | 6 | 2.4% |
| AI teacher | 13 | 137 | 2 | 1.5% |
| Country guides | 16 | 130 | 2 | 1.5% |
| `/home` | 9 | 107 | 1 | 0.9% |
| **AR learning games** | 10 | 82 | 7 | **8.5%** |
| Help at home (new, English only) | 1 | 1 | 0 | 0% |

The three formats that match "I want to play a game" (subject, games, AR games) convert at 6 to 9%. The formats that match "tell me about X" or "what should I buy" convert under 2%.

### 2.4 Position and click rate

| Page's average position | URLs | Impressions | Clicks | CTR |
|---|---:|---:|---:|---:|
| 1 to 5 | 38 | 127 | 4 | 3.1% |
| 5 to 10 | 97 | 1,218 | 39 | 3.2% |
| 10 to 15 | 33 | 1,113 | 34 | 3.1% |
| 15 to 20 | 22 | 711 | 20 | 2.8% |
| 20 to 30 | 41 | 632 | 15 | 2.4% |
| **30 and beyond** | 86 | **1,329** | 5 | **0.4%** |

What this says, with the caveat that a page's "average position" blends many queries:

- Click rate is about the same from position 1 to 30. The cliff is beyond 30, where 27% of all impressions sit.
- The 97 pages averaging position 5 to 10 only get about 12 impressions each. They rank well on queries almost nobody types.
- So the lever is **more queries with real demand**, not nudging rankings on the queries we already have. The earlier analysis said "move the page-2 pages up"; the data supports "get the 30-and-beyond pages into the top 20, and target bigger queries".

### 2.5 Query themes

Queries covered 2,317 of 4,990 impressions. Search Console hides the other 54%, so this is a sample.

| Theme | Queries | Impressions | Clicks | Read |
|---|---:|---:|---:|---|
| Gift and toy ("regalos educativos", "что подарить ребенку с аутизмом") | ~140 | ~650 | 2 | Shopping intent. Learnigo is free software. Low fit. |
| Condition information ("dyscalculie", "ディスレクシア", "wat is dcd") | ~175 | ~600 | 0 | "What is X". Pages rank at 40 to 95. Heavy competition from national bodies. |
| Subject games ("理科ゲーム", "算数ゲーム", "wiskunde spelletjes") | ~38 | ~250 | 21 | **The pattern that works.** |
| Brand and misspellings | ~17 | ~190 | 1 | People already look for the name. |
| Home tutoring ("soutien scolaire à domicile", "Nachhilfe") | ~15 | ~190 | 0 | Searching for a human service. |
| Camera and AR games | ~27 | ~90 | 1 | Small but well matched. |
| AI teacher | ~22 | ~80 | 0 | Small, ranks 7 to 20 in places. |

The theme grouping is mine (keyword rules across 14 languages), so counts are approximate.

### 2.6 Countries and devices

- 115 countries saw the site; 26 produced a click. Japan 33, Italy 17, Portugal 14, Germany 9, Spain 9, Netherlands 4, then a long tail of 1 to 3.
- Wherever the position is good, click rate is high even on tiny samples: Peru 2 of 14 at position 10, Canada 2 of 20, Hungary 1 of 13 at position 5.7, Malaysia 1 of 18 at position 8.
- Brazil is the largest Portuguese-speaking market and has only 87 impressions (3 clicks, position 26.8). Portugal has 267.
- Latin America shows very little (Mexico, Colombia, Argentina 11 to 15 impressions each) against Spain's 389.
- Desktop averages position 31.7, mobile 13.1. Which queries and countries sit behind that gap is not in this data (WS0 asks for device by country).
- Search appearance is empty. That is expected: Google restricts FAQ rich results to a narrow set of sites. Do not spend time on FAQ snippets.

### 2.7 What the data cannot tell us

- Ten weeks of data, 115 clicks. Japan's 33 clicks come from about five pages. The signal is consistent across queries, but small.
- New sites often get a broad test in the first weeks, then settle. The week of 22 Nov is the likeliest place for a "honeymoon" peak; watch whether impressions hold.
- No backlink, indexing-status, speed or sign-up data is in these files.
- Clicks are not the goal. Sign-ups and schools are. Search Console cannot see them.

---

## 3. Diagnosis: why reach is limited

| # | Constraint | Evidence |
|---|---|---|
| 1 | **No outside authority** | New domain, no known links in or mentions. 27% of impressions sit beyond position 30. |
| 2 | **Titles and copy not matched to local phrasing** | Japan's query-shaped pages win. The same query shapes in other languages rank 28 to 90 or not at all. |
| 3 | **Intent mismatch** | The largest impression source is gift and toy guides. Home-tutoring and "what is X" searchers want a service or a definition. |
| 4 | **Depth is spread thin** | 14 languages × many page types; 317 URLs share 4,990 impressions. Most pages have under 20. |
| 5 | **Blind spots** | No per-language view, no Bing, Yandex or Naver data, no indexing report, no link report, no sign-up attribution. |
| 6 | **Slow for far-away visitors (to be tested)** | The site runs on one small Hostinger VPS (`DEPLOY.md`) that also runs the AI teacher. No CDN is mentioned. Japan, Brazil, Indonesia, Vietnam and India sit far from it. |

What is **not** a problem: crawlability, hreflang, sitemaps, structured data, robots rules for AI crawlers. The SEO skill and the build already guard these.

---

## 4. Goals and scorecard

**North star:** organic visits that reach a sign-in screen, per week, by language. (Search Console clicks are the leading indicator; the site's own Website visits console is the truth.)

Targets are stretch targets to recalibrate at the end of week 4. They are not forecasts.

| Metric | Baseline (Dec 2026) | Day 30 | Day 60 | Day 90 |
|---|---|---|---|---|
| Clicks per week | 57 (29 Nov to 5 Dec) | 100 | 180 | 300 |
| Impressions per week | 2,587 | 3,500 | 5,000 | 8,000 |
| Share of impressions beyond position 30 | 27% | 22% | 17% | 12% |
| Share of impressions in the top 10 | 27% | 30% | 35% | 40% |
| Countries with a click (rolling 28 days) | read in week 1 | +20% | +40% | +60% |
| Languages with 10+ clicks in 28 days | read in week 1 (6 languages have 9+ in 3 months) | 7 | 9 | 10 |
| Referring domains (Search Console Links) | read in week 1 | +5 | +15 | +25 |
| Organic arrivals at sign-in screens, per week | read in week 1 | set | +50% | +150% |
| Rank of `learnigo.eu` for the query "learnigo" | 19 | 5 | 3 | 1 |

---

## 5. Workstreams

Effort: **S** under a day · **M** one to three days · **L** about a week or more.
Impact: Low / Med / High.
Type: **Dev** (code or config), **Copy** (`seo.json` and page words), **Ops** (accounts, Nginx, hosting), **Out** (outreach and partnerships).

### WS0. Measure and verify (week 1)

| # | Action | Type | Effort | Impact |
|---|---|---|---|---|
| 0.1 | Add a URL-prefix Search Console property per language folder (13 of them). | Ops | S | High |
| 0.2 | Verify Bing Webmaster Tools (also covers Copilot, DuckDuckGo and Ecosia), Yandex Webmaster, Naver Search Advisor. Import the Google property into Bing. The `seo:indexnow` script already pings these engines; the accounts show what comes back. | Ops | S | High |
| 0.3 | Export Page indexing (how many of the pages in the sitemap are indexed, and why the rest are not; only 317 URLs have had impressions), Links (top linking sites and pages), Core Web Vitals, device by country, query by page for the top 20 pages. | Ops | S | High |
| 0.4 | Record the baseline of Website visits and sign-in-screen arrivals by language and landing page. | Ops | S | High |
| 0.5 | Start the weekly scorecard (§4). One sheet. Same numbers every Monday. | Ops | S | Med |
| 0.6 | Run the render check from the SEO skill (headless Chrome, clean storage) on five pages: `/ja/subject/science`, `/it/learning-tools/autism-spectrum`, `/de/`, `/pt/learning-tools/adhd`, `/vi/ai-teacher`. | Dev | S | Med |

**Done when:** the baseline cells in §4 are filled and the first scorecard row exists.

### WS1. Fix the leaks (weeks 1 to 2)

| # | Action | Type | Effort | Impact |
|---|---|---|---|---|
| 1.1 | **Duplicate start pages.** `/index.html` (14 impressions) and `/home` (107) show up beside `/`. `/home` is a registered public page with its own title, so it may be fine; `/index.html` is the static file of `/`. In URL Inspection, confirm the Google-chosen canonical matches the declared one. If it does not, add a 301 from `/index.html` to `/` in Nginx. | Ops | S | Low |
| 1.2 | **Login pages under a language prefix.** `/ja/parent-login` has 4 impressions. The `Disallow` lines in `robots.txt` are not language-prefixed, so these URLs are crawlable and rely on the `noindex` in `spa.html`. That is correct. Do not add a robots `Disallow` for them: Google must crawl a URL to see its `noindex`. Confirm in URL Inspection that the `noindex` is seen, and recheck in a month. | Ops | S | Low |
| 1.3 | **Brand spelling.** "Learnigo" is searched as lernigo, learningo, lerningo, learneigo, learniga and more (about 190 impressions; "learnigo" itself ranks 19). Standardise the name in every title and the first sentence of the home page, and consider listing the common misspellings as `alternateName` in the Organization JSON-LD. Check what ranks for "lernigo": if a different business owns it (the "lernigo nachhilfe", "lernigo gmbh" and "lernigo login" queries suggest one may), do not chase those queries. | Copy, Dev | S | Med |
| 1.4 | **Speed for distant visitors.** Measure time to first byte and Largest Contentful Paint from Tokyo, São Paulo, Jakarta, Mumbai and Frankfurt. If the far ones are slow, put a CDN in front of the static prerendered pages (everything except `/api/`). This also protects the small VPS in a traffic spike. Keep `noindex` on `spa.html` and cache HTML conservatively. | Ops | M | Med to High |
| 1.5 | **Honeymoon watch.** Compare the weekly impressions for weeks 4, 5, 6 and 8 after 22 Nov. If they fall by more than a third, treat it as a settling effect and weigh the targets in §4 against the new floor. | Ops | S | Info |

### WS2. Convert the impressions we already have (weeks 1 to 3)

Rewrite titles and descriptions for pages that already rank somewhere visible but get few clicks. Lead with the words people type in that language, keep the brand last, stay within the lengths in the SEO skill (title about 50 to 60 characters, CJK about 30; description 120 to 160, CJK 60 to 95).

| Priority | Page | Impressions | Clicks | Position | Why |
|---|---|---:|---:|---:|---|
| 1 | `/it/learning-tools/autism-spectrum` | 309 | 6 | 11.0 | Biggest Italian page, 1.9% CTR |
| 2 | `/it/learning-tools/adhd` | 246 | 4 | 8.7 | Position 8.7 and 1.6% CTR |
| 3 | `/pt/learning-tools/autism-spectrum` | 168 | 4 | 20.0 | Portuguese demand, weak position |
| 4 | `/de/` | 124 | 1 | 8.9 | German start page at position 9, 0.8% CTR |
| 5 | `/nl/learning-tools/autism-spectrum` | 124 | 1 | 15.9 | Dutch, 0.8% CTR |
| 6 | `/learning-tools/dyspraxia` (English) | 103 | 1 | 12.8 | English demand, 1% CTR |
| 7 | `/ru/learning-tools/autism-spectrum` | 99 | 2 | 10.9 | Russian, position 10.9 |
| 8 | `/es/learning-tools/adhd` | 97 | 3 | 15.5 | Spanish |
| 9 | `/vi/ai-teacher` | 40 | 0 | 10.3 | Query "cô giáo ai" (30 impressions) ranks 7.6 with no clicks |
| 10 | `/es/games` | 35 | 0 | 8.8 | Position 8.8 and no clicks |
| 11 | `/de/who-we-help/tutors` | 32 | 0 | 9.5 | German "Nachhilfe" audience |
| 12 | `/id/games` | 15 | 0 | 9.6 | Indonesian, no clicks |
| 13 | `/zh/learning-tools/autism-spectrum` | 22 | 0 | 3.8 | Position 3.8 and still 0 clicks: check what is shown |
| 14 | `/de/learning-tools` | 25 | 0 | 7.7 | German hub |
| 15 | Any page with "camera game" intent (`/ar-learning-games`, `/games`) | | | | "camera game for kids" ranks 8.9; "カメラ ゲーム" ranks 19 |

Also protect what works: do not rewrite `/ja/subject/science`, `/ja/subject/maths`, `/pt/learning-tools/adhd` or `/it/learning-tools/dyspraxia` until you have copied their pattern (WS3) and checked how they differ.

**Done when:** batch 1 (items 1 to 8) is live, resubmitted in Search Console, and reviewed after 3 weeks.

### WS3. Copy the Japan pattern and give searchers somewhere to play (weeks 2 to 8)

This is the main growth lever.

**3.1 Work out why Japan wins.** Compare the ja subject, games and AR titles, descriptions and first paragraph with the same pages in German, Italian, Dutch and French. Look at: query-first wording ("理科ゲーム"), whether the page says "free", whether "game" is in the title and H1, and the first 100 words. Write the pattern down as a short template. (S, High)

**3.2 Apply the template per language using that language's real query words.** Start from what appears in the data and verify each with a short native-speaker check before writing:

| Language | Query shapes seen in the data (position) |
|---|---|
| German | "wissenschaft spiele" (25), "interaktive spiele" (41), "kamera spiele" (27), "dyskalkulie spiele" (19.5) |
| Dutch | "wiskunde spelletjes" (28.7), "digitale rekenoefeningen" (85), "interactieve wetenschapservaringen" (32) |
| Italian | "giochi di scienze" (31.5), "giochi sulla scienza" (35), "giochi scienze" (36), "giochi scientifici" (69), "giochi di scattare foto" (65) |
| French | "jeux de science en ligne" (34.7), "jeux biologie" (36.5), "jeux camera" (67) |
| Spanish | "juegos de ciencia para niños" (48.5), "juegos científicos" (31), "juegos de cámara" (42) |
| Portuguese | "jogos online matematica" (79), "jogos educativos" (30 to 81), "jogos ar" (8) |
| Vietnamese | "trò chơi toán học" (28.5), "game toán" (8), "trò chơi camera" (7.8) |
| Turkish | "kameralı oyunlar" (7) |
| Korean, Indonesian, Russian | Keep the existing pages; look for the same shape in week 1 exports |

Apply to `/subject/*`, `/games` and `/ar-learning-games` in each language. These are edits to `seo.json` only; the page list in `registry.js` does not change. (M per language, High)

**3.3 Make "try it without an account" a public, indexable landing page.** An app page called `/play` (Play now) already exists: five bundled English questions, an optional camera game at `/play/camera`, no account, nothing sent to the server. It is not in the SEO registry, so it is `noindex`. For a "maths games" or "science games" searcher it is the best landing page the site could offer.

Before building anything, answer three questions (S):

- What does a logged-out visitor see when they click "Maths" on `/ja/subject/maths`? If the subject page leads to a sign-in wall, the Japanese pages rank but waste the click. An earlier note in this project already flags a login-gate gap on module pages.
- Do the Play now questions work for non-English visitors? Today they are English in every language (a deliberate choice for reading and listening practice). Maths and science are far less language-bound.
- Can maths and science sample rounds be built from the 14-language question translations that exist?

If yes: add `/play` (and per-subject entries) to the registry with copy in all 14 languages, link from the subject pages and start page, and add maths and science sample rounds. This is the **only L item that changes the product**. Treat it as a decision (see §9), not a default. (L, High)

**3.4 A fourth subject for the pattern.** Subjects are English, maths and science. Italian and Portuguese queries about English for children ("giochi di inglese", "giochi in inglese online", "jogos de ingles online") exist but are tiny (about 20 impressions, positions 70 to 99). They suggest English-as-a-foreign-language interest. Only worth a test if the English module suits children who do not speak English at home. That is a product call, so see §9. (S to test)

**Done when:** at least five more languages have query-matched subject, games and AR titles live, and the week-8 review shows their subject and games pages above 3% CTR.

### WS4. Parent-problem guides in more languages (weeks 3 to 10)

`/help-at-home` (ten questions parents ask before they look for a product) is English only (`QUESTION_LANGS` in `registry.js`). It had 1 impression in its first weeks. The same kind of question is searched in other languages: "dyskalkulie wie kann ich meinem kind helfen", "esercizi discalculia", "discalculia cosa fare", "come scrivere un disgrafico", "aider un enfant dyscalculique à apprendre la table de multiplication", "leren met adhd tips", "lernschwierigkeiten bei kindern".

**Translate by intent, not word for word.** Some questions only exist in some scripts: "mixing up b and d" does not exist in Japanese, Chinese, Korean or Russian, and "phonics at home" means something different in German ("Lautieren") and Italian. For wave 2 write local questions (for example, Japanese reading and writing of kanji, which the data hints at with "字が汚い障害" and "書字障害 トレーニング").

| Wave | Languages | Reason |
|---|---|---|
| 1 (weeks 3 to 6) | German, Italian, Spanish, Portuguese | Most volume with condition-information queries; Latin-script questions carry over best |
| 2 (weeks 7 to 10) | French, Dutch, Japanese, Russian, Turkish | Local question sets needed for Japanese and Russian |
| Later | Chinese, Korean, Indonesian, Vietnamese | Wait for traction and a native reviewer |

Use each language's own condition names and legal frame. The Italian searcher says **DSA** (the legal category for dyslexia, dysgraphia, dysorthography and dyscalculia) far more than "dyslexia"; German says **LRS**, **Legasthenie**, **Dyskalkulie**; Dutch says **DCD** for dyspraxia and **dyslexie hulpmiddelen**. Confirm these terms with a native reader before writing.

Also lean on the "tools and resources" shape ("dyspraxia tools", "dysgraphia tools", "learning tools for dyslexia", "dysgraphia resources uk"), which exists in English at positions 12 to 79. The tools guides already cover these types. Check that each English tools page leads with that phrase.

Do not add `about` markup that suggests a common childhood question is a sign of a condition (existing rule in `registry.js`).

**Done when:** wave 1 pages are live in four languages, in the sitemap and hreflang, and the build passes. Judge at week 10 by impressions per page, not clicks.

### WS5. Authority: links, listings and community (weeks 3 to 13, outreach starts 4 Jan)

Without it, most pages stay on pages 3 to 9. Aim for quality over volume; never buy links.

| # | Action | Type | Effort | Impact |
|---|---|---|---|---|
| 5.1 | **Link-worthy assets.** Pick two or three pages worth linking to: the AR games list (60+ camera games, no video leaves the device), the country guides, and a short "how to choose a learning app for a child with a learning difference" guide (`/help-at-home/choosing-a-learning-app` exists). Make sure each has a clear, quotable first paragraph. | Copy | M | High |
| 5.2 | **Associations and charities, per country.** For each Tier 1 and 2 market (§6) list 10 national dyslexia, ADHD, autism, dyspraxia and dyscalculia associations, teacher unions and school-support networks. Offer a free resource, a mention in a "tools" page, or a guest article. Examples to verify before outreach: British Dyslexia Association, Dyspraxia Foundation (UK), Associazione Italiana Dislessia, Fédération Française des DYS, Bundesverband Legasthenie und Dyskalkulie (Germany), Stichting Dyslexie Nederland, NPO EDGE (Japan). | Out | L | High |
| 5.3 | **Directories and round-ups.** Edtech and free-tool directories, "best free tools for dyslexia and ADHD" articles, teacher resource lists, Product Hunt, AlternativeTo, EdSurge Product Index, Common Sense Education. For each, one tidy listing and a polite request to the writer of the round-up. | Out | M | Med |
| 5.4 | **YouTube as a search engine.** The video plan (`marketing/PLAN.md`) has five product films and four mission films. Add per-language titles, descriptions and the `.srt` files already produced. Embed the relevant video on its matching page (AI teacher, AR games, subject pages), with `VideoObject` markup so pages can qualify for video results. Check Search Console Enhancements for a Videos report. | Dev, Out | M | Med |
| 5.5 | **Tutor-led distribution.** Private tutors start free, and each tutor can have a public page at `/tutor/<name>`. A tutor who shares their page brings students and parents. Home tutoring is the single biggest service searched in German ("Nachhilfe") and French ("soutien scolaire à domicile", about 190 impressions), and the German tutors page already ranks at 9.5. Start with a small pilot: 10 tutors in each of Germany, Italy and the Netherlands, personally onboarded, asked for feedback and a link on their own site. | Out | L | High |
| 5.6 | **Schools and therapists.** Therapists and teachers are already searching ("software logopedist", "logiciel ergothérapeute", "online platform voor leerkrachten", "Leitsysteme für Bildungseinrichtungen"). Offer them a pilot and ask for a case study (with permission only, no invented logos or quotes, per `marketing/PLAN.md` §2). | Out | L | High |
| 5.7 | **Communities, by hand, with permission.** Parent and teacher groups per language (forums, Facebook groups, Reddit, Pinterest in Japan and Brazil). Answer questions with real help first; share the site only where the rules allow. | Out | M, ongoing | Med |
| 5.8 | **Awareness calendar** (verify dates each year). Prepare one article or short per date in the languages of the market: International Day of Education, 24 Jan; Safer Internet Day, second Tuesday of Feb; Pi Day, 14 Mar (maths games); World Autism Awareness Day, 2 Apr (camera games, sensory-friendly design); Japan's new school year, April; Dyslexia and ADHD Awareness Month, Oct; World Teachers' Day, 5 Oct. | Out, Copy | M | Med |

**Rules for outreach:** claims only from `marketing/PLAN.md` §2; no medical or diagnostic language; no outcome numbers we have not measured; no endorsements without written permission.

**Done when:** 25 referring domains (target in §4), each with a short note of who they are and why they linked.

### WS6. Other engines and AI assistants (weeks 1 to 8)

| # | Action | Type | Effort | Impact |
|---|---|---|---|---|
| 6.1 | Verify the three webmaster tools (0.2). Use Yandex Webmaster for Russian-speaking markets (Russia, Kazakhstan, Belarus, Uzbekistan, Kyrgyzstan, Azerbaijan all appear in the data), Naver for Korean pages (Naver is a major search engine in Korea, and Korean queries such as "난서증" and "통합운동장애" already rank around 10). Baidu is out of scope until there is a decision on hosting for mainland China. | Ops | S | Med |
| 6.2 | Keep running `npm run seo:indexnow` after each deploy (already in the SEO skill). | Ops | S | Low |
| 6.3 | **AI assistants.** `llms.txt` is generated and the AI crawlers are allowed. Strengthen what an assistant would quote: one plain "What is Learnigo" paragraph with the facts from `marketing/PLAN.md` §2 (free for families, 14 languages, camera data never leaves the device), the same wording on the home, About and Pricing pages, and `sameAs` links to the LinkedIn page and YouTube channel once they exist. Ask the main assistants a dozen realistic parent and teacher questions each month, and note whether Learnigo appears. | Copy, Dev | M | Med |
| 6.4 | Skip rich results that Google no longer shows (FAQ), and do not add structured data for features the site does not offer. | | | |

### WS7. Languages and regions (decision gate at week 8)

**First, tune the languages already live** (WS3 and WS4). Only then consider new ones.

| Candidate | Signal in the data (English pages today) | Cost and risk | Verdict |
|---|---|---|---|
| **Arabic** | Egypt 1 click of 8; Saudi Arabia 11, Morocco 5, Algeria 4, UAE 4, Oman 4, Tunisia 3, Kuwait 2 (about 45 impressions across 11 countries) | Right-to-left layout in the app and in the static pages; large untapped market; needs a native reviewer | **Best next language.** Decide at week 8 |
| **Hindi** (then Bengali, Urdu) | India 33 impressions (Hindi), Bangladesh 18 (Bengali), Pakistan 9 (Urdu), all on English pages | Large audience; English already reaches part of it; Bengali would be a second step | Next candidate; plan the content in English first for India (the guide exists) |
| **Polish** | Poland 33 impressions at position 23.5, on English pages | Latin script, easy build; moderate competition | Good low-risk addition |
| **Traditional Chinese** | Hong Kong 1 click of 6 at position 1.7, Taiwan 10, Singapore 29, Malaysia 18; query "電子學習和教育玩具" is in Traditional script | Current `zh` is Simplified (`zh_CN`); a second variant doubles Chinese upkeep | Wait for the week-8 review of Chinese traction |
| **Ukrainian** | Ukraine 31 impressions; Russian pages already reach it | Political and language-choice sensitivity | Only with a native reviewer |
| **Czech, Hungarian, Nordic languages** | Czechia 10 at position 6.1, Hungary 1 click of 13 at position 5.7, Denmark 9, Sweden 4, Norway 4 | Low volume | Not now |

**Add a language only when** all four are true: (1) the top five current languages have finished WS3 and WS4 wave 1; (2) at least 30 impressions a month already arrive from its countries on English pages; (3) a native reviewer is lined up; (4) the build's "no hreflang without a translation" rule can be met in full.

**Regional variants (decisions, not defaults):**

- **Portuguese.** Brazil has about ten times Portugal's population and only 87 impressions. Open question: is the current copy written in European or Brazilian Portuguese? (`registry.js` uses `pt_BR` as the Open Graph locale; queries seen include both varieties.) Audit first. Split into `pt-BR` and `pt-PT` only if Brazilian volume justifies it.
- **Spanish.** Spain shows 389 impressions, all of Latin America about 80. Audit the copy for Spain-only wording (vocabulary, "vosotros") that may put off Latin American searchers, and write the Mexico, Colombia, Argentina and Chile guides (already in the registry) with local terms. Peru, with a 14% click rate on 14 impressions, is a hint that Spanish can work there.
- **English.** United States 225 impressions, United Kingdom 172, India 33, Canada 20, Australia 8. English competition is the toughest. Target specific tools and games queries ("dysgraphia tools", "dyspraxia tools", "camera game for kids") and the country guides rather than broad condition terms. Check spelling variants (programme vs program, maths vs math) on the pages aimed at each country.

---

## 6. Market tiers

Tier is a decision about where to spend the next 13 weeks. Revisit at week 8.

| Tier | Market | Evidence | What to do first |
|---|---|---|---|
| **1: Grow** | **Japan** (`ja`) | 33 clicks, 7.8% CTR, position 15.6. Subject, games and camera queries convert. | Document the winning pattern (3.1). Add outreach to special-needs-education communities in Japan. Prepare for the April school year. Test an English-games page only after the product decision in §9. |
| **1: Grow** | **Portugal and Brazil** (`pt`) | 17 clicks, 5.1% CTR. `/pt/learning-tools/adhd` has position 5.8 and 10% CTR. Brazil is large and almost unseen. | Variant audit (WS7), batch-1 snippets for `/pt/learning-tools/autism-spectrum`, subject-games titles, a Brazil-focused outreach list. Southern Hemisphere school year starts in February. |
| **1: Grow** | **Italy** (`it`) | 883 impressions at position 14.3 but 1.8% CTR. | Snippets (WS2 items 1, 2). Use "DSA". `/it/learning-tools/dyspraxia` already converts at 9.7%; copy it. Italian "giochi di scienze" and "giochi di inglese" queries. |
| **1: Grow** | **Germany, Austria, Switzerland** (`de`) | 541 impressions, 1.7% CTR, position 17.6. `/de/` ranks 8.9 with 0.8% CTR. Tutors page ranks 9.5. | Snippets, "Nachhilfe" and LRS content, tutor pilot (5.5), WS3 titles. |
| **2: Build** | **Spain and Latin America** (`es`) | 480 impressions at position 34. Latin America nearly absent. | WS3 titles, a Latin America copy audit, help-at-home wave 1. |
| **2: Build** | **Netherlands and Belgium** (`nl`) | 431 impressions at position 32. The Dutch queries are concrete: "dysorthografie hulpmiddelen", "sensorisch speelgoed autisme", "beste speelgoed voor kinderen met autisme" (position 10.5), "wiskunde spelletjes". | WS3, one consolidated page for the sensory and autism toy intent if you decide to serve it (§9), tutor pilot. |
| **2: Build** | **Russian-speaking** (`ru`: Russia, Kazakhstan, Belarus, Uzbekistan, Kyrgyzstan) | 222 impressions at position 12.9. Queries about "ии учительница", gifts for children with autism. | Yandex Webmaster, snippet check on the autism, ADHD and AI teacher pages, local question set in help-at-home wave 2. |
| **2: Build** | **Turkey** (`tr`) | 101 impressions at position 14.8, 3% CTR. "kameralı oyunlar" and ADHD toys. | Camera-games snippet, Turkish subject titles. |
| **2: Build** | **Southeast Asia** (`id`, `vi`; also Philippines, Malaysia, Singapore in English) | Vietnamese "cô giáo ai" ranks 7.6 with 30 impressions and no clicks. Indonesian "ai belajar" queries. | Fix the Vietnamese AI teacher snippet, test the camera-games page, add Indonesian AI teacher copy. |
| **2: Build** | **English-speaking markets** | 894 impressions at position 24. | Tools and games queries, country guides, directories and round-ups (5.3), association outreach (5.2) in the UK, US, India, Canada and Australia. |
| **3: Maintain** | **France** (`fr`) | 503 impressions at position 43.5, 0.4% CTR. Searchers want a home-tutoring service ("soutien scolaire à domicile adapté"). Strong local sites. | Snippets and WS3 only; revisit after the tutor pilot. |
| **3: Watch** | **China, Taiwan, Hong Kong** (`zh`), **Korea** (`ko`) | 135 and 42 impressions. Positions 11 to 12. | Naver registration. Check whether Traditional Chinese is needed (WS7). |
| **Later** | Arabic, Hindi, Polish | See WS7. | Gate at week 8. |

---

## 7. Roadmap

Weeks start Monday. Weeks 2 to 3 span the end-of-year break: copy and config only, no outreach until 4 January.

| Weeks | Dates | Focus | Main outputs |
|---|---|---|---|
| **1** | 14 to 20 Dec | **WS0** measure and verify | Language properties, Bing, Yandex, Naver verified; exports; baseline table; scorecard started; the "what does a logged-out visitor see" check (3.3). |
| **2 to 3** | 21 Dec to 3 Jan | **WS1, WS2** | Leak fixes; speed measurement and CDN decision; snippet batch 1 (items 1 to 8) live; Japan pattern documented (3.1). Draft outreach lists per market. |
| **4** | 4 to 10 Jan | Review and start outreach | Week-4 review: recalibrate §4. Start 5.2 and 5.3 with Tier 1 markets. |
| **5 to 6** | 11 to 24 Jan | **WS3** | Query-matched subject, games and AR titles in German, Italian, Dutch, Spanish, Portuguese. Start help-at-home wave 1 (WS4). Prepare 24 Jan content. |
| **7 to 8** | 25 Jan to 7 Feb | **WS3, WS4, WS5** | Same for French, Vietnamese, Turkish. Help-at-home wave 1 live in four languages. Tutor pilot launched (5.5). Safer Internet Day content. **Week-8 review and gate:** which languages respond; decide on try-without-account page (3.3) and new languages (WS7). |
| **9 to 10** | 8 to 21 Feb | **WS4 wave 2, WS5** | Local question sets for Japanese, Russian, French, Dutch, Turkish. First case studies with permission. Southern Hemisphere school-start content. |
| **11 to 12** | 22 Feb to 7 Mar | **WS5, WS6, WS7** | Video embeds with markup (5.4). AI assistant check (6.3). First new language or regional variant, if the gate passes. Pi Day content. |
| **13** | 8 to 14 Mar | Review | Compare to §4. Write the next quarter's plan. Prepare World Autism Awareness Day (2 Apr) and Japan's April school year content. |

Each week: Monday scorecard (15 minutes), one batch of snippet or copy changes, one outreach block, one note to this document of what changed.

---

## 8. Guardrails (from the SEO skill and marketing plan)

- **No medical claims.** Learnigo is never "diagnostic" or "treatment". Use "designed with … in mind" and "practice". Never write "treats", "cures", "diagnoses".
- **Tools guides name types of products, never brands.**
- **Hreflang only for real translations.** The build fails if a page is listed in a language that does not translate it. Do not bypass it to publish faster.
- **Translate by intent, not word for word.** Write for local search terms; keep `{{name}}` and `{{code}}`. A machine translation of every new page into 14 languages produces thin, duplicate-looking pages. Prefer fewer, better pages in fewer languages.
- **Every new page** goes into the registry with its words in every language it lists, gets 4 to 6 `RELATED` links, and is linked from 2 or 3 related pages (the SEO skill's "new public page" recipe).
- **Privacy.** Keep the "camera never leaves the device" and "nothing sent" statements exact and true. Do not collect data from visitors just to measure reach (the site's own visits counter is cookie-free and identifier-free; keep it that way).
- **Outreach honesty.** No fake reviews, testimonials or logos, no bought links, no unsolicited mass email.
- **Don't invest in:** FAQ rich results; Baidu; gift and toy page expansion until the §9 decision.

---

## 9. Decisions needed from you

| # | Decision | Options | My recommendation |
|---|---|---|---|
| 1 | **Is the first goal sign-ups from families, or schools, tutors and clinics?** It sets which markets, associations and pages come first. | Families / professionals / both | Families as the volume goal, tutors and schools as a parallel pilot (5.5, 5.6). |
| 2 | **Build a try-without-account landing page for maths and science?** (3.3) It needs a product change and translated sample rounds. | Yes / English `/play` only / No | Check the login-gate question first (week 1), then yes if confirmed. |
| 3 | **Gift and toy intent.** About 650 impressions, 2 clicks. | Keep the 104 pages as they are / improve the best 5 / expand | Keep and improve the best 5; no new gift pages. Do not translate more. |
| 4 | **English as a foreign language.** Is the English module for children who do not speak English at home? | Test one page / ignore | Test one page in Italian and one in Portuguese (where the queries appear) only if the module fits. |
| 5 | **Portuguese variants.** | Audit only / split pt-BR and pt-PT | Audit now; split only if Brazilian impressions pass about 500 a month. |
| 6 | **CDN in front of the site.** | Yes / measure first | Measure first (1.4); do it if the far locations are slow. |
| 7 | **Who reviews translations?** Needed for help-at-home, new languages and outreach copy. | Volunteers / paid reviewers / peers in the associations | Paid reviewers for German, Italian, Spanish, Portuguese and Japanese first. |
| 8 | **Capacity.** The plan assumes about two days a week of building and one day of outreach. | | Tell me if it is less and I will cut to WS0, WS1, WS2 and the Japan pattern. |

---

## 10. Risks

| Risk | Effect | Response |
|---|---|---|
| Impressions fall back after the early test period | Targets in §4 look missed | Track the weekly floor (1.5); recalibrate at week 4. |
| The pattern copies badly: Japan's success was low competition, not wording | WS3 gives small gains | Run it on Italian and German first, and compare after three weeks before rolling out. |
| Low-quality translations | Poor rankings, brand harm, risk of a thin-content demotion | Native reviewers, fewer pages, no auto-publishing. |
| Outreach gets no links | Authority stays flat | Make better assets (5.1); lead with pilots and real help, not asks. |
| Another business owns "lernigo" | Brand queries do not convert | Check the results page; keep "Learnigo" consistent. |
| The small VPS struggles if traffic grows | Slow pages, lower crawl rate | CDN decision (1.4); watch CPU steal per `DEPLOY.md`. |
| Query data is partial (46% visible) | Opportunities or problems are hidden | Add the per-language properties (0.1) and check Bing and Yandex. |

---

## 11. Appendix: data notes and differences from the earlier analysis

I recomputed the figures from the CSVs. The headline numbers match the earlier analysis (115 clicks, 4,990 impressions, 2.3% CTR; Japan 33 clicks; 23 of 26 query clicks in Japanese; mobile position 13, desktop 32). Differences:

1. **"Move the page-2 pages up" is not supported as stated.** Click rate is about 3% from average position 1 to 30 and only 0.4% beyond 30 (§2.4). The better statement: get the 27% of impressions beyond position 30 into the top 20, and add queries with real demand.
2. **"Don't spread effort across 14 languages" is half right.** The build makes extra languages cheap. The cost is copy quality and native review. The plan keeps all 14 live but invests by tier (§6) and holds new languages behind a gate.
3. **Gift and toy queries:** I count about 140 queries and about 650 impressions (the earlier analysis said 154 and 635; the difference is my keyword rules). Same conclusion.
4. **"Duplicates" (`/home`, `/index.html`, `/ja/home`):** `/home` is a registered public page with its own title in the registry, so it is not automatically a duplicate; `/index.html` is the static file of `/`. Both are a check (1.1), not a known fault.
5. **New in this plan:** the `robots.txt` rules are not language-prefixed (1.2); `/play` exists but is not indexable (3.3); `help-at-home` is English only (WS4); the site runs from one small VPS with no CDN noted (1.4); the jump in impressions matches the 23 Nov deploy.

Source of the page-type, language and position tables: `Pages.csv` grouped by the first path folder. Query themes: keyword rules over `Queries.csv`. Countries and devices: as exported. All Search Console figures are rounded or anonymised by Google.

---

## 12. Change log

### 24 December 2026: indexing report fixes

- **English-only pages under a language** (`/nl/policy`, `/tr/pricing`, `/fr/help-at-home`): the build writes a redirect to the English page at each such address (555), in place of a `noindex` shell. Item 1.2 stands for the sign-in pages, which are translated screens and stay `noindex`; `robots.txt` no longer blocks the learner, parent and teacher sign-in pages, so their `noindex` can be read.
- **`/ai-teacher` soft 404:** Google cannot reach `/api/`, so it saw only "not available right now". Visitors now read what the teacher is, how it works, how it is kept safe and who decides, in 14 languages. The copy no longer says that children can ask by voice or in their own language: on the live server questions are typed and lessons are in English.
- **1.1 `/index.html`:** goes to `/` in the browser, and with a 301 once the Nginx example in `DEPLOY.md` is applied. The same change gives unknown addresses a real 404.
- **Check:** `client/scripts/seo-check.mjs` fails the build when the sitemap, canonicals, hreflang, redirects and `robots.txt` contradict each other.

### 10 December 2026: first build batch (branch `seo/global-reach-pages`)

Done, from the parts of the plan that are copy and config only:

- **WS4, wave 1 live in code:** `/help-at-home` and its ten answers in German, Italian, Spanish and Portuguese (44 new static pages, with sitemap and hreflang through `QUESTION_LANGS` in `registry.js`). Written by intent, with local terms: LRS and Dyskalkulie (de), DSA and discalculia (it), TDAH and tablas de multiplicar (es), tabuada and Brazilian wording (pt). The Spanish copy avoids Spain-only forms ("vosotros", "coche", "deberes"). Pages that mention the English module say its questions are in English.
- **WS2, snippet batch 1 (items 1 to 8) and items 9 to 15:** new titles and descriptions for the pages in the table in WS2 (Italian, Portuguese, German, Dutch, Russian, Spanish, Vietnamese, Indonesian, Chinese, English), plus the camera-games pages in English and Japanese.
- **WS3, items 3.1 and 3.2:** the pattern is written down in `QUERY_FIRST_TITLE_PATTERN.md`; query-matched subject, games and AR titles went live for German, Italian, Dutch, Spanish, Portuguese, French, Vietnamese and Turkish (a Portuguese English-games page as the test for decision 4).
- **1.3 brand spelling:** Organization JSON-LD has `alternateName` for "Learningo", "Learneigo" and "Learnigo.eu". "Lernigo" is left out because another business seems to use it.
- **WS4, English tools pages:** dyslexia and dysgraphia titles now lead with "tools".

Not done, and why:

- **Native review.** None of the new copy has been read by a native speaker (decision 7). Treat it as a draft that is live. Priority for review: German, Italian, Spanish, Portuguese.
- **WS4 wave 2** (French, Dutch, Japanese, Russian, Turkish) and the later four: scheduled for weeks 7 to 10, needs local question sets for Japanese and Russian.
- **3.3 `/play` as an indexable landing page** and **3.4 a fourth subject:** both are product decisions (§9, decisions 2 and 4).
- **WS7 new languages:** gated at week 8.
- **WS0, 1.1, 1.2, 1.4, 1.5, WS5, 6.1 to 6.3:** accounts, exports, outreach and measurements that are not code. 6.3's "What is Learnigo" paragraph is still to write.

Measure: three weeks after the deploy, compare clicks, impressions and CTR for the pages listed in `QUERY_FIRST_TITLE_PATTERN.md` and for the batch 1 pages in WS2.
