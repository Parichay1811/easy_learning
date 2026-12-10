# Query-first titles: the Japan pattern as a template

Written 10 December 2026 for `GLOBAL_REACH_PLAN.md`, WS3 item 3.1. It describes what the Japanese
subject, games and AR pages do, how the same pages in other languages differed before the change,
and how to measure whether copying it works. Search Console figures are from the plan (28 Sep to
7 Dec 2026); they are small samples.

## What the Japanese pages do

`/ja/subject/science` (理科ラボ｜好奇心旺盛な子どものための理科ゲーム｜Learnigo) and
`/ja/subject/maths` (数学の銀河｜子ども向けの楽しい算数ゲーム｜Learnigo):

1. **Title = module name, then the phrase people type, then the brand.** The typed phrase
   (理科ゲーム, 算数ゲーム: "science games", "maths games") is in the title word for word, in the
   searcher's own word order, with "for kids" attached.
2. **The title is short** (about 29 to 31 characters, inside the CJK limit), so it is not cut.
3. **The description says what the child does** (short game-style rounds, read-aloud support),
   then reassures (no pressure, including children with dyscalculia). It does not open by repeating
   the title.
4. **The H1 stays the module's own name.** "Game" is in the title, not the H1.

## What the other languages did before

Same shape, different words. The title carried a translated description of the page, not the
phrase searchers type:

| Language | Typed (position in the data) | Title said |
|---|---|---|
| German | "wissenschaft spiele" (25) | "Forscherspiele für Kinder" |
| Dutch | "wiskunde spelletjes" (28.7) | "Rekenspelletjes voor kinderen" |
| Italian | "giochi di scienze" (31.5) | "giochi per bambini curiosi" |
| French | "jeux de science en ligne" (34.7) | "Jeux de sciences pour enfants" |
| Spanish | "juegos de ciencia para niños" (48.5) | "juegos para niños curiosos" |
| Portuguese | "jogos online matematica" (79) | "Jogos de matemática" (no "online") |
| Vietnamese | "trò chơi toán học" (28.5) | "Trò chơi toán vui cho trẻ" |

## The template

```
Title        [Subject + "games" as typed, for kids] : [module name] | Learnigo      (about 50 to 60 characters)
Description  [What the child does, in short game-style rounds] : [read-aloud / no pressure]
             [for every child, including <condition>]                                 (120 to 160)
H1           module name (unchanged)
```

Rules that go with it: use the words from Search Console, not a dictionary translation; keep the
brand last; leave out "free" unless the page body says it; no medical claims (the plan's
guardrails, §8); check each phrase with a native reader before widening it.

## What was changed on 10 December 2026

Titles and descriptions only, in `public/locales/<lang>/seo.json`. No page was added or removed
by this part, so the sitemap and hreflang are unaffected.

| Language | Pages |
|---|---|
| German | science, maths, games |
| Italian | science, maths, games |
| Dutch | science, maths |
| Spanish | science, maths |
| Portuguese | science, maths, English (test page, decision 4), AR games |
| French | science |
| Vietnamese | maths, games |
| Turkish | science, maths |

Not touched, on purpose: `/ja/subject/*`, `/pt/learning-tools/adhd` and
`/it/learning-tools/dyspraxia` (the plan says to protect pages that already convert).

## How to read the result

Risk 2 in the plan: Japan's success may be low competition, not wording. So:

- Compare **German and Italian** first (largest samples). Pages: `/de/subject/science`,
  `/de/subject/maths`, `/it/subject/science`, `/it/subject/maths`.
- Wait **three weeks** from the deploy date, then compare clicks and CTR for those pages with the
  three weeks before. Position will move too, so read CTR and impressions together.
- If German and Italian rise, widen the same template to Korean, Indonesian and Russian. If they do
  not, keep the changes (they match what people type) but stop spending on this lever.
