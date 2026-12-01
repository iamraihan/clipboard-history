import { describe, expect, it } from "vitest";
import { formToLimits, limitsToForm } from "./form";

describe("limits form", () => {
  it("shows the default limits in user units and gives them back unchanged", () => {
    const limits = { maxItems: 100, maxAgeDays: null, maxItemBytes: 10 * 1024 * 1024 };
    const form = limitsToForm(limits);
    expect(form).toEqual({ maxItems: "100", keepForever: true, maxAgeDays: "30", maxItemMb: "10" });
    expect(formToLimits(form)).toEqual({ ok: true, limits });
  });

  it("refuses text that is not a whole number of items or days", () => {
    const form = { maxItems: "100", keepForever: false, maxAgeDays: "7", maxItemMb: "10" };
    expect(formToLimits({ ...form, maxItems: "abc" })).toEqual({ ok: false, error: "Items must be a whole number" });
    expect(formToLimits({ ...form, maxItems: "1.5" })).toEqual({ ok: false, error: "Items must be a whole number" });
    expect(formToLimits({ ...form, maxAgeDays: "" })).toEqual({ ok: false, error: "Days must be a whole number" });
    expect(formToLimits({ ...form, maxItemMb: "big" })).toEqual({ ok: false, error: "Size must be a number of MB" });
    expect(formToLimits({ ...form, keepForever: true, maxAgeDays: "" })).toMatchObject({ ok: true });
  });
});
