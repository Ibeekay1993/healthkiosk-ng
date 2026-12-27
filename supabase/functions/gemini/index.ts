import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import {
  getErrorStatus,
  sanitizeString,
  validateAuthenticatedUser,
} from "../_shared/auth.ts";

const MAX_HISTORY_ITEMS = 20;
const MAX_IMAGE_BASE64_LENGTH = 5_500_000; // ~4 MB raw image limit

const DEFAULT_GROQ_CHAT_MODEL = "openai/gpt-oss-20b";
const FALLBACK_GROQ_CHAT_MODEL = "openai/gpt-oss-120b";
const DEFAULT_GROQ_VISION_MODEL = "qwen/qwen3.8-27b";
const DEFAULT_GEMINI_MODELS = ["gemini-2.5-flash", "gemini-flash-latest"];

type ProviderId = "groq" | "gemini";

interface TriageMessage {
  role: "user" | "assistant";
  content: string;
}

class ProviderHttpError extends Error {
  status: number;
  provider: string;
  constructor(provider: string, status: number, detail = "") {
    const cleanDetail = detail.replace(/\s+/g, " ").trim().slice(0, 180);
    super(`${provider} API error (${status})${cleanDetail ? `: ${cleanDetail}` : ""}`);
    this.status = status;
    this.provider = provider;
  }
}

async function readUpstreamErrorDetail(resp: Response): Promise<string> {
  try {
    const raw = await resp.text();
    if (!raw) return "";
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string } | string; message?: string };
      if (typeof parsed?.error === "string") return parsed.error;
      if (typeof parsed?.error?.message === "string") return parsed.error.message;
      if (typeof parsed?.message === "string") return parsed.message;
    } catch {
      return raw.slice(0, 160);
    }
    return raw.slice(0, 160);
  } catch {
    return "";
  }
}

function getOrderedProviders(
  hasGroq: boolean,
  hasGemini: boolean,
  defaultFirst: ProviderId,
  envOverride?: string,
): ProviderId[] {
  const first: ProviderId =
    envOverride === "gemini" || envOverride === "groq"
      ? envOverride
      : defaultFirst;
  const second: ProviderId = first === "groq" ? "gemini" : "groq";
  const order: ProviderId[] = [];
  for (const candidate of [first, second]) {
    if (candidate === "groq" && hasGroq) order.push("groq");
    if (candidate === "gemini" && hasGemini) order.push("gemini");
  }
  return order;
}

async function callGeminiVision(
  apiKey: string,
  model: string,
  prompt: string,
  imageBase64: string,
): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            { inline_data: { mime_type: "image/jpeg", data: imageBase64 } },
          ],
        },
      ],
      generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
    }),
  });
  if (!resp.ok) {
    throw new ProviderHttpError(`Gemini vision (${model})`, resp.status, await readUpstreamErrorDetail(resp));
  }
  const data = await resp.json();
  return (
    data?.candidates?.[0]?.content?.parts?.[0]?.text ||
    "Could not analyze the image cleanly. Please retake a clearer photo."
  );
}

async function callGroqVision(
  apiKey: string,
  model: string,
  prompt: string,
  imageBase64: string,
): Promise<string> {
  const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            {
              type: "image_url",
              image_url: { url: `data:image/jpeg;base64,${imageBase64}` },
            },
          ],
        },
      ],
    }),
  });
  if (!resp.ok) {
    throw new ProviderHttpError(`Groq vision (${model})`, resp.status, await readUpstreamErrorDetail(resp));
  }
  const data = await resp.json();
  return (
    data?.choices?.[0]?.message?.content ||
    "Could not analyze the image cleanly. Please retake a clearer photo."
  );
}

async function callGeminiChat(
  apiKey: string,
  model: string,
  systemInstruction: string,
  history: TriageMessage[],
): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: history.map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      })),
      generationConfig: {
        temperature: 0.3,
        responseMimeType: "application/json",
        maxOutputTokens: 512,
      },
    }),
  });
  if (!resp.ok) {
    throw new ProviderHttpError(`Gemini chat (${model})`, resp.status, await readUpstreamErrorDetail(resp));
  }
  const data = await resp.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

