// Small shared pieces of the parent pages: a card title with its help behind the info button,
// the "More" list of a section, the way back from it, and which school added this parent.
import { createElement } from "react";
import { useTranslation } from "react-i18next";
import { FaChevronRight, FaChevronLeft, FaSchool } from "react-icons/fa";
import { InfoTip, fmtDate } from "../../components/dashboard";
import { isShortClass } from "./homeSummary";
import s from "./parent.module.css";

// <CardTitle id="x" info="Longer help">Title</CardTitle>: the help stays one tap away.
export function CardTitle({ as = "h2", id, info, children }) {
  const Tag = as;
  const { t } = useTranslation();
  if (!info) return <Tag id={id}>{children}</Tag>;
  return (
    <span className={s.titleTip}>
      <Tag id={id}>{children}</Tag>
      <InfoTip label={t("parent.info", { defaultValue: "More about this" })}>{info}</InfoTip>
    </span>
  );
}

// The last tab of a section: the pages a parent needs less often, one big row each.
// items: [{ key, icon, title, text, onClick, badge }]
export function MoreList({ items }) {
  return (
    <ul className={s.moreList}>
      {items.filter(Boolean).map(({ key, icon, title, text, onClick, badge }) => (
        <li key={key}>
          <button type="button" className={s.moreItem} data-sound="open" onClick={onClick}>
            <span className={s.moreIcon} aria-hidden="true">{createElement(icon)}</span>
            <span className={s.moreText}><strong>{title}</strong><span>{text}</span></span>
            {badge ? <span className={s.moreBadge}>{badge}</span> : null}
            <FaChevronRight aria-hidden="true" className={s.moreGo} />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function BackLink({ onClick, children }) {
  return <button type="button" className={s.backLink} data-sound="back" onClick={onClick}><FaChevronLeft aria-hidden="true" /> {children}</button>;
}

// "At Sunrise School · Class 4A · added you on 29 Dec 2026" for one child.
export function SchoolLines({ schools, childId }) {
  const { t } = useTranslation();
  const T = (k, d, o) => t(`parent.bySchool.${k}`, { defaultValue: d, ...o });
  const rows = (schools || []).filter((x) => x.childId === childId);
  if (!rows.length) return null;
  return rows.map((x) => (
    <p key={`${x.orgId}-${x.child}`} className={s.schoolLine}>
      <FaSchool aria-hidden="true" />
      <span>{[
        T("at", "At {{school}}", { school: x.school }),
        x.className && (isShortClass(x.className) ? T("class", "Class {{name}}", { name: x.className }) : x.className),
        x.addedAt && T("on", "added you on {{date}}", { date: fmtDate(String(x.addedAt).slice(0, 10), { style: "short" }) }),
      ].filter(Boolean).join(" · ")}</span>
    </p>
  ));
}

// Schools that added this parent for a child who is not linked (yet): who, and what is missing.
export function WaitingSchools({ schools }) {
  const { t } = useTranslation();
  const T = (k, d, o) => t(`parent.bySchool.${k}`, { defaultValue: d, ...o });
  const rows = (schools || []).filter((x) => x.state !== "linked");
  if (!rows.length) return null;
  const next = {
    waiting_for_learner: (n) => T("waitLearner", "Waiting for {{name}} to accept the school's invitation.", { name: n }),
    needs_child_email: (n) => T("waitEmail", "Waiting for the school to add {{name}}'s email.", { name: n }),
    ended: (n) => T("ended", "This link was stopped. Send {{name}} a request to follow them again.", { name: n }),
    none: () => T("soon", "Connecting now. This takes a minute."),
  };
  return (
    <ul className={s.waitSchools}>
      {rows.map((x) => (
        <li key={`${x.orgId}-${x.child}`} className={s.waitSchool}>
          <span className={s.schoolLogo} aria-hidden="true"><FaSchool /></span>
          <span className={s.schoolWho}>
            <strong>{T("addedYou", "{{school}} added you as {{name}}'s parent", { school: x.school, name: x.child })}</strong>
            <span className={s.schoolMeta}>{(next[x.state] || next.none)(x.child.split(" ")[0])}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
