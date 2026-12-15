import React, { useId } from "react";

// Keep the art self-contained so pinned cards can move between the rail and feed.
function Glint({ x, y, scale = 1, fill = "#ffe4a1" }) {
  return (
    <path transform={`translate(${x} ${y}) scale(${scale})`} fill={fill}
      d="M0-9 1.4-1.8 7 0 1.4 1.5 0 9-1.4 1.5-7 0-1.4-1.8Z" />
  );
}

function Tickets({ id }) {
  const stub = `#${id}-stub`;
  return (
    <>
      <defs>
        <linearGradient id={`${id}-paper`} x1=".2" x2=".75" y2="1">
          <stop stopColor="#ffe49a" />
          <stop offset=".24" stopColor="#fff0c3" />
          <stop offset=".52" stopColor="#ffcb59" />
          <stop offset=".8" stopColor="#ffae32" />
          <stop offset="1" stopColor="#ffe590" />
        </linearGradient>
        <linearGradient id={`${id}-red`} x2=".12" y2="1">
          <stop stopColor="#ff8360" /><stop offset=".55" stopColor="#ee4031" /><stop offset="1" stopColor="#991a29" />
        </linearGradient>
        <path id={`${id}-stub`} d="M4 0H64a2 2 0 0 0 4 0h16a4 4 0 0 0 4 4v13a5 5 0 0 0 0 10v13a4 4 0 0 0-4 4H68a2 2 0 0 0-4 0H4a4 4 0 0 0-4-4V27a5 5 0 0 0 0-10V4a4 4 0 0 0 4-4Z" />
        <path id={`${id}-star`} d="M0-4 1.1-1.4 4-1.1 1.9.9 2.4 3.8 0 2.3-2.4 3.8-1.9.9-4-1.1-1.1-1.4Z" />
      </defs>
      <g transform="translate(61 42) rotate(18) skewX(-2) translate(-44 -22)">
        <use href={stub} y="3" fill="#591525" stroke="#080c1a" strokeWidth="2" />
        <use href={stub} fill={`url(#${id}-red)`} stroke="#ffae6f" />
        <path d="M5 17V5H61V39H5V27M66 4V40M71 5H83V17M83 27V39H71" fill="none" stroke="#ffd8a7" />
        <path d="M10 10H49M10 15H34M38 34H56" stroke="#ffe9bd" strokeWidth="2.2" />
        <path d="M71 8H80M71 11H80M71 13H80M71 31H80M71 35H80" stroke="#6e1222" strokeWidth="1.5" />
      </g>
      <g transform="translate(53 47) rotate(-19) skewX(-4) translate(-44 -22)">
        <use href={stub} y="3.5" fill="#8f3916" stroke="#0a1021" strokeWidth="2" />
        <use href={stub} y="2" fill="#c87520" />
        <use href={stub} fill={`url(#${id}-paper)`} stroke="#fff2bc" strokeWidth="1.2" />
        <path d="M7 4H61V40H7V28Q11 22 7 16Z" fill="none" stroke="#6f3916" strokeWidth="1.2" />
        <path d="M66 4V41" stroke="#5b2c18" strokeWidth="1.5" strokeDasharray="2 2" />
        <path d="M12 10H24M44 10H56M12 35H19M49 35H56" stroke="#853518" strokeWidth="1.5" />
        <g fill="#bd321d">
          {[26, 34, 42].map(x => <use key={x} href={`#${id}-star`} transform={`translate(${x} 10) scale(${x === 34 ? 1 : .64})`} />)}
        </g>
        <path fill="#15172a" fillRule="evenodd" d="M14 16H20L22.5 27 25 16H31L26 32H19ZM32 16H38V32H32ZM41 16H51Q56 16 56 21.6T51 27H47V32H41ZM47 20V23H49Q50.5 23 50.5 21.5T49 20Z" />
        <text x="34" y="37.5" textAnchor="middle" fontFamily="Arial,sans-serif" fontSize="4.2" fontWeight="900" letterSpacing=".6" fill="#5e2714">ADMIT ONE</text>
        <path d="M71 7H82M71 10H82M71 14H82M71 18H79M71 21H79M71 26H79M71 31H82M71 36H82" stroke="#301c22" strokeWidth="1.7" />
        <path d="M71 12H82M71 16H81M71 24H79M71 29H82M71 33H82M71 38H82" stroke="#301c22" strokeWidth=".7" />
        <path d="M44 1 21 43H33L56 1Z" fill="white" opacity=".14" />
      </g>
      <Glint x={16} y={22} scale={1.04} /><Glint x={12} y={11} scale={.36} fill="#ff6849" />
      <Glint x={73} y={71} scale={.7} /><Glint x={65} y={76} scale={.34} />
    </>
  );
}

