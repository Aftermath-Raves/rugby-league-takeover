// These are dashboard extracts. Do not start new reads or expand the
// amount of customer data retrieved to prepare an export.
export const dashboardLimits = { registrations: 1000, orders: 1000, forumPosts: 200 };

export function dashboardExport(query, key) {
  const limit = dashboardLimits[key];
  const blocked = reason => ({ rows: [], reason, limit });
  if (query?.isPaused) return blocked("Offline. Reconnect to load these records.");
  if (query?.isError) return blocked("Couldn’t load these records. Refresh to retry.");
  if (query?.isFetching || query?.isPending) return blocked("Loading records…");
  if (!limit || !query?.isSuccess || query.isPlaceholderData || !Array.isArray(query.data)) {
    return blocked("These records are unavailable.");
  }
  if (!query.data.length) return blocked("No records to export.");
  return { rows: query.data.slice(0, limit), reason: "", limit };
}

// Local sponsor profiles use company_name, whereas the calendar and revenue
// widgets historically looked up name and company respectively. Keep the
// merchant fields intact, including colour and links.
export function reportingSponsors(records) {
  if (!Array.isArray(records)) return [];
  return records.filter(record => record?.id).map(record => {
    const label = record.company_name || record.company || record.name || record.id;
    return { ...record, name: label, company: label };
  });
}

export function reportingAds(records) {
  return records.map(ad => ({
    ...ad,
    is_active: ad.is_active === true || ad.is_active === "true",
    ab_variants: Array.isArray(ad.ab_variants) ? ad.ab_variants : [],
  }));
}
