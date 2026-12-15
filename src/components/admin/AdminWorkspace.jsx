import React from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import AdminIndicator from "./AdminIndicator";
import { moveAdminFocus } from "./admin-navigation";
import { resolveAdminTab } from "./admin-routes";

// Real links support Back, bookmarks and opening related tasks in another tab.
// Keep mounted editors for sections that previously displayed all forms together.
export default function AdminWorkspace({ label, tabs, keepMounted = false }) {
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const active = resolveAdminTab(tabs, hash === "#faq-management" ? "faqs" : params.get("tab"));
  return (
    <div className="admin-workspace">
      <nav className="admin-tools" onKeyDown={moveAdminFocus} aria-label={label}>
        {tabs.map(({ id, label: name, icon: Icon, count }) => (
          <Link
            key={id}
            to={`?tab=${id}`}
            aria-current={id === active.id ? "page" : undefined}
          >
            {id === active.id && <AdminIndicator group={label} />}
            <Icon aria-hidden="true" />
            <span>{name}</span>
            {typeof count === "number" && <span className="admin-count">{count}</span>}
          </Link>
        ))}
      </nav>
      {tabs.map(tab => (keepMounted || tab === active) && (
        <div key={tab.id} className="admin-manager" hidden={tab !== active}>
          {tab.content}
        </div>
      ))}
    </div>
  );
}
