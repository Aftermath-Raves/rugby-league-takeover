import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

// Consume keyboard / palette creation requests once, without storing any
// private draft content in the URL or replacing existing draft values.
export function useAdminCreateIntent(setOpen) {
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (params.get("create") !== "1") return;
    setOpen(true);
    const next = new URLSearchParams(params);
    next.delete("create");
    setParams(next, { replace: true });
  }, [params, setOpen, setParams]);
}

export function useAdminFilter(tabs) {
  const [params, setParams] = useSearchParams();
  const selected = tabs.find(tab => tab.key === params.get("filter")) || tabs[0];
  const change = key => {
    const next = new URLSearchParams(params);
    if (key === tabs[0].key) next.delete("filter");
    else next.set("filter", key);
    setParams(next, { replace: true });
  };
  return [selected.key, change];
}