function Hotel({ id }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-facade`} x2=".35" y2="1">
          <stop stopColor="#68f7f5" /><stop offset=".38" stopColor="#1583a7" /><stop offset="1" stopColor="#142751" />
        </linearGradient>
        <linearGradient id={`${id}-tower`} x2=".3" y2="1">
          <stop stopColor="#133d68" /><stop offset="1" stopColor="#0a122b" />
        </linearGradient>
        <linearGradient id={`${id}-neon`} x2="0" y2="1">
          <stop stopColor="#ff8060" /><stop offset=".6" stopColor="#e32134" /><stop offset="1" stopColor="#b20d36" />
        </linearGradient>
        <g id={`${id}-palm`} strokeLinejoin="round" stroke="#41b7b4" strokeWidth=".7" fill="#06132c">
          <path d="M3 47Q6 21 0 1Q11 22 10 47Z" />
          <path d="M1 0Q-13-10-22 4Q-11 0-6 3Q-15 3-16 15Q-8 6-3 6Q-10 12-4 20Q-3 10 2 5Q13 10 14 17Q17 7 6 3Q15 1 23 8Q18-6 5-2Q11-10 18-10Q8-15 2-6Q-3-19-14-15Q-4-10 1 0Z" />
          <path d="M-16 2Q-7-2 1 2Q10-2 18 4" fill="none" stroke="#216d80" strokeWidth="1.1" />
        </g>
      </defs>
      <Glint x={92} y={11} scale={.7} /><Glint x={101} y={14} scale={.35} fill="#ff744e" />
      <Glint x={49} y={12} scale={.47} fill="#55e6f9" />
      <path d="M36 33 75 14 99 28V85H36Z" fill={`url(#${id}-tower)`} />
      <path d="M36 33 75 14V85H36Z" fill={`url(#${id}-facade)`} />
      <path d="M55 23V17L72 9 86 17V21L75 14Z" fill="#0c4565" />
      <path d="M55 20V17L72 9 86 17V21M72 9V15" stroke="#ff8565" fill="none" strokeWidth="1.5" />
      <path d="M36 33 75 14 99 28M36 38 75 20 99 33M75 14V82" stroke="#7dffff" fill="none" strokeWidth="1.8" />
      <path d="M75 15 99 29M75 20 99 34" stroke="#ff6b63" strokeWidth="1.5" />
      {Array.from({ length: 6 }, (_, row) => {
        const top = 23 + row * 8.5;
        const left = top + 15 - row * 2;
        const right = top + 12 - row * 1.5;
        return (
          <g key={row}>
            <path d={`M39 ${left} 72 ${top}v5L39 ${left + 5}Z`} fill="#0c2546" />
            <path d={`M40 ${left + 2.6} 72 ${top + 2.6}`} stroke={row % 3 === 0 ? "#fff2af" : "#ffd45b"} strokeDasharray="3 2.9 3 2.9 3 8.8" strokeWidth="3.6" />
            <path d={`M78 ${top + 2.5} 98 ${right + 2.5}`} stroke={row % 2 === 0 ? "#ff8157" : "#37cee4"} strokeDasharray="2.8 2.4" strokeWidth="3.8" />
            <path d={`M38 ${left + 6} 75 ${top + 6} 99 ${right + 6}`} stroke="#5fd5e5" opacity=".76" fill="none" />
          </g>
        );
      })}
      <path d="M21 90V78L76 72 109 79V90Z" fill="#13122e" />
      <path d="M20 79 76 73 109 79M20 82 76 76 109 82" fill="none" stroke="#fe5b52" strokeWidth="1.8" />
      <path d="M37 87 86 83" stroke="#ffc66c" strokeWidth="5" strokeDasharray="4 2.5" />
      <g transform="translate(21 19) rotate(-7)">
        <rect x="4" y="1" width="22" height="58" rx="6" fill="#0a3853" stroke="#34d0ea" strokeWidth="2" />
        <rect width="21" height="59" rx="6" fill={`url(#${id}-neon)`} stroke="#ffb95c" strokeWidth="2" />
        <rect x="2.5" y="2.5" width="16" height="54" rx="4" fill="#9e1b36" stroke="#ff8463" />
        <path stroke="#fff8cd" strokeLinecap="round" strokeWidth="2.35" fill="none" d="M7.5 6V13M13.5 6V13M7.5 9.5H13.5M10.5 16Q7 16 7 19.6T10.5 23.2T14 19.6T10.5 16ZM7 26.5H14M10.5 26.5V33.5M13.5 37H7.5V44H13.5M7.5 40.5H12M7.5 47V54H13.5" />
        <g transform="translate(2 -4.5) scale(.8)">
          <path fill="#ffb22b" d="M10-16 13-7 20-10 16-3 26 0 16 2 20 9 13 6 10 12 7 6 1 9 4 3-6 0 4-2 0-10 7-7Z" />
          <Glint x={10} y={0} scale={1.3} fill="#fff9d6" />
        </g>
      </g>
      <use href={`#${id}-palm`} transform="translate(91 45) rotate(-3)" />
      <use href={`#${id}-palm`} transform="translate(20 63) scale(-.64 .64)" />
    </>
  );
}

