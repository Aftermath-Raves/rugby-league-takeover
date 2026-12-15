import React from "react";
import { Dice5, MapPin } from "lucide-react";
import TeamCrest from "@/components/public/TeamCrest";
import MemberBadge from "./MemberBadge";
import "./supporter.css";

export default function AuthorMeta({ meta, className = "" }) {
  if (!meta || (!meta.location && !meta.team && !meta.badge && !meta.casino_xp && !meta.is_member)) return null;
  return (
    <>
      <MemberBadge meta={meta} />
      <SupporterDetails meta={meta} className={className} />
    </>
  );
}

export function SupporterDetails({ meta, className = "" }) {
  if (!meta) return null;
  return (
    <>
      {meta.team && (
        <span className={`supporter-info supporter-team ${className}`} title={`Supports ${meta.team}`}>
          <TeamCrest name={meta.team} logo={meta.teamLogo} className="h-4 w-4 shrink-0 rounded text-[8px]" />
          <span>{meta.team}</span>
        </span>
      )}
      {meta.location && (
        <span className={`supporter-info supporter-city ${className}`} title={meta.location}>
          <MapPin size={12} aria-hidden="true" /><span>{meta.location}</span>
        </span>
      )}
      {meta.badge && (
        <span className={`supporter-info supporter-badge ${className}`} title={`Slot badge: ${meta.badge.label}`}>
          <span aria-hidden="true">{meta.badge.emoji}</span><span>{meta.badge.label}</span>
        </span>
      )}
      {meta.casino_xp > 0 && (
        <span className={`supporter-info supporter-xp ${className}`}
          title={`${meta.casino_xp} XP · ${meta.casino_chips || 0} chips · ${meta.casino_streak || 0} day streak`}>
          <Dice5 size={13} aria-hidden="true" /><span>{meta.casino_rank}</span>
        </span>
      )}
    </>
  );
}
