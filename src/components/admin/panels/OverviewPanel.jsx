import React, { useState, useCallback } from "react";
import SystemStatusPanel from "../SystemStatusPanel";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { base44 } from "@/api/base44Client";
import AdminOverview from "@/components/admin/AdminOverview";
import VisitorCounter from "@/components/public/VisitorCounter";
import ActivityFeed from "@/components/admin/ActivityFeed";
import RevenueBreakdown from "@/components/admin/RevenueBreakdown";
import AdminNotepad from "@/components/admin/AdminNotepad";
import { dashboardLimits } from "../admin-data";
import DataExporter from "@/components/admin/DataExporter";
import ActionQueue from "@/components/admin/ActionQueue";
import GrowthChart from "@/components/admin/GrowthChart";

export default function OverviewPanel() {
  const queryClient = useQueryClient();
  const [showStats, setShowStats] = useState(true);
  const ordersQuery = useQuery({ queryKey: ["orders"], queryFn: () => base44.entities.StoreOrder.list("-created_date", dashboardLimits.orders), staleTime: 60_000 });
  const registrationsQuery = useQuery({ queryKey: ["registrations"], queryFn: () => base44.entities.InterestRegistration.list("-created_date", dashboardLimits.registrations), staleTime: 60_000 });
  const productsQuery = useQuery({ queryKey: ["products"], queryFn: () => base44.entities.Product.list("sort_order", 200), staleTime: 60_000 });
  const newsQuery = useQuery({ queryKey: ["news"], queryFn: () => base44.entities.NewsArticle.list("-published_date", 50), staleTime: 60_000 });
  const forumPostsQuery = useQuery({ queryKey: ["forumPosts"], queryFn: () => base44.entities.ForumPost.list("-created_date", dashboardLimits.forumPosts), staleTime: 60_000 });
  const testimonialsQuery = useQuery({ queryKey: ["testimonials"], queryFn: () => base44.entities.Testimonial.list("sort_order", 200), staleTime: 60_000, retry: false, meta: { silent: true } });
  const usersQuery = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const response = await base44.functions.invoke("adminUsers", { action: "list" });
      return response?.data?.users || [];
    },
    retry: false,
    meta: { silent: true },
  });

  const sources = [
    ["orders", ordersQuery], ["registrations", registrationsQuery], ["products", productsQuery],
    ["news", newsQuery], ["forum", forumPostsQuery], ["testimonials", testimonialsQuery],
    ["accounts", usersQuery],
  ];
  const orders = ordersQuery.data || [];
  const registrations = registrationsQuery.data || [];
  const products = productsQuery.data || [];
  const news = newsQuery.data || [];
  const forumPosts = forumPostsQuery.data || [];
  const testimonials = testimonialsQuery.data || [];
  const pendingPosts = forumPosts.filter(p => !p.deleted_at && p.is_published !== true).length;
  const pendingTestimonials = testimonials.filter((t) => t.is_published === false).length;
  const counts = { news: news.length, products: products.length, orders: orders.length, registrations: registrations.length, posts: forumPosts.length, pendingPosts, pendingTestimonials };

  /* ── Stat overrides from SiteSettings ── */
  const settingsRecordsQuery = useQuery({
    queryKey: ["siteSettings"],
    queryFn: () => base44.entities.SiteSettings.list("-updated_date", 1),
    staleTime: 60_000,
  });
  const siteSettings = settingsRecordsQuery.data?.[0] || {};
  const statOverrides = (() => {
    try {
      if (typeof siteSettings.stat_overrides === "string") return JSON.parse(siteSettings.stat_overrides);
      if (typeof siteSettings.stat_overrides === "object" && siteSettings.stat_overrides) return siteSettings.stat_overrides;
    } catch {}
    return {};
  })();

  const overrideMutation = useMutation({
    mutationFn: async ({ key, value }) => {
      const current = { ...statOverrides };
      if (value === null || value === undefined) {
        delete current[key];
      } else {
        current[key] = value;
      }
      const payload = { stat_overrides: JSON.stringify(current) };
      if (siteSettings.id) {
        return base44.entities.SiteSettings.update(siteSettings.id, payload);
      } else {
        return base44.entities.SiteSettings.create(payload);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["siteSettings"] }),
  });

  const handleSaveOverride = useCallback((key, value) => {
    overrideMutation.mutate({ key, value });
  }, [overrideMutation]);

  const incomplete = sources.some(([, query]) => !query.data || query.isError);
  const canShowMetrics = [ordersQuery, registrationsQuery, productsQuery, newsQuery, forumPostsQuery].every(query => query.data);
  return (
    <div className="grid grid-cols-1 gap-5">
      <SystemStatusPanel sources={[...sources, ["settings", settingsRecordsQuery]]} />
      <ActionQueue
        orders={orders} forumPosts={forumPosts} registrations={registrations}
        products={products} news={news} testimonials={testimonials} incomplete={incomplete}
      />
      <button
        type="button" aria-expanded={showStats} aria-controls="admin-analytics"
        onClick={() => setShowStats(value => !value)}
        className="flex min-h-12 items-center justify-between gap-3 border-y border-border text-left"
      >
        <span className="font-display text-xl uppercase">Sales & audience</span>
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          {showStats ? "Hide" : "Show"} <ChevronDown className={showStats ? "h-4 w-4 rotate-180" : "h-4 w-4"} />
        </span>
      </button>
      <div hidden={!showStats} id="admin-analytics">
        {showStats && (
          <div className="grid grid-cols-1 gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <VisitorCounter />
              {usersQuery.data && <p className="text-sm text-muted-foreground">{usersQuery.data.length} registered accounts</p>}
            </div>
            {canShowMetrics ? (
              <>
                <AdminOverview
                  counts={counts} registrations={registrations} orders={orders} statOverrides={statOverrides}
                  onSaveOverride={settingsRecordsQuery.isSuccess && !overrideMutation.isPending ? handleSaveOverride : undefined}
                />
                <GrowthChart registrations={registrations} />
                <RevenueBreakdown orders={orders} />
              </>
            ) : <p role="status" className="text-sm text-muted-foreground">Charts need orders, registrations, products, news and forum data.</p>}
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ActivityFeed orders={orders} registrations={registrations} forumPosts={forumPosts} />
        <AdminNotepad />
      </div>
      <div id="exports">
        <DataExporter sources={{
          registrations: registrationsQuery,
          orders: ordersQuery,
          forumPosts: forumPostsQuery,
        }} />
      </div>
    </div>
  );
}
