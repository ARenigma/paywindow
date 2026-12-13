import { XMLParser } from "fast-xml-parser";
import { parseCampaignHtml } from "../src/lib/parse-campaign-html";
import { upsertCampaignSnapshot, hasDatabase } from "../src/lib/db";

const USER_AGENT = "PayWindowBot/1.0 (+https://github.com/ARenigma/paywindow)";
const SITEMAP_URL = "https://contentrewards.com/sitemap-campaigns.xml";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseLimitArg(): number | null {
  const flag = process.argv.find((arg) => arg.startsWith("--limit="));
  if (!flag) {
    return null;
  }
  const value = Number(flag.split("=")[1]);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error("--limit must be a positive integer");
  }
  return value;
}

async function loadCampaignUrls(): Promise<string[]> {
  const response = await fetch(SITEMAP_URL, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch sitemap: ${response.status}`);
  }
  const xml = await response.text();
  const parser = new XMLParser({ ignoreAttributes: false });
  const parsed = parser.parse(xml) as {
    urlset?: { url?: { loc?: string } | { loc?: string }[] };
  };

  const entries = parsed.urlset?.url;
  const list = Array.isArray(entries) ? entries : entries ? [entries] : [];
  return list
    .map((entry) => entry.loc)
    .filter((loc): loc is string => typeof loc === "string")
    .filter((loc) => /\/c\/campaigns\/[0-9a-f-]{36}$/i.test(loc));
}

async function main() {
  if (!hasDatabase()) {
    throw new Error("DATABASE_URL is required");
  }

  const limit = parseLimitArg();
  const urls = await loadCampaignUrls();
  const selected = limit ? urls.slice(0, limit) : urls;

  let success = 0;
  let failed = 0;

  for (const url of selected) {
    const uuidMatch = url.match(
      /\/c\/campaigns\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i,
    );
    if (!uuidMatch) {
      failed += 1;
      continue;
    }
    const uuid = uuidMatch[1].toLowerCase();

    try {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const html = await response.text();
      const campaign = parseCampaignHtml(html, uuid);
      await upsertCampaignSnapshot(campaign);
      success += 1;
      console.log(`snapshot ok ${uuid} — ${campaign.title}`);
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      console.error(`snapshot failed ${uuid}: ${message}`);
    }

    await sleep(1000);
  }

  console.log(`Done. success=${success} failed=${failed} total=${selected.length}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exit(1);
});