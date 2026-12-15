import React, { useMemo, useRef, useState, lazy, Suspense } from "react";
import { DollarSign, Users, ShoppingCart, MessageSquare, Newspaper, Package, Pencil, Check, RotateCcw, X } from "lucide-react";
import { motion } from "framer-motion";
import { lastSevenDays } from "./admin-routes";

// Lazy-loaded charts to exclude heavy Recharts package from initial admin panel paint
const AdminOverviewCharts = lazy(() => import("./AdminOverviewCharts"));

function KpiCard({ icon: Icon, label, value, subtext, trendBadge, statKey, onSave, overrideValue }) {
  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState("");
  const inputRef = useRef(null);
  const hasOverride = overrideValue !== undefined && overrideValue !== null && overrideValue !== "";
  const shownValue = hasOverride ? overrideValue : value;

  const startEdit = () => {
    setEditVal(String(hasOverride ? overrideValue : value));
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 50);
  };

  const saveEdit = () => {
    if (onSave && statKey) {
      const trimmed = editVal.trim();
      // If the input is empty or matches the live value, clear the override
      if (!trimmed || trimmed === String(value)) {
        onSave(statKey, null);
      } else {
        // Store as number if numeric, otherwise string (e.g. "$1234.56")
        const asNum = Number(trimmed.replace(/[^0-9.-]/g, ""));
        onSave(statKey, trimmed.startsWith("$") ? trimmed : (isNaN(asNum) ? trimmed : asNum));
      }
    }
    setEditing(false);
  };

  const resetOverride = () => {
    if (onSave && statKey) onSave(statKey, null);
    setEditing(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") saveEdit();
    if (e.key === "Escape") setEditing(false);
  };

  const canEdit = !!onSave && !!statKey;

  return (
    <div className="admin-metric cmd-glass border" data-editing={editing}>
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 shrink-0 text-accent" />
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        {canEdit && !editing && (
          <button type="button" onClick={startEdit} className="admin-square ml-auto" aria-label={`Edit ${label}`}>
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {editing ? (
        <div className="flex flex-wrap items-center gap-1">
          <input ref={inputRef} aria-label={label} type="text" value={editVal}
            className="min-h-11 min-w-0 flex-1 rounded-lg border bg-background p-2" autoFocus
            onChange={e => setEditVal(e.target.value)} onKeyDown={handleKeyDown} />
          <button type="button" className="admin-square" aria-label="Save" onClick={saveEdit}><Check className="h-4 w-4 text-emerald-300" /></button>
          {hasOverride && <button type="button" className="admin-square" aria-label="Reset to auto" onClick={resetOverride}><RotateCcw className="h-4 w-4" /></button>}
          <button type="button" className="admin-square" aria-label="Cancel" onClick={() => setEditing(false)}><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <p className="admin-metric-value">{shownValue.toLocaleString()}</p>
      )}
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {hasOverride && <span className="text-amber-300">Manual · Actual {value.toLocaleString()}</span>}
        <span>{subtext}</span>
        {trendBadge && <span className={trendBadge.color}>{trendBadge.text}</span>}
      </div>
    </div>
  );
}

/* ─── Main AdminOverview ────────────────────────────────── */
export default function AdminOverview({ counts, registrations = [], orders = [], statOverrides = {}, onSaveOverride }) {
  const paidOrders = useMemo(
    () => orders.filter((o) => o.status === "paid" || o.status === "completed" || o.status === "packing" || o.status === "shipped"),
    [orders]
  );
  const totalRevenue = useMemo(
    () => paidOrders.reduce((sum, o) => sum + Number(o.total_aud || 0), 0),
    [paidOrders]
  );

  /* ── 7-day trend calculation ── */
  const calcTrend = (items) => {
    const now = Date.now();
    const weekMs = 7 * 86400000;
    const thisWeek = items.filter((i) => i.created_date && new Date(i.created_date).getTime() > now - weekMs).length;
    const prevWeek = items.filter((i) => {
      if (!i.created_date) return false;
      const t = new Date(i.created_date).getTime();
      return t > now - 2 * weekMs && t <= now - weekMs;
    }).length;
    const diff = thisWeek - prevWeek;
    if (diff > 0) return { text: `\u2191 ${thisWeek} in 7 days`, color: "text-emerald-400" };
    if (diff < 0) return { text: `\u2193 ${thisWeek} in 7 days`, color: "text-red-400" };
    if (thisWeek > 0) return { text: `\u2192 ${thisWeek} in 7 days`, color: "text-muted-foreground" };
    return { text: `\u2192 Steady`, color: "text-muted-foreground" };
  };
  const calcRevenueTrend = () => {
    const now = Date.now();
    const weekMs = 7 * 86400000;
    const thisWeekRev = paidOrders.filter((o) => o.created_date && new Date(o.created_date).getTime() > now - weekMs).reduce((s, o) => s + Number(o.total_aud || 0), 0);
    const prevWeekRev = paidOrders.filter((o) => {
      if (!o.created_date) return false;
      const t = new Date(o.created_date).getTime();
      return t > now - 2 * weekMs && t <= now - weekMs;
    }).reduce((s, o) => s + Number(o.total_aud || 0), 0);
    const diff = thisWeekRev - prevWeekRev;
    if (diff > 0) return { text: `\u2191 $${thisWeekRev.toFixed(0)} in 7 days`, color: "text-emerald-400" };
    if (diff < 0) return { text: `\u2193 $${thisWeekRev.toFixed(0)} in 7 days`, color: "text-red-400" };
    if (thisWeekRev > 0) return { text: `\u2192 $${thisWeekRev.toFixed(0)} in 7 days`, color: "text-muted-foreground" };
    return { text: `\u2192 Steady`, color: "text-muted-foreground" };
  };
  const regsTrend = useMemo(() => calcTrend(registrations), [registrations]);
  const ordersTrend = useMemo(() => calcTrend(orders), [orders]);
  const revenueTrend = useMemo(() => calcRevenueTrend(), [paidOrders]);

  const regData = useMemo(() => lastSevenDays(registrations, "Signups", () => 1), [registrations]);
  const revData = useMemo(() => lastSevenDays(paidOrders, "Sales", order => Number(order.total_aud || 0)), [paidOrders]);

  // Order status distribution for pie chart
  const statusCounts = useMemo(() => orders.reduce((acc, o) => {
    const s = o.status || "unknown";
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {}), [orders]);

  const pieData = useMemo(() => Object.entries(statusCounts).map(([name, value]) => ({ name, value })), [statusCounts]);

  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="admin-metrics">
        <KpiCard
          icon={DollarSign}
          label="Paid revenue"
          value={`$${totalRevenue.toFixed(2)}`}
          subtext="AUD · loaded orders"
          trendBadge={revenueTrend}
          statKey="revenue"
          onSave={onSaveOverride}
          overrideValue={statOverrides.revenue}
        />
        <KpiCard
          icon={Users}
          label="Interest Signups"
          value={counts.registrations}
          subtext="Ticket drop registrations"
          trendBadge={regsTrend}
          statKey="registrations"
          onSave={onSaveOverride}
          overrideValue={statOverrides.registrations}
        />
        <KpiCard
          icon={ShoppingCart}
          label="Merch Orders"
          value={counts.orders}
          subtext={`${paidOrders.length} paid`}
          trendBadge={ordersTrend}
          statKey="orders"
          onSave={onSaveOverride}
          overrideValue={statOverrides.orders}
        />
        <KpiCard
          icon={MessageSquare}
          label="Community Posts"
          value={counts.posts}
          subtext="Recent posts"
          statKey="posts"
          onSave={onSaveOverride}
          overrideValue={statOverrides.posts}
        />
        <KpiCard
          icon={Newspaper}
          label="News Articles"
          value={counts.news}
          subtext="Includes drafts"
          statKey="news"
          onSave={onSaveOverride}
          overrideValue={statOverrides.news}
        />
        <KpiCard
          icon={Package}
          label="Products"
          value={counts.products}
          subtext="Includes hidden products"
          statKey="products"
          onSave={onSaveOverride}
          overrideValue={statOverrides.products}
        />
      </div>

      <Suspense fallback={
        <div className="h-[300px] flex items-center justify-center bg-card/20 animate-pulse border border-border/50 text-[10px] font-mono text-muted-foreground uppercase tracking-widest">
          Loading Analytics Charts...
        </div>
      }>
        <AdminOverviewCharts
          regData={regData}
          revData={revData}
          pieData={pieData}
        />
      </Suspense>

          {/* Recent Orders Feed */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.4 }}
            className="border border-border bg-card/60 cmd-glass overflow-hidden"
          >
            <div className="h-[2px] w-full bg-gradient-to-r from-emerald-500 via-cyan-500 to-emerald-500" />
            <div className="p-5">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.25em] text-muted-foreground mb-4">
                Recent Orders
              </h3>
              <div className="space-y-2 max-h-[220px] overflow-y-auto cmd-scrollbar">
                {!orders.length && <p className="text-sm text-muted-foreground">No recent orders.</p>}
                {orders.slice(0, 8).map((order, i) => (
                  <div
                    key={order.id || i}
                    className="flex items-center justify-between py-2.5 px-3 border border-border/40 bg-muted/10 hover:bg-muted/20 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`h-2 w-2 rounded-full ${
                        order.status === "paid" || order.status === "completed" ? "bg-emerald-400" :
                        order.status === "shipped" || order.status === "packing" ? "bg-accent" :
                        "bg-muted-foreground"
                      }`} />
                      <div>
                        <p className="text-xs font-bold text-foreground">
                           Order #{String(order.id || "").slice(-6).toUpperCase()}
                        </p>
                        <p className="text-[9px] font-mono text-muted-foreground">
                          {order.created_date
                            ? new Date(order.created_date).toLocaleDateString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
                            : "—"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-accent tabular-nums">
                        ${Number(order.total_aud || 0).toFixed(2)}
                      </p>
                      <p className="text-[8px] uppercase tracking-wider text-slate-400 font-bold">
                        {order.status || "pending"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
    </div>
  );
}
