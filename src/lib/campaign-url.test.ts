import { describe, expect, it } from "vitest";
import { parseCampaignUrl } from "@/lib/campaign-url";

describe("parseCampaignUrl", () => {
  const uuid = "000c62fd-0761-40d7-bb07-b828fddf80b8";

  it("accepts canonical https campaign URLs", () => {
    const parsed = parseCampaignUrl(
      `https://contentrewards.com/c/campaigns/${uuid}`,
    );
    expect(parsed?.uuid).toBe(uuid);
    expect(parsed?.canonicalUrl).toBe(
      `https://contentrewards.com/c/campaigns/${uuid}`,
    );
  });

  it("rejects non-allowlisted hosts (SSRF guard)", () => {
    expect(parseCampaignUrl(`https://evil.example/c/campaigns/${uuid}`)).toBeNull();
    expect(parseCampaignUrl(`http://contentrewards.com/c/campaigns/${uuid}`)).toBeNull();
  });

  it("rejects malformed paths", () => {
    expect(parseCampaignUrl("https://contentrewards.com/c/discover")).toBeNull();
  });
});