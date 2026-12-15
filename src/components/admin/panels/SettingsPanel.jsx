import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Settings, HelpCircle } from "lucide-react";
import AdminWorkspace from "../AdminWorkspace";
import { base44 } from "@/api/base44Client";
import SiteSettingsManager from "../SiteSettingsManager";
import FaqManager from "../FaqManager";

export default function SettingsPanel() {
  const settings = useQuery({ queryKey: ["siteSettings"], queryFn: () => base44.entities.SiteSettings.list("-updated_date", 1) });
  const { data: faqs = [] } = useQuery({ queryKey: ["faqs"], queryFn: () => base44.entities.Faq.list("sort_order", 200), retry: false, meta: { silent: true } });

  const tabs = [
    {
      id: "site", label: "Website", icon: Settings,
      content: settings.isPending ? <p role="status">Loading settings…</p> :
        settings.isError && !settings.data ? (
          <button className="admin-shortcut" onClick={() => settings.refetch()}>Couldn’t load settings. Try again</button>
        ) : <SiteSettingsManager settings={settings.data?.[0]} />,
    },
    { id: "faqs", label: "Store FAQs", icon: HelpCircle, content: <div id="faq-management"><FaqManager faqs={faqs} /></div> },
  ];

  return <AdminWorkspace label="Settings tools" tabs={tabs} keepMounted />;
}
