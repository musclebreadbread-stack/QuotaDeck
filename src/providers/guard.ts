/** Tiny hand-written schema guards (no zod: bundle size). Throwing BadShape -> "error.unexpected_response". */
export class BadShape extends Error {}

export type Json = unknown;

export function obj(v: Json, what = "object"): Record<string, Json> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new BadShape(what);
  return v as Record<string, Json>;
}
export function optObj(v: Json): Record<string, Json> | undefined {
  return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, Json>) : undefined;
}
export function num(v: Json, what = "number"): number {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) throw new BadShape(what);
  return n;
}
export function optNum(v: Json): number | undefined {
  if (v === null || v === undefined) return undefined;
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
}
export function optStr(v: Json): string | undefined {
  return typeof v === "string" ? v : undefined;
}
export function arr(v: Json): Json[] {
  return Array.isArray(v) ? v : [];
}
export function pct(v: Json, what = "percent"): number {
  const n = num(v, what);
  if (n < 0 || n > 1000) throw new BadShape(what);
  return Math.min(100, n);
}
export function isoOrUndef(v: Json): string | undefined {
  if (typeof v === "number") return new Date(v < 1e12 ? v * 1000 : v).toISOString();
  if (typeof v !== "string") return undefined;
  const t = Date.parse(v);
  return Number.isNaN(t) ? undefined : new Date(t).toISOString();
}
export function parseBody(body: string): Json {
  try {
    return JSON.parse(body);
  } catch {
    throw new BadShape("json");
  }
}
export const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
