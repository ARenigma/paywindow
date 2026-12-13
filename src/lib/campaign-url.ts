const CAMPAIGN_HOST = "contentrewards.com";
const CAMPAIGN_PATH_RE =
  /^\/c\/campaigns\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i;

export interface ValidatedCampaignUrl {
  uuid: string;
  canonicalUrl: string;
}

export function parseCampaignUrl(input: string): ValidatedCampaignUrl | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== CAMPAIGN_HOST && host !== `www.${CAMPAIGN_HOST}`) {
    return null;
  }

  const pathMatch = CAMPAIGN_PATH_RE.exec(parsed.pathname);
  if (!pathMatch) {
    return null;
  }

  const uuid = pathMatch[1].toLowerCase();
  return {
    uuid,
    canonicalUrl: `https://contentrewards.com/c/campaigns/${uuid}`,
  };
}

export function buildCampaignFetchUrl(uuid: string): string {
  return `https://contentrewards.com/c/campaigns/${uuid}`;
}