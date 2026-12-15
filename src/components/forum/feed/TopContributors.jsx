import React, { useMemo, memo } from "react";
import { Trophy } from "lucide-react";
import { parseForumDate } from "@/lib/forum-dates";
import UserAvatar from "./UserAvatar";
import UserProfileHoverCard from "./UserProfileHoverCard";
import "./supporter.css";

// Include all levels of published replies. Prefer the account id so two
// people who chose the same display name do not share a score.
export function useForumContributors(threads) {
  return useMemo(() => {
    const people = new Map();
    const visit = (entry, reply) => {
      const name = entry.author_name?.trim();
      if (name) {
        const key = entry.user_id ? `user-${entry.user_id}` : `name-${name}`;
        const person = people.get(key) ?? {
          key, userId: entry.user_id, posts: 0, replies: 0, last: -1,
        };
        if (reply) person.replies++;
        else person.posts++;
        const time = parseForumDate(entry.created_date)?.getTime() ?? 0;
        if (time > person.last) {
          person.name = name;
          person.last = time;
          person.avatar = entry.author_avatar || "";
        }
        people.set(key, person);
      }
      entry.replies?.forEach(item => visit(item, true));
    };
    threads?.forEach(thread => visit(thread, false));
    return [...people.values()];
  }, [threads]);
}

export function ContributorProfile({ fan, resolveAvatar, resolveMeta, children }) {
  const image = resolveAvatar ? resolveAvatar(fan.userId, fan.avatar) : fan.avatar;
  return (
    <UserProfileHoverCard avatar={image} name={fan.name} meta={resolveMeta?.(fan.userId)}
      authorPostCounts={{ [fan.name]: fan.posts }} authorReplyCounts={{ [fan.name]: fan.replies }}>
      <UserAvatar name={fan.name} size="sm" src={image} />
      {children}
    </UserProfileHoverCard>
  );
}

const total = fan => fan.posts + fan.replies;

const TopContributors = memo(function TopContributors({ allThreads, resolveAvatar, resolveMeta }) {
  const people = useForumContributors(allThreads);
  const leaders = useMemo(() => [...people]
    .sort((a, b) => total(b) - total(a) || b.last - a.last)
    .slice(0, 5), [people]);
  if (!leaders.length) return null;

  return (
    <section className="supporter-standings">
      <h3><Trophy size={18} aria-hidden="true" />Top contributors</h3>
      <ol>
        {leaders.map((fan, index) => (
          <li key={fan.key}>
            <span className="supporter-position" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <ContributorProfile fan={fan} resolveAvatar={resolveAvatar} resolveMeta={resolveMeta}>
              <span className="supporter-name">{fan.name}</span>
            </ContributorProfile>
            <span className="supporter-total">
              <strong>{total(fan)}</strong> {total(fan) === 1 ? "contribution" : "contributions"}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
});

export default TopContributors;
