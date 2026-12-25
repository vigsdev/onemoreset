import { decide, type PrismAnswer } from "@/lib/sarvam/prism";
import { fallbackDecision, type Decision, type DecideRequest } from "@/lib/workout/decide";

// Sarvam Prism decides "one more set?" from the set's stats.
// Returns probabilities, which the rest screen shows on the gauge.
export async function POST(request: Request) {
  const body = (await request.json()) as DecideRequest;
  const t = Date.now();
  try {
    const state = {
      exercise: body.exercise,
      set: `${body.setNumber} of ${body.totalSets} planned`,
      reps_done: `${body.stats.reps} of ${body.stats.targetReps}`,
      average_rep_seconds: body.stats.avgRepMs / 1000,
      tempo_slowdown_last_vs_first_reps: body.stats.slowdown,
      form_score_0_to_100: body.stats.formScore,
      form_problems: body.stats.flags,
      shallow_attempts_not_counted: body.stats.shallow ?? 0,
      user_said: body.said ?? null,
      context: "Home workout coach for beginners, including older adults. Safety first.",
    };
    const a = await decide(state, {
      push: {
        type: "noul",
        instructions:
          "Can this person safely do one more set with good form? Consider fatigue (tempo slowing down), form problems, sets already done, and anything they said.",
        criteria: {
          true: "They still have energy and their form is holding up; one more set is safe and useful.",
          false: "They are fatigued, form is breaking down, they said they are tired or in pain, or they have done enough.",
        },
      },
      effort: {
        type: "score",
        instructions: "How hard did that set feel for this person?",
        criteria: ["very easy", "easy", "moderate", "hard", "exhausting"],
      },
      safety: {
        type: "noul",
        instructions: "Is there any sign of pain, injury risk, or serious form breakdown that means they should stop now?",
      },
    });
    const num = (x: PrismAnswer) => (x.type === "noul" ? x.noul : x.type === "score" ? x.score : 0);
    const decision: Decision = {
      push: num(a.push),
      effort: num(a.effort),
      safety: num(a.safety),
      source: "prism",
      ms: Date.now() - t,
    };
    return Response.json(decision);
  } catch (e) {
    console.error("Prism decide failed:", (e as Error).message);
    return Response.json({ ...fallbackDecision(body), ms: Date.now() - t });
  }
}
