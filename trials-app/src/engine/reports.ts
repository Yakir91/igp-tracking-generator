import { compName } from './cards';
import type { Actual, LevelKey, Model, Track, TrialState } from './types';
import * as I from '../i18n';

export interface ScheduleEvent {
  t: number;
  kind: 'lay' | 'cross' | 'judge' | 'draw';
  level: LevelKey;
  trackNo?: number;
  groupIndex?: number;
  text: string;
  who: string;
}

/** Everything that happens, in time order (for the schedule tab and the copied schedule). */
export function events(M: Model): ScheduleEvent[] {
  const ev: ScheduleEvent[] = [];
  for (const t of M.tracks) {
    ev.push({ t: t.layStart, kind: 'lay', level: t.level, trackNo: t.no, text: I.t('הנחת מסלול {0}', t.no), who: t.pool === 'own' ? (t.comp ? t.comp.handler : I.t('מוביל מקום {0}', t.slot + 1)) : I.t('מניח {0}', t.res + 1) });
    (t.crossT || []).forEach((c) => {
      if (!c.done) ev.push({ t: c.s, kind: 'cross', level: t.level, trackNo: t.no, text: I.t('עקבה חוצה למסלול {0}', t.no), who: I.t('מניח חוצות {0}', (t.crossRes || 0) + 1) });
    });
    ev.push({ t: t.start, kind: 'judge', level: t.level, trackNo: t.no, text: I.t('יציאת כלב במסלול {0}: {1}', t.no, compName(t)), who: I.t('שופט {0}', t.judge + 1) });
  }
  for (const g of M.groups)
    if (!g.noDraw) ev.push({ t: g.layMax + 0.01, kind: 'draw', level: g.level, groupIndex: g.index + 1, text: I.t('הגרלה, קבוצה {0}', g.index + 1), who: I.t('שופט {0}', g.judge + 1) });
  return ev.sort((a, b) => a.t - b.t);
}

export interface LiveEvent {
  t: number;
  track: Track;
  /** The step to record. */
  k: keyof Actual;
  text: string;
  label: string;
  /** Step to clear for "undo", when there is one. */
  undo?: keyof Actual;
}

/** Open steps of the live control, in time order. */
export function liveEvents(M: Model): LiveEvent[] {
  const ev: LiveEvent[] = [];
  for (const t of M.tracks) {
    const a = t.act;
    const nm = I.t('מסלול {0} · {1}', t.no, t.lv.short);
    if (a.ls == null) ev.push({ t: t.layStart, track: t, k: 'ls', text: I.t('הנחת {0} ({1})', nm, t.pool === 'own' ? I.t('מוביל') : I.t('מניח {0}', t.res + 1)), label: I.t('התחלת הנחה') });
    else if (a.le == null) ev.push({ t: t.layEnd, track: t, k: 'le', text: I.t('סיום הנחת {0}', nm), label: I.t('ההנחה הסתיימה'), undo: 'ls' });
    if (t.lv.cross && a.cs == null && a.le != null && t.crossT) ev.push({ t: t.crossT[t.crossT.length - 1].e, track: t, k: 'cs', text: I.t('עקבה חוצה ל{0}', nm), label: I.t('העקבה החוצה הונחה') });
    if (a.js == null && a.le != null) ev.push({ t: t.start, track: t, k: 'js', text: I.t('יציאת כלב ב{0}: {1}', nm, compName(t)), label: I.t('הכלב יצא') });
    else if (a.js != null && a.je == null) ev.push({ t: t.end, track: t, k: 'je', text: I.t('סיום עבודה ב{0}', nm), label: I.t('סיים'), undo: 'js' });
  }
  return ev.sort((a, b) => a.t - b.t);
}

export type Warn = ['ok' | 'warn' | 'bad', string];

/** Checks shown at the top of the page. */
export function warnings(st: TrialState, M: Model): Warn[] {
  const s = st.settings;
  const w: Warn[] = [];
  const J = Math.max(1, s.judges);
  for (let j = 0; j < J; j++) {
    const ph = M.tracks.filter((t) => t.judge === j).reduce((a, t) => a + t.lv.phases, 0);
    if (ph > 36) w.push(['bad', I.t('שופט {0}: {1} שלבים (מעל 36 ביום)', j + 1, ph)]);
  }
  const unplaced = M.tracks.filter((t) => !t.geo).length;
  if (unplaced) w.push(['bad', I.t('{0} מסלולים בלי מיקום בשטח', unplaced)]);
  const old = M.tracks.filter((t) => t.excess > 45).length;
  if (old) w.push(['warn', I.t('{0} מסלולים ממתינים מעל 45 דק׳ אחרי ההשהייה', old)]);
  const blocked = M.tracks.filter((t) => t.approach && t.approach.blocked).length;
  if (blocked) w.push(['warn', I.t('{0} נתיבי הליכה דורשים בדיקה', blocked)]);
  const noCross = M.tracks.filter((t) => t.lv.cross && t.geo && (!t.geo.cross || !t.geo.cross.length)).length;
  if (noCross) w.push(['bad', I.t('{0} מסלולים בלי עקבות חוצות', noCross)]);
  if (st.live) {
    const pend = M.groups.filter((g) => !g.noDraw && !g.draw && g.firstStart - M.NOW < 20).length;
    if (pend) w.push(['warn', I.t('{0} קבוצות ממתינות להגרלה', pend)]);
  }
  if (!w.length) w.push(['ok', I.t('כל הבדיקות עברו')]);
  return w;
}
