import React from "react";

// The skyline is a single vector layer behind the section title. Decorative
// paths are cached here so ticking clocks and badge refreshes don't redraw it.
const skyline = (
  <svg className="admin-skyline" aria-hidden="true" viewBox="0 0 570 152" fill="none">
    <defs>
      <linearGradient id="rlt-rim" x1="0" y1="0" x2="1" y2="0">
        <stop stopColor="#ff683d" stopOpacity="0" />
        <stop offset=".32" stopColor="#ff7047" />
        <stop offset=".69" stopColor="#ffda96" />
        <stop offset="1" stopColor="#ff8355" stopOpacity=".4" />
      </linearGradient>
      <pattern id="rlt-windows" width="7" height="8" patternUnits="userSpaceOnUse">
        <path d="M2 2h3 M2 5h3" stroke="#ffc67b" opacity=".35" />
      </pattern>
    </defs>
    <g stroke="#ffbe70" strokeWidth=".8">
      <g transform="translate(233 90)">
        <circle r="49" />
        <circle r="46" opacity=".45" />
        <g className="admin-wheel">
          {Array.from({ length: 24 }, (_, i) => (
            <g key={i} transform={`rotate(${15 * i})`}>
              <path d="M0 0L-5 -46" opacity=".36" />
              <circle cy="-49" r="1.8" fill="#ffe5a1" />
            </g>
          ))}
        </g>
        <path d="M-24 60L0 0L24 60" strokeWidth="2.5" />
        <circle r="4" fill="#ff994c" />
      </g>
      <g transform="translate(400 0)">
        <path d="M-14 152L-3 65L-13 52H13L3 65L14 152M-14 48H14L9 42H-9ZM0 42V8" fill="#161621" />
        <path d="M-5 152L0 66L5 152M0 20V42M-10 56H10" />
        <circle cy="8" r="1.6" fill="#ff5f3d" />
      </g>
    </g>
    <path stroke="url(#rlt-rim)" fill="#0c1220"
      d="M0 151L82 94L115 103V61L123 57H148V120H167V91H187V134H215V118H240V128H270V78L316 64V105H334V38L372 50V129H390V133H421V87H459V128H479V100L513 91V127H537V108H570V155H0Z" />
    <path fill="url(#rlt-windows)"
      d="M118 64H145V145H118ZM170 96H184V149H170ZM274 82L312 70V150H274ZM338 46L368 55V151H338ZM426 94H455V145H426ZM484 107L510 97V145H484Z" />
    <path d="M309 64V50M334 45L372 57M117 68H146M421 92H459M167 101H187" stroke="#ff865b" />
    <path d="M0 151H570" stroke="url(#rlt-rim)" strokeWidth="2" />
    <g fill="#ffe4a1">
      <path d="M166 26l1.8 10L177 38l-9.2 2L166 50l-2-10-9-2 9-2z" />
      <path d="M461 44l1.5 7 6.5 1.5-6.5 1.5-1.5 7-1.5-7-6.5-1.5 6.5-1.5z" />
      <circle cx="287" cy="32" r="1.3"/><circle cx="436" cy="27" r="1"/>
    </g>
  </svg>
);

export default function AdminSkyline() {
  return skyline;
}
