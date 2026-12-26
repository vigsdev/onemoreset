import { describe, expect, it } from "vitest";
import { plateText, readLabel } from "@/lib/meal/label";

describe("readLabel", () => {
  it("uses per-serving numbers when printed", () => {
    const r = readLabel({ product: "Peanuts", serving_g: 30, protein_per_serving_g: 7.7, kcal_per_serving: 176, protein_per_100g: 25.8 }, { protein_per_serving_g: [0.7, 0.4, 0.8, 0.45] }, { protein_per_serving_g: 0.99 });
    expect(r).toMatchObject({ protein: 7.7, kcal: 176, per: "serving", servingG: 30, box: [0.7, 0.4, 0.8, 0.45] });
  });
  it("works out a serving from per-100 g", () => {
    const r = readLabel({ serving_g: 40, protein_per_100g: 12.5, kcal_per_100g: 400 }, {}, {});
    expect(r).toMatchObject({ protein: 5, kcal: 160, per: "serving" });
  });
  it("falls back to per 100 g with no serving size", () => {
    expect(readLabel({ protein_per_100g: 9, kcal_per_100g: 350 }, {}, {})).toMatchObject({ protein: 9, kcal: 350, per: "100g", servingG: null });
  });
  it("returns null when there is no protein", () => {
    expect(readLabel({ product: "Water" }, {}, {})).toBeNull();
  });
  it("ignores negative or non-numbers", () => {
    expect(readLabel({ protein_per_serving_g: -3 }, {}, {})).toBeNull();
  });
});

describe("plateText", () => {
  it("joins portion and name for the meal parser", () => {
    expect(plateText([{ name: "white rice", portion: "1 cup" }, { name: "carrot poriyal", portion: "half cup" }])).toBe(
      "1 cup white rice, half cup carrot poriyal",
    );
  });
  it("skips empty dishes and copes with nothing", () => {
    expect(plateText([{ name: "", portion: "" }, { name: "dal", portion: "" }])).toBe("dal");
    expect(plateText(undefined)).toBe("");
  });
});
