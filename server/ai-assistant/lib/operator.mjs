// Operator paths show or change what was learned from children (their recent
// questions, their corrections, the TODO list) or run the teacher's tools over
// MCP. The API that starts this process checks for a staff session and then
// sends the key it handed over in LT_OPERATOR_KEY (server/services/aiAssistant.js),
// so even a caller that finds this process's loopback port cannot use them.
// Run on its own with no key set (a developer's machine), they stay open.
import crypto from "node:crypto";

export const OPERATOR_HEADER = "x-ai-operator-key";

export const isOperatorPath = (p) =>
  p === "/admin" || p.startsWith("/admin/") || p === "/heard" || p === "/mcp";

export function operatorAllowed(pathname, headers, key = process.env.LT_OPERATOR_KEY) {
  if (!isOperatorPath(pathname)) return true;
  if (!key) return true;
  const given = String(headers?.[OPERATOR_HEADER] || "");
  if (given.length !== key.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(key));
}
