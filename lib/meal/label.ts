// Shared between /api/scan and the meal log.

export type LabelRead = {
  product: string;
  /** Grams in one serving, when the label says. */
  servingG: number | null;
  /** Protein and energy for one serving, or per 100 g when the label gives no serving. */
  protein: number;
  kcal: number;
  per: "serving" | "100g";
  /** Where the protein number is on the photo: [x0, y0, x1, y1], 0–1. */
  box: number[] | null;
  confidence: number;
  ms: number;
};

export type LabelFields = {
  product: string;
  serving_g: number;
  protein_per_serving_g: number;
  protein_per_100g: number;
  kcal_per_serving: number;
  kcal_per_100g: number;
};

export type Dish = { name: string; portion: string };

/** One photo, two kinds: a pack's nutrition table, or a plate of food. */
export type ScanFields = LabelFields & { kind: "label" | "plate" | "other"; dishes: Dish[] };

export const SCAN_SCHEMA = {
  type: "object",
  properties: {
    kind: {
      type: "string",
      enum: ["label", "plate", "other"],
      description: "label: a printed nutrition table on a food pack. plate: a plate, bowl or tiffin of food. other: anything else",
    },
    product: { type: "string", description: "label only: product name on the pack" },
    serving_g: { type: "number", description: "label only: serving size in grams (or ml)" },
    protein_per_serving_g: { type: "number", description: "label only: protein per serving, in grams" },
    protein_per_100g: { type: "number", description: "label only: protein per 100 g (or 100 ml), in grams" },
    kcal_per_serving: { type: "number", description: "label only: energy per serving, in kcal" },
    kcal_per_100g: { type: "number", description: "label only: energy per 100 g (or 100 ml), in kcal" },
    dishes: {
      type: "array",
      description: "plate only: each separate dish you can see",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "Name of the dish and its main ingredient, e.g. carrot poriyal" },
          portion: { type: "string", description: "Rough portion, e.g. 1 cup, half cup, 2 pieces" },
        },
      },
    },
  },
};

/** "half cup white rice, 1 cup dal" — what the meal parser reads, as if the user had typed it. */
export function plateText(dishes: Dish[] | undefined): string {
  return (dishes ?? [])
    .map(d => [String(d?.portion ?? "").trim(), String(d?.name ?? "").trim()].filter(Boolean).join(" "))
    .filter(Boolean)
    .slice(0, 10)
    .join(", ");
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Turn the raw fields into one serving's protein and energy. Null when there is no protein to log. */
export function readLabel(
  f: Partial<LabelFields>,
  boxes: Partial<Record<keyof LabelFields, number[] | undefined>>,
  conf: Partial<Record<keyof LabelFields, number>>,
): Omit<LabelRead, "ms"> | null {
  const g = num(f.serving_g);
  let protein = num(f.protein_per_serving_g);
  let kcal = num(f.kcal_per_serving);
  let box = boxes.protein_per_serving_g ?? null;
  let c = conf.protein_per_serving_g ?? 0;
  const p100 = num(f.protein_per_100g);
  const k100 = num(f.kcal_per_100g);
  if (protein === null && p100 !== null && g) {
    protein = (p100 * g) / 100;
    box = boxes.protein_per_100g ?? null;
    c = conf.protein_per_100g ?? 0;
  }
  if (kcal === null && k100 !== null && g) kcal = (k100 * g) / 100;
  if (protein !== null)
    return { product: (f.product ?? "").trim(), servingG: g, protein: r1(protein), kcal: Math.round(kcal ?? 0), per: "serving", box, confidence: c };
  if (p100 === null) return null;
  return {
    product: (f.product ?? "").trim(),
    servingG: null,
    protein: r1(p100),
    kcal: Math.round(k100 ?? 0),
    per: "100g",
    box: boxes.protein_per_100g ?? null,
    confidence: conf.protein_per_100g ?? 0,
  };
}
