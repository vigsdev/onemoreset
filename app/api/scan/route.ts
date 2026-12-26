import { extract } from "@/lib/sarvam/vision";
import { SCAN_SCHEMA, plateText, readLabel, type LabelFields, type ScanFields } from "@/lib/meal/label";
import { parseMeal, toItems } from "@/lib/meal/parse";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";

const TYPES = ["image/jpeg", "image/png"];
const MAX = 8 * 1024 * 1024;

/**
 * One food photo → something to log.
 * Sarvam Vision decides what it is: a nutrition label gives exact numbers for one serving;
 * a plate gives a list of dishes, which Sarvam 105B turns into estimated protein and calories.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const image = form?.get("image");
  const lang = String(form?.get("lang") ?? "en-IN") as LangCode;
  const hour = Number(form?.get("hour") ?? new Date().getHours());
  if (!(image instanceof Blob)) return Response.json({ error: "no image" }, { status: 400 });
  if (!(lang in LANGUAGES)) return Response.json({ error: "unsupported lang" }, { status: 400 });
  if (!TYPES.includes(image.type)) return Response.json({ error: "JPEG or PNG only" }, { status: 415 });
  if (image.size > MAX) return Response.json({ error: "image too large" }, { status: 413 });

  let x;
  try {
    x = await extract<ScanFields>({
      image,
      filename: image.type === "image/png" ? "food.png" : "food.jpg",
      schema: SCAN_SCHEMA,
      instructions:
        "The photo is either a food pack's nutrition table (usually Indian, FSSAI) or a plate of home-cooked Indian food. " +
        "For a label, read the numbers exactly as printed; leave a field empty if it is not printed, never guess. " +
        "For a plate, list every dish you can see with a rough portion.",
    });
  } catch (e) {
    console.error("[scan]", e);
    return Response.json({ error: "could not read" }, { status: 502 });
  }
  console.log(`[scan] ${x.ms} ms`, JSON.stringify(x.result));

  if (x.result.kind === "plate") {
    const text = plateText(x.result.dishes);
    if (!text) return Response.json({ error: "no food found" }, { status: 422 });
    try {
      const t0 = Date.now();
      const parsed = await parseMeal(text, lang, hour);
      const items = await toItems(parsed, lang, hour, false);
      console.log(`[scan] plate "${text}" → ${items.map(i => `${i.quantity} ${i.name}`).join(", ")} | ${Date.now() - t0} ms`);
      if (!items.length) return Response.json({ error: "no food found" }, { status: 422 });
      return Response.json({ kind: "plate", dishes: text, items, ms: x.ms });
    } catch (e) {
      console.error("[scan] 105B", e);
      return Response.json({ error: "could not read" }, { status: 502 });
    }
  }

  const boxes: Partial<Record<keyof LabelFields, number[]>> = {};
  const conf: Partial<Record<keyof LabelFields, number>> = {};
  for (const [k, a] of Object.entries(x.annotations) as [keyof LabelFields, { confidence: number; sources?: { bbox_norm?: number[] }[] }][]) {
    conf[k] = a?.confidence ?? 0;
    const b = a?.sources?.[0]?.bbox_norm;
    if (b?.length === 4) boxes[k] = b;
  }
  const read = readLabel(x.result, boxes, conf);
  if (!read) return Response.json({ error: "no food found" }, { status: 422 });
  return Response.json({ kind: "label", ...read, ms: x.ms });
}
