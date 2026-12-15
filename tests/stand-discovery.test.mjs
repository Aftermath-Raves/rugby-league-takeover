import test from "node:test";
import assert from "node:assert/strict";
import { discussionSummary, excerpt, matchesDiscussion } from "../src/components/forum/feed/discovery.js";
import { parseForumDate } from "../src/lib/forum-dates.js";

const thread = {
  title: "Stadium meetup", created_date: "2026-12-01T00:00:00",
  replies: [
    { body: "Section 1240", created_date: "2026-12-02T00:00:00", replies: [
      { body: "Sec. 124", author_name: "Mo", created_date: "2026-12-08T20:00:00" },
      { body: "Section 124", created_date: "2026-12-03T00:00:00" },
    ] },
    { body: "Thanks", created_date: "2026-12-09T09:00:00" }
  ]
};

test("the activity order uses the newest nested reply but the search preview shows the newest matching answer", () => {
  const s = discussionSummary(thread, "section 124", parseForumDate);
  assert.equal(s.replies.length, 4);
  assert.equal(s.rootMatches, false);
  assert.equal(s.match.author_name, "Mo");
  assert.equal(s.latest.body, "Thanks");
  assert.equal(s.activity, Date.parse("2026-12-09T09:00:00Z"));
  const nested = discussionSummary({ ...thread, replies: thread.replies.slice(0, 1) }, "", parseForumDate);
  assert.equal(nested.latest.author_name, "Mo");
  assert.equal(nested.activity, Date.parse("2026-12-08T20:00:00Z"));
  assert.equal(nested.match, null);
});

test("section shortcuts, author search and empty discussions use consistent matching", () => {
  for (const query of ["stadium", "mo", "section 124", "section 12", "section 1240", "missing"]) {
    const result = discussionSummary(thread, query, parseForumDate);
    assert.equal(!!(result.rootMatches || result.match), matchesDiscussion(thread, query));
  }
  assert.equal(matchesDiscussion(thread, "section 12"), false);
  assert.deepEqual(discussionSummary({}, "", parseForumDate), {
    replies: [], rootMatches: true, activity: 0, match: null, latest: null
  });
});

test("plain feed excerpts strip markdown formatting while preserving useful text", () => {
  assert.equal(excerpt("## **Meetup**\n> See [the map](https://example.test/)\n- 6 pm"), "Meetup See the map 6 pm");
  assert.equal(excerpt(null), "");
});
