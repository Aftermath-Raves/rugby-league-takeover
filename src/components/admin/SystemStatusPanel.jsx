import React from "react";
import { Link } from "react-router-dom";
import { CalendarPlus, Download, Newspaper, PackagePlus, Trophy, Settings, RefreshCw } from "lucide-react";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { adminLinks } from "./admin-routes";

const actions = [
  [Newspaper, "Write news", adminLinks.news + "&create=1"],
  [CalendarPlus, "Add event", "/admin/events?tab=events&create=1"],
  [PackagePlus, "Add product", adminLinks.products + "&create=1"],
  [Trophy, "Matchups", "/admin/events?tab=matchups"],
  [Settings, "Edit homepage", "/admin/settings?section=hero"],
  [Download, "Export", adminLinks.exports],
];

// Only report what this client knows. A network connection doesn't verify
// website uptime, payment processing or the availability of individual APIs.
export default function SystemStatusPanel({ sources }) {
  const online = useOnlineStatus();
  const failed = sources.filter(([, query]) => query.isError);
  const oldest = Math.min(...sources.map(([, query]) => query.dataUpdatedAt));
  const loading = sources.some(([, query]) => query.isFetching);

  return (
    <section aria-label="Admin shortcuts" className="admin-quick">
      <div className="admin-action-grid">
        {actions.map(([Icon, label, to]) => (
          <Link key={label} className="admin-shortcut" to={to}>
            <Icon aria-hidden="true" />{label}
          </Link>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground" role="status">
        {!online ? "Offline. Figures may be out of date." :
          failed.length ? (
            <>
              <span className="text-amber-300">Incomplete data for {failed.map(([name]) => name).join(", ")}.</span>
              <button type="button" className="inline-flex min-h-11 items-center gap-2 font-semibold underline" onClick={() => failed.forEach(([, query]) => query.refetch())}>
                <RefreshCw className="h-4 w-4" /> Retry
              </button>
            </>
          ) : loading || !oldest ? "Updating dashboard…" : (
            <span>
              Based on loaded records · Oldest update {new Date(oldest).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
            </span>
          )}
      </div>
    </section>
  );
}
