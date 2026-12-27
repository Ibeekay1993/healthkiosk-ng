export async function extractEdgeFunctionErrorMessage(
  error: unknown,
  fallback = "Unable to complete the request. Please try again.",
): Promise<string> {
  if (!error) return fallback;

  const candidate = error as {
    message?: string;
    context?: { json?: () => Promise<unknown>; text?: () => Promise<string> };
  };

  if (candidate.context && typeof candidate.context.json === "function") {
    try {
      const parsed = (await candidate.context.json()) as { error?: string; message?: string };
      if (parsed?.error) return parsed.error;
      if (parsed?.message) return parsed.message;
    } catch {
      // Ignore JSON parsing failure and check text/message fallback
    }
  }

  if (typeof candidate.message === "string" && candidate.message.trim()) {
    if (candidate.message.includes("non-2xx")) return fallback;
    return candidate.message;
  }

  return fallback;
}
