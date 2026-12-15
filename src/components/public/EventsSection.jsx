import React, { useState } from "react";
import { CalendarDays, Clock, MapPin, ArrowUpRight, ArrowRight, Ticket } from "lucide-react";
import { lightImpact, selectionChanged } from "@/lib/native/haptics";
import SectionHeader from "./SectionHeader";
import PublicDetailSheet from "./PublicDetailSheet";
import { formatVegasDate, formatVegasEventTime } from "@/lib/vegas-time";
import { hideBrokenImage } from "@/lib/img-fallback";
import { downloadCalendar, localKickoff, scheduleDate } from "./vegas-calendar";
import "./vegas-week.css";

const fallbackEvents = [
  {
    title: "Stadium Swim",
    event_date: "End of February",
    location: "Las Vegas",
    blurb: "Poolside footy, Vegas energy and supporter groups from around the world. Official announcements coming soon.",
    photo_urls: [
      "https://ohytlrgfpcpvnqgdpqap.supabase.co/storage/v1/object/public/media/migrated/f0655d20b_57895bb2-6bf0-4062-bbf3-78c2b309651a.jpeg",
      "https://ohytlrgfpcpvnqgdpqap.supabase.co/storage/v1/object/public/media/migrated/ac7fcf2a7_e3e79af1-bdf3-43c5-81a9-13e918072b94.jpg",
    ],
    is_coming_soon: true,
  },
];

const categories = ["All", "Official events", "Supporter meetups", "Pool parties"];

function categoryFor(event) {
  const title = (event.title || "").toLowerCase();
  const desc = (event.blurb || "").toLowerCase();
  if (/swim|pool/.test(title) || desc.includes("pool")) return "Pool parties";
  if (/meetup|drinks|party/.test(title) || desc.includes("meetup")) return "Supporter meetups";
  return "Official events";
}

function EventTickets({ event, detail = false }) {
  const tickets = (event.tickets || []).filter((ticket) => ticket && (ticket.name || ticket.url));
  const showOfficial = event.ticket_url && (detail || !tickets.length);
  if (event.is_coming_soon || (!tickets.length && !showOfficial)) {
    return detail ? (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Ticket size={18} /> Ticket details coming soon
      </p>
    ) : null;
  }

  return (
    <div className="rlt-tickets grid gap-2 [overflow-wrap:anywhere]">
      {tickets.map((ticket, index) => {
        const available = !ticket.sold_out && ticket.url;
        const price = Number(ticket.price_aud);
        const label = (
          <span className="min-w-0 text-left">
            <span className="block font-bold">{ticket.name || "Ticket"}</span>
            {Number.isFinite(price) && price > 0 && <span className="block text-sm font-medium">AUD ${price.toFixed(2)}</span>}
            {ticket.note && <span className="mt-1 block text-xs font-normal">{ticket.note}</span>}
          </span>
        );
        return available ? (
          <a key={index} onClick={lightImpact} href={ticket.url} target="_blank" rel="noreferrer" className="week-link gold" style={{ justifyContent: "space-between" }}>
            {label}
            <span className="flex shrink-0 items-center gap-1">Buy <ArrowUpRight size={16} /></span>
          </a>
        ) : (
          <div key={index} className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 text-sm text-muted-foreground">
            {label}
            <span className="shrink-0 font-semibold">{ticket.sold_out ? "Sold out" : "Coming soon"}</span>
          </div>
        );
      })}
      {showOfficial && (
        <a onClick={lightImpact} href={event.ticket_url} target="_blank" rel="noreferrer" className={tickets.length ? "week-link" : "week-link gold"}>
          <Ticket size={17} /> Tickets &amp; info <ArrowUpRight size={16} />
        </a>
      )}
    </div>
  );
}

