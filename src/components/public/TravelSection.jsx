import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isLikelyBotSubmission, normalizeInterestRegistration } from "@/lib/public-forms";
import { toast } from "@/components/ui/use-toast";
import { appParams } from "@/lib/app-params";
import SectionHeader from "./SectionHeader";
import "./vegas-week.css";
import { Loader2, Plane, ArrowRight, ArrowLeft, CheckCircle2, ArrowUpRight, Check, Pencil, Mail, CalendarDays } from "lucide-react";
import { lightImpact, selectionChanged, successImpact, errorImpact } from "@/lib/native/haptics";
import { hideBrokenImage } from "@/lib/img-fallback";

const teams = ["Eels", "Tigers", "Titans", "Storm", "Leopards", "Bulls", "Other"];

// Renders text with URLs converted to clickable links
function TextWithLinks({ text, className }) {
  if (!text) return null;
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return (
    <p className={className}>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2 break-all hover:text-accent transition-colors">
            {part}
          </a>
        ) : part
      )}
    </p>
  );
}

function PackageArtwork({ pkg, index }) {
  return (
    <div className="journey-art">
      {pkg.image_url && (
        <img src={pkg.image_url} alt="" loading="lazy" onError={hideBrokenImage} className="week-photo" />
      )}
      <div aria-hidden="true" className="journey-route">
        <svg viewBox="0 0 160 42" fill="none" focusable="false" aria-hidden="true">
          <circle r="3" cy="36" cx="5" fill="currentColor" />
          <path d="M12 34Q71 -19 149 28" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 5" />
          <path d="M151 16 153 25 160 28 153 30 151 40 149 30 142 28 149 25Z" fill="currentColor" />
        </svg>
        <Plane size={24} strokeWidth={2} />
        <strong>LAS</strong>
      </div>
      <span className="journey-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
    </div>
  );
}

function PackageDetails({ description }) {
  const [expanded, setExpanded] = useState(false);
  const short = description?.length > 270 && !expanded;
  // Render only visible text. Hidden links must never enter the tab order.
  const preview = short ? description.slice(0, 270).replace(/\S*$/, "").trim() : "";
  if (!description) return null;
  return (
    <div className="mt-3">
      <TextWithLinks text={preview ? preview + " …" : description} className="whitespace-pre-line text-sm leading-6 text-muted-foreground" />
      {(preview || expanded) && (
        <button type="button" aria-expanded={expanded} onClick={() => { selectionChanged(); setExpanded((v) => !v); }} className="min-h-11 text-sm font-semibold text-accent hover:underline">
          {expanded ? "Show less" : "Read full itinerary"}
        </button>
      )}
    </div>
  );
}

const party = { solo: "Flying solo", group: "With friends", family: "With family" };
const budgets = {
  "budget-low": "$2,000 – $4,000",
  "budget-mid": "$4,000 – $6,000",
  "budget-high": "$6,000+",
};
const emptyForm = {
  name: "", phone: "", email: "", postcode: "", team_supported: "", trip_details: "",
  consent_to_contact: false, website: "", travel_type: "", budget_range: "",
  fan_events_only: false, package_name: "",
};

function tripSummary(data) {
  if (data.fan_events_only) return "[Travel Type: N/A] [Budget: N/A] [Fan Events Only: Yes]";
  return [
    "[Travel Type: " + (data.travel_type || "N/A") + "]",
    "[Budget: " + (data.budget_range || "N/A") + "]",
    "[Fan Events Only: No]",
    data.package_name && "[Package: " + data.package_name + "]",
  ].filter(Boolean).join(" ");
}

const contacts = [
  { key: "name", label: "Full name", autoComplete: "name", required: true, maxLength: 120, pattern: ".*\\S.*" },
  { key: "email", label: "Email address", type: "email", autoComplete: "email", required: true, maxLength: 200, pattern: ".+@.+\\..+" },
  { key: "phone", label: "Phone", type: "tel", autoComplete: "tel", maxLength: 40 },
  { key: "postcode", label: "Postcode", autoComplete: "postal-code", maxLength: 20 },
];

