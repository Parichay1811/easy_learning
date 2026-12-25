// node --test client/src/i18n/keys.test.mjs
// Every literal translation key used in the app has an English entry in
// public/locales/en/translation.json. A key that only lives as a default in the
// code ("t('x.y', 'Text')") shows English in every language, because translators
// work from the en file. Covers t('key'), i18n.t('key') and the prefixing helpers
// (`const T = (k, d, o) => t(\`parent.${k}\`, ...)`, `const tt = useT()`).
// Keys built at run time (template strings, variables) are skipped. The super
// admin console (src/pages/superadmin) is covered too: its keys live under `sa.`.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FLAG_LABEL, STATUS_TONE } from "../pages/superadmin/console/labels.js";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EN = JSON.parse(fs.readFileSync(path.join(SRC, "..", "public/locales/en/translation.json"), "utf8"));
const KEY = /^[A-Za-z][\w-]*(\.[\w-]+)+$/;
const PLURALS = ["zero", "one", "two", "few", "many", "other"];

function sourceFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) sourceFiles(p, out);
    else if (/\.(jsx?|mjs)$/.test(e.name) && !/\.test\.mjs$/.test(e.name)) out.push(p);
  }
  return out;
}

// Comments out, strings kept (a "//" inside a string is left alone).
function stripComments(code) {
  return code.replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m, str) => str ?? " ");
}

const lookup = (key) => key.split(".").reduce((node, part) => (node && typeof node === "object" && part in node ? node[part] : undefined), EN);
function hasEntry(key) {
  if (typeof lookup(key) === "string") return true;
  return PLURALS.some((p) => typeof lookup(`${key}_${p}`) === "string");
}

// `(k, d, o) => t(\`prefix.${k}\`` as a helper's body: the prefix, keyed by the helper's first parameter.
const HELPER = String.raw`\(\s*(?<param>\w+)[^)]*\)\s*=>\s*(?:(?:i18n|i18next)\.)?t\(\s*\x60(?<prefix>[\w.-]+\.)\$\{\s*\k<param>\s*\}\x60`;
const LOCAL_HELPER = new RegExp(String.raw`(?:const|let)\s+(?<name>\w+)\s*=\s*(?:useCallback\(\s*)?` + HELPER, "g");
const HOOK_HELPER = new RegExp(String.raw`function\s+(?<name>use\w+)\s*\(\s*\)\s*\{(?:(?!function\s)[\s\S])*?return\s+useCallback\(\s*` + HELPER, "g");

function collect() {
  const files = sourceFiles(SRC).map((file) => ({ file, code: stripComments(fs.readFileSync(file, "utf8")) }));
  // Hooks that return a prefixing helper (useT() in teacher tests, useTT() in the test player).
  const hooks = new Map();
  for (const { code } of files) {
    for (const { groups: g } of code.matchAll(HOOK_HELPER)) hooks.set(g.name, hooks.has(g.name) && hooks.get(g.name) !== g.prefix ? null : g.prefix);
  }
  const uses = [];
  for (const { file, code } of files) {
    const rel = path.relative(SRC, file);
    const helpers = new Map(); // name -> prefix (null when the file defines it twice with different prefixes)
    const define = (name, prefix) => helpers.set(name, helpers.has(name) && helpers.get(name) !== prefix ? null : prefix);
    for (const { groups: g } of code.matchAll(LOCAL_HELPER)) define(g.name, g.prefix);
    for (const m of code.matchAll(/(?:const|let)\s+(\w+)\s*=\s*(use\w+)\(\s*\)/g)) if (hooks.get(m[2])) define(m[1], hooks.get(m[2]));
    const base = !/useTranslation\(\s*["']seo["']\s*\)/.test(code);
    const call = (name) => new RegExp(String.raw`(?<![\w$.])${name}\(\s*(["'])([^"'\n]+)\1`, "g");
    if (base) {
      for (const re of [call("t"), /(?<![\w$])(?:i18n|i18next)\.t\(\s*(["'])([^"'\n]+)\1/g]) {
        for (const m of code.matchAll(re)) if (KEY.test(m[2])) uses.push({ key: m[2], at: `${rel}:${code.slice(0, m.index).split("\n").length}` });
      }
    }
    for (const [name, prefix] of helpers) {
      if (!prefix || name === "t") continue;
      for (const m of code.matchAll(call(name))) {
        const key = prefix + m[2];
        if (KEY.test(key)) uses.push({ key, at: `${rel}:${code.slice(0, m.index).split("\n").length}` });
      }
    }
  }
  return uses;
}

test("the scan finds the keys of the grown-up pages, through their helpers", () => {
  const keys = new Set(collect().map((u) => u.key));
  for (const k of ["parent.nav.home", "parent.account.switch", "teacherTests.home.newTest", "tests.intro.questions", "school.nav.questions", "sa.title", "sa.reason.label", "sa.classic.brand"]) {
    assert.ok(keys.has(k), `expected the scan to see ${k}`);
  }
  assert.ok(keys.size > 3000, `only ${keys.size} keys found: is the scan broken?`);
});

test("every literal translation key has an English entry", () => {
  const missing = new Map();
  for (const u of collect()) if (!hasEntry(u.key) && !missing.has(u.key)) missing.set(u.key, u.at);
  const list = [...missing].map(([k, at]) => `  ${k}  (${at})`).join("\n");
  assert.equal(missing.size, 0, `${missing.size} key(s) have no entry in public/locales/en/translation.json; add them with their English text:\n${list}`);
});

// The super admin console builds some keys at run time from fixed lists: the
// organisation flags and the status words of its pills.
test("the super admin console's flag and status keys have an English entry", () => {
  const missing = [...Object.keys(FLAG_LABEL).map((k) => `sa.flag.${k}`), ...Object.keys(STATUS_TONE).map((k) => `sa.status.${k}`)].filter((k) => !hasEntry(k));
  assert.deepEqual(missing, [], `add these to public/locales/en/translation.json:\n  ${missing.join("\n  ")}`);
});