function MatchBall({ id }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}-leather`} cx=".4" cy=".2" r=".81">
          <stop stopColor="#fffef2" /><stop offset=".55" stopColor="#ffeed3" /><stop offset="1" stopColor="#9dabbf" />
        </radialGradient>
        <path id={`${id}-oval`} d="M12 46C12 29 41 18 56 18S100 29 100 46 71 74 56 74 12 63 12 46Z" />
        <clipPath id={`${id}-edge`}><use href={`#${id}-oval`} /></clipPath>
      </defs>
      <path d="M4 58 50 28 28 57 10 68 18 59ZM72 65 107 37 99 52 103 50 67 73Z" fill="#ffae34" />
      <g transform="rotate(-30 56 46)">
        <use href={`#${id}-oval`} y="3" fill="#091023" />
        <use href={`#${id}-oval`} fill={`url(#${id}-leather)`} stroke="#fff1ba" />
        <g clipPath={`url(#${id}-edge)`}>
          <path d="M12 46Q56 18 100 46M12 46Q56 96 100 46" stroke="#987e6b" strokeWidth="1.6" fill="none" />
          <path d="M11 14 35 43 12 79M101 14 77 43 100 79" stroke="#14274a" strokeWidth="12" fill="none" />
          <path d="M22 14 44 43 25 79M90 14 68 43 87 79" stroke="#d73229" strokeWidth="5" fill="none" />
          <path d="M41 33Q56 28 71 33" stroke="#263445" strokeWidth="3" fill="none" />
          <path d="M44 30 45 35M50 29V34M56 28V33M62 29V34M68 30 67 35" stroke="#f8e9c8" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M56 41 59 48 67 49 61 54 63 61 56 57 49 61 51 54 45 49 53 48Z" fill="#132348" />
        </g>
      </g>
      <Glint x={26} y={21} /><Glint x={15} y={28} scale={.46} />
      <Glint x={86} y={69} scale={.8} /><Glint x={97} y={64} scale={.36} fill="#ff7658" />
    </>
  );
}

export function topicLabel(post) {
  const title = String(post?.title || "");
  return /\b(?:hotels?|accommodation|motels?|resorts?)\b/i.test(title)
    ? "Hotels"
    : /\b(?:pre[ -]?sales?|tickets?|passes|presale|admission)\b/i.test(title) ? "Tickets" : "Fan talk";
}

export default function TopicArt({ post }) {
  const id = useId().replace(/:/g, "");
  const label = topicLabel(post);
  const Artwork = label === "Hotels" ? Hotel : label === "Tickets" ? Tickets : MatchBall;
  return (
    <svg className="stand-topic-art" width="112" height="90" viewBox="0 0 112 90"
      fill="none" aria-hidden="true" focusable="false" pointerEvents="none">
      <Artwork id={id} />
    </svg>
  );
}
