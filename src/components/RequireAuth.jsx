import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";

import { LoadingFallback } from "@/components/ui/LoadingFallback";

// Gate for signed-in-only pages (e.g. /account). Sends guests to /login with a
// ?next= so they return where they intended after authenticating.
export default function RequireAuth({ children }) {
  const { isAuthenticated, isLoadingAuth, isLoadingPublicSettings } = useAuth();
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

  return children;
}
