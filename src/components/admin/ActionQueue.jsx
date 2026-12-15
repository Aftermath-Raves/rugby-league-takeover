import React from "react";
import { Link } from "react-router-dom";
import {
  PackageCheck, MessageSquare, UserPlus, AlertTriangle, PackageX,
  FileText, AlertCircle, ChevronRight, Flag, Quote, Package,
} from "lucide-react";
import { adminLinks } from "./admin-routes";

function task(label, icon, to, items, detail) {
  return { label, icon, to, count: items.length, detail };
}

export default function ActionQueue({
  orders, forumPosts, registrations, products, news, testimonials, incomplete,
}) {
  const recent = Date.now() - 86400000;
  const visiblePosts = forumPosts.filter(p => !p.deleted_at);
  const enabled = products.filter(p => p.is_active !== false);
  const tasks = [
    task("Ready to pack", PackageCheck, adminLinks.fulfil, orders.filter(o => o.status === "paid")),
    task("Packing", Package, adminLinks.packing, orders.filter(o => o.status === "packing")),
    task("Reported posts", Flag, adminLinks.reported, visiblePosts.filter(p => p.reported_count > 0)),
    task("Pending posts", MessageSquare, adminLinks.forum, visiblePosts.filter(p => p.is_published !== true)),
    task("Out of stock", PackageX, adminLinks.products, enabled.filter(p => p.stock_quantity === 0)),
    task("Low stock", AlertTriangle, adminLinks.products, enabled.filter(p => p.stock_quantity > 0 && p.stock_quantity <= 3), "3 or fewer left"),
    task("Draft articles", FileText, adminLinks.news, news.filter(n => n.is_published === false)),
    task("Unpublished testimonials", Quote, adminLinks.testimonials, testimonials.filter(t => t.is_published === false)),
    task("New registrations", UserPlus, adminLinks.registrations, registrations.filter(r => new Date(r.created_date).getTime() > recent), "Last 24 hours"),
    task("Cancelled or refunded", AlertCircle, adminLinks.returns, orders.filter(o => ["cancelled", "refunded", "partially_refunded"].includes(o.status)), "Order history"),
  ].filter(t => t.count);

  return (
    <section className="admin-queue cmd-glass border" aria-labelledby="admin-queue-title">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-xl uppercase" id="admin-queue-title">Work queue</h2>
        <span className="text-xs text-muted-foreground">Recent records</span>
      </div>
      {tasks.length ? (
        <div className="admin-task-grid">
          {tasks.map(({ label, icon: Icon, count, detail, to }) => (
            <Link key={label} to={to}>
              <Icon className="shrink-0 text-accent" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                {label}
                {detail && <small className="block text-xs font-normal text-muted-foreground">{detail}</small>}
              </span>
              <strong className="font-display text-2xl tabular-nums">{count}</strong>
              <ChevronRight className="shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {incomplete ? "Waiting for the full queue." : "No tasks in the loaded records."}
        </p>
      )}
    </section>
  );
}
