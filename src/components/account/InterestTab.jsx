import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Plane, ArrowRight, Mail } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";

export default function InterestTab() {
  const { user } = useAuth();
  const { data: registrations = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["myInterest", user?.email],
    queryFn: () => base44.entities.InterestRegistration.filter({ user_email: user.email }, "-created_date", 100),
    staleTime: 30000,
    enabled: Boolean(user?.email),
  });

  if (isLoading) return (
    <div className="space-y-3">
      {[1,2].map(i => (
        <div key={i} className="animate-pulse border border-border/30 bg-muted/5 p-4">
          <div className="h-4 w-1/3 bg-muted/15 mb-3" />
          <div className="h-3 w-2/3 bg-muted/10 mb-2" />
          <div className="h-3 w-1/2 bg-muted/10" />
        </div>
      ))}
    </div>
  );

  if (isError && !registrations.length) return (
    <div role="alert" className="p-4 text-center">
      <p>We couldn’t load your registrations.</p>
      <button type="button" onClick={() => refetch()} className="min-h-11 font-bold text-accent">Try again</button>
    </div>
  );

  if (registrations.length === 0) {
    return (
      <div className="border border-border bg-card p-10 text-center">
        <Plane className="mx-auto h-8 w-8 text-muted-foreground" />
        <p className="mt-4 text-muted-foreground">You haven't registered interest in a travel package yet.</p>
        <Link
          to="/#travel"
          className="mt-4 inline-flex min-h-11 items-center gap-2 border border-primary/30 bg-primary/5 px-4 py-2 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary/10 transition-colors"
        >
          Register Interest <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {registrations.map((registration) => {
        const preferences = [
          ["Travel setup", registration.setup_type],
          ["Budget", registration.budget_range],
        ].filter(([, value]) => value);

        return (
          <article key={registration.id} className="grid gap-2 border border-border bg-card p-5 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs uppercase tracking-[0.2em] text-primary">{registration.team_supported || "Travel package"}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {registration.created_date ? format(new Date(registration.created_date), "dd MMM yyyy") : "Recently"}
              </span>
            </div>
            <p className="text-sm text-slate-200">{registration.name} · {registration.email}{registration.phone ? ` · ${registration.phone}` : ""}</p>
            
            <div className="mt-3 border border-white/10 bg-muted/20 p-4">
              <p className="text-sm font-semibold text-emerald-300">Interest registered</p>
              <p className="mt-1 text-sm text-slate-300">Your preferences are on file. You’ll need a separate booking confirmation before you travel.</p>
              {preferences.length > 0 && (
                <dl className="mt-4 grid gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
                  {preferences.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-slate-300">{label}</dt>
                      <dd className="mt-1 text-sm font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap gap-2 mt-4 border-t border-border/30 pt-4">
              <Link
                to="/#travel"
                className="inline-flex min-h-11 items-center gap-1.5 border border-primary/25 bg-primary/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/10 transition-colors"
              >
                <Plane className="h-3 w-3" /> View Packages <ArrowRight className="h-2.5 w-2.5" />
              </Link>
              <a
                href={`mailto:support@rugbyleaguetakeover.com?subject=Update%20Travel%20Preferences%20-%20${encodeURIComponent(registration.name)}`}
                className="inline-flex min-h-11 items-center gap-1.5 border border-border/50 bg-muted/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300 hover:text-foreground hover:border-primary/30 transition-colors"
              >
                <Mail className="h-3 w-3" /> Update Preferences
              </a>
            </div>
          </article>
        );
      })}
    </div>
  );
}
