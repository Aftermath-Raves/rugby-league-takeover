/* ━━━ Share / Save thread buttons ━━━━━━━━━━━━━━━━━━━━━━━
 * Extracted verbatim from src/pages/Forum.jsx (behaviour-preserving).
 */
import React, { useSyncExternalStore } from "react";
import { Share2, Bookmark } from "lucide-react";
import { toast } from "@/components/ui/use-toast";
import { threadUrl } from "./forumHelpers";
import { useNativeShare } from "@/hooks/useNativeShare";
import { lightImpact, errorImpact } from "@/lib/native/haptics";

const SAVED_KEY = "rlt_saved_posts";
export const getSavedPosts = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch { return []; }
};

function subscribeToSaved(listener) {
  window.addEventListener("storage", listener);
  window.addEventListener("rlt_saved_posts_changed", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("rlt_saved_posts_changed", listener);
  };
}

export function ShareButton({ post }) {
  const { share } = useNativeShare();

  const handleShare = async () => {
    const url = threadUrl(post);
    const title = post?.title || "Rugby League Takeover forum";
    const result = await share({ title, text: title, url });
    if (result === "copied") {
      toast({ title: "Link copied", description: "Thread link copied to your clipboard." });
    } else if (result === "failed") {
      toast({ title: "Couldn't share", description: url, variant: "destructive" });
    }
  };

  return (
    <button type="button" onClick={handleShare} title="Share / copy link" className="forum-action-button flex min-h-11 items-center justify-center gap-1.5 border border-transparent px-3 py-2 text-xs text-slate-300 transition-colors hover:text-foreground">
      <Share2 className="h-3.5 w-3.5" />
    </button>
  );
}

export function SaveButton({ post }) {
  // Keep the card, open thread and saved view in sync, including across tabs.
  const saved = useSyncExternalStore(subscribeToSaved, () => getSavedPosts().includes(post.id), () => false);
  const onToggle = () => {
    const ids = getSavedPosts();
    const now = !ids.includes(post.id);
    const next = now ? [...ids, post.id] : ids.filter((id) => id !== post.id);
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); }
    catch {
      errorImpact();
      toast({ title: "Couldn’t update saved posts", description: "Check your device storage and try again.", variant: "destructive" });
      return;
    }
    lightImpact();
    window.dispatchEvent(new CustomEvent("rlt_saved_posts_changed"));
  };
  return (
    <button type="button" onClick={onToggle} aria-label="Save thread" aria-pressed={saved} title={saved ? "Remove from saved" : "Save thread"} className={`forum-action-button community-save flex min-h-11 items-center justify-center gap-1.5 border border-transparent px-3 py-2 text-xs transition-colors ${saved ? "text-primary" : "text-slate-300 hover:text-foreground"}`}>
      <Bookmark className={`h-4 w-4 ${saved ? "fill-primary" : ""}`} />
    </button>
  );
}
