import { describe, expect, it } from "vitest";
import {
  DEMO_CAMPAIGNS,
  demoIndexRows,
} from "@/lib/demo-preview";

describe("demo pools", () => {
  it("includes worth, crowded, and skip examples for filters", () => {
    const badges = demoIndexRows().map((row) => row.health_badge);
    expect(badges).toContain("HEALTHY");
    expect(badges).toContain("CROWDED");
    expect(badges).toContain("ZOMBIE");
    expect(DEMO_CAMPAIGNS).toHaveLength(3);
  });
});