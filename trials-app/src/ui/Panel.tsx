import { useEffect, useRef, useState } from 'react';
import {
  events, fieldsOf, fmt, getPaths, groupSizeFor, hasField, LEVELS, liveEvents, LKEYS, needOf, pathField, rng, totalArea, trackCard,
} from '../engine';
import { pathLen, polyArea } from '../engine/geometry';
import type { LevelKey, MapMode, Settings } from '../engine/types';
import { nowMin, hm } from '../engine/util';
import { store } from '../state/store';
import { liveUrl } from '../state/live';
import { ArmButton, LevelSelect, LvTag, Note, NumInput, useStore } from './common';
import * as I from '../i18n';
import { tj } from './tj';

export const TABS: [string, string][] = [
  ['comp', I.t('נבחנים')], ['field', I.t('שטח ומפה')], ['draw', I.t('קבוצות והגרלות')], ['sched', I.t('לו״ז')], ['cards', I.t('כרטיסי מניחים')], ['live', I.t('בקרה חיה')], ['share', I.t('שיתוף')], ['set', I.t('הגדרות')],
];

export function Panel() {
  const { st } = useStore();
  const tab = st.ui.tab;
  return (
    <aside className="panel">
      <nav className="tabs" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => store.setTab(k)}>
            {l}
          </button>
        ))}
      </nav>
      <div className="tabbody" role="tabpanel">
        {tab === 'comp' && <Competitors />}
        {tab === 'field' && <FieldTab />}
        {tab === 'draw' && <Draws />}
        {tab === 'sched' && <Schedule />}
        {tab === 'cards' && <Cards />}
        {tab === 'live' && <Live />}
        {tab === 'share' && <><LiveShare /><Share /></>}
        {tab === 'set' && <SettingsTab />}
      </div>
    </aside>
  );
}

