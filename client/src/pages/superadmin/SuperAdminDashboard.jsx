import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  FaCrown, FaBuilding, FaUsers, FaCheckCircle, FaTimesCircle,
  FaClock, FaChartBar, FaCog, FaSignOutAlt, FaTachometerAlt,
  FaGlobe, FaThumbsUp, FaThumbsDown, FaSearch, FaChalkboardTeacher,
  FaChartLine, FaEnvelopeOpenText, FaComments,
} from "react-icons/fa";
import { MdClose, MdInsights, MdMenu } from "react-icons/md";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { designationLabel } from "../../utils/designations";
import StudentDashboardViewer from "../../components/StudentDashboardViewer/StudentDashboardViewer";
import styles from "./SuperAdminDashboard.module.css";

const API = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/api\/?$/, "");

const NAV = [
  { key: "overview", label: "Overview", icon: <FaTachometerAlt /> },
  { key: "organizations", label: "Organizations", icon: <FaBuilding /> },
  { key: "chat", label: "Admin Chat", icon: <FaComments /> },
  { key: "parentchat", label: "Parent Chat", icon: <FaComments /> },
  { key: "contact", label: "Contact Messages", icon: <FaEnvelopeOpenText /> },
  { key: "reports", label: "Reports", icon: <FaChartBar /> },
  { key: "settings", label: "Settings", icon: <FaCog /> },
];

const CAPABILITIES = [
  ["users", "User & Role Management"], ["content", "Content Management"], ["billing", "Subscription & Billing"],
  ["reports", "Reports & Analytics"], ["safety", "Safety & Compliance"], ["settings", "System Settings"],
];

const PLAN_OPTIONS = ["free", "basic", "pro", "enterprise"];
const KEY_RE = /^[a-zA-Z0-9_]+$/;

function useSAApi(token) {
  const get = useCallback(async (path) => {
    const r = await fetch(`${API}/api/superadmin${path}`, { headers: { Authorization: `Bearer ${token}` } });
    return r.json();
  }, [token]);

  const put = useCallback(async (path, body = {}) => {
    const r = await fetch(`${API}/api/superadmin${path}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return r.json();
  }, [token]);

  const post = useCallback(async (path, body) => {
    const r = await fetch(`${API}/api/superadmin${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return r.json();
  }, [token]);

  return { get, put, post };
}

// ── Status badge ──────────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const map = {
    approved: styles.badgeGreen,
    pending: styles.badgeYellow,
    rejected: styles.badgeRed,
    active: styles.badgeGreen,
    expired: styles.badgeRed,
    cancelled: styles.badgeRed,
    free: styles.badgeGray,
    basic: styles.badgeBlue,
    pro: styles.badgePurple,
    enterprise: styles.badgeGold,
    open: styles.badgeYellow,
    in_progress: styles.badgeBlue,
    resolved: styles.badgeGreen,
  };
  return <span className={`${styles.badge} ${map[status] || styles.badgeGray}`}>{status}</span>;
}

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({ label, value, icon, color }) {
  return (
    <div className={styles.statCard} style={{ borderColor: color }}>
      <div className={styles.statIcon} style={{ color }}>{icon}</div>
      <div>
        <span className={styles.statValue}>{value}</span>
        <span className={styles.statLabel}>{label}</span>
      </div>
    </div>
  );
}

