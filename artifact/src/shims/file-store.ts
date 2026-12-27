/**
 * Browser stand-in for src/storage/file-store.ts.
 *
 * The artifact runs the real Career Compass tool handlers in the page. They read
 * and write through this module, which keeps the same data shapes (CareerData,
 * Pipeline, JournalEntry) in memory instead of YAML on disk, and tells the page
 * after every write so it can persist the store (claude.ai artifact storage).
 * Same contract as the disk store: sections are validated, writes replace a whole
 * section, mutatePipeline skips no-op writes.
 */
import { z } from "zod";
import {
  CareerData, Pipeline, JournalEntry as JournalEntrySchema,
  Profile, Experience, Skill, Education, Project, Testimonial, NarrativeEntry, Story, Person,
} from "../../../src/schemas/career-schema.js";
import type { JournalEntry } from "../../../src/schemas/career-schema.js";

export interface Store {
  career: Record<string, unknown>;
  journal: JournalEntry[];
  pipeline: Pipeline;
  visits?: unknown;
  /** Up to BACKUP_RETENTION earlier versions per section, newest first: the disk store's .bak files. */
  backups?: Record<string, Array<{ name: string; takenAt: string; data: unknown }>>;
}

export function emptyStore(): Store {
  return { career: {}, journal: [], pipeline: { applications: [], lastUpdated: new Date().toISOString() } };
}

let store: Store = emptyStore();
const listeners: Array<(what: string) => void> = [];

export function __getStore(): Store { return JSON.parse(JSON.stringify(store)); }
export function __setStore(s: Partial<Store> | null | undefined): void {
  const e = emptyStore();
  store = {
    career: s?.career ?? e.career,
    journal: s?.journal ?? e.journal,
    pipeline: s?.pipeline ?? e.pipeline,
    visits: s?.visits,
    backups: s?.backups ?? {},
  };
}
export function __onChange(fn: (what: string) => void): void { listeners.push(fn); }
export function __rawStore(): Store { return store; }
/**
 * Checks a whole store (an Import) against the same schemas the tools read with.
 * Returns the first part that doesn't fit, or null when all of it does.
 */
export function validateStore(d: unknown): string | null {
  if (!d || typeof d !== "object" || Array.isArray(d)) return "the data";
  const x = d as Record<string, unknown>;
  // Names the first field that doesn't fit, e.g. "your history: skills 1 category".
  const where = (label: string, r: { success: boolean; error?: { issues: Array<{ path: PropertyKey[] }> } }) => {
    if (r.success) return null;
    const path = (r.error?.issues[0]?.path ?? []).map((k) => (typeof k === "number" ? String(k + 1) : String(k))).join(" ");
    return path ? `${label}: ${path}` : label;
  };
  const bad =
    where("the board", Pipeline.safeParse(x.pipeline)) ??
    (x.journal !== undefined ? where("the journal", z.array(JournalEntrySchema).safeParse(x.journal)) : null);
  if (bad) return bad;
  if (x.career !== undefined && (typeof x.career !== "object" || x.career === null || Array.isArray(x.career))) return "your history";
  const career = { ...((x.career as Record<string, unknown>) ?? {}), journal: x.journal ?? [] };
  const c = where("your history", CareerData.partial().safeParse(career));
  if (c) return c;
  const b = x.backups;
  if (b !== undefined && (typeof b !== "object" || b === null || Array.isArray(b) || Object.values(b).some((v) => !Array.isArray(v)))) return "the earlier versions";
  return null;
}
export function __emit(what: string): void { for (const l of listeners) { try { l(what); } catch { /* page handler */ } } }

export class CorruptDataError extends Error {
  readonly path: string;
  constructor(path: string, cause?: unknown) {
    super(`Saved data for ${path} couldn't be read.`);
    this.name = "CorruptDataError";
    this.path = path;
    (this as { cause?: unknown }).cause = cause;
  }
}
export function isCorruptDataError(e: unknown): e is CorruptDataError {
  return e instanceof CorruptDataError;
}

const chains = new Map<string, Promise<unknown>>();
export function withDataLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = chains.get(key) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  chains.set(key, next.catch(() => undefined));
  return next;
}

export function getDataDir(): string { return "your Career Compass app storage"; }
export function expandHome(raw: string): string { return raw; }
export const BACKUP_RETENTION = 5;

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** Keep the version a write is about to replace, as the disk store's atomic write does. */
function backup(section: string): void {
  const prev = store.career[section];
  if (prev === undefined) return;
  const now = new Date().toISOString();
  const name = `${section}.yaml.${now.replace(/:/g, "-").replace(".", "-")}.bak`;
  store.backups = store.backups ?? {};
  const list = store.backups[section] ?? [];
  store.backups[section] = [{ name, takenAt: now, data: clone(prev) }, ...list].slice(0, BACKUP_RETENTION);
}

export async function loadCareerData(): Promise<CareerData | null> {
  if (!store.career.profile) return null;
  const raw: Record<string, unknown> = { journal: store.journal };
  for (const s of ["profile", "experience", "skills", "education", "projects", "testimonials", "narrative", "stories", "people"]) {
    raw[s] = store.career[s] ?? (s === "profile" ? undefined : []);
  }
  try {
    return CareerData.parse(clone(raw));
  } catch (error) {
    throw new CorruptDataError("career", error);
  }
}

export async function unreadableCareerSections(): Promise<string[]> { return []; }

