/**
 * Live trials: one trial shared between the organiser and the track layers, through the account's database
 * (supabase/live.sql). The organiser's layout goes up whenever it changes; every phone records times
 * per track and reads everyone else's every few seconds. Times recorded with no signal wait in a queue
 * on the phone (LIVE_QUEUE, shared with the field page) and go up when the signal is back.
 */
import type { Actual, TrialState } from '../engine/types';

export interface LiveLink { id: string; owner: boolean; v: number }
export interface LiveRow { state: unknown; state_v: number; actuals: Record<string, Actual>; owner?: string }
export type LiveRec = (Actual & { by?: string }) | null;
interface Queued { id: string; track: string; rec: LiveRec | Record<string, Actual> }

export const LIVE_QUEUE = 'trk-live-queue';
export const LIVE_POLL_MS = 8000;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Client = any;
interface Account { enabled?: boolean; user?: { id: string; name: string } | null; state?: string; client?: () => Promise<Client> }
export const account = (): Account | null =>
  typeof window !== 'undefined' ? ((window as unknown as { account?: Account }).account ?? null) : null;

export const liveReady = () => !!(account()?.enabled && account()?.user && account()?.client);
/** The account loads its session a moment after the page; wait for it (or for "signed out"). */
export async function waitForAccount(ms = 12000): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const a = account();
    if (!a || !a.enabled) return false;
    if (a.user && a.client) return true;
    if (a.state === 'out') return false;
    await new Promise((r) => setTimeout(r, 200));
  }
  return liveReady();
}
async function client(): Promise<Client> {
  const a = account();
  if (!a?.client || !a.user) throw new Error('signed-out');
  return a.client();
}
const ok = <T>(r: { data: T; error: unknown }): T => {
  if (r.error) throw r.error;
  return r.data;
};

export function newLiveId(): string {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => abc[x % abc.length]).join('');
}
export const liveUrl = (id: string) => location.origin + location.pathname + '#live=' + id;
export const liveHash = (h: string) => /^#live=([A-Za-z0-9]{12,32})$/.exec(h)?.[1] ?? null;

export async function createLive(id: string, state: unknown, actuals: TrialState['actuals'], title: string) {
  const c = await client();
  ok(await c.from('live_trials').insert({ id, state, actuals, title, state_v: 1 }));
}
export async function joinLive(id: string): Promise<LiveRow | null> {
  const c = await client();
  if (!ok<boolean>(await c.rpc('live_join', { p_id: id }))) return null;
  return ok<LiveRow | null>(await c.from('live_trials').select('state,state_v,actuals,owner').eq('id', id).maybeSingle());
}
/** The times, and the layout too when it is newer than what this phone has. null: the trial was ended. */
export async function fetchLive(id: string, haveV: number): Promise<LiveRow | null> {
  const c = await client();
  const r = ok<{ state_v: number; actuals: Record<string, Actual> } | null>(await c.from('live_trials').select('state_v,actuals').eq('id', id).maybeSingle());
  if (!r) return null;
  if (r.state_v <= haveV) return { state: null, ...r };
  const s = ok<{ state: unknown; state_v: number } | null>(await c.from('live_trials').select('state,state_v').eq('id', id).maybeSingle());
  return s ? { ...r, ...s } : null;
}
export async function pushState(id: string, state: unknown, v: number) {
  const c = await client();
  ok(await c.from('live_trials').update({ state, state_v: v }).eq('id', id));
}
export async function endLive(id: string) {
  const c = await client();
  ok(await c.from('live_trials').delete().eq('id', id));
}

/* ---- times, queued so that none is lost with no signal ---- */
function readQ(): Queued[] {
  try { return JSON.parse(localStorage.getItem(LIVE_QUEUE) || '[]'); } catch { return []; }
}
function writeQ(q: Queued[]) {
  try { localStorage.setItem(LIVE_QUEUE, JSON.stringify(q)); } catch { /* full storage: kept in memory until reload */ }
}
/** Record one track's times (rec replaces the track's record; null removes it; track '*' replaces all). */
export function queueMark(id: string, track: string, rec: Queued['rec']) {
  const q = readQ().filter((x) => !(x.id === id && (x.track === track || track === '*')));
  q.push({ id, track, rec });
  writeQ(q);
}
export const pending = (id: string) => readQ().filter((x) => x.id === id);
let flushing: Promise<void> | null = null;
export function flushMarks(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    try {
      const c = await client();
      for (const m of readQ()) {
        try {
          ok(await c.rpc('live_mark', { p_id: m.id, p_track: m.track, p_rec: m.rec }));
        } catch (e) {
          // the trial was ended or this person is not in it: drop the mark; no signal: keep it for later
          const msg = String((e as { message?: string })?.message || e);
          if (!/not in this trial|organiser only/.test(msg)) throw e;
        }
        writeQ(readQ().filter((x) => !(x.id === m.id && x.track === m.track && JSON.stringify(x.rec) === JSON.stringify(m.rec))));
      }
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}
/** The server's times with this phone's not-yet-sent marks laid over them. */
export function withPending(id: string, server: Record<string, Actual>): Record<string, Actual> {
  let out: Record<string, Actual> = JSON.parse(JSON.stringify(server || {}));
  for (const m of pending(id)) {
    if (m.track === '*') out = JSON.parse(JSON.stringify(m.rec || {}));
    else if (!m.rec) delete out[m.track];
    else out[m.track] = Object.fromEntries(Object.entries(m.rec).filter(([, v]) => v != null)) as Actual;
  }
  return out;
}
