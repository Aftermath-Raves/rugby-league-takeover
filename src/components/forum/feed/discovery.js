// Search each level separately so a match never straddles two different posts.
export function matchesDiscussion(post, query) {
  if (!query) return true;
  // A section lookup should match “Sec 124”, not “Section 1240”.
  const section = query.match(/^section ([a-z0-9]{1,6})$/i);
  const sectionPattern = section && new RegExp("\\bsec(?:tion)?\\.?\\s*" + section[1] + "\\b", "i");
  return [post.title, post.body, post.author_name].some((value) =>
    sectionPattern ? sectionPattern.test(value) : String(value || "").toLowerCase().includes(query)
  ) || (post.replies || []).some((reply) => matchesDiscussion(reply, query));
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