export const CAREER_SECTIONS = [
  "profile", "experience", "skills", "education", "projects", "testimonials",
  "narrative", "stories", "people",
] as const;
export type CareerSection = (typeof CAREER_SECTIONS)[number];

const SCHEMA: Record<CareerSection, z.ZodTypeAny> = {
  profile: Profile,
  experience: z.array(Experience),
  skills: z.array(Skill),
  education: z.array(Education),
  projects: z.array(Project),
  testimonials: z.array(Testimonial),
  narrative: z.array(NarrativeEntry),
  stories: z.array(Story),
  people: z.array(Person),
};

export async function saveCareerSection(section: string, data: unknown): Promise<void> {
  if (!(CAREER_SECTIONS as readonly string[]).includes(section)) {
    throw new Error(`Unknown career section "${section}". Expected one of: ${CAREER_SECTIONS.join(", ")}.`);
  }
  backup(section);
  store.career[section] = clone(data);
  __emit("career:" + section);
}

export type CareerSectionValueMap = Record<CareerSection, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function mutateCareerSection<S extends CareerSection>(
  section: S,
  mutator: (current: CareerSectionValueMap[S] | null) => CareerSectionValueMap[S] | Promise<CareerSectionValueMap[S]>,
): Promise<CareerSectionValueMap[S]> {
  if (!(CAREER_SECTIONS as readonly string[]).includes(section)) {
    throw new Error(`Unknown career section "${section}". Expected one of: ${CAREER_SECTIONS.join(", ")}.`);
  }
  return withDataLock("career:" + section, async () => {
    const raw = store.career[section];
    let current: CareerSectionValueMap[S] | null = null;
    if (raw !== undefined) {
      try { current = SCHEMA[section].parse(clone(raw)); } catch (e) { throw new CorruptDataError(section, e); }
    }
    const next = await mutator(current);
    backup(section);
    store.career[section] = clone(next);
    __emit("career:" + section);
    return next;
  });
}

export interface BackupInfo { name: string; takenAt: string; entries: number | null; }
export async function listCareerBackups(max = BACKUP_RETENTION): Promise<Array<{ file: string; section: string; backups: BackupInfo[] }>> {
  const out: Array<{ file: string; section: string; backups: BackupInfo[] }> = [];
  for (const section of CAREER_SECTIONS) {
    const list = (store.backups?.[section] ?? []).slice(0, max);
    if (!list.length) continue;
    out.push({ file: `${section}.yaml`, section, backups: list.map((b) => ({ name: b.name, takenAt: b.takenAt, entries: Array.isArray(b.data) ? b.data.length : 1 })) });
  }
  return out;
}
export class BackupRestoreError extends Error {
  constructor(message: string) { super(message); this.name = "BackupRestoreError"; }
}
export function isBackupRestoreError(e: unknown): e is BackupRestoreError { return e instanceof BackupRestoreError; }
export async function restoreCareerSection<S extends CareerSection>(section: S, backupName: string): Promise<{ previous: CareerSectionValueMap[S] | null; previousUnreadable: boolean; restored: CareerSectionValueMap[S] }> {
  if (!(CAREER_SECTIONS as readonly string[]).includes(section)) {
    throw new Error(`Unknown career section "${section}". Expected one of: ${CAREER_SECTIONS.join(", ")}.`);
  }
  return withDataLock("career:" + section, async () => {
    const list = store.backups?.[section] ?? [];
    const hit = list.find((b) => b.name === backupName);
    if (!hit) {
      throw new BackupRestoreError(list.length
        ? `"${backupName}" is not one of the backups of ${section}.yaml. Its backups are: ${list.map((b) => b.name).join(", ")}.`
        : `${section}.yaml has no backups to restore.`);
    }
    const checked = SCHEMA[section].safeParse(clone(hit.data));
    if (!checked.success) throw new BackupRestoreError(`${backupName} doesn't match the shape of ${section}, so it can't be restored.`);
    const previous = (store.career[section] ?? null) as CareerSectionValueMap[S] | null;
    backup(section);
    store.career[section] = clone(checked.data);
    __emit("career:" + section);
    return { previous: clone(previous), previousUnreadable: false, restored: clone(checked.data) as CareerSectionValueMap[S] };
  });
}

export async function loadJournal(): Promise<JournalEntry[]> {
  return z.array(JournalEntrySchema).parse(clone(store.journal));
}
export async function appendJournalEntry(entry: JournalEntry): Promise<JournalEntry[]> {
  return withDataLock("journal", async () => {
    store.journal = [...store.journal, clone(entry)];
    __emit("journal");
    return clone(store.journal);
  });
}

export async function loadPipeline(): Promise<Pipeline> {
  try {
    return Pipeline.parse(clone(store.pipeline));
  } catch (error) {
    throw new CorruptDataError("pipeline", error);
  }
}
export async function savePipelineUnlocked(pipeline: Pipeline): Promise<void> {
  store.pipeline = clone({ ...pipeline, lastUpdated: new Date().toISOString() });
  __emit("pipeline");
}
export async function mutatePipeline<T>(mutator: (pipeline: Pipeline) => T | Promise<T>): Promise<T> {
  return withDataLock("pipeline", async () => {
    const pipeline = await loadPipeline();
    const before = JSON.stringify(pipeline.applications);
    const result = await mutator(pipeline);
    if (JSON.stringify(pipeline.applications) !== before) await savePipelineUnlocked(pipeline);
    return result;
  });
}