async function callGroqChat(
  apiKey: string,
  model: string,
  systemInstruction: string,
  history: TriageMessage[],
): Promise<string> {
  const payload: Record<string, unknown> = {
    model,
    temperature: 0.3,
    max_completion_tokens: 1024,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemInstruction },
      ...history.map((msg) => ({ role: msg.role, content: msg.content })),
    ],
  };

  if (model.startsWith("openai/gpt-oss-")) {
    payload.reasoning_effort = "low";
  }

  const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    throw new ProviderHttpError(`Groq chat (${model})`, resp.status, await readUpstreamErrorDetail(resp));
  }
  const data = await resp.json();
  return data?.choices?.[0]?.message?.content || "";
}

function parseTriagePayload(rawText: string) {
  try {
    const cleaned = rawText.replace(/```json\n?|```/g, "").trim();
    const parsed = JSON.parse(cleaned);
    return {
      text: parsed.text || "Could you share more details about how long this has lasted?",
      isReadyForResolution: Boolean(parsed.isReadyForResolution),
      triageSummary: parsed.triageSummary,
      recommendedSpecialty: parsed.recommendedSpecialty || "General Physician",
    };
  } catch {
    return {
      text: rawText || "How are you feeling today?",
      isReadyForResolution: false,
      recommendedSpecialty: "General Physician",
    };
  }
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Fail closed: require an authenticated user before consuming AI quota
    await validateAuthenticatedUser(req);

    const groqKey = Deno.env.get("GROQ_API_KEY")?.trim() || "";
    const geminiKey =
      (Deno.env.get("GEMINI_API_KEY") || Deno.env.get("GOOGLE_AI_API_KEY"))?.trim() || "";

    if (!groqKey && !geminiKey) {
      throw new Error(
        "AI provider key is not configured. Set GROQ_API_KEY and/or GEMINI_API_KEY in Edge Function secrets.",
      );
    }

    const groqChatModel = Deno.env.get("GROQ_CHAT_MODEL")?.trim() || DEFAULT_GROQ_CHAT_MODEL;
    const groqChatModels = Array.from(new Set([groqChatModel, FALLBACK_GROQ_CHAT_MODEL]));
    const groqVisionModel =
      Deno.env.get("GROQ_VISION_MODEL")?.trim() || DEFAULT_GROQ_VISION_MODEL;
    const geminiEnvModel = Deno.env.get("GEMINI_MODEL")?.trim();
    const geminiModels = Array.from(
      new Set(geminiEnvModel ? [geminiEnvModel, ...DEFAULT_GEMINI_MODELS] : DEFAULT_GEMINI_MODELS),
    );
    const primaryOverride = Deno.env.get("AI_PRIMARY_PROVIDER")?.trim().toLowerCase();

    const body = await req.json();
    const { history, currentVitals, imageBase64, mode } = body ?? {};

    // 1. Vision analysis mode (prefers Gemini if set, automatically falls back to Groq Qwen vision)
    if (mode === "vision" && typeof imageBase64 === "string" && imageBase64.length > 0) {
      if (imageBase64.length > MAX_IMAGE_BASE64_LENGTH) {
        return new Response(
          JSON.stringify({ error: "Image payload exceeds 4 MB limit." }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      const visionPrompt = `You are a clinical intake assistant at HealthKiosk NG.
Analyze medical images (prescriptions, lab sheets, or visible symptoms) while adhering to privacy best practices.
1. Identify what the image shows.
2. Extract key observable clinical information.
3. Provide a concise, easy-to-read summary.
4. Provide clear 'Next Steps'.
IMPORTANT: This is NOT a definitive medical diagnosis. Always advise consulting a licensed Nigerian doctor.`;

      const visionProviders = getOrderedProviders(
        Boolean(groqKey),
        Boolean(geminiKey),
        "gemini",
        primaryOverride,
      );

      let lastErr: unknown = null;
      const errors: string[] = [];
      for (const provider of visionProviders) {
        const modelsToTry = provider === "gemini" ? geminiModels : [groqVisionModel];
        for (const model of modelsToTry) {
          try {
            const text =
              provider === "gemini"
                ? await callGeminiVision(geminiKey, model, visionPrompt, imageBase64)
                : await callGroqVision(groqKey, model, visionPrompt, imageBase64);
            return new Response(JSON.stringify({ text, provider, model }), {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          } catch (err) {
            lastErr = err;
            const msg = err instanceof Error ? err.message : String(err);
            errors.push(msg);
            console.warn(`Vision provider ${provider}/${model} failed, trying fallback:`, msg);
          }
        }
      }

      if (lastErr instanceof ProviderHttpError && lastErr.status === 429) {
        return new Response(
          JSON.stringify({ error: "AI service rate limit exceeded. Please try again shortly." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      console.error("All vision providers failed:", errors.join(" | "));
      return new Response(
        JSON.stringify({
          error: "Image analysis service is currently unavailable on the server.",
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 2. Chat / Triage intake mode (strictly minimize PII sent to external LLM; prefers Groq for speed, fails over to Gemini)
    const vitalsSummary = Array.isArray(currentVitals)
      ? currentVitals.slice(0, 6).map((v: Record<string, unknown>) => ({
          label: sanitizeString(v?.label, 40),
          value: sanitizeString(v?.value, 30),
          unit: sanitizeString(v?.unit, 15),
        }))
      : [];

    const systemInstruction = `You are 'HealthKiosk NG Triage Assistant', an AI medical intake assistant for a Nigerian telemedicine platform.

GUIDELINES:
1. Reference vitals only if provided: ${JSON.stringify(vitalsSummary)}.
2. Gather: Primary Symptom, Duration, and Severity (1-10).
3. Tone: Warm, respectful, concise (max 3 sentences).
4. NEVER prescribe medication or confirm a diagnosis; guide toward licensed doctor care.

RESOLUTION DETECTION:
Once Primary Symptom, Duration, and Severity are clear (or if urgent red flags appear), set "isReadyForResolution": true and set "recommendedSpecialty" to one of: "General Physician", "Pediatrician", "Cardiologist", "Dermatologist", "Obstetrician & Gynecologist", "Neurologist", "Psychiatrist", "Orthopedic Surgeon".

Respond strictly in valid JSON:
{
  "text": "Your response",
  "isReadyForResolution": false,
  "triageSummary": "Brief clinical intake summary when resolved",
  "recommendedSpecialty": "General Physician"
}`;

    const sanitizedHistory: TriageMessage[] = Array.isArray(history)
      ? history.slice(-MAX_HISTORY_ITEMS).map((msg: Record<string, unknown>) => ({
          role: msg?.role === "assistant" || msg?.role === "model" ? "assistant" : "user",
          content: sanitizeString(msg?.content, 1200),
        }))
      : [];

    if (sanitizedHistory.length === 0) {
      return new Response(
        JSON.stringify({ error: "Invalid request: message history is required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const chatProviders = getOrderedProviders(
      Boolean(groqKey),
      Boolean(geminiKey),
      "groq",
      primaryOverride,
    );

    let lastErr: unknown = null;
    const errors: string[] = [];
    for (const provider of chatProviders) {
      const modelsToTry = provider === "groq" ? groqChatModels : geminiModels;
      for (const model of modelsToTry) {
        try {
          const rawText =
            provider === "groq"
              ? await callGroqChat(groqKey, model, systemInstruction, sanitizedHistory)
              : await callGeminiChat(geminiKey, model, systemInstruction, sanitizedHistory);
          if (!rawText.trim()) {
            throw new ProviderHttpError(`${provider} chat (${model})`, 502, "empty response");
          }
          return new Response(JSON.stringify({ ...parseTriagePayload(rawText), provider, model }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          errors.push(msg);
          console.warn(`Chat provider ${provider}/${model} failed, trying fallback:`, msg);
        }
      }
    }

    if (lastErr instanceof ProviderHttpError && lastErr.status === 429) {
      return new Response(
        JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    console.error("All chat providers failed:", errors.join(" | "));
    return new Response(
      JSON.stringify({
        error: "AI triage is currently unavailable on the server. Tap \"Request doctor\" or \"Move to doctor\" to connect with a clinician.",
      }),
      { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    const status = getErrorStatus(error);
    console.error("AI triage edge function error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "AI service error",
      }),
      { status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
