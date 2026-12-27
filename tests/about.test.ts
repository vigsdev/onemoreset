import { describe, expect, it } from "vitest";
import { toFields } from "@/app/api/about/route";

const raw = { name: null, age_years: null, age_band: null, why: null, minutes: null, weight_kg: null };

describe("toFields", () => {
  it("turns an age into a band and minutes into the nearest plan length", () => {
    expect(toFields({ ...raw, name: " Meena ", age_years: 58, why: "joints", minutes: 12 })).toEqual({
      name: "Meena",
      age: "50s",
      why: "joints",
      minutes: 10,
      weightKg: null,
    });
  });
  it("uses the band when no number was said, and caps long days at 20 minutes", () => {
    expect(toFields({ ...raw, age_band: "60plus", minutes: 30 })).toMatchObject({ age: "60plus", minutes: 20 });
  });
  it("drops values out of range or outside the lists", () => {
    expect(toFields({ ...raw, age_years: 400, why: "fly" as never, minutes: 0, weight_kg: 900 })).toEqual({
      name: null,
      age: null,
      why: null,
      minutes: null,
      weightKg: null,
    });
  });
});
