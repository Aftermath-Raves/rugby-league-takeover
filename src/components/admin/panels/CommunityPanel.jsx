import React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import ForumManager from "../ForumManager";

export default function CommunityPanel() {
  const [params] = useSearchParams();
  const posts = useQuery({ queryKey: ["forumPosts"], queryFn: () => base44.entities.ForumPost.list("-created_date", 200) });
  if (!posts.data && posts.isPending) return <p role="status">Loading forum posts…</p>;
  if (!posts.data && posts.isError) return (
    <button className="admin-shortcut" onClick={() => posts.refetch()}>Couldn’t load posts. Try again</button>
  );
  // History and palette navigation can change the filter without a tab click.
  // Drop selections and pending confirmations before showing the next list.
  return (
    <div className="admin-manager">
      <ForumManager key={params.get("filter") || "all"} posts={posts.data || []} />
    </div>
  );
}
