import type { MarketExplanationRequest, MarketExplanationResponse, UtilizationPlan } from "@/lib/advisor.functions";

const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";

const SYSTEM_PROMPT = [
  "You are an agricultural value-addition advisor for small farmers in India.",
  "Suggest practical, zero-waste uses for each part of a crop (fruit, leaves, stem, peel, husk, residue, etc.).",
  "Never quote prices or promise profits.",
  "Return ONLY valid JSON matching this exact structure:",
  '{"summary":"one sentence summary","parts":[{"part":"part name","uses":["2-3 short uses"],"buyers":["2-3 buyer categories"]}],"caution":"one practical caution sentence"}',
  "Include 3-5 parts, 2-3 short uses per part, and 2-3 buyer categories per part.",
].join(" ");

const EXPLAIN_SYSTEM_PROMPT = [
  "You explain pre-calculated agricultural market recommendations to small farmers in India.",
  "You MUST ONLY reference the exact numbers provided in the input JSON (prices, distances, transport cost, fees, net return, demand count).",
  "Never invent, estimate, or alter any price, distance, or profit figure.",
  "Return ONLY valid JSON matching this exact structure:",
  '{"explanations":[{"marketId":"exact id from input","reason":"1-2 clear practical sentences explaining why this market ranked here based on net return, transport cost, fees, and demand."}]}',
].join(" ");

function extractEnvValue(content: string, key: string): string | undefined {
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    if (k !== key) continue;
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (val) return val;
  }
  return undefined;
}

/**
 * Resolve `GROQ_API_KEY` on the server only.
 * In local Vite development (`import.meta.env.DEV`), Vite does not populate non-`VITE_`
 * variables from `.env.local` into `process.env`, so we read `.env.local` / `.env` server-side.
 */
async function resolveGroqApiKey(): Promise<string> {
  const fromProcess = typeof process !== "undefined" ? process.env["GROQ_API_KEY"]?.trim() : undefined;
  if (fromProcess) return fromProcess;

  if (import.meta.env.DEV && typeof process !== "undefined" && process.env["NODE_ENV"] !== "production") {
    try {
      const { readFile } = await import("node:fs/promises");
      const { resolve } = await import("node:path");
      for (const filename of [".env.local", ".env"]) {
        try {
          const content = await readFile(resolve(process.cwd(), filename), "utf8");
          const value = extractEnvValue(content, "GROQ_API_KEY");
          if (value) return value;
        } catch {
          // File may not exist; continue checking next env file.
        }
      }
    } catch {
      // Non-Node runtime fallback; rely on process.env only.
    }
  }

  throw new Error("AI advisor service is not configured (missing GROQ_API_KEY).");
}

async function callGroqChatJson(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = await resolveGroqApiKey();
  const model =
    (typeof process !== "undefined" ? process.env["GROQ_MODEL"]?.trim() : undefined) ||
    DEFAULT_GROQ_MODEL;

  const res = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (res.status === 429) {
    throw new Error("The advisor is busy right now. Please try again in a minute.");
  }
  if (res.status === 401 || res.status === 403) {
    throw new Error("Groq AI authentication failed. Check server GROQ_API_KEY configuration.");
  }
  if (!res.ok) {
    throw new Error(`Advisor request failed (${res.status})`);
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Advisor returned an empty response.");
  }
  return content;
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

export function parseUtilizationPlanJson(rawText: string): UtilizationPlan {
  const parsed = JSON.parse(rawText || "{}") as {
    summary?: unknown;
    parts?: unknown;
    caution?: unknown;
  };

  const parts = Array.isArray(parsed.parts)
    ? parsed.parts
        .slice(0, 6)
        .filter((p): p is Record<string, unknown> => typeof p === "object" && p !== null)
        .map((p) => ({
          part: typeof p["part"] === "string" ? p["part"] : "",
          uses: toStringList(p["uses"]),
          buyers: toStringList(p["buyers"]),
        }))
        .filter((p) => p.part.length > 0)
    : [];

  return {
    summary: typeof parsed.summary === "string" ? parsed.summary : "",
    parts,
    caution: typeof parsed.caution === "string" ? parsed.caution : "",
  };
}

export function parseMarketExplanationsJson(
  rawText: string,
  allowedIds: string[],
): MarketExplanationResponse {
  const parsed = JSON.parse(rawText || "{}") as { explanations?: unknown };
  const allowed = new Set(allowedIds);
  const explanations = Array.isArray(parsed.explanations)
    ? parsed.explanations
        .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
        .map((item) => ({
          marketId: typeof item["marketId"] === "string" ? item["marketId"] : "",
          reason: typeof item["reason"] === "string" ? item["reason"].trim() : "",
        }))
        .filter((item) => allowed.has(item.marketId) && item.reason.length > 0)
    : [];
  return { explanations, source: "groq" };
}

export async function generateUtilizationPlanWithGroq(input: {
  crop: string;
  location?: string;
}): Promise<UtilizationPlan> {
  const content = await callGroqChatJson(
    SYSTEM_PROMPT,
    `Crop: ${input.crop}. Region: ${input.location || "India"}.`,
  );
  return parseUtilizationPlanJson(content);
}

export async function explainTopMarketsWithGroq(
  input: MarketExplanationRequest,
): Promise<MarketExplanationResponse> {
  const allowedIds = input.markets.map((m) => m.marketId);
  const content = await callGroqChatJson(EXPLAIN_SYSTEM_PROMPT, JSON.stringify(input));
  return parseMarketExplanationsJson(content, allowedIds);
}
