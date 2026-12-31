// The words for a request, from the point of view of the person reading it
// (used by RequestInbox and anywhere a request is mentioned, e.g. a toast).
export function incomingText(t, r, viewer) {
  const name = r.from.name || r.from.email;
  const o = { name, group: r.group?.name || "", org: r.org?.name || "" };
  switch (`${r.from.role}>${viewer}`) {
    case "parent>student": return t("links.in.parentToKid", { defaultValue: "{{name}} wants to follow your learning", ...o });
    case "teacher>student": return t("links.in.teacherToKid", { defaultValue: "{{name}} invited you to join {{group}}", ...o });
    case "admin>student": return t("links.in.schoolToKid", { defaultValue: "{{org}} invited you to join", ...o });
    case "student>parent": return t("links.in.kidToParent", { defaultValue: "{{name}} asked you to follow their learning", ...o });
    case "student>teacher": return t("links.in.kidToTeacher", { defaultValue: "{{name}} wants to join your class", ...o });
    case "admin>teacher": return t("links.in.schoolToTeacher", { defaultValue: "{{org}} invited you to teach there", ...o });
    case "teacher>admin": return t("links.in.teacherToSchool", { defaultValue: "{{name}} wants to teach at your school", ...o });
    default: return t("links.in.other", { defaultValue: "{{name}} wants to connect with you", ...o });
  }
}

// A request that was sent to me and is no longer waiting: what I said, or how it ended.
export function answeredText(t, r) {
  const o = { name: (r.from.role === "admin" && r.org?.name) || r.from.name || r.from.email };
  if (r.status === "accepted") return t("links.answered.accepted", { defaultValue: "You said yes to {{name}}", ...o });
  if (r.status === "declined") return t("links.answered.declined", { defaultValue: "You said no thanks to {{name}}", ...o });
  if (r.status === "cancelled") return t("links.answered.cancelled", { defaultValue: "{{name}} took their request back", ...o });
  return t("links.answered.expired", { defaultValue: "The request from {{name}} ran out", ...o });
}

// A request between two other people that concerns me (a child I follow, my group, my school).
export function aroundText(t, r) {
  const o = { from: (r.from.role === "admin" && r.org?.name) || r.from.name || r.from.email, to: r.about || r.to.name || r.to.email, group: r.group?.name || "" };
  if (r.from.role === "student") return t("links.around.asked", { defaultValue: "{{from}} asked {{to}} to connect", from: r.about || o.from, to: r.to.name || r.to.email });
  if (r.from.role === "parent") return t("links.around.follow", { defaultValue: "{{from}} asked to follow {{to}}'s learning", ...o });
  return r.group ? t("links.around.inviteGroup", { defaultValue: "{{from}} invited {{to}} to {{group}}", ...o }) : t("links.around.invite", { defaultValue: "{{from}} invited {{to}} to join", ...o });
}

export function outgoingText(t, r) {
  const who = r.to.name ? `${r.to.name} (${r.to.email})` : r.to.email;
  const o = { who, group: r.group?.name || "", org: r.org?.name || "" };
  if (r.status === "accepted") return r.group ? t("links.out.acceptedGroup", { defaultValue: "{{who}} said yes · {{group}}", ...o }) : t("links.out.accepted", { defaultValue: "{{who}} said yes", ...o });
  if (r.status === "declined") return t("links.out.declined", { defaultValue: "{{who}} said no thanks", ...o });
  if (r.status === "expired") return t("links.out.expired", { defaultValue: "The request to {{who}} ran out", ...o });
  return r.group ? t("links.out.waitingGroup", { defaultValue: "Waiting for {{who}} · {{group}}", ...o }) : t("links.out.waiting", { defaultValue: "Waiting for {{who}} to accept", ...o });
}
