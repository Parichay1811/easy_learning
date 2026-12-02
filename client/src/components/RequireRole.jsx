import { Navigate } from "react-router-dom";
import { useAdminAuth } from "../context/AdminAuthContext";

// A grown-up's page (parent, teacher, school admin, Learnigo console) opens only when
// that role is signed in here; otherwise its sign-in page opens instead. Before the
// page itself mounts, so it fetches nothing (no 401s) and its chunk is not even
// downloaded. The sign-in page *replaces* the page in the history: Back then goes to
// where the person came from, not to a page that sends them to sign in again.
const ROLES = {
  parent: { user: "parentUser", login: "/parent-login" },
  teacher: { user: "teacherUser", login: "/teacher-login" },
  admin: { user: "adminUser", login: "/admin-login" },
  superadmin: { user: "superAdminUser", login: "/superadmin-login" },
};

export default function RequireRole({ role, children }) {
  const auth = useAdminAuth();
  const r = ROLES[role];
  if (!auth[r.user]) return <Navigate to={r.login} replace />;
  return children;
}
