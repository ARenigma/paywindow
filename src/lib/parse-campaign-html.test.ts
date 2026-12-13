import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCampaignHtml } from "@/lib/parse-campaign-html";

const fixtureDir = resolve(process.cwd(), "tests/fixtures");

describe("parseCampaignHtml", () => {
  it("parses a fixed-rate campaign fixture", () => {
    const html = readFileSync(
      resolve(fixtureDir, "campaign-simple.html"),
      "utf8",
    );
    const parsed = parseCampaignHtml(
      html,
      "000c62fd-0761-40d7-bb07-b828fddf80b8",
    );
    expect(parsed.title).toContain("VIRAL COUPLES");
    expect(parsed.acceptingClips).toBe(true);
    expect(parsed.primaryRateCentsPer1k).toBe(125);
    expect(parsed.budgetTotalCents).toBe(100_000);
    expect(parsed.payouts[0]?.platform).toBe("tiktok");
  });

  it("parses geo tiers from a geo-priced fixture", () => {
    const html = readFileSync(resolve(fixtureDir, "campaign-geo.html"), "utf8");
    const parsed = parseCampaignHtml(
      html,
      "802cf95a-ea84-4070-9a96-8a917831cb16",
    );
    expect(parsed.budgetTotalCents).toBe(1_500_000);
    expect(parsed.geoRates?.tiers.length).toBeGreaterThan(0);
    expect(parsed.creatorCount).toBeGreaterThan(0);
  });
});