import { AnalyticsTracker } from "@/components/analytics-tracker";
import { PayWindowApp } from "@/components/pay-window-app";
import { hasDatabase, listLatestCampaignIndex } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const databaseConfigured = hasDatabase();
  const initialCampaigns = databaseConfigured
    ? await listLatestCampaignIndex().catch(() => [])
    : [];

  return (
    <>
      <AnalyticsTracker />
      <PayWindowApp
        initialCampaigns={initialCampaigns}
        databaseConfigured={databaseConfigured}
      />
    </>
  );
}