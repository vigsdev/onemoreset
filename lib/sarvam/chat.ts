import { sarvamJson } from "./client";

// Sarvam 105B: chat completions (OpenAI-compatible shape).
// sarvam-105b-conversations: fast, no reasoning, for live coach lines.
// sarvam-105b: reasoning + structured output, for meal parsing and summaries.
export const CHAT_FAST = "sarvam-105b-conversations";
export const CHAT_SMART = "sarvam-105b";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

type ChatResponse = {
  choices: { message: { content: string | null }; finish_reason: string }[];
  usage?: { prompt_tokens: number; completion_tokens: number };
};

export async function chat(opts: {
  messages: ChatMessage[];
  model?: string;
  maxTokens?: number;
  temperature?: number;
  reasoningEffort?: "none" | "low" | "medium" | "high";
}): Promise<string> {
  const res = await sarvamJson<ChatResponse>("/v2/chat/completions", {
    model: opts.model ?? CHAT_FAST,
    messages: opts.messages,
    max_tokens: opts.maxTokens ?? 256,
    temperature: opts.temperature ?? 0.7,
    ...(opts.reasoningEffort ? { reasoning_effort: opts.reasoningEffort } : {}),
  });
  return res.choices[0]?.message?.content?.trim() ?? "";
}

/** Structured output: the model must return JSON matching the schema. */
export async function chatJson<T>(opts: {
  messages: ChatMessage[];
  schemaName: string;
  schema: Record<string, unknown>;
  model?: string;
  maxTokens?: number;
}): Promise<T> {
  const res = await sarvamJson<ChatResponse>("/v2/chat/completions", {
    model: opts.model ?? CHAT_SMART,
    messages: opts.messages,
    max_tokens: opts.maxTokens ?? 2048,
    temperature: 0.2,
    reasoning_effort: "low",
    response_format: {
      type: "json_schema",
      json_schema: { name: opts.schemaName, schema: opts.schema, strict: true },
    },
  });
  const content = res.choices[0]?.message?.content ?? "{}";
  return JSON.parse(content) as T;
}
