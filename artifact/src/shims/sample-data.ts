// The artifact never serves the bundled demo folder; its sample is the skill's Alex Rivera profile.
export const SAMPLE_ANCHOR_FALLBACK = "2026-06-16";
export function freshenSampleDates<T>(v: T): T { return v; }
export function bundledSampleDir(): string | null { return null; }
export function isBundledSampleDir(_d: string): boolean { return false; }
export function sampleAnchor(): string { return SAMPLE_ANCHOR_FALLBACK; }