function TripSelect({ id, label, value, options, onChange, placeholder, optional }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id}>{label}</label>
      <Select value={value || ""} onValueChange={onChange}>
        <SelectTrigger id={id} aria-required={!optional}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="max-w-[min(90vw,var(--radix-select-content-available-width))]">
          {optional && <SelectItem value="unspecified">{placeholder}</SelectItem>}
          {options.map(([key, text]) => <SelectItem key={key} value={key} className="min-h-11 text-sm [overflow-wrap:anywhere]">{text}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

export default function TravelSection({ packages = [], settings = {} }) {
  // Admin-editable in Site Content → Travel. Falls back to the long-standing
  // address so the "Email agent" button is never dead if the setting is blank.
  // Anything that isn't a plain address is ignored rather than pasted into a
  // mailto: (a stray newline there is a header-injection vector).
  const agentEmail = (() => {
    const value = String(settings.travel_agent_email || "").trim();
    return /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(value)
      ? value
      : "Claire.Mccallum@ind-flightcentre.com.au";
  })();
  // The address is used literally (the regex above already rejects anything
  // needing escaping); percent-encoding "@" trips up some mail clients.
  const [form, setForm] = useState(emptyForm);
  const [step, setStep] = useState(1);
  const heading = useRef(null);
  const registration = useRef(null);
  const changedStep = useRef(false);
  const queryClient = useQueryClient();
  const plans = packages.filter((pkg) => pkg?.name && pkg.is_published !== false);
  const packageOptions = [...new Set(plans.map((pkg) => pkg.name))];
  const notesLimit = Math.max(0, 999 - tripSummary(form).length);
  const notesOverLimit = !form.fan_events_only && form.trip_details.length > notesLimit;
  const preferencesMissing = !form.team_supported || (!form.fan_events_only && !form.travel_type);

  const { data: dbTeams = [] } = useQuery({
    queryKey: ["teams"],
    queryFn: () => base44.entities.Team.list("sort_order", 200),
    enabled: appParams.hasBase44Config,
    retry: false,
    meta: { silent: true },
  });
  const teamOptions = useMemo(() => {
    const managed = dbTeams.filter((t) => t?.is_active !== false && t?.name).map((t) => t.name);
    const base = managed.length ? managed : teams;
    return [...new Set(base.filter((t) => t !== "Other")), "Other"];
  }, [dbTeams]);

  const mutation = useMutation({
    mutationFn: async (data) => {
      if (!appParams.hasBase44Config) throw new Error("Registration is temporarily unavailable.");
      if (isLikelyBotSubmission(data)) return { skipped: true };
      const clean = normalizeInterestRegistration({
        ...data,
        trip_details: [tripSummary(data), !data.fan_events_only && data.trip_details.trim()].filter(Boolean).join(" "),
      });
      const response = await base44.functions.invoke("submitRegistration", { ...clean, website: data.website, fan_events_only: data.fan_events_only });
      return response.data;
    },
    onSuccess: () => {
      successImpact();
      queryClient.invalidateQueries({ queryKey: ["registrations"] });
      goTo(4);
    },
    onError: (error) => {
      errorImpact();
      toast({ title: "Registration failed", description: error.message, variant: "destructive" });
    },
  });

  const goTo = (next) => {
    changedStep.current = true;
    setStep(next);
  };

  useLayoutEffect(() => {
    if (!changedStep.current) return;
    changedStep.current = false;
    heading.current?.focus({ preventScroll: true });
    registration.current?.scrollIntoView({ block: "start" });
  }, [step]);

  const pickPackage = (event, name) => {
    event.preventDefault();
    if (mutation.isPending) return;
    selectionChanged();
    setForm({ ...(step === 4 ? emptyForm : form), package_name: name, fan_events_only: false, consent_to_contact: false });
    if (step === 1 || step === 2) {
      heading.current?.focus({ preventScroll: true });
      registration.current?.scrollIntoView({ block: "start" });
    } else goTo(step === 4 ? 1 : 2);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (step === 1) return goTo(2);
    if (preferencesMissing || notesOverLimit) return;
    if (step === 2) return goTo(3);
    if (step === 3 && form.consent_to_contact && !mutation.isPending) mutation.mutate(form);
  };

  const update = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value, consent_to_contact: false }));
  const review = [
    ...contacts.map(({ key, label }) => [label, form[key]]),
    ["Updates", form.fan_events_only ? "Fan events only" : "Travel and fan events"],
    ["Team", form.team_supported],
    ...(!form.fan_events_only ? [
      ["Package", form.package_name || "Open to options"],
      ["Travelling", party[form.travel_type]],
      ["AUD per person", budgets[form.budget_range]],
      ["Notes", form.trip_details],
    ] : []),
  ].filter(([, value]) => value);

  return (
    <section className="rlt-week journey-week">
      <div className="mx-auto max-w-7xl">
        <SectionHeader eyebrow={settings.travel_eyebrow || "Travel packages"} title={settings.travel_title || "Vegas supporter packages"}>
          {settings.travel_description || "Explore the options or register for updates on fan events and meetups."}
        </SectionHeader>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((pkg, index) => (
            <article key={pkg.id || index} className="week-panel journey-package" data-picked={form.package_name === pkg.name && !form.fan_events_only}>
              <PackageArtwork pkg={pkg} index={index} />
              <div className="flex min-w-0 flex-1 flex-col p-5 sm:p-6">
                <div className="week-kicker mb-3 flex flex-wrap items-center gap-2">
                  {pkg.status || (pkg.is_coming_soon !== false ? "Coming soon" : "Available now")}
                  {form.package_name === pkg.name && !form.fan_events_only && <span className="inline-flex items-center gap-1 text-emerald-300"><Check size={14} /> Selected</span>}
                </div>
                <h3 className="font-display text-3xl uppercase leading-tight">{pkg.name}</h3>
                {pkg.ideal_fan && <p className="mt-2 text-sm font-medium">{pkg.ideal_fan}</p>}
                <div className="flex-1"><PackageDetails description={pkg.description} /></div>
                <div className="week-perforation mt-5 flex flex-wrap gap-2 pt-4">
                  {pkg.booking_url && (
                    <a onClick={lightImpact} href={pkg.booking_url} target="_blank" rel="noopener noreferrer" className="week-link gold w-full">
                      {pkg.booking_label || "Book now"} <ArrowUpRight size={16} />
                    </a>
                  )}
                  <a
                    href="#travel-registration"
                    aria-disabled={mutation.isPending}
                    onClick={(event) => pickPackage(event, pkg.name)}
                    className={pkg.booking_url ? "week-link grow" : "week-link gold grow"}
                  >
                    Register interest <ArrowRight size={16} />
                  </a>
                  <a onClick={lightImpact} href={`mailto:${agentEmail}?subject=${encodeURIComponent("Vegas travel enquiry – " + pkg.name)}`} className="week-link grow">
                    Email agent <Mail size={16} />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
        <div id="travel-registration" ref={registration} tabIndex={-1} style={{ scrollMarginTop: "calc(96px + var(--safe-top))" }} className="week-panel journey-form mt-8 grid lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.4fr)]">
          <aside className="journey-side min-w-0 rounded-t-2xl border-b border-dashed border-white/20 bg-gradient-to-br from-primary/10 to-transparent p-5 sm:p-8 lg:rounded-l-2xl lg:rounded-tr-none lg:border-b-0 lg:border-r">
            <p className="week-kicker flex items-center gap-2"><CalendarDays size={17} /> {settings.registration_eyebrow || "Fan updates"}</p>
            <h3 className="mt-3 font-display text-3xl uppercase leading-tight lg:text-4xl">
              {settings.registration_title || "Register your interest"}
            </h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Choose travel and event updates or just the meetups. No booking or payment required.
            </p>
            <div className="journey-progress" aria-hidden="true">
              <div style={{ transform: "scaleX(" + Math.min(step / 3, 1) + ")" }} />
            </div>
            <ol aria-label="Registration progress" className="journey-steps mt-4">
              {["Contact", "Trip", "Review"].map((label, i) => {
                const done = step > i + 1;
                return (
                  <li key={label} aria-current={step === i + 1 ? "step" : undefined} className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground aria-[current=step]:text-foreground sm:gap-3 sm:text-sm">
                    <span className={"flex h-6 w-6 shrink-0 items-center justify-center rounded-lg sm:h-8 sm:w-8 " + (done ? "bg-emerald-400/10 text-emerald-300" : step === i + 1 ? "bg-accent text-accent-foreground" : "border border-border")}>
                      {done ? <Check size={16} /> : i + 1}
                    </span>
                    {label}
                  </li>
                );
              })}
            </ol>
          </aside>
          <div className="journey-fields min-w-0 p-5 sm:p-8">
            {step !== 4 ? (
              <form key={step} onSubmit={handleSubmit} className="grid gap-5">
                <h4 ref={heading} tabIndex={-1}>{["Your details", "Your trip", "Check your details"][step - 1]}</h4>
                {step === 1 && (
                  <>
                    {form.package_name && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-accent/10 pl-4 text-sm font-medium text-accent">
                        {form.package_name}
                        <button type="button" className="shrink-0 px-4 underline" onClick={() => update("package_name")("")}>Clear</button>
                      </div>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      {contacts.map(({ key, label, ...props }) => (
                        <div key={key} className="min-w-0">
                          <label htmlFor={"travel-" + key}>{label}{!props.required && <span className="font-normal text-muted-foreground"> (optional)</span>}</label>
                          <Input id={"travel-" + key} name={key} {...props} value={form[key]} onChange={(e) => update(key)(e.target.value)} />
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background/30 p-4 text-sm">
                      <input type="checkbox" checked={form.fan_events_only} onChange={(e) => { selectionChanged(); update("fan_events_only")(e.target.checked); }} />
                      <span>
                        <strong>Fan events only</strong>
                        <span className="mt-1 block text-muted-foreground">Skip travel packages and just send me event and meetup news.</span>
                      </span>
                    </label>
                    <TripSelect id="travel-team" label="Which team do you support?" placeholder="Choose a team" value={form.team_supported} options={teamOptions.map((team) => [team, team])} onChange={update("team_supported")} />
                    {!form.fan_events_only && (
                      <>
                        {packageOptions.length > 0 && (
                          <TripSelect optional id="travel-package" label="Preferred package (optional)" placeholder="Open to options"
                            options={packageOptions.map((name) => [name, name])} value={form.package_name}
                            onChange={(value) => update("package_name")(value === "unspecified" ? "" : value)}
                          />
                        )}
                        <div className="grid gap-4 sm:grid-cols-2">
                          <TripSelect id="travel-party" label="Who’s travelling?" placeholder="Choose a group" options={Object.entries(party)} value={form.travel_type} onChange={update("travel_type")} />
                          <TripSelect optional id="travel-budget" label="AUD per person (optional)" placeholder="Undecided" options={Object.entries(budgets)} value={form.budget_range} onChange={(value) => update("budget_range")(value === "unspecified" ? "" : value)} />
                        </div>
                        <div>
                          <label htmlFor="travel-trip-details">Trip notes (optional)</label>
                          <Textarea
                            id="travel-trip-details"
                            placeholder="Preferred flights, hotels or extra nights"
                            value={form.trip_details}
                            onChange={(e) => update("trip_details")(e.target.value)}
                            maxLength={notesLimit}
                            rows={3}
                            aria-describedby="travel-note-limit"
                            aria-invalid={notesOverLimit}
                          />
                          <p id="travel-note-limit" className={"mt-2 text-right text-xs " + (notesOverLimit ? "text-rose-300" : "text-muted-foreground")}>
                            {notesOverLimit ? "Shorten your notes to continue. " : ""}{form.trip_details.length} / {notesLimit}
                          </p>
                        </div>
                      </>
                    )}
                  </>
                )}

                {step === 3 && (
                  <>
                    <dl className="grid gap-3 rounded-xl border border-border bg-background/30 p-4 text-sm">
                      {review.map(([label, value]) => (
                        <div key={label} className="grid gap-1 sm:grid-cols-[8rem_1fr]">
                          <dt className="text-muted-foreground">{label}</dt>
                          <dd className="min-w-0 whitespace-pre-wrap font-medium">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <button type="button" onClick={() => { selectionChanged(); goTo(1); }} disabled={mutation.isPending} className="flex w-fit items-center gap-2 text-sm font-semibold text-accent hover:underline">
                      <Pencil size={16} /> Edit contact details
                    </button>
                    <input aria-hidden="true" tabIndex="-1" autoComplete="off" value={form.website} onChange={(e) => update("website")(e.target.value)} className="absolute left-[-9999px] h-0 overflow-hidden opacity-0" name="website" />
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background/30 p-4 text-sm leading-6">
                      <input required type="checkbox" disabled={mutation.isPending} checked={form.consent_to_contact} onChange={(e) => { selectionChanged(); setForm({ ...form, consent_to_contact: e.target.checked }); }} />
                      <span>I agree to be contacted by email or phone about {form.fan_events_only ? "supporter events and meetups only." : "travel bookings, ticket updates and supporter events."}</span>
                    </label>
                    {!appParams.hasBase44Config && <p role="alert" className="text-sm text-accent">Registration is temporarily unavailable. Please try again later.</p>}
                  </>
                )}

                <div className="week-perforation flex flex-wrap justify-between gap-2 pt-5">
                  {step > 1 && (
                    <Button type="button" variant="outline" onClick={() => goTo(step - 1)} disabled={mutation.isPending}>
                      <ArrowLeft size={17} /> Back
                    </Button>
                  )}
                  <Button
                    type="submit"
                    className="ml-auto"
                    disabled={step === 2 ? preferencesMissing || notesOverLimit : step === 3 && (!form.consent_to_contact || mutation.isPending || !appParams.hasBase44Config)}
                  >
                    {mutation.isPending ? <><Loader2 className="animate-spin" /> Registering…</> :
                      step === 3 ? "Register interest" : <>{step === 1 ? "Trip preferences" : "Review"} <ArrowRight size={17} /></>}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex h-full flex-col justify-center gap-4">
                <CheckCircle2 size={40} className="text-emerald-300" />
                <h4 ref={heading} tabIndex={-1}>You’re on the list</h4>
                <p className="text-sm leading-6 text-muted-foreground">
                  We’ve registered <strong className="text-foreground">{form.email}</strong> for {form.fan_events_only ? "fan events and meetups." : "travel and event updates."}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link to="/forum" className="week-link gold">Meet the fans <ArrowRight size={16} /></Link>
                  <Link to="/account" className="week-link">My account</Link>
                  <button type="button" onClick={() => { selectionChanged(); setForm(emptyForm); goTo(1); }} className="week-link">Register another fan</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
