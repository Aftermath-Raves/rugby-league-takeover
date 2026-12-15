import React from "react";
import "./vegas-week.css";
import { lightImpact } from "@/lib/native/haptics";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Mail } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import SectionHeader from "./SectionHeader";

const defaultPartners = [
  {
    id: "default-rw",
    name: "Resorts World Las Vegas",
    logo_url: "",
    url: "https://www.rwlasvegas.com/",
    description: "Official resort partner & fan headquarters.",
    sort_order: 1,
    is_published: true
  },
  {
    id: "default-stadium",
    name: "Allegiant Stadium",
    logo_url: "",
    url: "https://www.allegiantstadium.com/",
    description: "Match day venue for the NRL Takeover.",
    sort_order: 2,
    is_published: true
  },
  {
    id: "default-swim",
    name: "Stadium Swim at Circa",
    logo_url: "",
    url: "https://www.circalasvegas.com/stadium-swim/",
    description: "Official pre-match pool party venue.",
    sort_order: 3,
    is_published: true
  },
  {
    id: "default-vegas",
    name: "Vegas.com",
    logo_url: "",
    url: "https://www.vegas.com/",
    description: "Official travel booking partner.",
    sort_order: 4,
    is_published: true
  }
];

function PartnerCard({ partner }) {
  const [failed, setFailed] = React.useState("");
  const linked = Boolean(partner.url);
  const Tag = linked ? "a" : "div";
  const props = linked ? { href: partner.url, target: "_blank", rel: "noreferrer", onClick: lightImpact } : {};
  const logo = partner.logo_url && partner.logo_url !== failed;

  return (
    <Tag {...props} className="week-panel partner-entry group flex min-w-0 items-center justify-between gap-3 p-5 sm:p-6">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {logo && (
          <img
            src={partner.logo_url}
            alt=""
            loading="lazy"
            onError={() => setFailed(partner.logo_url)}
            className="h-16 w-full max-w-48 object-contain object-left"
          />
        )}
        <p className={"font-display text-2xl uppercase leading-tight text-foreground transition-colors " + (linked ? "group-hover:text-accent" : "")}>
          {partner.name}
        </p>
        {partner.description && <p className="text-sm leading-6 text-muted-foreground">{partner.description}</p>}
      </div>
      {linked && (
        <>
          <span className="sr-only">Visit partner website</span>
          <ArrowUpRight size={20} className="shrink-0 text-accent transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
        </>
      )}
    </Tag>
  );
}

export default function PartnersSection({ settings = {} }) {
  const { data: partners = [] } = useQuery({
    queryKey: ["partners"],
    queryFn: () => base44.entities.Partner.list("sort_order", 200),
    enabled: appParams.hasBase44Config,
    retry: false,
    meta: { silent: true },
  });

  const visible = partners.filter((p) => p.is_published !== false);
  // The demo directory only belongs to the unconfigured preview. Never
  // advertise sample partnerships while the live directory is loading.
  const displayPartners = appParams.hasBase44Config ? visible : defaultPartners;
  const columns = displayPartners.length === 1 ? "" : displayPartners.length === 3
    ? "lg:grid-cols-3" : displayPartners.length >= 4 ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-2";

  return (
    <section className="rlt-week partner-week">
      <div className="mx-auto max-w-7xl">
        <SectionHeader eyebrow={settings.partners_eyebrow || "Partners & venues"} title={settings.partners_title || "Who we work with"}>
          {settings.partners_description || "Meet the venues, brands and partners behind Rugby League Takeover."}
        </SectionHeader>
        {displayPartners.length > 0 && (
          <div className={"grid gap-4 " + columns}>
            {displayPartners.map((partner, index) => (
              <PartnerCard key={partner.id || index} partner={partner} />
            ))}
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Want to be part of the next Takeover?</p>
          <a onClick={lightImpact} href="mailto:admin@rugbyleaguetakeover.com" className="week-link">
            <Mail size={17} /> Become a partner
          </a>
        </div>
      </div>
    </section>
  );
}
