import { isNativeApp } from "./native-env.js";

// A shared preference covers the native shell and supported touch browsers.
// Never start a pulse for ambient motion, hover, or page load.
const key = "rlt-touch-feedback";
let enabled = true;
let lastTap = -Infinity;
try { enabled = localStorage.getItem(key) !== "off"; } catch { /* private storage */ }

export const feedbackEnabled = () => enabled;
export function setFeedbackEnabled(next) {
  enabled = Boolean(next);
  if (typeof window !== "undefined") window.dispatchEvent(new Event("rlt-feedback-changed"));
  try { localStorage.setItem(key, enabled ? "on" : "off"); } catch { /* session-only */ }
}

export function supportsFeedback() {
  return isNativeApp() || (typeof navigator !== "undefined" && typeof navigator.vibrate === "function"
    && navigator.maxTouchPoints > 0);
}

async function pulse(type, duration, notification = false) {
  if (!enabled || !supportsFeedback()) return;
  const now = performance.now();
  // A nested icon/button and its parent can both handle the same gesture.
  if (!notification && now - lastTap < 65) return;
  lastTap = now;
  try {
    if (!isNativeApp()) {
      if (navigator.userActivation?.isActive && document.visibilityState === "visible" &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        navigator.vibrate(duration);
      }
      return;
    }
    const { Haptics, ImpactStyle, NotificationType } = await import("@capacitor/haptics");
    if (!enabled) return;
    if (notification) await Haptics.notification({ type: NotificationType[type] });
    else await Haptics.impact({ style: ImpactStyle[type] });
  } catch { /* System preference, missing plugin, or unsupported hardware. */ }
}

export function lightImpact() { return pulse("Light", 8); }
export function mediumImpact() { return pulse("Medium", 14); }
export function selectionChanged() { return pulse("Light", 6); }
export function successImpact() { return pulse("Success", [9, 45, 12], true); }
export function warningImpact() { return pulse("Warning", [12, 45, 12], true); }
export function errorImpact() { return pulse("Error", [14, 55, 18], true); }
