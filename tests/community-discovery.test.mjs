import test from "node:test";
import assert from "node:assert/strict";
import { matchesDiscussion, countReplies, filterListings } from "../src/components/forum/feed/discovery.js";

test("discussion search and reply totals include nested replies", () => {
  const post = { title: "Trip", author_name: "Sam", body: "Let's go", replies: [
    { body: "Who's coming?", replies: [{ author_name: "Mary", body: "Section 205" }] },
    { body: "Me!" },
  ] };
  assert.equal(countReplies(post), 3);
  for (const query of ["trip", "sam", "go", "section 205", "mary", ""]) {
    assert.equal(matchesDiscussion(post, query), true);
  }
  assert.equal(matchesDiscussion(post, "go who's"), false);
  assert.equal(matchesDiscussion({ replies: null }, "section"), false);
  assert.equal(countReplies({}), 0);
});

test("jersey filters use the offered jersey and exact size, keep listing order and combine with ownership", () => {
  const offers = [
    { have_team: "Leeds Rhinos", have_size: "XL", want_teams: ["Raiders"], is_me: true },
    { have_team: "Leeds", have_size: "L" },
    { have_team: "Raiders", have_size: "L", is_me: true },
    { have_team: "Leeds" },
  ];
  assert.deepEqual(filterListings(offers, {}), offers);
  assert.deepEqual(filterListings(offers, { query: " leeDS " }), [offers[0], offers[1], offers[3]]);
  assert.deepEqual(filterListings(offers, { query: "raiders" }), [offers[2]]);
  assert.deepEqual(filterListings(offers, { size: "L" }), [offers[1], offers[2]]);
  assert.deepEqual(filterListings(offers, { mine: true, query: "leeds", size: "L" }), []);
});

test("section lookup supports shorthand without including a different section", () => {
  assert.equal(matchesDiscussion({ title: "[Section 124] Meetup" }, "section 124"), true);
  assert.equal(matchesDiscussion({ replies: [{ body: "sec. 124" }] }, "section 124"), true);
  assert.equal(matchesDiscussion({ title: "SECTION 1240" }, "section 124"), false);
  assert.equal(matchesDiscussion({ title: "Section C124" }, "section 124"), false);
  assert.equal(matchesDiscussion({ title: "Sec C124" }, "section c124"), true);
});
