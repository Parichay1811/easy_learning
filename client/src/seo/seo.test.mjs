// node --test client/src/seo/seo.test.mjs
// The public pages as search engines meet them: the build's files (scripts/
// seo-prerender.mjs) do not contradict each other, every language address leads to
// one page, and the Nginx example in DEPLOY.md knows every screen of the app.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import seoPrerender from "../../scripts/seo-prerender.mjs";
import { checkBuild, robotsBlocks } from "../../scripts/seo-check.mjs";
import { DEFAULT_LANG, LANG_CODES, PAGES, localizedPath, pageFor, redirectPaths } from "./registry.js";

const CLIENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const robots = fs.readFileSync(path.join(CLIENT, "public/robots.txt"), "utf8");
const deploy = fs.readFileSync(path.join(CLIENT, "..", "DEPLOY.md"), "utf8");
const words = (lang) => JSON.parse(fs.readFileSync(path.join(CLIENT, "public/locales", lang, "seo.json"), "utf8"));

let dist;
const file = (...p) => path.join(dist, ...p);
const html = (p) => fs.readFileSync(file(p, "index.html"), "utf8");

// The build's own step, on a folder of its own (no Vite build needed).
before(() => {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), "learnigo-seo-"));
  fs.copyFileSync(path.join(CLIENT, "index.html"), file("index.html"));
  fs.copyFileSync(path.join(CLIENT, "public/robots.txt"), file("robots.txt"));
  const plugin = seoPrerender();
  plugin.configResolved({ root: CLIENT, build: { outDir: dist } });
  plugin.closeBundle();
});
after(() => fs.rmSync(dist, { recursive: true, force: true }));

test("the built pages, sitemap, canonicals, hreflang and robots.txt agree", () => {
  assert.deepEqual(checkBuild(dist), []);
});

// Changes one file, runs the check, and puts the file back.
function problemsWith(name, change) {
  const old = fs.readFileSync(file(name), "utf8");
  const changed = change(old);
  assert.notEqual(changed, old, "the change must change something");
  fs.writeFileSync(file(name), changed);
  try { return checkBuild(dist).join("\n"); } finally { fs.writeFileSync(file(name), old); }
}

test("the check notices each kind of contradiction", () => {
  assert.match(problemsWith("faq/index.html", (h) => h.replace('content="index, follow', 'content="noindex, follow')), /\/faq: in the sitemap, but noindex/);
  assert.match(problemsWith("es/faq/index.html", (h) => h.replace(/(rel="canonical" href=")[^"]*/, "$1https://www.learnigo.eu/faq")), /\/es\/faq: canonical is/);
  assert.match(problemsWith("es/faq/index.html", (h) => h.replace(/<link rel="alternate" hreflang="de"[^>]*>/, "")), /hreflang links differ/);
  assert.match(problemsWith("robots.txt", (r) => `${r}\nUser-agent: *\nDisallow: /faq\n`), /\/faq: in the sitemap, but blocked/);
  assert.match(problemsWith("sitemap.xml", (x) => x.replace("<loc>https://www.learnigo.eu/faq</loc>", "<loc>https://www.learnigo.eu/gallery</loc>")), /gallery: in the sitemap, but no page was built/);
  assert.match(problemsWith("nl/policy/index.html", (h) => h.replace("url=/policy", "url=/nl/pricing")), /\/nl\/policy: redirects to \/nl\/pricing, which is not a page/);
  assert.match(problemsWith("faq/index.html", (h) => h.replace("<main>", '<main><a href="/nl/policy">x</a>')), /\/faq: links to \/nl\/policy/);
  assert.match(problemsWith("spa.html", (h) => h.replace("noindex, follow", "index, follow")), /spa\.html is not noindex/);
});

test("a language address without a page redirects to the English page, once", () => {
  const moved = redirectPaths();
  assert.equal(moved.length + PAGES.reduce((n, p) => n + p.langs.length, 0), PAGES.length * LANG_CODES.length);
  for (const { from, to } of [...moved].filter((m) => ["/nl/policy", "/tr/pricing", "/fr/help-at-home", "/nl/learning-support-by-country"].includes(m.from))) {
    const page = html(from);
    assert.ok(page.includes(`content="0; url=${to}"`), from);
    assert.ok(page.includes(`<link rel="canonical" href="https://www.learnigo.eu${to}" />`), from);
    assert.doesNotMatch(page, /noindex/);
  }
  assert.ok(moved.some((m) => m.from === "/nl/policy" && m.to === "/policy"));
  assert.ok(!moved.some((m) => m.from === "/nl/faq"));
});

