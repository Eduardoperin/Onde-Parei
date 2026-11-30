import { useCallback, useEffect, useState } from "react";
import {
  appendTrailPoint,
  geoErrorKind,
  isBetterFix,
  positionToFix,
  TARGET_CAPTURE_ACCURACY_M,
  type Fix,
  type GeoErrorKind,
} from "@/lib/tracking";

const WATCH_OPTIONS: PositionOptions = { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 };

/**
 * Continuous real GPS tracking (watchPosition, high accuracy).
 * Keeps the latest fix and the walked trail; `retry` restarts the watch after an error.
 */
export function useLiveTracking(enabled = true) {
  const [fix, setFix] = useState<Fix | null>(null);
  const [trail, setTrail] = useState<Fix[]>([]);
  const [error, setError] = useState<GeoErrorKind | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    if (!("geolocation" in navigator)) {
      setError("unsupported");
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const f = positionToFix(p);
        setError(null);
        setFix(f);
        setTrail((t) => appendTrailPoint(t, f));
      },
      (err) => setError(geoErrorKind(err)),
      WATCH_OPTIONS,
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled, attempt]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((a) => a + 1);
  }, []);
  const resetTrail = useCallback(() => setTrail((t) => t.slice(-1)), []);

  return { fix, trail, error, retry, resetTrail };
}

export type CaptureStatus = "searching" | "done" | "error";

/**
 * Captures the most precise fix available for saving a spot: watches the GPS for up to
 * `maxWaitMs`, keeps the best reading and stops early once accuracy ≤ 10 m.
 */
export function useBestFixCapture(maxWaitMs = 20000) {
  const [best, setBest] = useState<Fix | null>(null);
  const [status, setStatus] = useState<CaptureStatus>("searching");
  const [error, setError] = useState<GeoErrorKind | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setStatus("error");
      setError("unsupported");
      return;
    }
    setStatus("searching");
    setError(null);
    setBest(null);
    setElapsed(0);
    let current: Fix | null = null;
    const started = Date.now();

    const stop = () => {
      navigator.geolocation.clearWatch(id);
      window.clearInterval(tick);
    };
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const f = positionToFix(p);
        if (isBetterFix(current, f)) {
          current = f;
          setBest(f);
        }
        if ((f.accuracy ?? Infinity) <= TARGET_CAPTURE_ACCURACY_M) {
          setStatus("done");
          stop();
        }
      },
      (err) => {
        // Keep waiting on timeouts while we still have time; anything else is final.
        const kind = geoErrorKind(err);
        if (kind === "timeout" && Date.now() - started < maxWaitMs) return;
        setError(kind);
        if (!current) setStatus("error");
        else setStatus("done");
        stop();
      },
      WATCH_OPTIONS,
    );
    const tick = window.setInterval(() => {
      const ms = Date.now() - started;
      setElapsed(ms);
      if (ms >= maxWaitMs) {
        stop();
        setStatus(current ? "done" : "error");
        if (!current) setError("timeout");
      }
    }, 250);
    return stop;
  }, [attempt, maxWaitMs]);

  const restart = useCallback(() => setAttempt((a) => a + 1), []);
  /** Accept the best reading so far without waiting for the target accuracy. */
  const acceptNow = useCallback(() => setStatus((s) => (s === "searching" ? "done" : s)), []);

  return { best, status, error, elapsed, restart, acceptNow };
}