// ── Reject modal ──────────────────────────────────────────────────────────────
function RejectModal({ title, onConfirm, onClose, loading }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const error = reason.trim().length < 5 ? t("sa.classic.reject.short", "Please provide a reason of at least 5 characters") : "";

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h3>{title || t("sa.classic.reject.title", "Reject Organization")}</h3>
          <button className={styles.modalClose} onClick={onClose}><MdClose /></button>
        </div>
        <p className={styles.modalDesc}>{t("sa.classic.reject.intro", "Provide a reason for rejection:")}</p>
        <textarea
          className={styles.modalTextarea}
          placeholder={t("sa.classic.reject.ph", "Reason for rejection…")}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          onBlur={() => setTouched(true)}
          rows={3}
        />
        {touched && error && <p className={styles.fieldError}>{error}</p>}
        <div className={styles.modalActions}>
          <button className={styles.cancelBtn} onClick={onClose}>{t("sa.classic.cancel", "Cancel")}</button>
          <button
            className={styles.rejectBtn}
            onClick={() => { setTouched(true); if (!error) onConfirm(reason.trim()); }}
            disabled={loading || (touched && !!error)}
          >
            {loading ? t("sa.classic.reject.busy", "Rejecting…") : t("sa.classic.reject.btn", "Reject")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Settings modal ────────────────────────────────────────────────────────────
function SettingModal({ onSave, onClose, loading, serverError }) {
  const { t } = useTranslation();
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [description, setDescription] = useState("");
  const [touched, setTouched] = useState({});

  const keyError = !key.trim() ? t("sa.classic.setting.keyRequired", "Key is required") : !KEY_RE.test(key.trim()) ? t("sa.classic.setting.keyChars", "Only letters, numbers, and underscores allowed") : "";
  const valueError = !value.trim() ? t("sa.classic.setting.valueRequired", "Value is required") : "";
  const hasErrors = !!keyError || !!valueError;

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h3>{t("sa.classic.setting.title", "Add / Update Setting")}</h3>
          <button className={styles.modalClose} onClick={onClose}><MdClose /></button>
        </div>
        <div className={styles.modalForm}>
          <div className={styles.modalField}><label>{t("sa.classic.setting.key", "Key")}</label>
            <input value={key} onChange={(e) => setKey(e.target.value)} onBlur={() => setTouched((prev) => ({ ...prev, key: true }))} placeholder={t("sa.classic.setting.keyPh", "e.g. max_students_per_batch")} />
            {touched.key && keyError && <span className={styles.fieldError}>{keyError}</span>}
          </div>
          <div className={styles.modalField}><label>{t("sa.classic.setting.value", "Value")}</label>
            <input value={value} onChange={(e) => setValue(e.target.value)} onBlur={() => setTouched((prev) => ({ ...prev, value: true }))} placeholder={t("sa.classic.setting.valuePh", "e.g. 30")} />
            {touched.value && valueError && <span className={styles.fieldError}>{valueError}</span>}
          </div>
          <div className={styles.modalField}><label>{t("sa.classic.setting.description", "Description")}</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("sa.classic.setting.descriptionPh", "What this setting controls")} />
          </div>
          {serverError && <p className={styles.fieldError}>{serverError}</p>}
          <button
            className={styles.saveSettingBtn}
            onClick={() => { setTouched({ key: true, value: true }); if (!hasErrors) onSave({ key: key.trim(), value: value.trim(), description }); }}
            disabled={loading || (Object.keys(touched).length > 0 && hasErrors)}
          >
            {loading ? t("sa.classic.setting.saving", "Saving…") : t("sa.classic.setting.save", "Save Setting")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Org detail drawer: admin identity + teachers + students + performance ────
function OrgDetailModal({ org, get, token, onClose }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState("admin");
  const [admin, setAdmin] = useState(null);
  const [students, setStudents] = useState([]);
  const [tutors, setTutors] = useState([]);
  const [search, setSearch] = useState("");
  const [perf, setPerf] = useState(null);
  const [dashboardViewerStudent, setDashboardViewerStudent] = useState(null);

  useEffect(() => {
    get(`/organizations/${org._id}/admin`).then((d) => { if (d.success) setAdmin(d.admin); });
  }, [org._id, get]);

  const loadStudents = useCallback(async (q) => {
    const d = await get(`/organizations/${org._id}/students${q ? `?search=${encodeURIComponent(q)}` : ""}`);
    if (d.success) setStudents(d.students);
  }, [get, org._id]);

  const loadTutors = useCallback(async (q) => {
    const d = await get(`/organizations/${org._id}/tutors${q ? `?search=${encodeURIComponent(q)}` : ""}`);
    if (d.success) setTutors(d.tutors);
  }, [get, org._id]);

  const handleTab = (next) => {
    setTab(next);
    setSearch("");
    if (next === "students") loadStudents("");
    else if (next === "tutors") loadTutors("");
  };

  const handleSearch = (v) => {
    setSearch(v);
    if (tab === "students") loadStudents(v);
    else if (tab === "tutors") loadTutors(v);
  };

  const viewStudentPerf = async (student) => {
    const d = await get(`/organizations/${org._id}/students/${student._id}/performance`);
    if (!d.success) return;
    if (d.performance.linked) {
      setDashboardViewerStudent({ id: student._id, name: student.name });
    } else {
      setPerf({ type: "student", name: student.name, performance: d.performance });
    }
  };

  const viewTutorPerf = async (tutor) => {
    const d = await get(`/organizations/${org._id}/tutors/${tutor._id}/performance`);
    if (d.success) setPerf({ type: "tutor", name: tutor.name, students: d.students });
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={`${styles.modal} ${styles.wideModal}`} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h3>{org.name}</h3>
          <button className={styles.modalClose} onClick={onClose}><MdClose /></button>
        </div>

        <div className={styles.filterRow} style={{ marginBottom: 16 }}>
          <button className={`${styles.filterBtn} ${tab === "admin" ? styles.filterActive : ""}`} onClick={() => handleTab("admin")}>{t("sa.classic.org.adminTab", "Admin Identity")}</button>
          <button className={`${styles.filterBtn} ${tab === "tutors" ? styles.filterActive : ""}`} onClick={() => handleTab("tutors")}>{t("sa.classic.org.teachersTab", "Teachers")}</button>
          <button className={`${styles.filterBtn} ${tab === "students" ? styles.filterActive : ""}`} onClick={() => handleTab("students")}>{t("sa.classic.org.studentsTab", "Students")}</button>
        </div>

        {tab === "admin" && (
          admin ? (
            <div className={styles.detailGrid}>
              <div className={styles.detailRow}><span>{t("sa.classic.org.name", "Name")}</span><strong>{admin.name || "—"}</strong></div>
              <div className={styles.detailRow}><span>{t("sa.classic.org.email", "Email")}</span><strong>{admin.email}</strong></div>
              <div className={styles.detailRow}><span>{t("sa.classic.org.phone", "Phone")}</span><strong>{admin.phone || "—"}</strong></div>
              <div className={styles.detailRow}><span>{t("sa.classic.org.designation", "Designation")}</span><strong>{designationLabel(admin) || "—"}</strong></div>
            </div>
          ) : <p className={styles.empty}>{t("sa.classic.org.loadingAdmin", "Loading admin identity…")}</p>
        )}

        {(tab === "tutors" || tab === "students") && (
          <>
            <div className={styles.searchBarSA}>
              <FaSearch />
              <input value={search} onChange={(e) => handleSearch(e.target.value)} placeholder={tab === "tutors" ? t("sa.classic.org.searchTutors", "Search tutors by name…") : t("sa.classic.org.searchStudents", "Search students by name…")} />
            </div>
            <div className={styles.tutorPerfList}>
              {(tab === "tutors" ? tutors : students).length === 0 ? (
                <p className={styles.empty}>{tab === "tutors" ? t("sa.classic.org.noTutors", "No tutors found.") : t("sa.classic.org.noStudents", "No students found.")}</p>
              ) : (tab === "tutors" ? tutors : students).map((row) => (
                <div key={row._id} className={styles.tutorPerfRow}>
                  <div>
                    <strong>{row.name}</strong>
                    <span className={styles.mutedText}> · {row.email || t("sa.classic.org.noEmail", "no email")}</span>
                  </div>
                  <button className={styles.viewBtnSA} onClick={() => (tab === "tutors" ? viewTutorPerf(row) : viewStudentPerf(row))}>
                    <MdInsights /> {t("sa.classic.org.performance", "Performance")}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {perf && (
          <div className={styles.perfOverlay} onClick={() => setPerf(null)}>
            <div className={styles.perfPanel} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <h3>{t("sa.classic.perf.title", "Performance — {{name}}", { name: perf.name })}</h3>
                <button className={styles.modalClose} onClick={() => setPerf(null)}><MdClose /></button>
              </div>
              {perf.type === "student" ? (
                perf.performance.linked ? (
                  <div className={styles.perfGrid}>
                    <div className={styles.perfStat}><span>{perf.performance.totalXP}</span><label>{t("sa.classic.perf.totalXp", "Total XP")}</label></div>
                    <div className={styles.perfStat}><span>{perf.performance.totalSessions}</span><label>{t("sa.classic.perf.sessions", "Sessions")}</label></div>
                    <div className={styles.perfStat}><span>{perf.performance.totalMinutes}</span><label>{t("sa.classic.perf.minutes", "Minutes")}</label></div>
                    <div className={styles.perfStat}><span>{perf.performance.averageScore}%</span><label>{t("sa.classic.perf.avgScore", "Avg Score")}</label></div>
                    <div className={styles.perfStat}><span>{perf.performance.achievementCount}</span><label>{t("sa.classic.perf.achievements", "Achievements")}</label></div>
                  </div>
                ) : <p className={styles.empty}>{t("sa.classic.perf.noActivity", "No learning activity recorded yet.")}</p>
              ) : (
                perf.students.length === 0 ? <p className={styles.empty}>{t("sa.classic.perf.noStudents", "No students assigned.")}</p> : (
                  <div className={styles.tutorPerfList}>
                    {perf.students.map((s) => (
                      <div key={s.studentId} className={styles.tutorPerfRow}>
                        <strong>{s.name}</strong>
                        {s.performance.linked ? (
                          <span>{t("sa.classic.perf.summary", "{{xp}} XP · {{sessions}} sessions · {{avg}}% avg", { xp: s.performance.totalXP, sessions: s.performance.totalSessions, avg: s.performance.averageScore })}</span>
                        ) : <span className={styles.mutedText}>{t("sa.classic.perf.noActivityShort", "No activity yet")}</span>}
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </div>

      {dashboardViewerStudent && (
        <StudentDashboardViewer
          apiBase={`${API}/api/superadmin/organizations/${org._id}/students/${dashboardViewerStudent.id}/dashboard`}
          token={token}
          displayName={dashboardViewerStudent.name}
          onClose={() => setDashboardViewerStudent(null)}
        />
      )}
    </div>
  );
}

// ── Admin chat: conversation list + thread ────────────────────────────────────
function ChatSection({ conversations, activeConvo, messages, draft, onOpen, onDraftChange, onSend, sending }) {
  const { t } = useTranslation();
  return (
    <div className={styles.chatLayout}>
      <div className={styles.convoList}>
        {conversations.length === 0 ? (
          <p className={styles.empty}>{t("sa.classic.chat.none", "No conversations yet.")}</p>
        ) : (
          conversations.map((c) => (
            <button
              key={c.adminUid}
              className={`${styles.convoRow} ${activeConvo?.adminUid === c.adminUid ? styles.convoActive : ""}`}
              onClick={() => onOpen(c)}
            >
              <strong>{c.orgName || t("sa.classic.chat.unknownOrg", "Unknown org")}</strong>
              {c.unreadCount > 0 && <span className={styles.navDot} />}
              <p className={styles.convoPreview}>{c.lastMessage}</p>
              <span className={styles.convoMeta}>{c.orgStatus} · {new Date(c.lastAt).toLocaleDateString()}</span>
            </button>
          ))
        )}
      </div>
      <div className={styles.convoThread}>
        {!activeConvo ? (
          <p className={styles.empty}>{t("sa.classic.chat.select", "Select a conversation.")}</p>
        ) : (
          <>
            <div className={styles.chatMessages}>
              {messages.map((m) => (
                <div key={m._id} className={`${styles.chatBubble} ${m.senderRole === "superadmin" ? styles.chatBubbleMine : styles.chatBubbleTheirs}`}>
                  <p>{m.message}</p>
                  <span className={styles.chatTime}>{new Date(m.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
            <div className={styles.chatInputRow}>
              <textarea rows={2} value={draft} onChange={(e) => onDraftChange(e.target.value)} placeholder={t("sa.classic.chat.replyAdminPh", "Reply to org admin…")} />
              <button className={styles.approveBtn} onClick={onSend} disabled={sending || !draft.trim()}>
                {sending ? t("sa.classic.chat.sending", "Sending…") : t("sa.classic.chat.send", "Send")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Parent chat: conversation list + thread ────────────────────────────────────
function ParentChatSection({ conversations, activeConvo, messages, draft, onOpen, onDraftChange, onSend, sending }) {
  const { t } = useTranslation();
  return (
    <div className={styles.chatLayout}>
      <div className={styles.convoList}>
        {conversations.length === 0 ? (
          <p className={styles.empty}>{t("sa.classic.chat.none", "No conversations yet.")}</p>
        ) : (
          conversations.map((c) => (
            <button
              key={c.parentUid}
              className={`${styles.convoRow} ${activeConvo?.parentUid === c.parentUid ? styles.convoActive : ""}`}
              onClick={() => onOpen(c)}
            >
              <strong>{c.parentName || t("sa.classic.chat.unknownParent", "Unknown parent")}</strong>
              {c.unreadCount > 0 && <span className={styles.navDot} />}
              <p className={styles.convoPreview}>{c.lastMessage}</p>
              <span className={styles.convoMeta}>{c.parentEmail} · {new Date(c.lastAt).toLocaleDateString()}</span>
            </button>
          ))
        )}
      </div>
      <div className={styles.convoThread}>
        {!activeConvo ? (
          <p className={styles.empty}>{t("sa.classic.chat.select", "Select a conversation.")}</p>
        ) : (
          <>
            <div className={styles.chatMessages}>
              {messages.map((m) => (
                <div key={m._id} className={`${styles.chatBubble} ${m.senderRole === "superadmin" ? styles.chatBubbleMine : styles.chatBubbleTheirs}`}>
                  <p>{m.message}</p>
                  <span className={styles.chatTime}>{new Date(m.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
            <div className={styles.chatInputRow}>
              <textarea rows={2} value={draft} onChange={(e) => onDraftChange(e.target.value)} placeholder={t("sa.classic.chat.replyParentPh", "Reply to parent…")} />
              <button className={styles.approveBtn} onClick={onSend} disabled={sending || !draft.trim()}>
                {sending ? t("sa.classic.chat.sending", "Sending…") : t("sa.classic.chat.send", "Send")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
const SuperAdminDashboard = () => {
  const { t } = useTranslation();
  const { superAdminUser, superAdminLogout, getSuperAdminToken } = useAdminAuth();
  const navigate = useNavigate();
  const token = getSuperAdminToken();
  const { get, put, post } = useSAApi(token);

  const [section, setSection] = useState("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [stats, setStats] = useState({ totalOrgs: 0, pendingOrgs: 0, approvedOrgs: 0, rejectedOrgs: 0 });
  const [orgs, setOrgs] = useState([]);
  const [settings, setSettings] = useState([]);
  const [messages, setMessages] = useState([]);
  const [messageFilter, setMessageFilter] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [rejectTarget, setRejectTarget] = useState(null);
  const [settingModal, setSettingModal] = useState(false);
  const [settingError, setSettingError] = useState("");
  const [detailOrg, setDetailOrg] = useState(null);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [actionLoading, setActionLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [conversations, setConversations] = useState([]);
  const [activeConvo, setActiveConvo] = useState(null);
  const [convoMessages, setConvoMessages] = useState([]);
  const [convoDraft, setConvoDraft] = useState("");
  const [convoSending, setConvoSending] = useState(false);
  const [chatUnreadTotal, setChatUnreadTotal] = useState(0);
  const [parentConversations, setParentConversations] = useState([]);
  const [activeParentConvo, setActiveParentConvo] = useState(null);
  const [parentConvoMessages, setParentConvoMessages] = useState([]);
  const [parentConvoDraft, setParentConvoDraft] = useState("");
  const [parentConvoSending, setParentConvoSending] = useState(false);
  const [parentChatUnreadTotal, setParentChatUnreadTotal] = useState(0);

  useEffect(() => {
    if (!superAdminUser && superAdminUser !== undefined) navigate("/superadmin-login", { replace: true });
  }, [superAdminUser, navigate]);

  const loadStats = useCallback(async () => {
    const d = await get("/stats");
    if (d.success) setStats(d.stats);
  }, [get]);

  const loadOrgs = useCallback(async (status) => {
    const query = status && status !== "all" ? `?status=${status}` : "";
    const d = await get(`/organizations${query}`);
    if (d.success) setOrgs(d.orgs);
  }, [get]);

  const loadSettings = useCallback(async () => {
    const d = await get("/settings");
    if (d.success) setSettings(d.settings);
  }, [get]);

  const loadMessages = useCallback(async (status) => {
    const query = status && status !== "all" ? `?status=${status}` : "";
    const d = await get(`/contact${query}`);
    if (d.success) setMessages(d.messages);
  }, [get]);

  const loadConversations = useCallback(async () => {
    const d = await get("/chat");
    if (d.success) setConversations(d.conversations);
  }, [get]);

  const pollChatUnread = useCallback(async () => {
    const d = await get("/chat/unread-count");
    if (d.success) setChatUnreadTotal(d.count);
  }, [get]);

  const loadParentConversations = useCallback(async () => {
    const d = await get("/parent-chat");
    if (d.success) setParentConversations(d.conversations);
  }, [get]);

  const pollParentChatUnread = useCallback(async () => {
    const d = await get("/parent-chat/unread-count");
    if (d.success) setParentChatUnreadTotal(d.count);
  }, [get]);

  useEffect(() => {
    (async () => {
      await loadStats();
      setLoading(false);
    })();
  }, [loadStats]);

  useEffect(() => {
    (async () => { await pollChatUnread(); })();
    const iv = setInterval(pollChatUnread, 25000);
    return () => clearInterval(iv);
  }, [pollChatUnread]);

  useEffect(() => {
    (async () => { await pollParentChatUnread(); })();
    const iv = setInterval(pollParentChatUnread, 25000);
    return () => clearInterval(iv);
  }, [pollParentChatUnread]);

  const handleSection = useCallback(async (sec) => {
    setSection(sec);
    if (sec === "organizations") loadOrgs(filterStatus);
    else if (sec === "settings") loadSettings();
    else if (sec === "contact") loadMessages(messageFilter);
    else if (sec === "chat") loadConversations();
    else if (sec === "parentchat") loadParentConversations();
  }, [filterStatus, messageFilter, loadOrgs, loadSettings, loadMessages, loadConversations, loadParentConversations]);

  const openConversation = async (convo) => {
    setActiveConvo(convo);
    const d = await get(`/chat/${convo.orgId}`);
    if (d.success) setConvoMessages(d.messages);
    loadConversations();
  };

  const handleSendConvo = async () => {
    if (!convoDraft.trim() || !activeConvo) return;
    setConvoSending(true);
    const d = await post(`/chat/${activeConvo.orgId}`, { message: convoDraft.trim() });
    setConvoSending(false);
    if (d.success) {
      setConvoDraft("");
      const res = await get(`/chat/${activeConvo.orgId}`);
      if (res.success) setConvoMessages(res.messages);
      loadConversations();
    }
  };

  const openParentConversation = async (convo) => {
    setActiveParentConvo(convo);
    const d = await get(`/parent-chat/${convo.parentId}`);
    if (d.success) setParentConvoMessages(d.messages);
    loadParentConversations();
  };

  const handleSendParentConvo = async () => {
    if (!parentConvoDraft.trim() || !activeParentConvo) return;
    setParentConvoSending(true);
    const d = await post(`/parent-chat/${activeParentConvo.parentId}`, { message: parentConvoDraft.trim() });
    setParentConvoSending(false);
    if (d.success) {
      setParentConvoDraft("");
      const res = await get(`/parent-chat/${activeParentConvo.parentId}`);
      if (res.success) setParentConvoMessages(res.messages);
      loadParentConversations();
    }
  };

  const handleFilterChange = (status) => {
    setFilterStatus(status);
    loadOrgs(status);
  };

  const handleMessageFilterChange = (status) => {
    setMessageFilter(status);
    loadMessages(status);
  };

  const handleApprove = async (id) => {
    setActionLoading(id + "_approve");
    await put(`/organizations/${id}/approve`);
    setActionLoading(null);
    loadStats();
    loadOrgs(filterStatus);
  };

  const handleRejectConfirm = async (reason) => {
    setActionLoading("reject");
    await put(`/organizations/${rejectTarget}/reject`, { reason });
    setActionLoading(null);
    setRejectTarget(null);
    loadStats();
    loadOrgs(filterStatus);
  };

  const handlePlanChange = async (id, plan) => {
    await put(`/organizations/${id}/subscription`, { plan });
    loadOrgs(filterStatus);
  };

  const handleSaveSetting = async (body) => {
    setActionLoading("setting");
    setSettingError("");
    const d = await post("/settings", body);
    setActionLoading(null);
    if (d.success) { setSettingModal(false); loadSettings(); } else { setSettingError(d.message); }
  };

  const handleReply = async (id) => {
    setActionLoading(id + "_reply");
    const d = await put(`/contact/${id}`, { reply: replyDrafts[id] || "", status: "resolved" });
    setActionLoading(null);
    if (d.success) loadMessages(messageFilter);
  };

  const handleLogout = () => { superAdminLogout(); navigate("/"); };

  if (loading || superAdminUser === undefined) {
    return <div className={styles.splash}><FaCrown className={styles.splashIcon} /><p>{t("sa.classic.loading", "Loading…")}</p></div>;
  }

  return (
    <div className={styles.layout}>
      {/* Mobile top bar */}
      <div className={styles.mobileTopBar}>
        <button
          className={styles.hamburgerBtn}
          onClick={() => setMobileNavOpen((v) => !v)}
          aria-label={t("sa.classic.toggleMenu", "Toggle menu")}
        >
          <MdMenu />
        </button>
        <span className={styles.mobileTopBarTitle}>
          <FaCrown /> {t("sa.classic.brand", "Super Admin")}
        </span>
      </div>

      {/* Backdrop for mobile drawer */}
      {mobileNavOpen && (
        <div className={styles.sidebarBackdrop} onClick={() => setMobileNavOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`${styles.sidebar} ${mobileNavOpen ? styles.sidebarOpen : ""}`}>
        <div className={styles.sidebarHeader}>
          <FaCrown className={styles.sidebarLogo} />
          <span>{t("sa.classic.brand", "Super Admin")}</span>
          <button
            className={styles.sidebarCloseBtn}
            onClick={() => setMobileNavOpen(false)}
            aria-label={t("sa.classic.closeMenu", "Close menu")}
          >
            <MdClose />
          </button>
        </div>
        <div className={styles.adminInfo}>
          <p className={styles.adminName}>{t("sa.classic.adminName", "Learnigo Super Admin")}</p>
          <p className={styles.adminEmail}>{superAdminUser?.email}</p>
        </div>
        <nav className={styles.nav}>
          {NAV.map((n) => (
            <button
              key={n.key}
              className={`${styles.navItem} ${section === n.key ? styles.navActive : ""}`}
              onClick={() => { handleSection(n.key); setMobileNavOpen(false); }}
            >
              {n.icon} <span>{t(`sa.classic.nav.${n.key}`, n.label)}</span>
              {n.key === "organizations" && stats.pendingOrgs > 0 && <span className={styles.navDot} />}
              {n.key === "chat" && chatUnreadTotal > 0 && <span className={styles.navDot} />}
              {n.key === "parentchat" && parentChatUnreadTotal > 0 && <span className={styles.navDot} />}
            </button>
          ))}
        </nav>
        <div className={styles.sidebarCapabilities}>
          <p className={styles.capTitle}>{t("sa.classic.capabilities", "Capabilities")}</p>
          {CAPABILITIES.map(([k, label]) => (
            <p key={k} className={styles.capItem}>{t(`sa.classic.cap.${k}`, label)}</p>
          ))}
        </div>
        <button className={styles.logoutBtn} onClick={handleLogout}>
          <FaSignOutAlt /> <span>{t("sa.classic.logout", "Logout")}</span>
        </button>
      </aside>

      {/* Main */}
      <main className={styles.main}>
        {/* ── Overview ── */}
        {section === "overview" && (
          <>
            <div className={styles.pageHeader}>
              <div>
                <h1>{t("sa.classic.overview.title", "Platform Overview")}</h1>
                <p>{t("sa.classic.overview.sub", "Manages entire Learnigo platform — organizations, users, content & subscriptions.")}</p>
              </div>
            </div>
            <div className={styles.statsGrid}>
              <StatCard label={t("sa.classic.stat.total", "Total Organizations")} value={stats.totalOrgs} icon={<FaBuilding />} color="#f7a825" />
              <StatCard label={t("sa.classic.stat.pendingApproval", "Pending Approval")} value={stats.pendingOrgs} icon={<FaClock />} color="#4f8ef7" />
              <StatCard label={t("sa.classic.stat.approved", "Approved")} value={stats.approvedOrgs} icon={<FaCheckCircle />} color="#2ecc71" />
              <StatCard label={t("sa.classic.stat.rejected", "Rejected")} value={stats.rejectedOrgs} icon={<FaTimesCircle />} color="#e74c3c" />
            </div>

            {stats.pendingOrgs > 0 && (
              <div className={styles.pendingAlert}>
                <FaClock />
                <div>
                  <strong>{t("sa.classic.pending.title", { count: stats.pendingOrgs, defaultValue_one: "{{count}} organization awaiting your approval.", defaultValue_other: "{{count}} organizations awaiting your approval." })}</strong>
                  <p>{t("sa.classic.pending.text", "Review and approve or reject them from the Organizations section.")}</p>
                </div>
                <button className={styles.reviewBtn} onClick={() => handleSection("organizations")}>
                  {t("sa.classic.pending.review", "Review Now")}
                </button>
              </div>
            )}

            <div className={styles.infoGrid}>
              <div className={styles.infoCard}>
                <FaGlobe className={styles.infoIcon} />
                <h3>{t("sa.classic.info.controlTitle", "Platform Control")}</h3>
                <p>{t("sa.classic.info.controlText", "Approve or reject organizations, manage global permissions, and monitor platform-wide compliance.")}</p>
              </div>
              <div className={styles.infoCard}>
                <FaUsers className={styles.infoIcon} />
                <h3>{t("sa.classic.info.usersTitle", "User & Role Management")}</h3>
                <p>{t("sa.classic.info.usersText", "Open an approved organization to see its admin's identity, teachers, and students, and drill into each one's learning performance.")}</p>
              </div>
              <div className={styles.infoCard}>
                <FaChartBar className={styles.infoIcon} />
                <h3>{t("sa.classic.info.reportsTitle", "Reports & Analytics")}</h3>
                <p>{t("sa.classic.info.reportsText", "Platform-level reports including institution-level metrics, engagement, and performance data flow upward here.")}</p>
              </div>
            </div>
          </>
        )}

        {/* ── Organizations ── */}
        {section === "organizations" && (
          <>
            <div className={styles.pageHeader}>
              <h1>{t("sa.classic.orgs.title", "Organizations")}</h1>
              <div className={styles.filterRow}>
                {["all", "pending", "approved", "rejected"].map((s) => (
                  <button
                    key={s}
                    className={`${styles.filterBtn} ${filterStatus === s ? styles.filterActive : ""}`}
                    onClick={() => handleFilterChange(s)}
                  >
                    {t(`sa.classic.orgs.filter.${s}`, s.charAt(0).toUpperCase() + s.slice(1))}
                  </button>
                ))}
              </div>
            </div>

            {orgs.length === 0 ? (
              <p className={styles.empty}>{filterStatus !== "all" ? t("sa.classic.orgs.noneWithStatus", "No organizations with status \"{{status}}\" found.", { status: filterStatus }) : t("sa.classic.orgs.none", "No organizations found.")}</p>
            ) : (
              <div className={styles.orgList}>
                {orgs.map((org) => (
                  <div key={org._id} className={styles.orgCard}>
                    <div className={styles.orgCardLeft}>
                      <FaBuilding className={styles.orgIcon} />
                      <div>
                        <h3 className={styles.orgName}>{org.name}</h3>
                        <p className={styles.orgMeta}>
                          {org.type?.replace("_", " ")} · {org.adminEmail}
                        </p>
                        {org.address && <p className={styles.orgAddr}>{org.address}</p>}
                        <p className={styles.orgDate}>
                          {t("sa.classic.orgs.registered", "Registered: {{date}}", { date: new Date(org.createdAt).toLocaleDateString() })}
                        </p>
                      </div>
                    </div>
                    <div className={styles.orgCardRight}>
                      <div className={styles.orgBadges}>
                        <StatusBadge status={org.status} />
                        <StatusBadge status={org.subscriptionPlan} />
                      </div>

                      <div className={styles.orgActions}>
                        {org.status !== "approved" && (
                          <button
                            className={styles.approveBtn}
                            onClick={() => handleApprove(org._id)}
                            disabled={actionLoading === org._id + "_approve"}
                          >
                            <FaThumbsUp /> {actionLoading === org._id + "_approve" ? "…" : t("sa.classic.orgs.approve", "Approve")}
                          </button>
                        )}
                        {org.status !== "rejected" && (
                          <button
                            className={styles.rejectOrgBtn}
                            onClick={() => setRejectTarget(org._id)}
                          >
                            <FaThumbsDown /> {t("sa.classic.orgs.reject", "Reject")}
                          </button>
                        )}
                      </div>

                      {org.status === "approved" && (
                        <>
                          <div className={styles.planRow}>
                            <label className={styles.planLabel}>{t("sa.classic.orgs.plan", "Plan:")}</label>
                            <select
                              className={styles.planSelect}
                              value={org.subscriptionPlan}
                              onChange={(e) => handlePlanChange(org._id, e.target.value)}
                            >
                              {PLAN_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
                            </select>
                          </div>
                          <button className={styles.viewDetailBtn} onClick={() => setDetailOrg(org)}>
                            <FaChartLine /> {t("sa.classic.orgs.viewDetail", "View Admin / Teachers / Students")}
                          </button>
                        </>
                      )}

                      {org.status === "rejected" && org.rejectionReason && (
                        <p className={styles.rejectedReason}>{t("sa.classic.orgs.reason", "Reason: {{reason}}", { reason: org.rejectionReason })}</p>
                      )}

                      {org.rejectionHistory?.length > 0 && (
                        <details className={styles.rejectionHistory}>
                          <summary>{t("sa.classic.orgs.history", "Rejection history ({{n}})", { n: org.rejectionHistory.length })}</summary>
                          {org.rejectionHistory.map((h, i) => (
                            <p key={i} className={styles.rejectedReason}>{new Date(h.rejectedAt).toLocaleString()}: {h.reason}</p>
                          ))}
                        </details>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── Admin Chat ── */}
        {section === "chat" && (
          <>
            <div className={styles.pageHeader}>
              <h1>{t("sa.classic.chat.adminTitle", "Admin Chat")}</h1>
              <p>{t("sa.classic.chat.adminSub", "Message org admins directly about their registration or organization.")}</p>
            </div>
            <ChatSection
              conversations={conversations}
              activeConvo={activeConvo}
              messages={convoMessages}
              draft={convoDraft}
              onOpen={openConversation}
              onDraftChange={setConvoDraft}
              onSend={handleSendConvo}
              sending={convoSending}
            />
          </>
        )}

        {/* ── Parent Chat ── */}
        {section === "parentchat" && (
          <>
            <div className={styles.pageHeader}>
              <h1>{t("sa.classic.chat.parentTitle", "Parent Chat")}</h1>
              <p>{t("sa.classic.chat.parentSub", "Message independent parents directly about their account or their kids.")}</p>
            </div>
            <ParentChatSection
              conversations={parentConversations}
              activeConvo={activeParentConvo}
              messages={parentConvoMessages}
              draft={parentConvoDraft}
              onOpen={openParentConversation}
              onDraftChange={setParentConvoDraft}
              onSend={handleSendParentConvo}
              sending={parentConvoSending}
            />
          </>
        )}

        {/* ── Contact Messages ── */}
        {section === "contact" && (
          <>
            <div className={styles.pageHeader}>
              <h1>{t("sa.classic.contact.title", "Contact Messages")}</h1>
              <div className={styles.filterRow}>
                {["all", "open", "in_progress", "resolved"].map((s) => (
                  <button
                    key={s}
                    className={`${styles.filterBtn} ${messageFilter === s ? styles.filterActive : ""}`}
                    onClick={() => handleMessageFilterChange(s)}
                  >
                    {t(`sa.classic.contact.filter.${s}`, s.replace("_", " "))}
                  </button>
                ))}
              </div>
            </div>

            {messages.length === 0 ? (
              <p className={styles.empty}>{messageFilter !== "all" ? t("sa.classic.contact.noneWithStatus", "No messages with status \"{{status}}\" found.", { status: messageFilter }) : t("sa.classic.contact.none", "No messages found.")}</p>
            ) : (
              <div className={styles.orgList}>
                {messages.map((m) => (
                  <div key={m._id} className={styles.messageCard}>
                    <div className={styles.messageHeader}>
                      <div>
                        <strong>{m.subject}</strong>
                        <p className={styles.orgMeta}>{m.name} ({m.role}) · {m.email}{m.orgName ? ` · ${m.orgName}` : ""}</p>
                      </div>
                      <StatusBadge status={m.status} />
                    </div>
                    <p className={styles.messageBody}>{m.message}</p>
                    {m.attachmentUrl && (
                      <a href={m.attachmentUrl} target="_blank" rel="noreferrer" className={styles.attachmentLink}>{t("sa.classic.contact.attachment", "View attachment")}</a>
                    )}
                    {m.reply && <p className={styles.replyText}><strong>{t("sa.classic.contact.reply", "Reply:")}</strong> {m.reply}</p>}
                    {m.status !== "resolved" && (
                      <div className={styles.replyRow}>
                        <textarea
                          className={styles.modalTextarea}
                          rows={2}
                          placeholder={t("sa.classic.contact.replyPh", "Write a reply…")}
                          value={replyDrafts[m._id] || ""}
                          onChange={(e) => setReplyDrafts((d) => ({ ...d, [m._id]: e.target.value }))}
                        />
                        <button
                          className={styles.approveBtn}
                          onClick={() => handleReply(m._id)}
                          disabled={actionLoading === m._id + "_reply"}
                        >
                          {actionLoading === m._id + "_reply" ? "…" : t("sa.classic.contact.replyResolve", "Reply & Resolve")}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── Reports ── */}
        {section === "reports" && (
          <>
            <div className={styles.pageHeader}><h1>{t("sa.classic.reports.title", "Reports & Analytics")}</h1></div>
            <div className={styles.statsGrid}>
              <StatCard label={t("sa.classic.stat.total", "Total Organizations")} value={stats.totalOrgs} icon={<FaBuilding />} color="#f7a825" />
              <StatCard label={t("sa.classic.stat.pending", "Pending")} value={stats.pendingOrgs} icon={<FaClock />} color="#4f8ef7" />
              <StatCard label={t("sa.classic.stat.approved", "Approved")} value={stats.approvedOrgs} icon={<FaCheckCircle />} color="#2ecc71" />
              <StatCard label={t("sa.classic.stat.rejected", "Rejected")} value={stats.rejectedOrgs} icon={<FaTimesCircle />} color="#e74c3c" />
            </div>
            <div className={styles.reportCards}>
              <div className={styles.reportCard}>
                <h3>{t("sa.classic.reports.rateTitle", "Platform Approval Rate")}</h3>
                <p className={styles.bigNum}>
                  {stats.totalOrgs > 0
                    ? Math.round((stats.approvedOrgs / stats.totalOrgs) * 100)
                    : 0}%
                </p>
                <p className={styles.reportDesc}>{t("sa.classic.reports.rateText", "of registered organizations have been approved.")}</p>
              </div>
              <div className={styles.reportCard}>
                <h3>{t("sa.classic.reports.queueTitle", "Pending Queue")}</h3>
                <p className={styles.bigNum}>{stats.pendingOrgs}</p>
                <p className={styles.reportDesc}>{t("sa.classic.reports.queueText", "organizations awaiting review.")}</p>
              </div>
            </div>
            <div className={styles.reportNote}>
              <FaChalkboardTeacher /> {t("sa.classic.reports.note", "Open an approved organization from the Organizations tab to view teacher and student performance data.")}
            </div>
          </>
        )}

        {/* ── Settings ── */}
        {section === "settings" && (
          <>
            <div className={styles.pageHeader}>
              <h1>{t("sa.classic.settings.title", "System Settings")}</h1>
              <button className={styles.addSettingBtn} onClick={() => { setSettingError(""); setSettingModal(true); }}>
                {t("sa.classic.settings.add", "+ Add Setting")}
              </button>
            </div>
            {settings.length === 0 ? (
              <p className={styles.empty}>{t("sa.classic.settings.none", "No global settings configured yet. Add your first setting.")}</p>
            ) : (
              <div className={styles.settingsTable}>
                <div className={styles.settingsHeader}>
                  <span>{t("sa.classic.setting.key", "Key")}</span><span>{t("sa.classic.setting.value", "Value")}</span><span>{t("sa.classic.setting.description", "Description")}</span>
                </div>
                {settings.map((s) => (
                  <div key={s._id} className={styles.settingRow}>
                    <span className={styles.settingKey}>{s.key}</span>
                    <span className={styles.settingValue}>{String(s.value)}</span>
                    <span className={styles.settingDesc}>{s.description || "—"}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Reject modal */}
      {rejectTarget && (
        <RejectModal
          onConfirm={handleRejectConfirm}
          onClose={() => setRejectTarget(null)}
          loading={actionLoading === "reject"}
        />
      )}

      {/* Setting modal */}
      {settingModal && (
        <SettingModal
          onSave={handleSaveSetting}
          onClose={() => setSettingModal(false)}
          loading={actionLoading === "setting"}
          serverError={settingError}
        />
      )}

      {/* Org detail drawer */}
      {detailOrg && (
        <OrgDetailModal org={detailOrg} get={get} token={token} onClose={() => setDetailOrg(null)} />
      )}

    </div>
  );
};

export default SuperAdminDashboard;
