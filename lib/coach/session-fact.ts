import { EX, type Exercise } from "@/lib/exercises";
import { sessionMinutes, type Block } from "@/lib/progress/session";

const NAME = (e: Exercise) => EX[e].en;

/** One line for the model: what today's session is, in order, with its real numbers. Empty when there's one block or none. */
export function sessionFact(blocks?: Block[], lead = "Today's workout") {
  if (!blocks || blocks.length < 2) return "";
  const part = (b: Block, i: number) => {
    const n = `${b.sets * b.reps} ${NAME(b.exercise)}`;
    const then = i === 0 ? "" : "then ";
    if (b.role === "warmup") return `${then}a warm-up of ${n}`;
    if (b.role === "main") return `${then}their main exercise, ${n}`;
    return `${then}${n} to finish`;
  };
  return `${lead}, in order: ${blocks.map(part).join(", ")}. The whole workout together takes about ${sessionMinutes(blocks)} minutes.`;
}

/** Keeps a session from the client to known exercises and sane numbers. */
export function cleanSession(v: unknown): Block[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return v
    .filter((b): b is Block => !!b && typeof b === "object" && (b as Block).exercise in EX)
    .slice(0, 4)
    .map(b => ({
      exercise: b.exercise,
      sets: Math.min(6, Math.max(1, Math.round(Number(b.sets) || 1))),
      reps: Math.min(60, Math.max(1, Math.round(Number(b.reps) || 1))),
      role: b.role === "warmup" || b.role === "finisher" ? b.role : "main",
    }));
}
