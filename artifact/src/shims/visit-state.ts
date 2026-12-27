// Browser stand-in for src/storage/visit-state.ts: same shape and rules, kept in the app store.
import { __rawStore, __emit } from "./file-store.js";

export const VISITS_FILENAME = ".visits.json";
export interface VisitActivity { tool: string; company: string; role?: string; at: string }
export interface VisitState { version: 1; lastSeen?: string; seenDigest?: string[]; recent?: VisitActivity[] }
const MAX_RECENT = 8;

export async function loadVisitState(): Promise<VisitState> {
  const raw = __rawStore().visits as VisitState | undefined;
  if (!raw || raw.version !== 1) return { version: 1 };
  return JSON.parse(JSON.stringify(raw));
}
export async function saveVisitState(state: VisitState): Promise<void> {
  __rawStore().visits = JSON.parse(JSON.stringify({ ...state, recent: (state.recent ?? []).slice(-MAX_RECENT) }));
  __emit("visits");
}
export function recordActivity(state: VisitState, activity: VisitActivity): VisitState {
  const company = activity.company.trim();
  if (!company) return state;
  const rest = (state.recent ?? []).filter((r) => r.company.toLowerCase() !== company.toLowerCase());
  return { ...state, recent: [...rest, { ...activity, company }].slice(-MAX_RECENT) };
}