function Competitors() {
  const { st } = useStore();
  const [h, setH] = useState('');
  const [d, setD] = useState('');
  const [lv, setLv] = useState<LevelKey>('FPR1');
  const [bulk, setBulk] = useState('');
  const hRef = useRef<HTMLInputElement>(null);
  const ex = st.competitors.some((c) => c.example);
  const counts = LKEYS.map((k) => [k, st.competitors.filter((c) => c.level === k).length] as const).filter((x) => x[1]);
  const add = () => {
    if (store.addCompetitor(h, d, lv)) {
      setH('');
      setD('');
      hRef.current?.focus();
    }
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  };
  return (
    <>
      {ex && (
        <div className="box ex">
          <Note><b>{I.t('רשימת דוגמה.')}</b> {I.t('הנבחנים כאן הם לדוגמה בלבד, כדי שתראו איך המערכת עובדת.')}</Note>
          <div className="row"><button className="btn sm" type="button" onClick={() => store.clearExample()}>{I.t('מחק את הדוגמה')}</button></div>
        </div>
      )}
      <div className="row">
        {counts.length ? counts.map(([k, n]) => <span key={k} className="pill"><LvTag k={k} /> {n}</span>) : <span className="note">{I.t('אין נבחנים עדיין.')}</span>}
      </div>
      <div className="box">
        <h4>{I.t('הוספת נבחן')}</h4>
        <div className="row">
          <input ref={hRef} placeholder={I.t('שם המוביל')} aria-label={I.t('שם המוביל')} style={{ flex: '1 1 120px' }} value={h} onChange={(e) => setH(e.target.value)} onKeyDown={onKey} />
          <input placeholder={I.t('שם הכלב')} aria-label={I.t('שם הכלב')} style={{ flex: '1 1 90px' }} value={d} onChange={(e) => setD(e.target.value)} onKeyDown={onKey} />
          <LevelSelect value={lv} onChange={setLv} label={I.t('רמה')} />
          <button className="btn pri" type="button" onClick={add}>{I.t('הוסף')}</button>
        </div>
      </div>
      <details className="box">
        <summary>{I.t('הדבקת רשימה')}</summary>
        <Note>{I.t('שורה לכל נבחן: מוביל, כלב, רמה. רמות: FPR1 FPR2 FPR3 FH1 FH2 FH3.')}</Note>
        <textarea placeholder={I.lang === 'he' ? 'דנה כהן, לונה, FPR3' : 'Anna Weber, Luna, FPR3'} aria-label={I.t('רשימת נבחנים')} value={bulk} onChange={(e) => setBulk(e.target.value)} />
        <div className="row">
          <button className="btn" type="button" onClick={() => { if (store.bulkAdd(bulk)) setBulk(''); }}>{I.t('הוסף את כולם')}</button>
        </div>
      </details>
      <div className="tw">
        <table data-testid="competitors">
          <thead><tr><th>{I.t('מוביל')}</th><th>{I.t('כלב')}</th><th>{I.t('רמה')}</th><th /></tr></thead>
          <tbody>
            {st.competitors.map((c) => (
              <tr key={c.id}>
                <td>{c.handler}</td>
                <td>{c.dog}</td>
                <td><LevelSelect value={c.level} label={I.t('רמה')} onChange={(k) => store.setCompetitorLevel(c.id, k)} /></td>
                <td><button className="btn sm ghost" type="button" aria-label={I.t('מחק')} onClick={() => store.deleteCompetitor(c.id)}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function FieldTab() {
  const S = useStore();
  const { st, M, tx } = S;
  const m = st.map, s = st.settings;
  const [q, setQ] = useState('');
  const [calibD, setCalibD] = useState(100);
  const FL = m.fields.map((f, i) => ({ f, i })).filter((x) => x.f && x.f.length > 2);
  const DP = m.paths.map((p, i) => ({ p, i })).filter((x) => x.p && x.p.length >= 2);
  const PS = getPaths(st);
  const plen = PS.reduce((a, x) => a + pathLen(x.pts), 0);
  const byField = (k: number) => M.tracks.filter((t) => t.geo && t.geo.fi === k).length;
  const modes: [MapMode, string][] = [['satellite', I.t('מפה אמיתית')], ['image', I.t('תמונת אוויר')], ['schematic', I.t('רשת סכמטית')]];
  return (
    <>
      <div className="box">
        <h4>{I.t('סוג מפה')}</h4>
        <div className="seg" role="group">
          {modes.map(([k, l]) => (
            <button key={k} type="button" aria-pressed={m.mode === k} onClick={() => store.setMode(k)}>{l}</button>
          ))}
        </div>
        {tx.tilesOK === false && <Note style={{ color: 'var(--warn)' }}>{I.t('שרתי המפה האמיתית לא נגישים מהדפדפן הזה כרגע. אפשר לעבוד עם תמונת אוויר שתעלו, או עם הרשת הסכמטית.')}</Note>}
        {m.mode === 'schematic' && <Note>{I.t('רשת של 50 מ׳ ללא רקע, לתכנון לפני שבחרתם שטח.')}</Note>}
        {m.mode === 'image' && (
          <>
            <Note>{I.t('העלו צילום מסך של השטח מ-govmap או Google Earth, ואז כיילו קנה מידה לפי שתי נקודות שהמרחק ביניהן ידוע.')}</Note>
            <input type="file" accept="image/*" aria-label={I.t('תמונת אוויר')} onChange={(e) => { const f = e.target.files?.[0]; if (f) store.uploadImage(f); }} />
            <div className="row">
              <button className="btn sm" type="button" disabled={!m.image} onClick={() => store.startDraw('calib')}>{I.t('כיול קנה מידה')}</button>
              {m.image && <span className="note mono">{I.t('{0} מ׳ לפיקסל', m.image.scale.toFixed(3))}</span>}
            </div>
            {tx.calibPts.length === 2 && (
              <div className="row">
                <label className="fld">
                  {I.t('המרחק האמיתי בין שתי הנקודות (מ׳)')}
                  <input type="number" min={1} step={1} value={calibD} onChange={(e) => setCalibD(+e.target.value)} />
                </label>
                <button className="btn pri sm" type="button" onClick={() => store.calibrate(calibD)}>{I.t('החל')}</button>
                <button className="btn sm" type="button" onClick={() => store.cancelDraw()}>{I.t('בטל')}</button>
              </div>
            )}
            {tx.drawMode === 'calib' && <Note>{I.t('לחצו על שתי נקודות במפה.')}</Note>}
          </>
        )}
        {m.mode === 'satellite' && (
          <>
            <h4>{I.t('חיפוש מקום')}</h4>
            <div className="row">
              <input placeholder={I.t('למשל: מושב בית חלקיה, או 31.84, 34.80')} aria-label={I.t('חיפוש מקום')} style={{ flex: '1 1 180px' }} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') store.search(q); }} />
              <button className="btn sm" type="button" onClick={() => store.search(q)}>{I.t('חפש')}</button>
              <button className="btn sm" type="button" onClick={() => store.myLocation()}>{I.t('המיקום שלי')}</button>
            </div>
            <div className="row">
              {typeof tx.searchRes === 'string' ? <span className="note">{tx.searchRes}</span> : (tx.searchRes || []).map((r, i) => (
                <button key={i} className="btn sm" type="button" onClick={() => store.goTo(r.ll)}>{r.label}</button>
              ))}
            </div>
            <Note>{I.t('מצאו את המקום, סמנו את גבולות השטח שבחרתם ואת שביל הגישה, והמסלולים יוצבו בתוכו לפי קנה המידה האמיתי.')}</Note>
          </>
        )}
      </div>
      <div className="box">
        <h4>{I.t('1. שטחי המסלולים')}</h4>
        <div className="row">
          <button className="btn" type="button" onClick={() => store.startDraw('field')}>{FL.length ? I.t('סמן שטח נוסף') : I.t('סמן שטח')}</button>
          <button className="btn" type="button" onClick={() => store.startDraw('base')}>{I.t('קבע נקודת כינוס')}</button>
        </div>
        <Note>{I.t('לחצו על פינות השטח לפי הסדר; אורך כל צלע מוצג על המפה. לחיצה כפולה או "סיים" מסיימת. אפשר לסמן כמה שטחים: המסלולים ממלאים אותם לפי סדר הסימון. אחר כך אפשר לגרור כל פינה, והמסלולים מוצבים מחדש.')}</Note>
        {FL.length > 0 && (
          <>
            <div className="tw">
              <table data-testid="fields">
                <thead><tr><th>{I.t('שטח')}</th><th>{I.areaUnit()}</th><th>{I.t('מסלולים')}</th><th /></tr></thead>
                <tbody>
                  {FL.map((x, k) => (
                    <tr key={x.i}>
                      <td>{I.t('שטח {0}', k + 1)}</td>
                      <td className="num">{I.areaNum(polyArea(x.f))}</td>
                      <td className="num">{byField(x.i)}</td>
                      <td><ArmButton label={I.t('מחק')} onConfirm={() => store.deleteField(x.i)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {FL.length > 1 && <div className="row"><ArmButton className="btn sm" label={I.t('מחק את כל השטחים')} armedLabel={I.t('לחצו שוב כדי למחוק')} onConfirm={() => store.clearFields()} /></div>}
            {FL.length === 1 && <div className="row"><ArmButton className="btn sm" label={I.t('מחק את השטח והשבילים')} armedLabel={I.t('לחצו שוב כדי למחוק')} onConfirm={() => store.clearFields()} /></div>}
          </>
        )}
        <FitBox />
      </div>
      <div className="box">
        <h4>{I.t('2. שבילי גישה')}</h4>
        <div className="row"><button className="btn" type="button" onClick={() => store.startDraw('path')}>{DP.length ? I.t('סמן שביל נוסף') : I.t('סמן שביל גישה')}</button></div>
        {DP.length > 0 && (
          <div className="tw">
            <table data-testid="paths">
              <thead><tr><th>{I.t('שביל')}</th><th>שטח</th><th>{I.t('אורך')}</th><th /></tr></thead>
              <tbody>
                {DP.map((x, k) => {
                  const fi = pathField(st, x.p);
                  const fk = FL.findIndex((y) => y.i === fi);
                  return (
                    <tr key={x.i}>
                      <td>{I.t('שביל {0}', k + 1)}</td>
                      <td>{fk >= 0 ? I.t('שטח {0}', fk + 1) : <span className="note">{I.t('מחוץ לשטח')}</span>}</td>
                      <td className="num">{I.t('{0} מ׳', Math.round(pathLen(x.p)))}</td>
                      <td><ArmButton label={I.t('מחק')} onConfirm={() => store.deletePath(x.i)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Note>
          {I.t('כל שביל משויך לשטח שהוא עובר בו. בשטח שאין בו שביל מסומן נוצר שביל אוטומטי במקביל לצלע הארוכה; בשטח עמוק השביל עובר באמצע או שיש כמה שבילים, עם מסלולים משני הצדדים.')}
          {PS.length > 0 && <> {tj('סה״כ {0} שבילים, {1} מ׳.', PS.length, <b className="mono">{Math.round(plen)}</b>)}</>} {I.t('המסלולים מסודרים לאורך השבילים זה לצד זה: כל מסלול נכנס מהשביל ויוצא בחזרה לכיוונו, והבא מתחיל {0} מ׳ אחרי היציאה.', s.sep)}
        </Note>
      </div>
      <div className="box">
        <h4>{I.t('3. הצבה')}</h4>
        <div className="row">
          <button className="btn pri" type="button" onClick={() => store.regen(true)}>{I.t('צור מסלולים מחדש')}</button>
          <label className="row note"><input type="checkbox" checked={st.ui.showRoutes} onChange={(e) => store.toggleRoutes(e.target.checked)} /> {I.t('הצג את כל נתיבי ההליכה')}</label>
        </div>
        {M.tracks.length > 0 && <Note>{I.t('{0} מתוך {1} מסלולים ממוקמים.', M.tracks.filter((t) => t.geo).length, M.tracks.length)}</Note>}
        <Note>{I.t('מרווח של {0} מ׳ לפחות בין כל חלקי המסלולים, {1} מ׳ בין השביל לדגל ההתחלה, {2} מ׳ מגבול השטח ו-{3} מ׳ בין צלעות לא סמוכות של אותו מסלול.', s.sep, s.setback, s.edge, s.intraSep)}</Note>
      </div>
    </>
  );
}

function FitBox() {
  const { st, M } = useStore();
  if (!M.tracks.length) return null;
  const N = needOf(st, M.tracks);
  const G = st.lastGen;
  const FF = fieldsOf(st);
  const DPi = st.map.paths.map((_p, i) => i).filter((i) => (st.map.paths[i] || []).length >= 2);
  const pn = (i: number) => I.t('שביל {0}', DPi.indexOf(i) + 1);
  const shallow = G && !(G.closePaths || []).length ? (Object.entries(G.depthNeed || {}) as [LevelKey, number][]).filter(([, d]) => !G.depth || d > G.depth * 0.9) : [];
  return (
    <div className="box" style={{ background: 'var(--surface)' }} data-testid="fit">
      <h4>{I.t('התאמת השטח לנבחנים')}</h4>
      <Note>
        {tj('ל-{0} הנבחנים צריך בערך {1}: חזית של כ-{2} מ׳ לאורך שביל הגישה (או חצי מזה אם יש שטח משני צדי השביל), ועומק של כ-{3} מ׳ מהשביל.', M.tracks.length, <b className="mono">{I.area(N.dunam * 1000)}</b>, <b className="mono">{N.front}</b>, <b className="mono">{N.depth}</b>)}
      </Note>
      {!hasField(st) ? (
        <Note>{I.t('עוד לא סומן שטח.')}</Note>
      ) : (
        <>
          <Note>
            {FF.length > 1 ? I.t('{0} שטחים, יחד', FF.length) : I.t('השטח שסומן:')} <b className="mono">{I.area(totalArea(st))}</b>
            {G && G.frontage ? <>{tj(' · חזית {0} מ׳ · עומק ממוצע {1} מ׳', <b className="mono">{G.frontage}</b>, <b className="mono">{G.depth}</b>)}</> : null}.
          </Note>
          {G && G.byLevel && (
            <>
              <div className="tw">
                <table>
                  <thead><tr><th>{I.t('רמה')}</th><th>{I.t('נכנסו')}</th><th /></tr></thead>
                  <tbody>
                    {(Object.entries(G.byLevel) as [LevelKey, { need: number; placed: number }][]).map(([k, b]) => (
                      <tr key={k}>
                        <td><LvTag k={k} /></td>
                        <td className="num">{b.placed} / {b.need}</td>
                        <td>{b.placed === b.need ? <span className="pill ok">{I.t('נכנס')}</span> : <span className="pill bad">{I.t('חסרים {0}', b.need - b.placed)}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {G.fails ? (
                <>
                  <Note style={{ color: 'var(--bad)' }}>{tj('{0} מסלולים לא נכנסו. כדי להכניס אותם צריך עוד כ-{1} מ׳ של חזית לאורך השביל, או שטח גם בצד השני של השביל.', G.fails, <b className="mono">{G.extra}</b>)}</Note>
                  {(G.closePaths || []).map((c, i) => (
                    <Note key={i} style={{ color: 'var(--bad)' }}>{I.t('{0} ו{1} קרובים מדי זה לזה ({2} מ׳). המסלולים של כל שביל יכולים להגיע רק עד חצי הדרך לשביל השני, ולכן צריך לפחות כ-{3} מ׳ ביניהם. מחקו אחד מהם או הרחיקו אותו.', pn(c.a), pn(c.b), c.d, c.need)}</Note>
                  ))}
                  {shallow.length > 0 && (
                    <Note style={{ color: 'var(--bad)' }}>{I.t('השטח רדוד מדי ל-{0}. העומק הממוצע מהשביל כאן {1} מ׳; בחרו שטח עמוק יותר או סמנו את השביל בצד אחר של השטח.', shallow.map(([k, d]) => I.t('{0} (צריך כ-{1} מ׳)', LEVELS[k].short, d)).join(', '), G.depth)}</Note>
                  )}
                </>
              ) : (
                <Note style={{ color: 'var(--ok)' }}>{I.t('כל המסלולים נכנסו בשטח שסומן.')}</Note>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function Draws() {
  const { st, M } = useStore();
  const s = st.settings;
  const sizes: [number, string][] = [[0, I.t('אוטומטי')], [3, '3'], [6, '6']];
  const name = (id: string) => st.competitors.find((x) => x.id === id)?.handler || '';
  return (
    <>
      <Note>{I.t('במסלולים עצמיים (FPr 1, FH 1) אין הגרלה. במסלולי מניח זר, מסלולי הקבוצה מונחים בזה אחר זה, כל מסלול סמוך ככל האפשר לזמן היציאה של הכלב שלו, וההגרלה נערכת מיד אחרי שהמסלול האחרון בקבוצה הונח. בגלל שההגרלה באה אחרי כל ההנחות, המסלול הראשון בקבוצה ממתין יותר מהמינימום, ולכן קבוצה קטנה יותר מקצרת את ההמתנה.')}</Note>
      <div className="row">
        <span className="note">{I.t('גודל קבוצה')}</span>
        <div className="seg">
          {sizes.map(([n, l]) => <button key={n} type="button" aria-pressed={s.groupSize === n} onClick={() => store.setGroupSize(n)}>{l}</button>)}
        </div>
      </div>
      {!s.groupSize && (
        <Note>{I.t('אוטומטי: 6 רק ברמה שבה ההשהייה ארוכה מספיק כדי לשפוט 5 כלבים בזמן הנחת הקבוצה, אחרת 3.')} {I.t('כרגע:')} {LKEYS.filter((k) => !LEVELS[k].own && st.competitors.some((c) => c.level === k)).map((k) => LEVELS[k].short + ' ' + groupSizeFor(st, k)).join(' · ')}</Note>
      )}
      {M.groups.filter((g) => g.noDraw).map((g) => (
        <div key={g.id} className="box">
          <b><LvTag k={g.level} /> {g.single ? I.t('נבחן יחיד, ללא הגרלה') : I.t('מסלול עצמי, ללא הגרלה')}</b>
          <Note>{g.single ? I.t('בקבוצה יש נבחן אחד, ולכן אין צורך בהגרלה.') : I.t('כל מוביל מניח את המסלול שלו בזמן שנקבע לו, ויוצא לפי סדר ההנחה.')}</Note>
          <div className="tw">
            <table>
              <thead><tr><th>{I.t('מסלול')}</th><th>{I.t('הנחה')}</th><th>{I.t('יציאה')}</th><th>{I.t('מוביל')}</th></tr></thead>
              <tbody>
                {g.seq.map((t) => (
                  <tr key={t.id}>
                    <td className="num">{t.no}</td>
                    <td className="num">{fmt(t.layStart)}</td>
                    <td className="num">{fmt(t.start)}</td>
                    <td>{t.comp ? `${t.comp.handler} · ${t.comp.dog}` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      {M.groups.filter((g) => !g.noDraw).map((g) => (
        <div key={g.id} className="box" data-testid={'group-' + g.id}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <b><LvTag k={g.level} /> {I.t('קבוצה {0}/{1}', g.index + 1, g.count)}</b>
            {s.judges > 1 && (
              <select aria-label={I.t('שופט')} value={g.judge} onChange={(e) => store.setGroupJudge(g.id, +e.target.value)}>
                {Array.from({ length: s.judges }, (_, j) => <option key={j} value={j}>{I.t('שופט {0}', j + 1)}</option>)}
              </select>
            )}
          </div>
          <Note style={{ fontVariantNumeric: 'tabular-nums' }}>{I.t('הנחה {0} · הגרלה {1} · כלב ראשון {2}', rng(g.layMin, g.layMax), fmt(g.layMax), fmt(g.firstStart))}</Note>
          <Note>{I.t('מניח זר: ההגרלה קובעת איזה נבחן עובד באיזה מסלול. המסלולים נעבדים לפי סדר ההנחה.')}</Note>
          <div className="tw">
            <table>
              <thead><tr><th>{I.t('יציאה')}</th><th>{I.t('שעה')}</th><th>{I.t('מסלול')}</th><th>{I.t('נבחן')}</th></tr></thead>
              <tbody>
                {g.seq.map((t, i) => (
                  <tr key={t.id}>
                    <td className="num">{i + 1}</td>
                    <td className="num">{fmt(t.start)}</td>
                    <td className="num">{t.no}</td>
                    <td>{t.comp ? `${t.comp.handler} · ${t.comp.dog}` : <span className="note">{I.t('טרם הוגרל')}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row">
            {g.draw ? (
              <>
                <span className="note">{I.t('הוגרל ב-{0}', new Date(g.draw.at).toLocaleTimeString(I.locale, { hour: '2-digit', minute: '2-digit' }))}</span>
                <button className="btn sm" type="button" onClick={() => store.undraw(g.id)}>{I.t('בטל הגרלה')}</button>
              </>
            ) : (
              <button className="btn pri sm" type="button" onClick={() => store.draw(g.id)}>{I.t('ערוך הגרלה')}</button>
            )}
          </div>
          {!g.draw && <Note>{I.t('משתתפים: {0}', g.members.map(name).join(', '))}</Note>}
        </div>
      ))}
    </>
  );
}

const KIND_LABEL = { lay: '', cross: '', judge: I.t('יציאת כלב'), draw: I.t('הגרלה') } as const;

function Schedule() {
  const { M } = useStore();
  const ev = events(M);
  return (
    <>
      <div className="row">
        <button className="btn" type="button" onClick={() => store.copy(store.scheduleText(false))}>{I.t('העתק לו״ז למשתתפים')}</button>
        <button className="btn" type="button" onClick={() => store.copy(store.scheduleText(true))}>{I.t('העתק לו״ז מלא')}</button>
      </div>
      <div className="tw">
        <table data-testid="schedule">
          <thead><tr><th>{I.t('שעה')}</th><th>{I.t('אירוע')}</th><th>{I.t('אחראי')}</th></tr></thead>
          <tbody>
            {ev.map((e, i) => (
              <tr key={i}>
                <td className="num">{fmt(e.t)}</td>
                <td>
                  <LvTag k={e.level} /> {KIND_LABEL[e.kind] ? <b>{e.text}</b> : e.text}
                </td>
                <td>{e.who}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Cards() {
  const { st, M, tx } = useStore();
  const onRealMap = st.map.mode === 'satellite';
  // the tracks' ages move on by themselves
  const [, tick] = useState(0);
  useEffect(() => { const iv = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(iv); }, []);
  useEffect(() => {
    if (!tx.scrollCard || !st.ui.sel) return;
    const t = M.tracks.find((x) => x.id === st.ui.sel);
    if (t) document.getElementById('card-' + t.no)?.scrollIntoView({ block: 'nearest' });
    tx.scrollCard = false;
  });
  return (
    <>
      <div className="row"><button className="btn" type="button" onClick={() => store.copy(store.cardsText())}>{I.t('העתק את כל הכרטיסים')}</button></div>
      {!onRealMap && <Note>{I.t('הנחה בשטח זמינה כשהמסלולים מוצבים על המפה האמיתית.')}</Note>}
      <Note>{I.t('כל כרטיס מיועד למניח העקבות או למוביל שמניח בעצמו. הכיוונים בפורמט מצפן: 0° צפון, 90° מזרח{0}.', st.map.mode !== 'satellite' ? I.t(' (בתמונה ובסכמה: צפון כלפי מעלה)') : '')}</Note>
      {M.tracks.slice().sort((a, b) => a.no - b.no).map((t) => (
        <div key={t.id} className={'card' + (st.ui.sel === t.id ? ' sel' : '')} id={'card-' + t.no}>
          <div className="hd">
            <LvTag k={t.level} />
            <b>{I.t('מסלול {0}', t.no)}</b>
            <span className="note mono">{fmt(t.layStart)}</span>
            {t.act.ls != null && (
              <span className={'pill ' + (t.act.le != null ? 'ok' : 'warn')} data-testid={'laystate-' + t.no}>
                {t.act.le != null ? I.t('הונח') : I.t('בהנחה')}{(t.act as { by?: string }).by ? ' · ' + I.t('מניח: {0}', (t.act as { by?: string }).by!) : ''}
              </span>
            )}
            {t.act.le != null && t.act.js == null && (() => {
              // how long the track has lain, and when it reaches its ageing time
              const age = Math.max(0, Math.floor(nowMin(st.settings.date) - t.act.le!)), left = Math.ceil(t.aging - age);
              return (
                <span className={'pill ' + (left <= 0 ? 'ok' : 'warn')} data-testid={'age-' + t.no}>
                  {left > 0 ? I.t('בן {0} דק׳ · מוכן בעוד {1} דק׳', age, left) : I.t('בן {0} דק׳ · מוכן לגישוש', age)}
                </span>
              );
            })()}
            <button className="btn sm" type="button" onClick={() => store.copy(trackCard(t, st.settings))}>{I.t('העתק')}</button>
            <button className="btn sm ghost" type="button" onClick={() => store.select(t.id)}>{I.t('הצג במפה')}</button>
            <button className="btn sm pri" type="button" disabled={!onRealMap || !t.geo} title={!onRealMap ? I.t('הנחה בשטח זמינה כשהמסלולים מוצבים על המפה האמיתית.') : undefined} onClick={() => store.layInField(t.id)}>{I.t('הנח בשטח')}</button>
          </div>
          <pre>{trackCard(t, st.settings)}</pre>
        </div>
      ))}
    </>
  );
}

function Live() {
  const { st, M } = useStore();
  const [manual, setManual] = useState<Record<string, string>>({});
  if (!st.live)
    return (
      <div className="box">
        <Note>{I.t('במצב חי כל לחיצה רושמת את השעה בפועל, והלו״ז של שאר המסלולים מתעדכן לפי השעה הנוכחית ולפי עיכובים.')}</Note>
        <div className="row"><button className="btn pri" type="button" onClick={() => store.toggleLive()}>{I.t('הפעל מצב חי')}</button></div>
      </div>
    );
  const ev = liveEvents(M).slice(0, 40);
  return (
    <>
      <Note>{I.t('אירועים פתוחים לפי סדר הזמנים. אפשר להזין שעה ידנית לפני הלחיצה.')}</Note>
      {ev.length ? ev.map((e) => {
        const key = e.track.id + e.k;
        return (
          <div key={key} className={'ev' + (e.t < M.NOW - 1 ? ' late' : '')} data-testid="live-ev">
            <span className="t">{fmt(e.t)}</span>
            <span><LvTag k={e.track.level} /> {e.text}</span>
            <div className="acts">
              <input type="time" aria-label={I.t('שעה ידנית')} value={manual[key] || ''} onChange={(x) => setManual({ ...manual, [key]: x.target.value })} />
              <button className="btn sm pri" type="button" onClick={() => {
                const v = manual[key] ? store.timeFor(e.track.id, e.k, manual[key]) ?? hm(manual[key]) : undefined;
                store.mark(e.track.id, e.k, v);
              }}>{e.label}</button>
              {e.undo && <button className="btn sm" type="button" onClick={() => store.unmark(e.track.id, e.undo!)}>{I.t('בטל')}</button>}
            </div>
          </div>
        );
      }) : <Note>{I.t('אין אירועים פתוחים.')}</Note>}
      <div className="row"><ArmButton className="btn sm" label={I.t('מחק את כל הרישומים בפועל')} armedLabel={I.t('לחצו שוב לאישור')} onConfirm={() => store.resetActuals()} /></div>
    </>
  );
}

function LiveShare() {
  const { st, tx } = useStore();
  const sh = st.share;
  const ta = useRef<HTMLTextAreaElement>(null);
  const url = sh ? liveUrl(sh.id) : '';
  const ago = tx.liveAt ? Math.max(0, Math.round((Date.now() - tx.liveAt) / 1000)) : null;
  return (
    <div className="box" data-testid="live-share">
      <h4>{I.t('שיתוף בזמן אמת')}</h4>
      {!sh && (
        <>
          <Note>{I.t('לעבודה עם כמה מניחים: כל מי שפותח את הקישור (מחובר לחשבון) רואה את המבחן שלכם, וזמני ההנחה שנרשמים אצל כל אחד, גם מ"הנח בשטח", מגיעים לכולם תוך שניות. שינויים שלכם בפריסה מגיעים אליהם לבד.')}</Note>
          <div className="row"><button className="btn pri" type="button" onClick={() => store.startLive()}>{I.t('התחל שיתוף בזמן אמת')}</button></div>
        </>
      )}
      {sh && (
        <>
          <Note>{sh.owner
            ? I.t('המבחן משותף. שלחו את הקישור למניחים; מי שפותח אותו מצטרף.')
            : I.t('אתם מחוברים למבחן של המארגן. זמנים שנרשמים כאן ובשטח מגיעים לכולם, ושינויי פריסה מגיעים מהמארגן.')}</Note>
          <Note>{tx.liveErr ? I.t('אין חיבור כרגע. זמנים שנרשמים נשמרים במכשיר ויישלחו כשיחזור החיבור.')
            : ago != null ? I.t('עודכן לפני {0} שניות.', ago) : I.t('מתחבר…')}</Note>
          <div className="row">
            <button className="btn" type="button" onClick={async () => { if (!(await store.copy(url))) { ta.current?.focus(); ta.current?.select(); } }}>{I.t('העתק')}</button>
            {'share' in navigator && <button className="btn" type="button" onClick={() => navigator.share({ title: I.t('מבחן גישוש'), url }).catch(() => {})}>{I.t('שלח…')}</button>}
            <ArmButton className="btn" label={sh.owner ? I.t('סיים את השיתוף') : I.t('התנתק מהשיתוף')} armedLabel={I.t('לחצו שוב לאישור')} onConfirm={() => store.stopLive()} />
          </div>
          <textarea ref={ta} readOnly aria-label={I.t('קישור לשיתוף בזמן אמת')} value={url} rows={2} />
        </>
      )}
    </div>
  );
}

function Share() {
  const { tx } = useStore();
  const ta = useRef<HTMLTextAreaElement>(null);
  const hosted = /^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname);
  const url = tx.shareUrl;
  return (
    <div className="box">
      <h4>{I.t('קישור שיתוף')}</h4>
      <Note>{I.t('הקישור מכיל את כל המבחן: נבחנים, שטחים ושבילים, מסלולים, הגרלות, לו״ז וזמנים שנרשמו. מי שפותח אותו מקבל את אותה פריסה על המפה במכשיר שלו, בלי התקנה ובלי הרשמה.')}</Note>
      <Note>{I.t('זו תמונת מצב של הרגע שבו יצרתם את הקישור. שינויים שתעשו אחר כך לא יגיעו למי שכבר פתח אותו, וצריך לשלוח קישור חדש.')}</Note>
      {!hosted && <Note style={{ color: 'var(--warn)' }}>{I.t('המערכת פתוחה כאן מהמחשב המקומי, ולכן קישור ממנה לא ייפתח אצל אחרים. צרו את הקישור מהאתר ב-GitHub Pages.')}</Note>}
      <div className="row">
        <button className="btn pri" type="button" onClick={() => store.makeShare()}>{I.t('צור קישור')}</button>
        {url && (
          <>
            <button className="btn" type="button" onClick={async () => { if (!(await store.copy(url))) { ta.current?.focus(); ta.current?.select(); } }}>{I.t('העתק')}</button>
            {'share' in navigator && <button className="btn" type="button" onClick={() => navigator.share({ title: I.t('מבחן גישוש'), url }).catch(() => {})}>{I.t('שלח…')}</button>}
          </>
        )}
      </div>
      {url && (
        <>
          <textarea ref={ta} readOnly aria-label={I.t('קישור השיתוף')} value={url} />
          <Note>{I.t('אורך הקישור: {0} תווים.', url.length.toLocaleString(I.locale))}</Note>
          {url.includes('#s=') && (
            <Note style={{ color: 'var(--warn)' }}>
              {I.t('הקישור ארוך כי הוא כולל את צורת כל המסלולים: הם הוצבו בגרסה קודמת של המערכת או שונו אחרי ההצבה. כדי לקבל קישור קצר, לחצו "צור מסלולים מחדש" בלשונית "שטח ומפה" (המסלולים יוצבו מחדש) וצרו קישור שוב.')}
            </Note>
          )}
        </>
      )}
    </div>
  );
}

function SettingsTab() {
  const { st, tx } = useStore();
  const s = st.settings;
  const [io, setIo] = useState('');
  const num = (k: keyof Settings, l: string, step = 1, min = 0) => (
    <>
      <label htmlFor={'s-' + k}>{l}</label>
      <NumInput id={'s-' + k} value={s[k] as number} step={step} min={min} onCommit={(v) => store.setSetting(k, v)} />
    </>
  );
  return (
    <>
      <div className="box">
        <h4>{I.t('צוות')}</h4>
        <div className="grid2">
          {num('judges', I.t('שופטים'), 1, 1)}
          {num('layers', I.t('מניחי עקבות (מסלולי מניח זר)'), 1, 1)}
          {num('crossLayers', I.t('מניחי עקבות חוצות'), 1, 1)}
          {num('ownParallel', I.t('מסלולים עצמיים שמונחים במקביל (רמות שונות)'), 1, 1)}
        </div>
      </div>
      <div className="box">
        <h4>{I.t('קצב ומרחקים')}</h4>
        <div className="grid2">
          {num('pace', I.t('אורך צעד (מ׳)'), 0.05, 0.5)}
          {num('layRate', I.t('קצב הנחה (צעדים לדקה)'), 5, 30)}
          {num('walkKmh', I.t('מהירות הליכה בשטח (קמ״ש)'), 0.5, 1)}
          {num('detour', I.t('מקדם עיקוף להליכה'), 0.1, 1)}
          {num('changeover', I.t('החלפה בין כלבים לשופט (דק׳)'), 1, 0)}
          {num('drawBuf', I.t('זמן להגרלה אחרי הנחה (דק׳)'), 1, 0)}
          {num('sep', I.t('מרחק מינימלי בין מסלולים (מ׳)'), 1, 5)}
          {num('intraSep', I.t('מרחק בין צלעות לא סמוכות (מ׳)'), 1, 10)}
          {num('edge', I.t('מרחק מגבול השטח (מ׳)'), 1, 0)}
          {num('walkBuf', I.t('מרחק בטיחות להולכים ממסלול (מ׳)'), 1, 3)}
          {num('crossExt', I.t('המשך העקבה החוצה מעבר לצלע (מ׳)'), 1, 16)}
          {num('crossClear', I.t('מרחק עקבה חוצה ממסלולים אחרים (מ׳)'), 1, 5)}
          {num('semiR', I.t('רדיוס חצי העיגול ב-FH 3 (מ׳)'), 1, 20)}
          {num('setback', I.t('מרחק דגל ההתחלה מהשביל (מ׳)'), 1, 5)}
        </div>
      </div>
      <div className="box">
        <h4>{I.t('רמות')}</h4>
        <Note>{I.t('השהייה מינימלית לפי התקנון; אפשר רק להאריך. זמן עבודה משוער משמש לתכנון, ובמצב חי מוחלף בזמן בפועל.')}</Note>
        <div className="tw">
          <table>
            <thead><tr><th>{I.t('רמה')}</th><th>{I.t('צעדים')}</th><th>{I.t('השהייה')}</th><th>{I.t('מרבי')}</th><th>{I.t('משוער')}</th></tr></thead>
            <tbody>
              {LKEYS.map((k) => {
                const lv = LEVELS[k];
                return (
                  <tr key={k}>
                    <td><LvTag k={k} /></td>
                    <td className="num">{lv.paces}</td>
                    <td><NumInput value={s.aging[k]} min={lv.aging} step={5} label={I.t('השהייה {0}', lv.short)} onCommit={(v) => store.setAging(k, v)} /></td>
                    <td className="num">{lv.work}</td>
                    <td><NumInput value={s.est[k]} min={3} max={lv.work} step={1} label={I.t('זמן משוער {0}', lv.short)} onCommit={(v) => store.setEst(k, v)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <h4>{I.t('סדר השיפוט')}</h4>
        <ol className="order">
          {s.levelOrder.map((k, i) => (
            <li key={k}>
              <LvTag k={k} />
              <button className="btn sm ghost" type="button" aria-label={I.t('למעלה')} disabled={i === 0} onClick={() => store.moveLevel(i, -1)}>▲</button>
              <button className="btn sm ghost" type="button" aria-label={I.t('למטה')} disabled={i === s.levelOrder.length - 1} onClick={() => store.moveLevel(i, 1)}>▼</button>
            </li>
          ))}
        </ol>
        <label className="row note">
          <input type="checkbox" checked={s.autoOrder} onChange={(e) => store.setAutoOrder(e.target.checked)} /> {I.t('סדר שיפוט אוטומטי: המערכת בוחרת את הסדר שמקצר את המבחן ואת ההמתנה מעבר להשהייה')}
        </label>
      </div>
      <div className="box">
        <h4>{I.t('גיבוי')}</h4>
        <Note>{I.t('הנתונים נשמרים בדפדפן הזה בלבד. להעברה למכשיר אחר השתמשו בלשונית "שיתוף", או העתיקו גיבוי והדביקו אותו שם.')}</Note>
        <div className="row">
          <button className="btn sm" type="button" onClick={() => store.copy(store.exportText())}>{I.t('העתק גיבוי')}</button>
          <button className="btn sm" type="button" onClick={() => { if (store.importText(io)) setIo(''); }}>{I.t('טען גיבוי מהתיבה')}</button>
          <ArmButton className="btn sm" label={I.t('התחל מאפס')} armedLabel={I.t('לחצו שוב לאישור')} onConfirm={() => store.reset()} />
        </div>
        <textarea placeholder={I.t('הדביקו כאן גיבוי')} aria-label={I.t('גיבוי')} value={io} onChange={(e) => setIo(e.target.value)} />
        {tx.saveNote && <Note style={{ color: 'var(--warn)' }}>{tx.saveNote}</Note>}
      </div>
      <p className="src">
        {I.t('מקורות:')} <a href="https://www.fci.be/medias/UTI-REG-IGP-en-2025-22401.pdf" target="_blank" rel="noopener">FCI-IGP Regulations 2025</a> ·{' '}
        <a href="https://adrk.de/attachments/article/2625/Modifizierung%20PO%202025.pdf" target="_blank" rel="noopener">{I.t('תיקון 5.1.2026 (השהייה ב-IFH 1 ל-60 דק׳)')}</a>
      </p>
    </>
  );
}
