import { useEffect, useState } from 'react';
import { dur, fmt, shareSummary, warnings } from '../engine';
import { store } from '../state/store';
import { useStore } from './common';
import { MapView } from './MapView';
import { Panel } from './Panel';
import { Timeline } from './Timeline';
import * as I from '../i18n';

export function App() {
  useEffect(() => {
    store.probeTiles();
    store.checkIncoming();
    const iv = setInterval(() => { if (store.st.live) store.recompute(); }, 30000);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && store.tx.drawMode) store.cancelDraw(); };
    document.addEventListener('keydown', onKey);
    return () => {
      clearInterval(iv);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
  const { tx } = useStore();
  return (
    <div className="app" dir={I.dir} lang={I.lang}>
      <Header />
      {tx.incoming && <ShareBanner />}
      {tx.liveInvite && <LiveBanner />}
      <Kpis />
      <div className="main">
        <Panel />
        <section className="stage">
          <MapView />
          <Timeline />
        </section>
      </div>
      {tx.busy && <div className="busy" role="status">{tx.busy}</div>}
    </div>
  );
}

function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const iv = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(iv);
  }, []);
  return <span className="clock" aria-live="off">{fmt(now.getHours() * 60 + now.getMinutes())}</span>;
}

function Header() {
  const { st } = useStore();
  const s = st.settings;
  return (
    <header className="top">
      <div className="brand">
        <span className="flag" aria-hidden="true" />
        <div>
          <h1>{I.t('מנהל מבחני גישוש')}</h1>
          <p className="sub">{I.t('לפי תקנון FCI-IGP 2025 ותיקון ועדת כלבי העבודה מ-5.1.2026')}</p>
        </div>
      </div>
      <div className="top-ctl">
        <label className="fld">
          {I.t('תאריך המבחן')}
          <input type="date" value={s.date} onChange={(e) => store.setDate(e.target.value)} />
        </label>
        <label className="fld">
          {I.t('תחילת הנחת עקבות')}
          <StartInput value={s.start} />
        </label>
        <button className={'btn live' + (st.live ? ' on' : '')} type="button" onClick={() => store.toggleLive()}>
          {st.live ? I.t('מצב חי פעיל') : I.t('הפעל מצב חי')}
        </button>
        <LivePill />
        <Clock />
        <label className="fld">
          {I.t('שפה')}
          <select value={I.lang} onChange={(e) => I.setLang(e.target.value as I.Lang)}>
            <option value="he">Hebrew</option>
            <option value="en">English</option>
            <option value="de">Deutsch</option>
          </select>
        </label>
      </div>
    </header>
  );
}

/** Start time commits when complete, so typing "0" then "8" doesn't reschedule at 00:00. */
function StartInput({ value }: { value: string }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => { if (v && v !== value) store.setStart(v); };
  return <input type="time" aria-label={I.t('תחילת הנחת עקבות')} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />;
}

function LiveBanner() {
  return (
    <section className="share-in" data-testid="live-banner">
      <span>{I.t('הוזמנתם למבחן משותף בזמן אמת: תראו את המסלולים של המארגן, וכל זמן הנחה שנרשם אצלכם או אצל מניחים אחרים יופיע אצל כולם. המבחן יחליף את המבחן שפתוח עכשיו במכשיר הזה.')}</span>
      <span className="row">
        <button className="btn pri" type="button" onClick={() => store.acceptLive()}>{I.t('הצטרף למבחן')}</button>
        <button className="btn" type="button" onClick={() => store.rejectLive()}>{I.t('השאר את שלי')}</button>
      </span>
    </section>
  );
}

export function LivePill() {
  const { st, tx } = useStore();
  if (!st.share) return null;
  const bad = tx.liveErr || (typeof navigator !== 'undefined' && !navigator.onLine);
  return (
    <span className={'pill livesync' + (bad ? ' warn' : ' ok')} role="status" data-testid="live-pill"
      title={bad ? I.t('אין חיבור כרגע. זמנים שנרשמים נשמרים במכשיר ויישלחו כשיחזור החיבור.') : I.t('מסונכרן עם כל המשתתפים')}>
      {bad ? I.t('בזמן אמת: אין חיבור') : I.t('בזמן אמת')}
    </span>
  );
}

function ShareBanner() {
  const { tx } = useStore();
  const sum = shareSummary(tx.incoming!);
  const nF = sum.fields, nC = sum.competitors;
  const when = new Date(sum.at).toLocaleString(I.locale, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
  return (
    <section className="share-in" data-testid="share-banner">
      <span>{I.t(nF === 1 ? 'התקבל מבחן משותף: {0} נבחנים, שטח אחד, תאריך המבחן {1}. נוצר ב-{2}.' : 'התקבל מבחן משותף: {0} נבחנים, {3} שטחים, תאריך המבחן {1}. נוצר ב-{2}.', nC, sum.date, when, nF)}</span>
      {sum.layoutMayDiffer && <span className="note">{I.t('הקישור נוצר בגרסה קודמת של המערכת: השטחים, הנבחנים והזמנים זהים, אבל המסלולים יוצבו מחדש ועשויים להיראות אחרת.')}</span>}
      <span className="row">
        <button className="btn pri" type="button" onClick={() => store.acceptShare()}>{I.t('פתח את המבחן המשותף')}</button>
        <button className="btn" type="button" onClick={() => store.rejectShare()}>{I.t('השאר את שלי')}</button>
      </span>
    </section>
  );
}

function Kpis() {
  const { st, M } = useStore();
  if (!M.tracks.length)
    return <section className="kpis" aria-label={I.t('סיכום')}><span className="note">{I.t('הוסיפו נבחנים כדי לבנות לו״ז.')}</span></section>;
  const firstDog = Math.min(...M.tracks.map((t) => t.start));
  const avgEx = M.tracks.reduce((a, t) => a + Math.max(0, t.excess), 0) / M.tracks.length;
  const kpi = (v: string | number, l: string) => <div className="kpi"><b>{v}</b><span>{l}</span></div>;
  return (
    <section className="kpis" aria-label={I.t('סיכום')} data-testid="kpis">
      {kpi(M.tracks.length, I.t('נבחנים'))}
      {kpi(fmt(M.firstLay), I.t('הנחה ראשונה'))}
      {kpi(fmt(firstDog), I.t('כלב ראשון'))}
      {kpi(fmt(M.lastEnd), I.t('סיום משוער'))}
      {kpi(dur(M.lastEnd - M.firstLay), I.t('משך כולל'))}
      {kpi(I.t('{0} דק׳', Math.round(avgEx)), I.t('המתנה ממוצעת מעבר להשהייה'))}
      <div className="warns">
        {warnings(st, M).map(([c, t], i) => <span key={i} className={'pill ' + c}>{t}</span>)}
      </div>
    </section>
  );
}
