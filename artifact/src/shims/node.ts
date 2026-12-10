// Minimal stand-ins for the Node built-ins the bundled tool modules import.
export function join(...p: string[]): string { return p.filter(Boolean).join("/").replace(/\/+/g, "/"); }
export function dirname(p: string): string { return p.replace(/\/[^/]*$/, "") || "/"; }
export function basename(p: string): string { return p.replace(/^.*\//, ""); }
export function resolve(...p: string[]): string { return join(...p); }
export function randomUUID(): string { return globalThis.crypto.randomUUID(); }
export function fileURLToPath(u: string): string { return String(u); }
export function homedir(): string { return "~"; }
const no = (name: string) => () => { throw new Error(`${name} is not available in the Career Compass app`); };
export const readFile = no("readFile"), writeFile = no("writeFile"), mkdir = no("mkdir"), rename = no("rename"),
  copyFile = no("copyFile"), readdir = no("readdir"), rm = no("rm"), chmod = no("chmod"), stat = no("stat"),
  readFileSync = no("readFileSync"), readdirSync = no("readdirSync"), statSync = no("statSync"), watch = no("watch");
export function existsSync(): boolean { return false; }
export const execFile = no("execFile"), spawn = no("spawn");
export default { join, dirname, basename, resolve, randomUUID, existsSync };
