import React from "react";
import { getAuthorBadge, BADGE_ICON_MAP } from "./forumBadges";
import "./supporter.css";

export default function AuthorBadge({ name, authorPostCounts = {} }) {
  const badge = getAuthorBadge(name, authorPostCounts);
  if (!badge) return null;
  const Icon = BADGE_ICON_MAP[badge.icon];
  return (
    <span className="supporter-level" data-tier={badge.icon} title={badge.label}>
      {Icon && <Icon size={13} aria-hidden="true" />} {badge.label}
    </span>
  );
}
