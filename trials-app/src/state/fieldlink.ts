/**
 * Hand a trial track to the field page (gps.html), to lay it on the real field.
 *
 * The field page is a separate plain page, so it gets everything ready-made, in GPS coordinates:
 * the track to lay (line, corners, articles, step pieces, the walking route to its start flag) and every
 * other track of the trial (laid or still to be laid, with cross tracks), the fields, access paths and the
 * assembly point. It is stored in localStorage under FIELD_KEY just before the field page opens.
 * Only a layout on the real map has GPS coordinates; on the grid or an uploaded image this returns null.
 */
import { fieldsOf, getPaths } from '../engine/field';
import { resName } from '../engine/cards';
import type { Model, TrialState } from '../engine/types';
import { toLL } from './coords';

export const FIELD_KEY = 'trk-trial-field';

export function fieldPackage(st: TrialState, M: Model, id: string) {
  if (st.map.mode !== 'satellite') return null;
  const t = M.tracks.find((x) => x.id === id);
  if (!t || !t.geo) return null;
  const ll = (p: [number, number]) => toLL(st, p);
  const g = t.geo;
  return {
    v: 1,
    trial: { date: st.settings.date, key: 'tracking-trial-manager-v8' },
    live: st.share ? st.share.id : null,
    pace: st.settings.pace,
    target: {
      id: t.id,
      no: t.no,
      short: t.lv.short,
      color: t.lv.color,
      paces: g.total,
      aging: t.aging,
      layer: resName(t),
      res: t.res,
      pts: g.pts.map(ll),
      pp: g.pp,
      legs: g.legs.map((l) => ({ start: l.start, paces: l.paces, semi: l.type === 'semi' })),
      corners: g.corners.map((c) => ({ ll: ll(c.pt), pace: c.pace, dir: c.dir, acute: c.acute })),
      articles: g.articles.map((a) => ({ ll: ll(a.pt), pace: a.pace, n: a.n })),
      approach: t.approach ? t.approach.path.map(ll) : null,
    },
    tracks: M.tracks
      .filter((x) => x.geo && x.id !== t.id)
      .map((x) => ({
        id: x.id,
        no: x.no,
        short: x.lv.short,
        color: x.lv.color,
        laid: x.act.le != null,
        laying: x.act.ls != null && x.act.le == null,
        pts: x.geo!.pts.map(ll),
        cross: x.geo!.cross.map((c) => [ll(c.a), ll(c.b)]),
      })),
    ownCross: g.cross.map((c) => [ll(c.a), ll(c.b)]),
    fields: fieldsOf(st).map((f) => f.map(ll)),
    paths: getPaths(st).map((p) => p.pts.map(ll)),
    base: st.map.base ? ll(st.map.base) : null,
  };
}
