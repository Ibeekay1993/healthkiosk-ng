const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value.trim());
}

/**
 * Quote an untrusted value embedded inside a PostgREST logical filter.
 */
export function quotePostgrestFilterValue(value: string): string {
  return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/**
 * Escape SQL LIKE / ILIKE wildcard characters (% and _) so user input matches literally.
 */
export function escapeLikePattern(value: string): string {
  return String(value).replace(/[\\%_]/g, "\\$&");
}

/**
 * Creates a safe, quoted wildcard pattern suitable for PostgREST `.ilike.<pattern>` filters.
 */
export function safeIlikePattern(value: string): string {
  const likeEscaped = escapeLikePattern(String(value ?? ""));
  const quoted = likeEscaped.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"%${quoted}%"`;
}
