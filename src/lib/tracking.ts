import { distanceMeters, type Coords } from "./geo";

/** A GPS reading with its timestamp and (optional) course/speed reported by the device. */
export interface Fix extends Coords {
  t: number;
  /** Direction of movement in degrees from north (only while moving). */
  course?: number | null;
  /** Speed in m/s. */
  speed?: number | null;
}

/** Readings worse than this are too noisy to draw on the trail. */
export const MAX_TRAIL_ACCURACY_M = 50;
/** Ignore jitter smaller than this when recording the trail. */
export const MIN_TRAIL_STEP_M = 3;
export const MAX_TRAIL_POINTS = 600;

/** Accuracy at which a capture for a new spot is considered good enough to stop early. */
export const TARGET_CAPTURE_ACCURACY_M = 10;
/** Within this distance we consider the driver has reached the car. */
export const ARRIVED_METERS = 8;

export function positionToFix(p: GeolocationPosition): Fix {
  return {
    lat: p.coords.latitude,
    lng: p.coords.longitude,
    accuracy: p.coords.accuracy,
    t: p.timestamp,
    course: p.coords.heading,
    speed: p.coords.speed,
  };
}

/** Appends a fix to the walking trail, skipping inaccurate readings and GPS jitter. */
export function appendTrailPoint(trail: Fix[], fix: Fix): Fix[] {
  if (fix.accuracy !== undefined && fix.accuracy > MAX_TRAIL_ACCURACY_M) return trail;
  const last = trail[trail.length - 1];
  if (last && distanceMeters(last, fix) < MIN_TRAIL_STEP_M) return trail;
  const next = [...trail, fix];
  return next.length > MAX_TRAIL_POINTS ? next.slice(-MAX_TRAIL_POINTS) : next;
}

/** Total walked distance along the trail, in meters. */
export function trailLength(trail: Fix[]): number {
  let total = 0;
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    if (a && b) total += distanceMeters(a, b);
  }
  return total;
}

/** True when `candidate` is a more precise reading than `current`. */
export function isBetterFix(current: Fix | null, candidate: Fix): boolean {
  if (!current) return true;
  return (candidate.accuracy ?? Infinity) < (current.accuracy ?? Infinity);
}

/** Local flat projection in meters (x = east, y = north) relative to `origin`. */
export function toLocalMeters(origin: Coords, p: Coords): { x: number; y: number } {
  const R = 6_371_000;
  const x = (((p.lng - origin.lng) * Math.PI) / 180) * R * Math.cos((origin.lat * Math.PI) / 180);
  const y = (((p.lat - origin.lat) * Math.PI) / 180) * R;
  return { x, y };
}

export type GeoErrorKind = "denied" | "unavailable" | "timeout" | "unsupported";

export function geoErrorKind(err: GeolocationPositionError): GeoErrorKind {
  if (err.code === err.PERMISSION_DENIED) return "denied";
  if (err.code === err.TIMEOUT) return "timeout";
  return "unavailable";
}

export const GEO_ERROR_TEXT: Record<GeoErrorKind, { title: string; hint: string }> = {
  denied: {
    title: "Localização bloqueada",
    hint: "Permita o acesso à localização nas configurações do navegador para este site e tente de novo.",
  },
  unavailable: {
    title: "Sem sinal de GPS",
    hint: "Ative a localização do aparelho. Em subsolos o sinal é fraco — vá para perto de uma rampa ou saída.",
  },
  timeout: {
    title: "GPS demorando para responder",
    hint: "Continue parado alguns segundos, de preferência longe de paredes e lajes.",
  },
  unsupported: {
    title: "GPS indisponível",
    hint: "Este navegador não oferece localização. Abra o app no navegador do celular.",
  },
};