test("/index.html goes to its page's own address", () => {
  assert.ok(html("").includes('location.replace("/"+location.search'));
  assert.ok(html("es").includes('location.replace("/es/"+location.search'));
});

test("the AI teacher's page says what it is, how it works and who decides, in every language", () => {
  const en = words(DEFAULT_LANG).aiTeacher;
  for (const lang of LANG_CODES) {
    const a = words(lang).aiTeacher;
    assert.deepEqual(Object.keys(a), Object.keys(en), lang);
    const page = html(localizedPath("/ai-teacher", lang));
    for (const key of ["how", "safety", "switch"]) {
      assert.equal(a[key].length, en[key].length, `${lang} ${key}`);
      a[key].forEach((line, i) => {
        assert.ok(line.trim(), `${lang} ${key} ${i}`);
        if (lang !== DEFAULT_LANG) assert.notEqual(line, en[key][i], `${lang} ${key} ${i} is English`);
      });
      assert.ok(page.includes(a[key][0].replace(/'/g, "&#39;")), `${lang} ${key} is on the page`);
    }
  }
});

test("robots.txt: public and sign-in pages can be read, signed-in areas cannot", () => {
  for (const p of ["/", "/faq", "/es/", "/tutor/x", "/login", "/parent-login", "/teacher-login", "/vi/parent-login", "/sitemap.xml"]) assert.equal(robotsBlocks(robots, p), false, p);
  for (const p of ["/api/visit", "/dashboard", "/admin-school/units", "/shared-report/abc", "/test/1", "/admin-login"]) assert.equal(robotsBlocks(robots, p), true, p);
});

// ── The Nginx example ──

const regexes = [...deploy.matchAll(/location ~ "([^"]+)" \{\s*(\w+)/g)].map(([, re, does]) => ({ re: new RegExp(re), does }));
const screens = regexes.filter((r) => r.does === "try_files");
const moves = regexes.filter((r) => r.does === "return");

test("DEPLOY.md: every screen of the app gets the app shell, and nothing else does", () => {
  assert.equal(screens.length, 1);
  assert.equal(moves.length, 2);
  const app = fs.readFileSync(path.join(CLIENT, "src/App.jsx"), "utf8");
  const routes = [...app.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1])
    .filter((p) => p !== "*" && !p.startsWith("/dev/")) // the dev pages are not in production builds
    .map((p) => p.replace(/\/\*$/, "/x").replace(/:\w+/g, "x"));
  assert.ok(routes.length > 40);
  const isGuideOrSubject = (p) => p.endsWith("/x") && PAGES.some((page) => page.path.startsWith(p.slice(0, -1)));
  for (const route of routes) {
    if (pageFor(route) || isGuideOrSubject(route)) continue;
    for (const prefix of ["", "/es", "/vi"]) assert.ok(screens[0].re.test(prefix + route), `${prefix + route} is not in DEPLOY.md's list of screens`);
  }
  for (const p of ["/gallery", "/es/nonsense", "/loginx", "/en/faq", "/subject", "/api/visit", "/assets/x.js", "/teacher"]) assert.ok(!screens[0].re.test(p), p);
  for (const page of PAGES) for (const lang of page.langs) assert.ok(!screens[0].re.test(localizedPath(page.path, lang)), page.path);
});

test("DEPLOY.md: the redirects are the registry's", () => {
  const moved = (p) => moves.some((r) => r.re.test(p));
  for (const lang of LANG_CODES.filter((l) => l !== DEFAULT_LANG)) {
    assert.ok(moved(`/${lang}`), lang);
    for (const page of PAGES) {
      const at = localizedPath(page.path, lang);
      const englishOnly = page.langs.length === 1 && !page.path.startsWith("/learning-support-by-country/");
      assert.equal(moved(at), englishOnly, at);
    }
  }
  assert.ok(!moved("/policy"));
});
