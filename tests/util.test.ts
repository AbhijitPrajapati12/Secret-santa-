import { describe, it, expect } from "vitest";
import { makePairs, normalize, clean, randomId } from "../server/util";

describe("makePairs", () => {
  const sizes = [4, 6, 8, 10, 20, 50, 100];

  it.each(sizes)("never assigns anyone to themselves (n=%i, 2000 runs)", (n) => {
    const names = Array.from({ length: n }, (_, i) => `P${i}`);
    for (let run = 0; run < 2000; run++) {
      const pairs = makePairs(names);
      for (const [giver, giftee] of pairs) expect(giver).not.toBe(giftee);
    }
  });

  it.each(sizes)("everyone gives once and receives once (n=%i)", (n) => {
    const names = Array.from({ length: n }, (_, i) => `P${i}`);
    for (let run = 0; run < 200; run++) {
      const pairs = makePairs(names);
      expect([...pairs.keys()].sort()).toEqual([...names].sort());
      expect([...pairs.values()].sort()).toEqual([...names].sort());
    }
  });

  it("is random: every possible giftee shows up for a giver", () => {
    const names = ["A", "B", "C", "D"];
    const seen = new Set<string>();
    for (let run = 0; run < 500; run++) seen.add(makePairs(names).get("A")!);
    expect([...seen].sort()).toEqual(["B", "C", "D"]);
  });

  it("does not mutate the input array", () => {
    const names = ["A", "B", "C", "D"];
    makePairs(names);
    expect(names).toEqual(["A", "B", "C", "D"]);
  });
});

describe("normalize / clean", () => {
  it("normalize ignores case and extra spaces", () => {
    expect(normalize("  rAhul   Sharma ")).toBe("rahul sharma");
    expect(normalize("Rahul Sharma")).toBe(normalize("rahul\tsharma"));
  });
  it("clean keeps casing but collapses spaces", () => {
    expect(clean("  Rahul    Sharma ")).toBe("Rahul Sharma");
  });
  it("handles unicode names", () => {
    expect(normalize(" अभिजीत ")).toBe("अभिजीत");
    expect(normalize("JOSÉ")).toBe("josé");
  });
});

describe("randomId", () => {
  it("is 10 chars from the safe alphabet and unique", () => {
    const ids = new Set(Array.from({ length: 5000 }, () => randomId()));
    expect(ids.size).toBe(5000);
    for (const id of ids) expect(id).toMatch(/^[a-hjkmnp-z2-9]{10}$/);
  });
});
