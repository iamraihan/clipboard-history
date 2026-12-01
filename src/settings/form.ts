/**
 * Converts Settings to and from what the Settings form edits (strings in user
 * units). Only parsing lives here; Rust checks the ranges and says why a value
 * is refused (`core::settings::apply_change`).
 */
import type { Limits } from "../lib/types";

const MB = 1024 * 1024;
/** Shown in the days field while "Keep forever" is on, used if it is turned off. */
const DEFAULT_AGE_DAYS = 30;

export interface LimitsForm {
  maxItems: string;
  keepForever: boolean;
  maxAgeDays: string;
  maxItemMb: string;
}

export function limitsToForm(l: Limits): LimitsForm {
  return {
    maxItems: String(l.maxItems),
    keepForever: l.maxAgeDays === null,
    maxAgeDays: String(l.maxAgeDays ?? DEFAULT_AGE_DAYS),
    maxItemMb: String(Math.round((l.maxItemBytes / MB) * 100) / 100),
  };
}

export type Parsed = { ok: true; limits: Limits } | { ok: false; error: string };

/** A non-negative whole number, or null for anything else (including ""). */
function wholeNumber(s: string): number | null {
  return /^\d+$/.test(s.trim()) ? Number(s.trim()) : null;
}

function positiveNumber(s: string): number | null {
  const t = s.trim();
  return /^\d*\.?\d+$/.test(t) ? Number(t) : null;
}

/** The Limits the form describes, or which field is not a number. */
export function formToLimits(f: LimitsForm): Parsed {
  const maxItems = wholeNumber(f.maxItems);
  if (maxItems === null) return { ok: false, error: "Items must be a whole number" };
  const days = f.keepForever ? null : wholeNumber(f.maxAgeDays);
  if (!f.keepForever && days === null) return { ok: false, error: "Days must be a whole number" };
  const mb = positiveNumber(f.maxItemMb);
  if (mb === null) return { ok: false, error: "Size must be a number of MB" };
  return { ok: true, limits: { maxItems, maxAgeDays: days, maxItemBytes: Math.round(mb * MB) } };
}