function EventCard({ event, featured, onOpen }) {
  const photo = event.photo_urls?.[0];
  const time = formatVegasEventTime(event);
  const local = localKickoff(event.event_date);

  return (
    <article className={"week-panel event-pass group relative grid overflow-hidden " + (featured ? "lg:grid-cols-2" : "grid-rows-[auto_1fr]")}>
      <div className={"event-art relative flex items-center justify-center overflow-hidden " + (featured ? "min-h-56 lg:min-h-80" : "min-h-52")}>
        <CalendarDays aria-hidden size={48} className="text-accent/60" />
        {photo && (
          <img src={photo} alt="" loading="lazy" onError={hideBrokenImage} className="week-photo" />
        )}
        <span className="event-date">
          <CalendarDays size={16} className="shrink-0" /> {formatVegasDate(event.event_date) || "Date to be announced"}
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-4 p-5 sm:p-7">
        <div>
          {event.is_coming_soon && <p className="week-kicker mb-2">Coming soon</p>}
          <h3 className="font-display text-3xl uppercase leading-tight text-foreground md:text-4xl">{event.title}</h3>
        </div>
        {(time || event.location || event.address) && (
          <div className="grid gap-2 text-sm font-medium">
            {time && (
              <p className="flex items-start gap-2">
                <Clock size={16} className="mt-0.5 shrink-0 text-primary" />
                <span>
                  {scheduleDate(event.event_date)?.allDay === false ? "Las Vegas · " : ""}{time}
                  {local && <span className="block text-muted-foreground">Your time · {local}</span>}
                </span>
              </p>
            )}
            {(event.location || event.address) && (
              <a onClick={lightImpact} className="relative z-10 flex w-fit items-start gap-2 hover:text-accent" href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(event.address || event.location + ", Las Vegas, NV")} target="_blank" rel="noreferrer">
                <MapPin size={16} className="mt-0.5 shrink-0 text-primary" />
                <span>
                  {event.location || event.address}
                  {event.location && event.address && <span className="block text-muted-foreground">{event.address}</span>}
                </span>
                <ArrowUpRight size={15} className="shrink-0" /><span className="sr-only">View map</span>
              </a>
            )}
          </div>
        )}
        {event.blurb && <p className="line-clamp-3 text-sm leading-6 text-muted-foreground">{event.blurb}</p>}
        <div className="week-perforation mt-auto grid gap-2 pt-4">
          <button type="button" className="event-open flex min-h-11 items-center justify-between gap-2 text-left text-sm font-bold text-foreground after:absolute after:inset-0 hover:text-accent" onClick={() => { lightImpact(); onOpen(event); }} aria-label={"View details for " + event.title}>
            View event details <ArrowRight size={18} className="text-accent" />
          </button>
          <div className="relative z-10 empty:hidden"><EventTickets event={event} /></div>
        </div>
      </div>
    </article>
  );
}

function eventBody(event) {
  const time = formatVegasEventTime(event);
  const local = localKickoff(event.event_date);
  return [
    time && (scheduleDate(event.event_date)?.allDay === false ? "Las Vegas · " + time : time),
    local && "Your time · " + local,
    event.start_time !== time && scheduleDate(event.event_date)?.allDay === false && event.start_time,
    [event.location, event.address].filter(Boolean).join(" · "),
    event.blurb || "Further details to come.",
  ].filter(Boolean).join("\n\n");
}

export default function EventsSection({ events, event }) {
  const [selectedCat, setSelectedCat] = useState("All");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const source = events?.length ? events : (event ? [event] : fallbackEvents);
  const list = source.filter((item) => item && item.is_published !== false);
  const options = categories.map((name) => ({
    name,
    items: name === "All" ? list : list.filter((item) => categoryFor(item) === name),
  })).filter(({ items }) => items.length);
  const current = options.find(({ name }) => name === selectedCat) || options[0] || { items: [] };
  const active = list.find((item) => item === selectedEvent || (item.id && item.id === selectedEvent?.id));

  const saveEvent = () => {
    if (!active) return;
    downloadCalendar({
      id: active.id, title: active.title, start: active.event_date, hours: 2,
      location: [active.location, active.address].filter(Boolean).join(", "),
      description: [active.start_time, active.blurb].filter(Boolean).join("\n"),
    });
  };

  return (
    <section className="rlt-week event-week">
      <div className="mx-auto max-w-7xl">
        <SectionHeader eyebrow="Events" title="What's on in Vegas">
          Find supporter meetups, pool parties and match week events.
        </SectionHeader>
        {options.length > 2 && (
          <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter events">
            {options.map(({ name, items }) => (
              <button
                key={name}
                type="button"
                aria-pressed={current.name === name}
                onClick={() => { if (current.name !== name) selectionChanged(); setSelectedCat(name); }}
                className={current.name === name ? "week-link gold" : "week-link"}
              >
                {name} <span className="tabular-nums opacity-80">{items.length}</span>
              </button>
            ))}
          </div>
        )}
        {!list.length && <p className="week-panel p-5 text-sm text-muted-foreground">Check back for new event announcements.</p>}
        <p className="sr-only" role="status">{current.items.length} events shown</p>
        <div className="grid gap-6 lg:grid-cols-2">
          {current.items.map((item, index) => {
            const featured = index === 0 && current.items.length % 2 === 1;
            return (
              <div key={item.id || item.title + index} className={featured ? "min-w-0 lg:col-span-2" : "grid min-w-0"}>
                <EventCard event={item} featured={featured} onOpen={setSelectedEvent} />
              </div>
            );
          })}
        </div>
      </div>
      <PublicDetailSheet
        isOpen={!!active}
        onClose={() => setSelectedEvent(null)}
        title={active?.title}
        category="Event"
        date={active ? formatVegasDate(active.event_date) : undefined}
        image={active?.photo_urls?.[0]}
        body={active ? eventBody(active) : undefined}
        extraContent={active && <EventTickets event={active} detail />}
        ctaLabel={scheduleDate(active?.event_date) ? "Add to calendar (.ics)" : undefined}
        onCtaClick={saveEvent}
      />
    </section>
  );
}
