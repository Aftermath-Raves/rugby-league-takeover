import React, { useEffect, useId, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Textarea } from "@/components/ui/textarea";
import { AtSign, Bold, Italic } from "lucide-react";
import { selectionChanged } from "@/lib/native/haptics";
import EmojiPicker from "./EmojiPicker";

// Turn a display name into an @handle-safe token (matches the email-local-part
// style the searchUsers function / notification resolver expect).
export const toHandle = (name) =>
  String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^\w.-]/g, "");

// Textarea with @mention autocomplete. Detects an @token at the caret and shows
// matching people. Sources are merged: (1) the searchUsers backend function (full
// user directory, once deployed) and (2) a client-side `people` list — typically
// the participants already visible in the thread — so mentions work immediately
// even before the function is deployed. Controlled via value/onChange; all other
// props pass through to the textarea.
export default function MentionTextarea({ value, onChange, people = [], formatting = false, onKeyDown, onBlur, ...props }) {
  const ref = useRef(null);
  const timer = useRef(null);
  const searchId = useRef(0);
  const listId = useId();
  const [active, setActive] = useState(0);
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState(null); // { start, text }

  const detect = (text, caret) => {
    const before = text.slice(0, caret);
    const m = before.match(/(^|\s)@([\w.-]{0,30})$/);
    if (!m) return null;
    return { start: caret - m[2].length - 1, text: m[2] };
  };

  // Local matches from people already in the thread (name or handle contains q).
  const localMatches = (q) => {
    const query = String(q || "").toLowerCase();
    const seen = new Set();
    const out = [];
    for (const p of people) {
      const name = p?.name || p?.author_name;
      if (!name) continue;
      const handle = p.handle || toHandle(name);
      if (!handle || seen.has(handle)) continue;
      if (query && !name.toLowerCase().includes(query) && !handle.includes(query)) continue;
      seen.add(handle);
      out.push({ id: p.id || handle, name, handle });
    }
    return out;
  };

  useEffect(() => () => {
    clearTimeout(timer.current);
    searchId.current += 1;
  }, []);

  const close = () => {
    clearTimeout(timer.current);
    searchId.current += 1;
    setOpen(false);
  };

  const runSearch = (q) => {
    clearTimeout(timer.current);
    setOpen(false);
    const id = ++searchId.current;
    timer.current = setTimeout(async () => {
      // Always have local results ready; merge backend on top when available.
      const local = localMatches(q);
      let backend = [];
      try {
        const res = await base44.functions.invoke("searchUsers", { q });
        backend = Array.isArray(res?.data?.users) ? res.data.users : [];
      } catch {
        backend = [];
      }
      if (id !== searchId.current) return;
      const seen = new Set();
      const merged = [];
      for (const u of [...backend, ...local]) {
        if (!u?.handle || seen.has(u.handle)) continue;
        seen.add(u.handle);
        merged.push(u);
      }
      setActive(0);
      setSuggestions(merged.slice(0, 8));
      setOpen(merged.length > 0);
    }, 150);
  };

  const updateSuggestions = (text, caret) => {
    const next = detect(text, caret);
    setToken(next);
    if (next) runSearch(next.text);
    else close();
  };

  const write = (text, start, end = start) => {
    close();
    onChange(text);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(start, end);
    });
  };

  const insert = (user) => {
    if (!token || !user) return;
    const text = value || "";
    const before = text.slice(0, token.start) + "@" + user.handle + " ";
    const after = text.slice(token.start + 1 + token.text.length);
    selectionChanged();
    write(before + after, before.length);
    setToken(null);
  };

  const format = (mark, wrap = false) => {
    const text = value || "";
    const start = ref.current?.selectionStart ?? text.length;
    const end = ref.current?.selectionEnd ?? text.length;
    const leading = mark === "@" && start && !/\s/.test(text[start - 1]) ? " " : "";
    const prefix = text.slice(0, start) + leading + mark;
    const selected = wrap ? text.slice(start, end) : "";
    const next = prefix + selected + (wrap ? mark : "") + text.slice(end);
    selectionChanged();
    write(next, prefix.length, prefix.length + selected.length);
    if (mark === "@") updateSuggestions(next, prefix.length);
  };

  const handleKeys = event => {
    if (!event.nativeEvent.isComposing && open && !event.metaKey && !event.ctrlKey &&
        ["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") close();
      else if (event.key === "Enter") insert(suggestions[active]);
      else {
        const next = (active + (event.key === "ArrowDown" ? 1 : -1) + suggestions.length) % suggestions.length;
        setActive(next);
        document.getElementById(listId + "-" + next)?.scrollIntoView({ block: "nearest" });
      }
      return;
    }
    if (formatting && (event.metaKey || event.ctrlKey) && !event.altKey &&
        ["b", "i"].includes(event.key.toLowerCase())) {
      event.preventDefault();
      format(event.key.toLowerCase() === "b" ? "**" : "*", true);
      return;
    }
    if (open && ["ArrowLeft", "ArrowRight", "Home", "End", "Tab"].includes(event.key)) close();
    onKeyDown?.(event);
  };

  return (
    <div className={formatting ? "relative press-writer" : "relative"}>
      <Textarea
        ref={ref}
        value={value}
        aria-autocomplete="list"
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? listId + "-" + active : undefined}
        onChange={event => {
          onChange(event.target.value);
          updateSuggestions(event.target.value, event.target.selectionStart);
        }}
        onKeyDown={handleKeys}
        onClick={event => { if (open) updateSuggestions(event.target.value, event.target.selectionStart); }}
        onBlur={event => { close(); onBlur?.(event); }}
        {...props}
      />
      <div className={formatting ? "press-format" : "absolute bottom-2 right-2"}>
        {formatting && (
          <>
            <button type="button" aria-label="Bold" title="Bold" onClick={() => format("**", true)}><Bold size={17} /></button>
            <button type="button" aria-label="Italic" title="Italic" onClick={() => format("*", true)}><Italic size={17} /></button>
            <button type="button" aria-label="Mention a fan" title="Mention a fan" onClick={() => format("@")}><AtSign size={17} /></button>
          </>
        )}
        <EmojiPicker onPick={emoji => format(emoji)} />
      </div>
      {open && suggestions.length > 0 && (
        <div role="listbox" id={listId} aria-label="Fan suggestions"
          className="absolute z-50 mt-1 max-h-56 w-64 max-w-full overflow-y-auto border border-border bg-card shadow-xl">
          {suggestions.map((u, index) => (
            <button
              key={u.handle}
              type="button"
              tabIndex={-1}
              role="option"
              id={listId + "-" + index}
              aria-selected={active === index}
              onMouseDown={event => event.preventDefault()}
              onClick={() => insert(u)}
              className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-secondary aria-selected:bg-secondary"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">{(u.name || "?")[0].toUpperCase()}</span>
              <span className="truncate text-foreground">{u.name} <span className="text-muted-foreground">@{u.handle}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
