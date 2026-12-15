import React, { memo, useState } from "react";
import "./supporter.css";

const sizes = { sm: 28, md: 38, lg: 44, xl: 56 };
const colours = ["#ffcc73", "#77c5ea", "#f7785c", "#70cfbb", "#d2ddeb"];

// An enamel shield with a rugby jersey's double V. Colours distinguish
// monograms, without suggesting any team, status or paid membership.
function SupporterCrest({ name }) {
  const words = name.trim().split(/\s+/);
  const letter = word => [...(word || "")][0] || "";
  const initials = (letter(words[0]) + letter(words[1])).toUpperCase() || "?";
  const hash = [...name].reduce((value, char) => (value * 31 + char.codePointAt(0)) >>> 0, 0);
  return (
    <svg viewBox="0 0 52 56" width="100%" height="100%" aria-hidden="true"
      fill="none" style={{ color: colours[hash % colours.length] }}>
      <path d="M26 1Q39 1 50 6V26Q50 44 26 55Q2 44 2 26V6Q13 1 26 1Z" fill="#0c172c" stroke="currentColor" strokeWidth="1.6" />
      <path d="M5 8Q26 0 47 8V20L26 29 5 20Z" fill="currentColor" opacity=".14" />
      <path d="M5 8Q26 0 47 8" stroke="#fff" strokeOpacity=".5" />
      <path d="M5 27 26 38 47 27 46 33 26 45 6 33Z" fill="currentColor" />
      <path d="M10 38 26 48 42 38Q35 47 26 51Q17 47 10 38" fill="#fffcf3" />
      <text x="26" y="28" textAnchor="middle" fontWeight="700" fontSize={initials.length > 2 ? 16 : 23}
        fontFamily="var(--font-display)" letterSpacing=".3" fill="#fffaf0">{initials}</text>
    </svg>
  );
}

const UserAvatar = memo(function UserAvatar({ name, size = "md", src = "" }) {
  const [broken, setBroken] = useState(null);
  const label = String(name || "").trim();
  return (
    <span className="supporter-avatar" role="img" aria-label={label || "Member"}
      style={{ width: sizes[size] || sizes.md, height: sizes[size] || sizes.md }}>
      {src && src !== broken ? (
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(src)} />
      ) : (
        <SupporterCrest name={label} />
      )}
    </span>
  );
});

export default UserAvatar;
