import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/use-online-status";

export default function PublicOfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div role="status" className="fixed inset-x-0 top-[calc(5rem+var(--safe-top))] z-[190] border-b border-amber-500/40 bg-amber-950 px-4 py-2 text-amber-100">
      <div className="mx-auto flex max-w-7xl items-center gap-2 text-xs font-semibold">
        <WifiOff className="h-4 w-4 shrink-0" />
        <span>Offline. We’ll refresh when you reconnect.</span>
      </div>
    </div>
  );
}
