import { useEffect } from "react";
import { useParkingState } from "@/lib/parking-store";

/** Inline script for <head>: applies the saved theme before first paint (no flash). */
export const THEME_BOOT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem("onde-parei:v1")||"{}");var t=(s.settings&&s.settings.theme)||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

/** Keeps the <html> "dark" class in sync with the saved preference and the OS setting. */
export function ThemeSync() {
  const { settings } = useParkingState();
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = settings.theme === "dark" || (settings.theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [settings.theme]);
  return null;
}
