import { describe, expect, it } from "vitest";
import { computeLineDiff } from "../diff";

describe("computeLineDiff", () => {
  it("computes added, removed, and equal lines accurately", () => {
    const oldText = "line1\nline2\nline3";
    const newText = "line1\nline2-edited\nline3\nline4";
    const result = computeLineDiff(oldText, newText);
    expect(result.added).toBe(2);
    expect(result.removed).toBe(1);
    expect(result.lines.filter((l) => l.type === "equal")).toHaveLength(2);
  });

  it("handles identical documents with zero changes", () => {
    const result = computeLineDiff("same\nlines", "same\nlines");
    expect(result.added).toBe(0);
    expect(result.removed).toBe(0);
  });
});
