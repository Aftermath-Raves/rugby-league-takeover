import React, { useMemo, useRef, useState } from "react";
import { selectionChanged, lightImpact } from "@/lib/native/haptics";
import { ArrowUpRight, ChevronDown, LockKeyhole, MapPin, PenLine, Search, Ticket, X } from "lucide-react";
import { matchesDiscussion } from "./feed/discovery";
import "./fan-tools.css";

// These shortcuts are examples, not a map. The section code on a ticket is
// authoritative, including codes outside these ranges.
const groups = [[101, 110], [114, 118], [120, 128], [140, 144]];

function initialSection() {
  try {
    return localStorage.getItem("rlt_seat_claimed")?.match(/^Section ([a-z0-9]{1,6})$/i)?.[1].toUpperCase() || "";
  } catch { return ""; }
}

// Only surface codes written in a post or reply. Repeated mentions in one
// discussion represent a single search result, never a head count.
function sectionsInPlay(threads) {
  const counts = new Map();
  for (const thread of threads) {
    const seen = new Set();
    const posts = [thread];
    while (posts.length) {
      const post = posts.pop();
      for (const value of [post.title, post.body]) {
        const matches = String(value || "").matchAll(/\bsec(?:tion)?\.?\s*([a-z0-9]{1,6})\b/gi);
        for (const [, code] of matches) {
          if (/\d/.test(code)) seen.add(code.toUpperCase());
        }
      }
      for (const reply of post.replies || []) posts.push(reply);
    }
    for (const code of seen) counts.set(code, (counts.get(code) || 0) + 1);
  }
  return Array.from(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
}

// Decorative overhead bowl and pitch. The board deliberately assigns no
// section numbers or seating directions to the stands.
function StadiumArt() {
  return (
    <svg className="stand-illustration" aria-hidden="true" viewBox="0 0 320 210" fill="none">
      <defs>
        <linearGradient id="stand-brass" x2="0" y2="1">
          <stop stopColor="#fff2c1"/><stop offset=".3" stopColor="#976239"/>
          <stop offset=".76" stopColor="#eb9d47"/><stop offset="1" stopColor="#ffdf89"/>
        </linearGradient>
        <linearGradient id="stand-grass" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#1f9678"/><stop offset="1" stopColor="#0c514c"/>
        </linearGradient>
        <pattern id="stand-seats" width="5" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 1h3.4M2 3h3" stroke="#7893b9" strokeWidth=".9"/>
        </pattern>
      </defs>
      <g transform="rotate(-12 160 105)">
        <rect x="11" y="24" width="298" height="174" rx="80" fill="#030919" stroke="#050916" strokeWidth="5"/>
        <rect x="10" y="16" width="300" height="174" rx="80" fill="#233751" stroke="url(#stand-brass)" strokeWidth="3"/>
        <rect x="15" y="21" width="290" height="164" rx="75" fill="url(#stand-seats)" stroke="#ffb556" strokeWidth="3" strokeDasharray="1 5"/>
        <rect x="29" y="34" width="262" height="138" rx="61" stroke="#111e36" strokeWidth="5"/>
        <rect x="29" y="34" width="262" height="138" rx="61" stroke="#f65b3e" strokeWidth="2" strokeDasharray="47 5"/>
        <rect x="41" y="46" width="238" height="114" rx="47" stroke="#101a2e" strokeWidth="4"/>
        <g stroke="#091426" strokeWidth="3">
          {[88,112,136,160,184,208,232].map(x => (
            <path key={x} d={`M${x} 23v38m0 84v38`}/>
          ))}
          <path d="M45 37l32 30M25 64l35 18M17 103h47M25 142l35-18M45 169l32-30M275 37l-32 30M295 64l-35 18M303 103h-47M295 142l-35-18M275 169l-32-30"/>
        </g>
        <rect x="57" y="53" width="206" height="100" rx="27" fill="#07172b" stroke="#fac274" strokeWidth="1.5"/>
        <rect x="78" y="59" width="164" height="88" rx="2" fill="url(#stand-grass)" stroke="#cbffec"/>
        <path d="M97 59v88m28 0V59m28 0v88m28 0V59m28 0v88" stroke="#e9ffeb" strokeOpacity=".07" strokeWidth="14"/>
        <path d="M90 59v88M104 59v88M118 59v88M132 59v88M146 59v88M160 59v88M174 59v88M188 59v88M202 59v88M216 59v88M230 59v88" stroke="#b1ffdb" strokeOpacity=".48"/>
        <path d="M89 59v88M160 59v88M231 59v88" stroke="#dcffeb" strokeWidth="1.5"/>
        <path d="M80 96h14m-14 14h14m-7-14v14M226 96h14m-14 14h14m-7-14v14" stroke="#ffdda0" strokeWidth="2"/>
        <path d="M90 19h140M90 187h140" stroke="#fff5cd" strokeWidth="4" strokeDasharray="11 3"/>
        <path d="M55 17v30M40 32h30m175 101v38m-19-19h38" stroke="#fff6d1" strokeWidth="1.5"/>
        <path className="stand-flash" d="M55 14l3 15 15 3-15 3-3 15-3-15-15-3 15-3ZM245 130l4 18 18 4-18 4-4 18-4-18-18-4 18-4Z" fill="#fff2ab"/>
      </g>
    </svg>
  );
}

export default function StadiumSeatPlanner({ onFilterSearch, onClaimSeat, threads = [] }) {
  const [section, setSection] = useState(initialSection);
  const [group, setGroup] = useState(null);
  const input = useRef(null);
  const valid = /^[a-z0-9]{1,6}$/i.test(section);
  const query = "Section " + section.toUpperCase();
  const count = valid ? threads.filter((thread) => matchesDiscussion(thread, query.toLowerCase())).length : 0;
  const mentions = useMemo(() => sectionsInPlay(threads), [threads]);
  const choose = (id) => {
    if (section !== id) selectionChanged();
    setSection(id);
    if (id) input.current?.form?.scrollIntoView({ block: "nearest" });
  };

  return (
    <section className="stand-tools stand-locator" aria-labelledby="stand-title">
      <header className="stand-masthead">
        <div>
          <p className="stand-overline"><MapPin size={14}/> Allegiant Stadium</p>
          <h2 id="stand-title">Find fans in <em>your section</em></h2>
        </div>
        <StadiumArt />
      </header>
      <div className="stand-content">
        <form className="stand-ticket" onSubmit={event => {
          event.preventDefault();
          if (valid) { lightImpact(); onFilterSearch(query); }
        }}>
          <label htmlFor="stadium-section">Section on your ticket</label>
          <div className="stand-field">
            <Ticket size={21} aria-hidden="true" />
            <input
              ref={input}
              id="stadium-section"
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="characters"
              enterKeyHint="search"
              maxLength={6}
              placeholder="e.g. 124"
              value={section}
              onChange={event => setSection(event.target.value.trim().toUpperCase())}
              aria-invalid={section !== "" && !valid}
              aria-describedby="stadium-result stand-privacy"
            />
            {section && <button type="button" className="stand-clear" aria-label="Clear section" onClick={() => {
              choose("");
              input.current?.focus();
            }}><X size={18}/></button>}
            <button type="submit" className="stand-go" disabled={!valid}><Search size={17}/>Find posts</button>
          </div>
          <p id="stadium-result" role="status">
            {!section ? "Enter a code or choose a shortcut below."
              : !valid ? "Use only letters and numbers."
              : count ? count + (count === 1 ? " discussion mentions " : " discussions mention ") + query + "."
              : "No discussions yet for " + query + "."}
          </p>
          <button type="button" className="stand-compose" disabled={!valid} onClick={() => {
            lightImpact();
            onClaimSeat(query);
          }}>
            <PenLine size={17} /> Write a meetup post <ArrowUpRight size={16} />
          </button>
        </form>
        {mentions.length > 0 && (
          <div className="stand-mentions">
            <h3>Sections in discussion</h3>
            <div>
              {mentions.map(([code, posts]) => (
                <button type="button" key={code} aria-pressed={code === section}
                  aria-label={`Section ${code} in ${posts} ${posts === 1 ? "discussion" : "discussions"}`}
                  onClick={() => choose(code)}>
                  {code}<span>{posts}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="stand-numbers">
          <h3>Section shortcuts</h3>
          <div className="stand-ranges">
            {groups.map(([start, end]) => (
              <button type="button" key={start} aria-expanded={group?.[0] === start}
                aria-controls={group?.[0] === start ? "stand-codes" : undefined}
                onClick={() => { selectionChanged(); setGroup(group?.[0] === start ? null : [start, end]); }}>
                {start}–{end} <ChevronDown size={15}/>
              </button>
            ))}
          </div>
          {group && (
            <div id="stand-codes" className="stand-codes">
              {Array.from({ length: group[1] - group[0] + 1 }, (_, i) => String(i + group[0])).map(id => (
                <button type="button" key={id} aria-pressed={section === id}
                  aria-label={"Section " + id} onClick={() => choose(id)}>
                  {id}
                </button>
              ))}
            </div>
          )}
          <p>Other section? Enter the code from your ticket above.</p>
        </div>
      </div>
      <p id="stand-privacy"><LockKeyhole size={15} />Keep your row, seat number and ticket barcode private.</p>
    </section>
  );
}
