import React, { useState, useEffect, useRef } from "react";
import * as Popover from "@radix-ui/react-popover";
import { X } from "lucide-react";
import UserAvatar from "./UserAvatar";
import AuthorBadge from "./AuthorBadge";
import MemberBadge from "./MemberBadge";
import { SupporterDetails } from "./AuthorMeta";
import { selectionChanged } from "@/lib/native/haptics";
import "./supporter.css";

export default function UserProfileHoverCard({ name, meta, avatar, authorPostCounts, authorReplyCounts, children }) {
  const [mode, setMode] = useState("closed");
  const timer = useRef(null);
  const preview = useRef(false);
  const closeButton = useRef(null);
  const label = name || "Anonymous";
  const src = meta?.avatar_url || avatar || (React.isValidElement(children) && children.props.src) || "";

  useEffect(() => () => clearTimeout(timer.current), []);
  const cancelTimer = () => clearTimeout(timer.current);
  const enter = event => {
    cancelTimer();
    if (event.pointerType !== "mouse" || mode !== "closed") return;
    timer.current = setTimeout(() => {
      preview.current = true;
      setMode("preview");
    }, 300);
  };
  const leave = () => {
    cancelTimer();
    if (mode === "preview") timer.current = setTimeout(() => setMode("closed"), 180);
  };

  return (
    <Popover.Root open={mode !== "closed"} onOpenChange={open => {
      cancelTimer();
      if (open) preview.current = false;
      setMode(open ? "open" : "closed");
    }}>
      <Popover.Trigger type="button" className="supporter-trigger" title={label}
        aria-label={`View ${label}’s fan profile`}
        onPointerEnter={enter} onPointerLeave={leave}
        onClick={event => {
          selectionChanged();
          cancelTimer();
          if (mode !== "preview") return;
          // Turn the hover preview into a persistent card on click.
          event.preventDefault();
          preview.current = false;
          setMode("open");
          closeButton.current?.focus({ preventScroll: true });
        }}
      >
        {children}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={`${label}’s fan profile`}
          className="supporter-card" align="start" sideOffset={8}
          collisionPadding={{ top: 90, right: 12, bottom: 96, left: 12 }}
          onOpenAutoFocus={event => { if (preview.current) event.preventDefault(); }}
          onCloseAutoFocus={event => { if (preview.current) event.preventDefault(); }}
          onPointerEnter={cancelTimer} onPointerLeave={leave}
          onEscapeKeyDown={event => event.stopPropagation()}
          onKeyDown={event => event.stopPropagation()}
        >
          <Popover.Close ref={closeButton} aria-label="Close profile"><X size={18} /></Popover.Close>
          <header>
            <UserAvatar name={name} size="xl" src={src} />
            <div>
              <strong>{label}</strong>
              <div>
                <MemberBadge meta={meta} size="xs" />
                <AuthorBadge name={name} authorPostCounts={authorPostCounts} />
              </div>
            </div>
          </header>
          <div className="supporter-card-details"><SupporterDetails meta={meta} /></div>
          <dl>
            <div><dt>Posts</dt><dd>{authorPostCounts?.[name] || 0}</dd></div>
            <div><dt>Replies</dt><dd>{authorReplyCounts?.[name] || 0}</dd></div>
          </dl>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
