// "Sign in to play" (LOOP-006): the page that sent somebody to sign in is where
// they go back to afterwards, as `/login?next=/module/read/english`. Only a page
// of this site is followed (a path, never another site's address).
//
//   navigate(loginFor(`${pathname}${search}`));   // on the page
//   const next = nextFrom(location.search);       // on the sign-in page
//   navigate(next || "/home");

const MAX = 300;

/** The path when it is a page of this site, else null. */
export function safeNext(raw) {
  if (typeof raw !== "string") return null;
  const v = raw.trim();
  if (!v || v.length > MAX || !v.startsWith("/")) return null;
  // "//host" and "/\host" are other sites to a browser; control characters are never a page.
  if (v.startsWith("//") || v.startsWith("/\\") || [...v].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return null;
  // Back to a sign-in page would be a loop.
  if (/^\/(login|parent-login|teacher-login|admin-login|superadmin-login)(?:[/?#]|$)/.test(v)) return null;
  return v;
}

/** The `next` page in a query string ("?next=…"), or null. */
export function nextFrom(search) {
  try { return safeNext(new URLSearchParams(search || "").get("next")); } catch { return null; }
}

/** The student sign-in page, coming back to `path` afterwards. */
export function loginFor(path) {
  const next = safeNext(path);
  return next ? `/login?next=${encodeURIComponent(next)}` : "/login";
}
