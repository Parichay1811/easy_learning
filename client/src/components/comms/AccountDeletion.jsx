// "Delete my account" for grown-ups, and "Delete the organisation" for the admin who runs it
// (CMP-001). The same steps as deleting a child's account in the parent privacy centre: type
// to confirm, then 30 days to change your mind, then Learnigo erases everything
// (server: routes/account.js, services/dataRights.js).
//
//   <AccountDeletion role="parent" />                       the signed-in parent's account
//   <AccountDeletion role="admin" scope="organisation" />   the whole school or workspace
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, fmtDate } from '../dashboard';
import { api } from './commsApi';
import '../dashboard/tokens.css';
import s from './comms.module.css';

export default function AccountDeletion({ role, scope = 'account' }) {
  const { t } = useTranslation();
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState(null);
  const [asking, setAsking] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [reason, setReason] = useState('');
  const org = scope === 'organisation';

  const load = useCallback(() => api('/account/deletion', { role })
    .then((r) => { setState(r); setError(''); })
    .catch(() => setError(t('account.del.loadFailed', 'Could not load. Try again.'))), [role, t]);
  useEffect(() => { load(); }, [load]);

  if (error) return <section className={`${s.card} ${s.cardPad}`}><p className={s.err} role="alert">{error}</p></section>;
  if (!state) return null;
  // Only the admin who runs the organisation sees the organisation card.
  if (org && !state.runsOrganisation) return null;

  const open = org ? state.organisation : state.account;
  const name = state.runsOrganisation?.name || '';
  const word = org ? name : '';
  const due = (r) => fmtDate(String(r.dueAt).slice(0, 10), { style: 'long' });

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      await api('/account/deletion', { role, method: 'POST', body: { scope, confirm, reason } });
      setMsg({ ok: true, text: t('account.del.requested', 'Request received. It happens after {{days}} days; you can cancel until then.', { days: state.graceDays }) });
      setAsking(false); setConfirm(''); setReason('');
      load();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    }
  };
  const cancel = async () => {
    setMsg(null);
    try {
      await api(`/account/deletion/${open.id}`, { role, method: 'DELETE' });
      setMsg({ ok: true, text: t('account.del.cancelled', 'Cancelled. Nothing will be deleted.') });
      load();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    }
  };

  const title = org ? t('account.del.orgTitle', 'Delete {{name}}', { name }) : t('account.del.title', 'Delete your account');
  return (
    <section className={`${s.card} ${s.cardPad} ${s.dangerCard}`} aria-labelledby={`del-${scope}`}>
      <h2 id={`del-${scope}`} className={s.h2}>{title}</h2>
      {msg && <p className={msg.ok ? s.ok : s.err} role="status">{msg.text}</p>}
      {open ? (
        <>
          <p className={s.err}>{open.status === 'processing'
            ? t('account.del.processing', 'Approved. Everything will be erased on {{d}}.', { d: due(open) })
            : t('account.del.pending', 'Deletion requested. It happens on {{d}} unless you cancel.', { d: due(open) })}</p>
          {open.status === 'pending' && <Button variant="soft" onClick={cancel}>{t('account.del.cancel', 'Cancel the deletion')}</Button>}
        </>
      ) : !org && state.runsOrganisation ? (
        <p className={`${s.muted} ${s.small}`}>{t('account.del.runsOrg', 'You run {{name}}. To leave, delete the organisation below: your admin account goes with it.', { name })}</p>
      ) : !asking ? (
        <>
          <p className={`${s.muted} ${s.small}`} style={{ marginTop: 0 }}>{org
            ? t('account.del.orgIntro', 'Erases the organisation and everything it holds: classes, rosters, tests and results, questions, files, its teachers\' and staff accounts here. Learners keep their own accounts. You have {{days}} days to change your mind.', { days: state.graceDays })
            : t('account.del.intro', 'Erases your account and what you made or wrote here. You have {{days}} days to change your mind.', { days: state.graceDays })}</p>
          <button type="button" className={s.dangerBtn} onClick={() => setAsking(true)}>{org ? t('account.del.orgStart', 'Delete the organisation…') : t('account.del.start', 'Delete my account…')}</button>
        </>
      ) : (
        <form onSubmit={submit}>
          <label className={s.field}><span>{t('account.del.why', 'Why are you leaving? (optional)')}</span>
            <input className={s.input} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
          </label>
          <label className={s.field}><span>{org ? t('account.del.typeOrg', 'Type {{name}} to confirm', { name: word }) : t('account.del.typeEmail', 'Type your email address to confirm')}</span>
            <input className={s.input} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
          </label>
          <div className={s.row}>
            <button type="submit" className={s.dangerBtn} disabled={!confirm.trim()}>{t('account.del.confirm', 'Request deletion')}</button>
            <Button type="button" variant="ghost" onClick={() => setAsking(false)}>{t('account.del.keep', 'Keep it')}</Button>
          </div>
        </form>
      )}
    </section>
  );
}
