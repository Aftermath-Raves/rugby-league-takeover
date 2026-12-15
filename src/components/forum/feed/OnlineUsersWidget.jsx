import React, { useMemo, memo } from "react";
import { Users } from "lucide-react";
import { ContributorProfile, useForumContributors } from "./TopContributors";
import "./supporter.css";

// Activity comes from real posts and replies. There is no live presence feed.
const OnlineUsersWidget = memo(function OnlineUsersWidget({ threads, resolveAvatar, resolveMeta }) {
  const people = useForumContributors(threads);
  const recent = useMemo(() => [...people].sort((a, b) => b.last - a.last).slice(0, 6), [people]);
  if (!recent.length) return null;

  return (
    <section className="supporter-recent">
      <h3><Users size={18} aria-hidden="true" />In the conversation</h3>
      <div>
        {recent.map(fan => (
          <ContributorProfile key={fan.key} fan={fan} resolveAvatar={resolveAvatar} resolveMeta={resolveMeta} />
        ))}
      </div>
    </section>
  );
});

export default OnlineUsersWidget;
