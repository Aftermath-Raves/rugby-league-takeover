// The queue, command palette and navigation all use these same destinations.
export const adminLinks = {
  orders: "/admin/store?tab=orders",
  fulfil: "/admin/store?tab=orders&filter=unfulfilled",
  packing: "/admin/store?tab=orders&filter=packing",
  returns: "/admin/store?tab=orders&filter=other",
  products: "/admin/store?tab=products",
  forum: "/admin/community?filter=pending",
  reported: "/admin/community?filter=reported",
  registrations: "/admin/people?tab=registrations",
  news: "/admin/content?tab=news",
  testimonials: "/admin/content?tab=testimonials",
  exports: "/admin/overview#exports",
};

export function resolveAdminTab(tabs, requested) {
  return tabs.find(({ id }) => id === requested) || tabs[0];
}

// Aggregate by local calendar date, including empty days. Incoming rows are
// usually sorted newest first and can cover more than one calendar year.
export function lastSevenDays(rows, metric, value, now = new Date()) {
  const days = new Map();
  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    days.set(date.toDateString(), {
      date: date.toLocaleDateString("en-AU", { day: "numeric", month: "short" }),
      [metric]: 0,
    });
  }
  for (const row of rows) {
    const day = days.get(new Date(row.created_date).toDateString());
    if (day) day[metric] += value(row);
  }
  return Array.from(days.values(), day => ({ ...day, [metric]: Number(day[metric].toFixed(2)) }));
}
