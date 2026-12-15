import React from "react";

// Hand-drawn enamel, neon tubing and bulbs sit behind the configurable crest.
export function VegasSign() {
  return (
    <svg className="vegas-sign" viewBox="0 0 720 480" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="rlt-brass" x2="0" y2="1">
          <stop stopColor="#ffaf3e"/><stop offset=".14" stopColor="#fff2b0"/>
          <stop offset=".38" stopColor="#f59b2b"/><stop offset=".51" stopColor="#fff7c2"/>
          <stop offset=".54" stopColor="#bc4711"/><stop offset=".8" stopColor="#ffb441"/>
          <stop offset="1" stopColor="#ffea96"/>
        </linearGradient>
        <linearGradient id="rlt-midnight" x2=".15" y2="1">
          <stop stopColor="#233e66"/><stop offset=".43" stopColor="#08152a"/>
          <stop offset=".45" stopColor="#030c1c"/><stop offset="1" stopColor="#0d2943"/>
        </linearGradient>
        <path id="rlt-diamond" pathLength="96" d="M333 46Q360 30 387 46L651 203Q711 240 651 277L387 434Q360 450 333 434L69 277Q9 240 69 203Z"/>
        <path id="rlt-flare" d="M0-47 3-8 17-17 7-3 37 0 7 3 17 17 3 8 0 47-3 8-17 17-7 3-37 0-7-3-17-17-3-8Z"/>
        <g id="rlt-wing" strokeLinejoin="round">
          <path d="M174 189 1 114 20 157 172 214ZM161 223 27 173 43 205 159 244ZM144 249 49 221 65 247 154 271Z" fill="#361421" stroke="#661323" strokeWidth="7"/>
          <path d="M175 186 1 111 20 154 172 211ZM161 220 27 170 43 202 159 241ZM144 246 49 218 65 244 154 268Z" fill="url(#rlt-brass)" stroke="#ffd883" strokeWidth="2"/>
          <path d="M174 200 15 127 24 146 171 204M161 232 40 183 47 195 158 236M160 261 65 231 70 238 156 264" stroke="#9f301b" strokeWidth="4" fill="#ea3724"/>
          <path d="m18 130 138 63M43 186l97 39M69 234l64 18" stroke="#ffed91" strokeWidth="2.4"/>
        </g>
      </defs>
      <use href="#rlt-wing"/><use href="#rlt-wing" transform="translate(720) scale(-1 1)"/>
      <use href="#rlt-diamond" y="10" stroke="#210812" strokeWidth="42" fill="#140c1a"/>
      <use href="#rlt-diamond" stroke="url(#rlt-brass)" strokeWidth="44" fill="url(#rlt-midnight)"/>
      <use href="#rlt-diamond" stroke="#69121c" strokeWidth="36"/>
      <use href="#rlt-diamond" stroke="#f84c20" strokeWidth="30"/>
      <use href="#rlt-diamond" stroke="#530e14" strokeWidth="24"/>
      <use href="#rlt-diamond" stroke="#ff941c" strokeWidth="10" strokeLinecap="round" strokeDasharray=".01 .99"/>
      <use href="#rlt-diamond" stroke="#fff9cd" strokeWidth="6.5" strokeLinecap="round" strokeDasharray=".01 .99"/>
      <use href="#rlt-diamond" className="vegas-chase" stroke="white" strokeWidth="9" strokeLinecap="round" strokeDasharray=".01 2.99"/>
      <g transform="translate(44 33) scale(.878 .862)">
        <use href="#rlt-diamond" stroke="#1794ff" strokeWidth="10" opacity=".35"/>
        <use href="#rlt-diamond" stroke="#7cddff" strokeWidth="3"/>
      </g>
      <g fill="#fff5bf" className="vegas-sparks">
        <use href="#rlt-flare" transform="translate(156 109) scale(1.28)"/>
        <use href="#rlt-flare" transform="translate(191 64) scale(.48)"/>
        <use href="#rlt-flare" transform="translate(564 310) scale(.85)"/>
        <use href="#rlt-flare" transform="translate(556 127) scale(.48)"/>
        <use href="#rlt-flare" transform="translate(498 405) scale(.51)"/>
        <use href="#rlt-flare" transform="translate(117 319) scale(.38)"/>
        <use href="#rlt-flare" transform="translate(235 349) scale(.32)"/>
      </g>
    </svg>
  );
}

