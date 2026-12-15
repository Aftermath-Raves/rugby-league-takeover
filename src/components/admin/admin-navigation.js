// Store identifiers only. Resolve against this build's command catalogue before
// rendering links so stale or malformed local preferences can't issue commands.
export const MAX_PINS = 4;

export function readAdminPins(raw, commands) {
  try {
    const values = JSON.parse(raw);
    if (!Array.isArray(values)) return [];
    const allowed = new Set(commands.map(command => command.path).filter(path => path.startsWith("/admin/")));
    return [...new Set(values.filter(value => allowed.has(value)))].slice(0, MAX_PINS);
  } catch {
    return [];
  }
}

export function toggleAdminPin(pins, path) {
  if (pins.includes(path)) return pins.filter(pin => pin !== path);
  if (pins.length >= MAX_PINS || !path.startsWith("/admin/")) return pins;
  return [...pins, path];
}

// Supplement standard Tab navigation. Arrow keys only move focus. Enter is
// still required to navigate so inspecting links won't abandon an editor.
export function moveAdminFocus(event) {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const direction = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 1, ArrowUp: -1 };
  const { key, currentTarget, target } = event;
  if (!direction[key] && key !== "Home" && key !== "End") return;
  const links = Array.from(currentTarget.querySelectorAll("a[href], button:not(:disabled)"));
  const index = links.indexOf(target);
  if (index < 0) return;
  event.preventDefault();
  const next = key === "Home" ? 0 : key === "End" ? links.length - 1 :
    (index + direction[key] + links.length) % links.length;
  links[next].focus();
}

export function hasAdminFeedback(target) {
  return target?.closest?.("button:not(:disabled):not([aria-disabled=true]), a[href]")?.matches(
    "[data-admin-feedback], .admin-square, .admin-site, .admin-brand, .admin-search, .admin-shortcut, .admin-setting, .admin-export, button[aria-pressed], button[aria-expanded], [role=option], .admin-tools a, .admin-inbox a, .admin-sidebar nav a, .admin-task-grid a, .admin-dock a, .admin-pin-list a, .admin-more a, .admin-more-actions button"
  );
}
