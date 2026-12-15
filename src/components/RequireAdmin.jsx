import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";

import { LoadingFallback } from "@/components/ui/LoadingFallback";

// Gate for admin-only pages (/admin/*). Guests are sent to login; signed-in
// non-admins get a clear "no access" message rather than a silent redirect.
export default function RequireAdmin({ children }) {
  const { isAuthenticated, isAdmin, isLoadingAuth, isLoadingPublicSettings } = useAuth();
  const location = useLocation();

  // Only block before we know who the user is. Once signed in, a background
  // re-check must never unmount the page (it would wipe any open form).
  if (isLoadingPublicSettings || (isLoadingAuth && !isAuthenticated)) {
    return <LoadingFallback />;
  }

  if (!isAuthenticated) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-5 text-center text-foreground">
        <div className="max-w-md rounded-2xl border border-accent/30 bg-card p-8 shadow-xl">
          <h1 className="font-display text-4xl uppercase">Admin access only</h1>
          <p className="mt-4 text-muted-foreground">Your account doesn't have permission to manage this site.</p>
          <Button asChild className="mt-6 min-h-11"><Link to="/">Back to site</Link></Button>
        </div>
      </div>
    );
  }

  return children;
}
