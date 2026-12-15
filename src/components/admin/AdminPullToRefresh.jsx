/* ━━━ AdminPullToRefresh ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * Native-feel pull-to-refresh for the admin PWA (touch only).
 * Pulling down from the top of the page invalidates all cached
 * queries so every panel reloads fresh data.
 */
import React, { useRef, useState } from "react";
import { mediumImpact } from "@/lib/native/haptics";
import { RefreshCw } from "lucide-react";
import { queryClientInstance } from "@/lib/query-client";

export default function AdminPullToRefresh({ children }) {
  const startY = useRef(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const onTouchStart = (e) => {
    if (window.scrollY > 4 || refreshing || e.touches.length !== 1 || !window.matchMedia("(max-width: 1023px)").matches) return;
    startY.current = e.touches[0].clientY;
  };

  const onTouchMove = (e) => {
    if (startY.current == null || refreshing) return;
    const delta = e.touches[0].clientY - startY.current;
    setPull(window.scrollY > 4 ? 0 : Math.min(Math.max(delta * 0.4, 0), 80));
  };

  const onTouchEnd = async () => {
    const shouldRefresh = startY.current != null && pull > 56 && window.scrollY <= 4;
    startY.current = null;
    if (!shouldRefresh) {
      setPull(0);
      return;
    }
    mediumImpact();
    setRefreshing(true);
    setPull(48);
    try {
      await queryClientInstance.invalidateQueries();
    } finally {
      setRefreshing(false);
      setPull(0);
    }
  };

  return (
    <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={() => { startY.current = null; setPull(0); }}>
      <div
        aria-hidden="true"
        className="flex items-end justify-center overflow-hidden lg:hidden"
        style={{ height: refreshing ? 48 : pull, transition: startY.current == null ? "height 0.25s ease" : "none" }}
      >
        <div className="mb-2.5 flex items-center gap-2 text-primary">
          <RefreshCw
            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            style={refreshing ? undefined : { transform: `rotate(${pull * 3}deg)` }}
          />
          <span className="text-[9px] font-bold uppercase tracking-[0.25em]">
            {refreshing ? "Refreshing…" : pull > 56 ? "Release to refresh" : "Pull to refresh"}
          </span>
        </div>
      </div>
      {children}
    </div>
  );
}
