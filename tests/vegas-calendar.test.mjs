import test from "node:test";
import assert from "node:assert/strict";
import { calendarFile, localKickoff, scheduleDate } from "../src/components/public/vegas-calendar.js";

const event = {
  title: "Pool party",
  start: "2027-02-28T19:00:00-08:00",
  description: "Doors 6pm",
  location: "Las Vegas, NV",
  hours: 2,
};

test("Vegas calendar exports are independent of the device timezone, including date rollovers", () => {
  const file = calendarFile(event);
  assert.match(file, /DTSTART:20270301T030000Z\r\nDTEND:20270301T050000Z/);
  assert.match(file, /LOCATION:Las Vegas\\, NV/);
  assert.match(file, /DESCRIPTION:Doors 6pm/);
  assert.match(calendarFile({ ...event, start: "2027-07-14T19:30:00-07:00", hours: 1 }), /DTEND:20270715T033000Z/);
  assert.match(localKickoff(event.start, "Australia/Brisbane"), /Mon.*1 Mar.*1:00/);
  assert.equal(localKickoff(event.start, "America/Los_Angeles"), "");
});

test("no guessed start times for placeholders, unresolved dates or descriptive notes", () => {
  for (const start of ["End of February", "", null, "2027-02-30", "2027-02-28T19:00"]) {
    assert.equal(scheduleDate(start), null);
    assert.equal(calendarFile({ ...event, start }), "");
  }
  const start = "2027-02-28";
  assert.equal(localKickoff(start), "");
  assert.match(calendarFile({ ...event, start }), /DTSTART;VALUE=DATE:20270228\r\n/);
});

test("calendar text is escaped and line folding preserves multibyte names", () => {
  const description = "🏉".repeat(42) + "\r\nBEGIN:VEVENT";
  const file = calendarFile({ ...event, description });
  assert.ok(file.split("\r\n").every(line => Buffer.byteLength(line) <= 75));
  assert.equal(file.split("\r\nBEGIN:VEVENT").length, 2);
  assert.ok(file.replaceAll("\r\n ", "").includes("🏉".repeat(42) + "\\nBEGIN:VEVENT"));
});
