import React from "react";
import { ShieldCheck } from "lucide-react";
import "./supporter.css";

// Membership comes from the server's current forum profile projection.
export default function MemberBadge({ meta, size = "sm" }) {
  if (!meta?.is_member) return null;
  return (
    <span className="supporter-member" data-size={size} title="Paid-up Rugby League Takeover member">
      <ShieldCheck size={13} aria-hidden="true" /> RLT Member
    </span>
  );
}
