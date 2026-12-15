import React from "react";
import { useQuery } from "@tanstack/react-query";
import AdminWorkspace from "../AdminWorkspace";
import { CalendarDays, Shield, Trophy } from "lucide-react";
import { base44 } from "@/api/base44Client";
import EventsManager from "../EventsManager";
import TeamsManager from "../TeamsManager";
import MatchupsManager from "../MatchupsManager";

export default function EventsPanel() {
  const { data: events = [] } = useQuery({ queryKey: ["events"], queryFn: () => base44.entities.EventContent.list("sort_order", 100) });
  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: () => base44.entities.Team.list("sort_order", 100), retry: false, meta: { silent: true } });
  const { data: matchups = [] } = useQuery({ queryKey: ["matchups"], queryFn: () => base44.entities.Matchup.list("sort_order", 100), retry: false, meta: { silent: true } });

  const published = events.filter((e) => e.is_published !== false).length;
  const withTickets = events.filter((e) => (e.tickets || []).some((t) => t?.url) || e.ticket_url).length;

  const tabs = [
    {
      id: "events", label: "Events", icon: CalendarDays, count: events.length,
      content: (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            {published} published · {events.length - published} hidden · {withTickets} with ticket links
          </p>
          <EventsManager events={events} />
        </>
      ),
    },
    { id: "teams", label: "Teams", icon: Shield, count: teams.length, content: <TeamsManager teams={teams} /> },
    { id: "matchups", label: "Matchups", icon: Trophy, count: matchups.length, content: <MatchupsManager matchups={matchups} teams={teams} /> },
  ];

  return <AdminWorkspace label="Event tools" tabs={tabs} keepMounted />;
}
