import React, { useEffect, useState } from "react";
import { selectionChanged } from "@/lib/native/haptics";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Badge } from "@/components/ui/badge";
import { getSavedPosts, SaveButton } from "@/components/forum/feed/ShareSaveButtons";
import { Button } from "@/components/ui/button";

export default function PostsTab() {
  const { user } = useAuth();
  const [subTab, setSubTab] = useState("my_posts");

  const chooseList = (next) => {
    if (next === subTab) return;
    selectionChanged();
    setSubTab(next);
  };

  const [savedIds, setSavedIds] = useState(getSavedPosts);
  useEffect(() => {
    const syncSaved = () => setSavedIds(getSavedPosts());
    window.addEventListener("storage", syncSaved);
    window.addEventListener("rlt_saved_posts_changed", syncSaved);
    return () => {
      window.removeEventListener("storage", syncSaved);
      window.removeEventListener("rlt_saved_posts_changed", syncSaved);
    };
  }, []);

  const { data: myPosts = [], isLoading: myPostsLoading, isError: postsError, refetch: reloadPosts } = useQuery({
    queryKey: ["myPosts", user?.email],
    queryFn: () => base44.entities.ForumPost.filter({ user_email: user.email }, "-created_date", 100),
    enabled: Boolean(user?.email),
    staleTime: 30000,
  });

  const { data: allPosts = [], isLoading: allPostsLoading, isError: savedError, refetch: reloadSaved } = useQuery({
    queryKey: ["forumPosts", "account"], // distinct fn/limit — sharing the feed key overwrote its cache
    queryFn: () => base44.entities.ForumPost.list("-created_date", 200),
    enabled: subTab === "saved" && savedIds.length > 0,
  });

  const savedPosts = allPosts.filter((post) => savedIds.includes(post.id));
  const isLoading = subTab === "my_posts" ? myPostsLoading : allPostsLoading;
  const failed = subTab === "my_posts" ? postsError : savedError && savedIds.length > 0;

  const skeleton = (
    <div className="grid gap-4">
      {[1,2,3].map(i => (
        <div key={i} className="animate-pulse border border-border bg-card p-5 grid gap-2">
          <div className="flex items-center justify-between">
            <div className="h-3 w-20 bg-muted/15" />
            <div className="h-5 w-24 bg-muted/10" />
          </div>
          <div className="h-6 w-2/3 bg-muted/15" />
          <div className="h-3 w-full bg-muted/10" />
          <div className="h-3 w-4/5 bg-muted/10" />
          <div className="h-2 w-24 bg-muted/10 mt-1" />
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Sub-tabs selector */}
      <div className="flex border border-border bg-card/10 p-0.5 max-w-xs">
        <button
          type="button"
          aria-pressed={subTab === "my_posts"}
          onClick={() => chooseList("my_posts")}
          className={`min-h-11 flex-1 rounded-md text-center py-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            subTab === "my_posts" ? "bg-primary text-primary-foreground" : "text-slate-400 hover:text-white"
          }`}
        >
          My Threads ({myPosts.length})
        </button>
        <button
          type="button"
          aria-pressed={subTab === "saved"}
          onClick={() => chooseList("saved")}
          className={`min-h-11 flex-1 rounded-md text-center py-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            subTab === "saved" ? "bg-primary text-primary-foreground" : "text-slate-400 hover:text-white"
          }`}
        >
          Saved ({savedIds.length})
        </button>
      </div>

      {isLoading ? skeleton : failed ? (
        <div role="alert" className="py-6 text-center">
          <p>We couldn’t load your threads.</p>
          <Button className="mt-3" onClick={() => subTab === "my_posts" ? reloadPosts() : reloadSaved()}>Try again</Button>
        </div>
      ) : subTab === "my_posts" ? (
        myPosts.length === 0 ? (
          <div className="border border-border bg-card p-5 sm:p-10 text-center">
            <MessageSquare className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-4 text-muted-foreground">You haven't posted in the forum yet.</p>
            <Button asChild className="mt-6 rounded-none bg-primary hover:bg-primary/90"><Link to="/forum">Go to forum</Link></Button>
          </div>
        ) : (
          <div className="grid gap-4">
            {myPosts.map((post) => (
              <article key={post.id} className="grid gap-2 border border-border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs uppercase tracking-[0.2em] text-primary">{post.category || "General"}</span>
                  <Badge variant="outline" className={`rounded-none uppercase ${post.is_published ? "border-emerald-500/40 text-emerald-400" : "border-amber-500/40 text-amber-400"}`}>
                    {post.is_published ? "Published" : "Pending review"}
                  </Badge>
                </div>
                <h3 className="font-display text-2xl uppercase">
                  <Link to={`/forum?thread=${post.id}`} className="hover:text-primary transition-colors">{post.title || "Discussion thread"}</Link>
                </h3>
                <p className="line-clamp-2 text-sm text-slate-300">{post.body}</p>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground/50">
                  {post.created_date ? format(new Date(post.created_date), "dd MMM yyyy") : "Recently"}
                </p>
              </article>
            ))}
          </div>
        )
      ) : (
        savedPosts.length === 0 ? (
          <div className="border border-border bg-card p-5 sm:p-10 text-center">
            <MessageSquare className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-4 text-muted-foreground">{savedIds.length ? "Your saved threads aren’t in the latest posts." : "You haven’t saved any threads on this device yet."}</p>
            <Button asChild className="mt-6 rounded-none bg-primary hover:bg-primary/90"><Link to="/forum">Browse forum</Link></Button>
          </div>
        ) : (
          <div className="grid gap-4">
            {savedPosts.length < savedIds.length && <p className="text-xs text-muted-foreground">Showing saved threads from the latest 200 posts.</p>}
            {savedPosts.map((post) => (
              <article key={post.id} className="grid gap-2 border border-border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs uppercase tracking-[0.2em] text-primary">{post.category || "General"}</span>
                  <span className="text-[10px] text-muted-foreground">By {post.author_name || "Anonymous"}</span>
                </div>
                <h3 className="font-display text-2xl uppercase">
                  <Link to={`/forum?thread=${post.id}`} className="hover:text-primary transition-colors">{post.title || "Discussion thread"}</Link>
                </h3>
                <p className="line-clamp-2 text-sm text-slate-300">{post.body}</p>
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground/50 pt-2 border-t border-border/10">
                  <span>{post.created_date ? format(new Date(post.created_date), "dd MMM yyyy") : "Recently"}</span>
                  <SaveButton post={post} />
                </div>
              </article>
            ))}
          </div>
        )
      )}
    </div>
  );
}
