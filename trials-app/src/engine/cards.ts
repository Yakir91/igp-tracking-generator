import { dirName } from './geometry';
import { legAtPace } from './shapes';
import type { Settings, Track } from './types';
import { fmt, rng } from './util';
import * as I from '../i18n';

export const resName = (t: Track) => (t.pool === 'own' ? I.t('המוביל מניח בעצמו (רכז מפקח {0})', t.res + 1) : I.t('מניח עקבות {0}', t.res + 1));

export function compName(t: Track) {
  if (t.comp) return I.t('{0} עם {1}', t.comp.handler, t.comp.dog);
  return t.group.draw ? '—' : I.t('מסלול {0} בקבוצה {1} (טרם הוגרל)', t.no, t.group.id);
}

/** Instruction card for the tracklayer (or the handler laying an own track). */
export function trackCard(t: Track, s: Settings): string {
  const g = t.geo, lv = t.lv;
  const out: string[] = [];
  out.push(I.t('מסלול {0} · {1} ({2}) · {3} צעדים · {4} רגליים', t.no, lv.short, I.t(lv.heb), lv.paces, lv.legs));
  out.push(I.t('נבחן: {0}', compName(t)));
  out.push(I.t('{0} · הנחה {1}', resName(t), rng(t.layStart, t.layEnd)));
  out.push(I.t('השהייה מינימלית {0} דק׳ · יציאת הכלב {1} · גיל המסלול ביציאה {2} דק׳ · זמן עבודה מרבי {3} דק׳', t.aging, fmt(t.start), Math.round(t.age), lv.work));
  if (!g) {
    out.push('', I.t('אין עדיין מיקום בשטח. סמנו שטח ולחצו "צור מסלולים".'));
    return out.join('\n');
  }
  out.push('');
  if (t.approach) {
    const fr = t.approachFrom ? I.t('מנקודת היציאה של מסלול {0}', t.approachFrom.no) : I.t('מנקודת הכינוס');
    out.push(I.t('הגעה: {0}, {1} מ׳ בנתיב ההליכה המסומן{2}.', fr, Math.round(t.approach.len), t.approach.blocked ? I.t(' (⚠ לא נמצא נתיב בטוח, לבדוק בשטח)') : ''));
  }
  out.push(I.t('כניסה מהשביל: דגל ההתחלה {0} מ׳ מהשביל, ננעץ משמאל למשטח הריח. לעמוד רגע על המשטח ואז לצאת בהליכה טבעית לתוך השטח.', s.setback));
  g.legs.forEach((leg, i) => {
    if (i > 0) {
      const c = g.corners[i - 1];
      out.push(I.t('  פינה {0}: {1} {2}', i, c.dir > 0 ? I.t('ימינה') : I.t('שמאלה'), c.acute ? I.t('· זווית חדה {0}°', c.interior) : '90°'));
    }
    const arts = g.articles.filter((a) => legAtPace(g, a.pace) === i && a.pace < g.total).map((a) => I.t('חפץ {0} בצעד {1} של הרגל', a.n, a.pace - leg.start));
    if (leg.type === 'semi')
      out.push(I.t('רגל {0} (חצי עיגול): {1} צעדים, רדיוס {2} מ׳, מתעקל {3}, יציאה בכיוון {4}° ({5})', i + 1, leg.paces, s.semiR, leg.dir! > 0 ? I.t('ימינה') : I.t('שמאלה'), Math.round(leg.bearing), dirName(leg.bearing)));
    else out.push(I.t('רגל {0}: {1} צעדים · כיוון {2}° ({3})', i + 1, leg.paces, Math.round(leg.bearing), dirName(leg.bearing)) + (arts.length ? ' · ' + arts.join(', ') : ''));
  });
  out.push(I.t('סיום: חפץ {0} בסוף המסלול (צעד {1}). להמשיך לפחות 10 צעדים ישר, בכיוון {2}°, ולצאת אל השביל.', lv.articles, g.total, Math.round(g.exitBearing)));
  out.push(I.t('אין להניח חפצים בטווח 20 צעדים לפני או אחרי פינה. הליכה רגילה, בלי גרירת רגליים.'));
  if (g.cross && g.cross.length) out.push('', crossCard(t));
  return out.join('\n');
}

/** Instructions for the cross-track layer. */
export function crossCard(t: Track): string {
  const g = t.geo;
  if (!g || !g.cross || !g.cross.length) return '';
  const c = g.cross[0], tt = (t.crossT || [])[0], r = t.crossRoutes || [];
  const out: string[] = [];
  out.push(I.t('עקבה חוצה למסלול {0} ({1}) · מניח עקבות חוצות {2}', t.no, t.lv.short, (t.crossRes || 0) + 1));
  out.push(I.t('  הנחה {0}, כ-30 דק׳ לפני יציאת הכלב ({1}).', tt ? rng(tt.s, tt.e) : '—', fmt(t.start)));
  if (r[0]) out.push(I.t('  הגעה: {0} לנקודה A, {1} מ׳ בנתיב המסומן, בלי לדרוך על מסלולים{2}.', t.crossFrom || I.t('מנקודת הכינוס'), Math.round(r[0].len), r[0].blocked ? I.t(' (⚠ לבדוק בשטח)') : ''));
  out.push(I.t('  מנקודה A: {0} צעדים בקו ישר בכיוון {1}° ({2}).', c.paces, Math.round(c.bearing), dirName(c.bearing)));
  out.push(I.t('    בצעד {0} חוצים את רגל {1} (צעד {2} במסלול).', c.cx[0].atPace, c.cx[0].leg + 1, c.cx[0].pace));
  out.push(I.t('    בצעד {0} חוצים את רגל {1} (צעד {2} במסלול).', c.cx[1].atPace, c.cx[1].leg + 1, c.cx[1].pace));
  out.push(I.t('  מסיימים בנקודה B{0}. כל רגל נחצית פעם אחת בלבד.', r[1] ? I.t(' ויוצאים לשביל, {0} מ׳ בנתיב המסומן', Math.round(r[1].len)) : ''));
  return out.join('\n');
}
