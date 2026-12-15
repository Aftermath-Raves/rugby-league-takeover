import React, { memo, useEffect, useRef } from "react";

// Original artwork for the supporters' end. The stadium, crowd and textile
// move independently, with no media requests beyond the bundled club mark.
const seats = Array.from({ length: 95 }, (_, i) => ({
  x: i * 14,
  y: 156 + Math.sin(i / 8) * 9 + Math.cos(i / 2) * 3,
  size: .54 + (i * 37 % 17) / 32,
  pose: i % 3,
}));
const paper = Array.from({ length: 54 }, (_, i) => ({
  x: 310 + (i * 1877 % 928),
  y: 6 + (i * 41 % 162),
  fill: ["#ffde91", "#f75745", "#d5eaff", "#eda449"][i % 4],
}));

function StandArtwork() {
  const scene = useRef(null);
  useEffect(() => {
    const node = scene.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = true;
    const draw = () => {
      frame = 0;
      const distance = Math.max(0, -node.getBoundingClientRect().top + 68);
      node.style.setProperty("--stand-scroll", Math.min(distance * .17, 32) + "px");
    };
    const update = () => {
      if (visible && !frame && !motion.matches) frame = requestAnimationFrame(draw);
    };
    const sync = () => {
      let paused = motion.matches || !visible || document.hidden;
      try { paused ||= localStorage.getItem("rlt_bg_video_paused") === "1"; } catch { /* optional preference */ }
      node.classList.toggle("stand-still", paused);
      if (paused) {
        cancelAnimationFrame(frame);
        frame = 0;
        node.style.removeProperty("--stand-scroll");
      } else update();
    };
    const observer = typeof IntersectionObserver !== "undefined" && new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    if (observer) observer.observe(node);
    sync();
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      if (observer) observer.disconnect();
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("scroll", update);
    };
  }, []);

  return (
    <div className="stand-panorama" aria-hidden="true" ref={scene}>
      <svg viewBox="0 0 1240 240" fill="none" focusable="false" preserveAspectRatio="xMaxYMax meet">
        <defs>
          <linearGradient id="end-sunset" x1=".5" x2=".45" y1="0" y2="1">
            <stop stopColor="#09162d"/><stop offset=".38" stopColor="#284b70"/>
            <stop offset=".67" stopColor="#bd6452"/><stop offset=".89" stopColor="#fa9835"/>
          </linearGradient>
          <radialGradient id="end-glare">
            <stop stopColor="#fffdf4"/><stop offset=".15" stopColor="#fffad4" stopOpacity=".95"/>
            <stop offset=".43" stopColor="#8dccff" stopOpacity=".65"/><stop offset="1" stopColor="#6b8bea" stopOpacity="0"/>
          </radialGradient>
          <pattern id="end-bulbs" width="9" height="9" patternUnits="userSpaceOnUse">
            <rect x="1" y="1" width="6.8" height="6.8" rx="1.8" fill="#fffdeb"/>
          </pattern>
          <pattern id="end-row" width="42" height="13" patternUnits="userSpaceOnUse">
            <path stroke="#f0c4a9" strokeWidth="2" d="M2 2h1m4 4h2m19-3h2m6 6h4m-26 2h1"/>
            <path stroke="#7797c6" strokeWidth="2" d="M6 10h3m6-8h3m4 5h3m11-5h3"/>
            <path stroke="#fd5134" strokeWidth="2" d="M11 2h1m8 8h2m6-4h3"/>
          </pattern>
          <linearGradient id="end-silk" x1="0" x2="1" y1="0" y2=".05">
            <stop stopColor="#03091b" stopOpacity=".75"/><stop offset=".09" stopColor="#aecbed" stopOpacity=".15"/>
            <stop offset=".18" stopColor="#030918" stopOpacity=".08"/><stop offset=".34" stopColor="#03091a" stopOpacity=".6"/>
            <stop offset=".46" stopColor="#03091a" stopOpacity="0"/><stop offset=".66" stopColor="#e7f7ff" stopOpacity=".08"/>
            <stop offset=".78" stopColor="#081931" stopOpacity="0"/><stop offset=".91" stopColor="#030716" stopOpacity=".75"/>
            <stop offset="1" stopColor="#cfeaff" stopOpacity=".27"/>
          </linearGradient>
          <path id="end-cloth" d="M0 0C67-22 74 26 134 18S216-3 279 18C261 39 301 66 268 90Q285 105 276 147C214 113 179 174 104 147S37 118 0 132Z"/>
          <clipPath id="end-scarf"><use href="#end-cloth"/></clipPath>
          <g id="end-bank">
            <path d="M-4 13v108h8V13M-36 14 0 38l36-24" stroke="#162440" strokeWidth="4"/>
            <rect x="-48" y="-15" width="96" height="30" fill="#223655" stroke="#91b7c7"/>
            <ellipse rx="115" ry="66" fill="url(#end-glare)" opacity=".9"/>
            <rect x="-45" y="-13" width="90" height="27" fill="url(#end-bulbs)"/>
            <path d="M-140 0H140" stroke="#fffbd9" opacity=".5"/>
          </g>
          <g id="end-fan">
            <circle cy="-7" r="8"/><path d="M-18 40-15 9Q-14 1 0 1T15 9L20 40Z"/>
          </g>
          <g id="end-cheer">
            <use href="#end-fan"/>
            <path d="m-11 18-13-24-5-24 7-2 7 21L0 6l12-6 14-26 5 3-9 25-11 20"/>
            <circle cx="-26" cy="-32" r="5"/><circle cx="29" cy="-26" r="5"/>
          </g>
          <g id="end-clap">
            <use href="#end-fan"/>
            <path d="M-12 15-29-4l16-20 6 4-11 15L-4 4 10 2 5-23l8-1 8 26-8 16"/>
            <ellipse cx="9" cy="-25" rx="5" ry="7"/>
          </g>
          <path id="end-stand" d="M0 83Q640 224 1240 76V240H0Z"/>
        </defs>
        <g className="stand-distance">
          <path d="M0-40H1240V240H0Z" fill="url(#end-sunset)"/>
          <path fill="#ffe5bd" opacity=".16" d="M567-12H667L949 185 384-5H460L829 163ZM1180-20H1280L926 182Z"/>
          <path fill="#ffc97b" opacity=".11" d="M720 0H850L925 188ZM1170 0H1230L864 200Z"/>
          <path fill="#1d2c46" d="M490 150V95h29v30h22v-8h15v12h44V82h27v44h22v-26h20v10h19v16h24V75h7V48h8v27h8v47h24V96h36v22h64V84h42v29h103v55Z"/>
          <path d="M630 117h-26m24-6h-25m24-6h-25m24-6h-24m179 4h-19m19 5h-19m-32-13h-17m17-5h-17m17-5h-17" stroke="#e8ab6a" strokeWidth="2" strokeDasharray="2 4"/>
          <g stroke="#fbb665" transform="translate(662 122)">
            <circle r="55" strokeWidth="2.5" strokeDasharray="3 5"/><circle r="51"/>
            {Array.from({length:12},(_,i)=><path key={i} d="M0 0 0-52" opacity=".58" transform={`rotate(${i * 30})`}/>)}
          </g>
          <use href="#end-stand" fill="#121e35"/>
          <use href="#end-stand" fill="url(#end-row)"/>
          <path d="M0 83Q640 224 1240 76" stroke="#ffc770" strokeWidth="3"/>
          <path d="M0 101Q640 238 1240 103" stroke="#1a2842" strokeWidth="10"/>
          <path d="M0 98Q640 236 1240 99" stroke="#e9e6bb" strokeWidth="2" strokeDasharray="22 4"/>
          <use href="#end-bank" transform="translate(503 65) rotate(7) scale(.88)"/>
          <use href="#end-bank" transform="translate(792 77) rotate(-6) scale(.65)"/>
          <use href="#end-bank" transform="translate(1175 47) rotate(-12) scale(.94)"/>
        </g>
        <g className="stand-confetti">
          {paper.map(({x,y,fill},i) => <path key={i} d="M0 0h3l2 7H2Z" fill={fill} transform={`translate(${x} ${y}) rotate(${i * 47})`} />)}
        </g>
        <g transform="translate(824 47) rotate(-9)">
          <path d="M-3 248V-5" stroke="#020614" strokeWidth="7"/>
          <path d="M-2 246V-4" stroke="#bc8b53" strokeWidth="2"/>
          <circle cx="-3" cy="-6" r="5" fill="#f3cc89"/>
          <g className="stand-colours">
            <use href="#end-cloth" fill="#101e36"/>
            <g clipPath="url(#end-scarf)">
              <path d="M-8 15C45-3 96 40 147 32S245 7 293 42M-8 119C54 95 90 152 149 134S231 105 292 139" stroke="#f8e7cb" strokeWidth="10"/>
              <path d="M-8 5C61-16 90 35 140 23S230 0 294 29M-8 129C49 101 103 164 163 142S228 118 289 147" stroke="#e12531" strokeWidth="15"/>
              <path d="M-8 43C36 20 64 60 111 61L97 101C70 90 33 58-8 84ZM189 54C230 51 245 26 290 55V105Q250 76 191 94Z" fill="#e32431"/>
              <path d="M3 0V146M261 9Q242 24 265 60T256 128" stroke="#fff4d8" opacity=".55" strokeDasharray="3 2"/>
              <image href="/icons/icon-512.png" x="80" y="20" width="128" height="124" preserveAspectRatio="xMidYMid meet"/>
              <use href="#end-cloth" fill="url(#end-silk)"/>
            </g>
          </g>
        </g>
        <g fill="#0b1327">
          {seats.map(({x,y,size,pose},i)=><use key={i} href={["#end-cheer","#end-clap","#end-fan"][pose]}
            transform={`translate(${x} ${y+43}) scale(${size})`}/>)}
        </g>
        <g fill="#050c19">
          <path d="M0 240v-38Q350 261 1240 204V240Z"/>
          {seats.slice(0,35).map(({x,size,pose},i)=><use key={i} href={["#end-fan","#end-cheer","#end-clap"][pose]}
            transform={`translate(${x * 2.7} ${217 + (i%4)*6}) scale(${size*1.6})`}/>)}
          <path d="m620 236-12-50-12-20 8-2 11 11-4-37q4-4 6 0l4 20v-28q4-6 6 0l1 27 5-24q5-3 5 2l-3 29 8-16q5-2 4 4l-6 28-8 18 9 41Z"/>
        </g>
      </svg>
    </div>
  );
}

export default memo(StandArtwork);
