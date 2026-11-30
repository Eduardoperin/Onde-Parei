import { useCallback, useEffect, useState } from "react";

type IOSOrientationEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };
type OrientationCtor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

/** Screen orientation angle so the heading stays correct in landscape. */
function screenAngle() {
  return typeof screen !== "undefined" && screen.orientation ? screen.orientation.angle : 0;
}

/**
 * Real device compass heading (degrees clockwise from north) via DeviceOrientation.
 * iOS needs `requestPermission()` from a tap; Android uses `deviceorientationabsolute`.
 */
export function useDeviceHeading() {
  const [heading, setHeading] = useState<number | null>(null);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [granted, setGranted] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    if (!("DeviceOrientationEvent" in window)) {
      setSupported(false);
      return;
    }
    const Ctor = window.DeviceOrientationEvent as OrientationCtor;
    if (typeof Ctor.requestPermission === "function" && !granted) {
      setNeedsPermission(true);
      return;
    }

    const handle = (e: Event) => {
      const ev = e as IOSOrientationEvent;
      let h: number | null = null;
      if (typeof ev.webkitCompassHeading === "number") h = ev.webkitCompassHeading;
      else if (ev.alpha !== null && (ev.absolute || e.type === "deviceorientationabsolute"))
        h = 360 - ev.alpha;
      if (h !== null) setHeading((((h + screenAngle()) % 360) + 360) % 360);
    };
    window.addEventListener("deviceorientationabsolute", handle);
    window.addEventListener("deviceorientation", handle);
    return () => {
      window.removeEventListener("deviceorientationabsolute", handle);
      window.removeEventListener("deviceorientation", handle);
    };
  }, [granted]);

  const requestPermission = useCallback(async () => {
    const Ctor = window.DeviceOrientationEvent as OrientationCtor;
    if (typeof Ctor.requestPermission !== "function") return true;
    try {
      const ok = (await Ctor.requestPermission()) === "granted";
      setGranted(ok);
      setNeedsPermission(!ok);
      return ok;
    } catch {
      return false;
    }
  }, []);

  return { heading, needsPermission, requestPermission, supported };
}
