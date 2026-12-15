// Search each level separately so a match never straddles two different posts.
function matchesAuthorOrMessage(post, query) {
  if (!query) return true;
  // A section lookup should match “Sec 124”, not “Section 1240”.
  const section = query.match(/^section ([a-z0-9]{1,6})$/i);
  const sectionPattern = section && new RegExp("\\bsec(?:tion)?\\.?\\s*" + section[1] + "\\b", "i");
  return [post.title, post.body, post.author_name].some((value) =>
    sectionPattern ? sectionPattern.test(value) : String(value || "").toLowerCase().includes(query)
  );
}

export function countReplies(post) {
  return (post.replies || []).reduce((count, reply) => count + 1 + countReplies(reply), 0);
}

export function filterListings(listings, { query = "", size = "", mine = false }) {
  const needle = query.trim().toLowerCase();
  return listings.filter((listing) =>
    (!mine || listing.is_me) &&
    (!size || listing.have_size === size) &&
    (!needle || String(listing.have_team || "").toLowerCase().includes(needle))
  );
}

export function matchesDiscussion(post, query) {
  return matchesAuthorOrMessage(post, query)
    || (post.replies || []).some((reply) => matchesDiscussion(reply, query));
}

// Keep nested answers visible in search and in the recent activity order.
// The same pass supplies accurate counts for the supporter profile.
export function discussionSummary(post, query, parseDate) {
  let latest = null;
  let match = null;
  let newest = -Infinity;
  let matchTime = -Infinity;
  const replies = [];
  const visit = (items) => {
    for (const reply of items || []) {
      const time = parseDate(reply.created_date)?.getTime() || 0;
      if (time > newest) {
        newest = time;
        latest = reply;
      }
      if (query && time > matchTime && matchesAuthorOrMessage(reply, query)) {
        match = reply;
        matchTime = time;
      }
      replies.push(reply);
      visit(reply.replies);
    }
  };
  visit(post.replies);
  return {
    latest, match, replies,
    activity: Math.max(parseDate(post.created_date)?.getTime() || 0, newest),
    rootMatches: matchesAuthorOrMessage(post, query),
  };
}

// Markdown is rendered in the reader. The feed needs a short, plain label
// even when the author begins their message with a link or a heading.
export function excerpt(body) {
  return String(body || "")
    .replace(/!?\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/(^|\s)(?:#{1,6}|>|[-*])\s+/g, "$1")
    .replace(/(\*\*|__|~~|`)(.+?)\1/g, "$2")
    .replace(/\s+/g, " ").trim();
}
