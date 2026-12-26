import { extract } from "@/lib/sarvam/vision";
import { LABEL_SCHEMA, readLabel, type LabelFields } from "@/lib/meal/label";

const TYPES = ["image/jpeg", "image/png"];
const MAX = 8 * 1024 * 1024;

/** A photo of a nutrition label → protein and energy for one serving (Sarvam Vision). */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const image = form?.get("image");
  if (!(image instanceof Blob)) return Response.json({ error: "no image" }, { status: 400 });
  if (!TYPES.includes(image.type)) return Response.json({ error: "JPEG or PNG only" }, { status: 415 });
  if (image.size > MAX) return Response.json({ error: "image too large" }, { status: 413 });

  try {
    const x = await extract<LabelFields>({
      image,
      filename: image.type === "image/png" ? "label.png" : "label.jpg",
      schema: LABEL_SCHEMA,
      instructions:
        "This is a photo of a food pack's nutrition table, usually Indian (FSSAI). Read the numbers exactly as printed. " +
        "Leave a field empty if it is not printed; never guess.",
    });
    const boxes: Partial<Record<keyof LabelFields, number[]>> = {};
    const conf: Partial<Record<keyof LabelFields, number>> = {};
    for (const [k, a] of Object.entries(x.annotations) as [keyof LabelFields, { confidence: number; sources?: { bbox_norm?: number[] }[] }][]) {
      conf[k] = a?.confidence ?? 0;
      const b = a?.sources?.[0]?.bbox_norm;
      if (b?.length === 4) boxes[k] = b;
    }
    const read = readLabel(x.result, boxes, conf);
    console.log(`[label] ${x.ms} ms`, JSON.stringify(x.result));
    if (!read) return Response.json({ error: "no protein found" }, { status: 422 });
    return Response.json({ ...read, ms: x.ms });
  } catch (e) {
    console.error("[label]", e);
    return Response.json({ error: "could not read" }, { status: 502 });
  }
}
