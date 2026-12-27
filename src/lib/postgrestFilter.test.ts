import { describe, expect, it } from "vitest";
import { isValidUuid, quotePostgrestFilterValue, safeIlikePattern } from "@/lib/postgrestFilter";

describe("postgrestFilter", () => {
  it("validates strict UUID v1-v5 identifiers", () => {
    expect(isValidUuid("9f424602-29cd-4c4f-8dd7-bbf355f7e998")).toBe(true);
    expect(isValidUuid("local-1785300000000")).toBe(false);
    expect(isValidUuid("123,role.eq.admin")).toBe(false);
  });

  it("quotes logical filter inputs and escapes LIKE wildcards", () => {
    expect(quotePostgrestFilterValue('a,b("c")')).toBe('"a,b(\\"c\\")"');
    expect(safeIlikePattern("50%_test")).toBe('"%50\\\\%\\\\_test%"');
  });
});
