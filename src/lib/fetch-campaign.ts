import { buildCampaignFetchUrl } from "@/lib/campaign-url";
import { parseCampaignHtml } from "@/lib/parse-campaign-html";
import type { ParsedCampaign } from "@/lib/types";

const USER_AGENT = "PayWindowBot/1.0 (+https://github.com/ARenigma/paywindow)";

export async function fetchAndParseCampaign(uuid: string): Promise<ParsedCampaign> {
  const url = buildCampaignFetchUrl(uuid);
  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "text/html",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Campaign fetch failed with status ${response.status}`);
  }

  const html = await response.text();
  return parseCampaignHtml(html, uuid);
}