// The distant Strip shares the horizon with the foreground countdown.
export function StripHorizon() {
  return (
    <svg className="vegas-horizon" aria-hidden="true" viewBox="0 0 1440 245" preserveAspectRatio="none">
      <defs>
        <pattern id="rlt-windows" width="12" height="16" patternUnits="userSpaceOnUse">
          <path stroke="#ffd288" d="M0 2h3m4 0h3M0 7h3m4 5h3"/>
          <path stroke="#8aadff" d="M6 7h4M1 12h2"/>
        </pattern>
        <linearGradient id="rlt-sky" x2="0" y2="1">
          <stop stopColor="#fb925b" stopOpacity=".35"/><stop offset="1" stopColor="#030a16" stopOpacity="0"/>
        </linearGradient>
        <path id="rlt-strip" d="M0 245V150h32v-16h29v61h12v-20h12v-23h36v13h36v38h53v-50h50v16h17v33h36v-61h53v42h46v-8h44v25h45v-50h55v8h26v35h34v-11h27v-46h19v68h28v-19h48v-24h85v18h40v24h37v-46h23v-26h20v26h32v30h46v-20h53v25h67v-33h54v-17h24v61h47v-36h77v-33h36v68h38v-33h31v-49h42v125Z"/>
        <g id="rlt-palm" fill="#040b19">
          <path d="M-5 108Q9 54 0 0 19 48 7 108ZM3 0Q-29-48-50-9Q-25-23 3 2Q-45-17-48 31Q-28 2 3 3Q-32 17-9 49Q-14 24 3 4Q34 11 39 36Q43 9 14 1Q38-2 55 9Q39-22 7-4Q18-31 41-30Q19-47 3 0Q-9-45-34-43Q-11-31 3 0Z"/>
        </g>
      </defs>
      <ellipse cx="720" cy="246" rx="830" ry="96" fill="url(#rlt-sky)"/>
      <use href="#rlt-strip" fill="#091226"/>
      <use href="#rlt-strip" fill="url(#rlt-windows)" opacity=".56"/>
      <g transform="translate(-56 0)">
      <path d="M114 236V104l-12-20 9-8h15l8 8-11 20v132M114 79l5-65 5 65" fill="#081127" stroke="#cf9364"/>
      <path d="M103 88h30M107 94h21M111 76h15M119 48v25" stroke="#ffda8b" strokeWidth="2"/>
      <circle cx="119" cy="15" r="2" fill="#ff495c"/>
      </g>
      <path d="M693 244l98-111 99 111M792 134v-130" stroke="#ebcca1" fill="#050c19"/>
      <g transform="translate(1285 147)" stroke="#ffc471" fill="none">
        <circle r="77" strokeWidth="1.5"/><circle r="73" stroke="#e0403b"/>
        <path d="M-33 91 0 0 33 91" strokeWidth="4"/>
        {Array.from({ length: 24 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 15})`}>
            <path opacity=".38" d="M0 0 -11-74"/><circle cy="-77" r="2" fill="#ffdf94"/>
          </g>
        ))}
      </g>
      <use href="#rlt-palm" transform="translate(18 149) scale(1.06)"/>
      <use href="#rlt-palm" transform="translate(187 185) scale(.63)"/>
      <use href="#rlt-palm" transform="translate(1387 103) scale(-1.5 1.5)"/>
      <use href="#rlt-palm" transform="translate(1337 178) scale(.73)"/>
      <path fill="#040b19" d="M0 231Q380 210 867 229T1440 219V245H0Z"/>
    </svg>
  );
}
