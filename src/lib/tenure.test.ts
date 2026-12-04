import test from "node:test";
import assert from "node:assert/strict";
import { tenure } from "./tenure";
import type { ExperienceEntry } from "@/types/experience";

const entry = (dates: Partial<ExperienceEntry>): ExperienceEntry => ({ id: "x", type: "work", organization: "X", position: "Y", ...dates });
const now = new Date(2026, 11, 5);

test("full dates give years and months", () => {
  assert.equal(tenure(entry({ startDate: "March 28, 2026", endDate: "November 9, 2026" }), now), "8 mos");
  assert.equal(tenure(entry({ startDate: "February 1, 2025", current: true }), now), "1 yr and 10 mos");
});

test("year-only dates never claim months", () => {
  assert.equal(tenure(entry({ startDate: "2023", endDate: "2026" }), now), "about 3 yrs");
  assert.equal(tenure(entry({ startDate: "2025", current: true }), now), "about 1 yr");
  assert.equal(tenure(entry({ dateLabel: "2025–2027" }), now), "about 1 yr");
});
