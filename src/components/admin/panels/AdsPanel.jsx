import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { reportingAds, reportingSponsors } from "../admin-data";
import AdminWorkspace from "../AdminWorkspace";
import { Building2, CalendarRange, DollarSign, LayoutTemplate } from "lucide-react";
import AdsManager from "../AdsManager";
import SponsorManager from "../SponsorManager";
import CampaignCalendar from "../CampaignCalendar";
import AdRevenueTracker from "../AdRevenueTracker";

/* ── localStorage helpers ── */
function readLS(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function CampaignData({ view }) {
  // Use the same records, invalidation key and limit as AdsManager. The only
  // local inputs are sponsor profiles and legacy session counters.
  const campaigns = useQuery({
    queryKey: ["siteAds"],
    queryFn: () => base44.entities.SiteAd.list("-created_date", 200),
  });
  const unavailable = campaigns.isError || !Array.isArray(campaigns.data);
  const ads = unavailable ? [] : reportingAds(campaigns.data);
  const sponsors = reportingSponsors(readLS("rlt_sponsors", []));
  const stats = readLS("rlt_ad_stats", {});

  return (
    <>
      {campaigns.isError ? (
        <button type="button" className="admin-shortcut mb-4" onClick={() => campaigns.refetch()}>
          Campaigns unavailable. Try again
        </button>
      ) : unavailable ? (
        <p role="status" className="mb-4 text-sm">Loading campaigns…</p>
      ) : (
        <p className="mb-4 text-sm text-muted-foreground">
          {ads.length} campaigns loaded · Latest 200 · Sponsor profiles are stored on this device.
        </p>
      )}
      {view === "sponsors" ? (
        <SponsorManager ads={ads} />
      ) : !unavailable && (view === "calendar"
        ? <CampaignCalendar ads={ads} sponsors={sponsors} />
        : <AdRevenueTracker ads={ads} sponsors={sponsors} stats={stats} />)}
    </>
  );
}

export default function AdsPanel() {
  const tabs = [
    { id: "ads", label: "Ad manager", icon: LayoutTemplate, content: <AdsManager /> },
    { id: "sponsors", label: "Sponsors", icon: Building2, content: <CampaignData view="sponsors" /> },
    { id: "calendar", label: "Calendar", icon: CalendarRange, content: <CampaignData view="calendar" /> },
    { id: "revenue", label: "Revenue & reports", icon: DollarSign, content: <CampaignData view="revenue" /> },
  ];

  return <AdminWorkspace label="Ads tools" tabs={tabs} />;
}
