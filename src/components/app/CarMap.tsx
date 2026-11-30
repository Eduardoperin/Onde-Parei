import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { Crosshair, Loader2, MapPinOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Coords } from "@/lib/geo";
import { loadGoogleMaps, onMapsAuthFailure } from "@/lib/google-maps-loader";
import type { Fix } from "@/lib/tracking";

/* Google Maps takes plain color strings (not CSS variables); these mirror the app palette. */
const CAR_COLOR = "#facc15";
const CAR_STROKE = "#1c212b";
const USER_COLOR = "#3b82f6";
const TRAIL_COLOR = "#3b82f6";

const CAR_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="54" viewBox="0 0 44 54"><path d="M22 53s20-18.5 20-31A20 20 0 1 0 2 22c0 12.5 20 31 20 31z" fill="${CAR_COLOR}" stroke="${CAR_STROKE}" stroke-width="3"/><text x="22" y="29" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="20" fill="${CAR_STROKE}">P</text></svg>`;

/**
 * Street map with the parked car, the user's live position (with accuracy circle)
 * and the walked trail. Uses the classic Marker API (no map ID configured).
 */
type MapProps = { car: Coords; fix: Fix | null; trail: Fix[] };

/** The map must never take the guidance screen down with it. */
export function CarMap(props: MapProps) {
  return (
    <MapBoundary>
      <CarMapInner {...props} />
    </MapBoundary>
  );
}

class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? <MapFallback /> : this.props.children;
  }
}

function MapFallback() {
  return (
    <div className="flex h-72 flex-col items-center justify-center gap-2 rounded-3xl border border-border bg-surface p-6 text-center text-sm text-muted-foreground">
      <MapPinOff className="size-8" />
      Não foi possível carregar o mapa aqui. A bússola e a distância continuam funcionando.
    </div>
  );
}

function CarMapInner({ car, fix, trail }: MapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const userMarker = useRef<google.maps.Marker | null>(null);
  const accuracy = useRef<google.maps.Circle | null>(null);
  const path = useRef<google.maps.Polyline | null>(null);
  const fitted = useRef(false);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => onMapsAuthFailure(() => setState("error")), []);

  // Create the map + car marker once.
  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !el.current) return;
        const m = new maps.Map(el.current, {
          center: car,
          zoom: 19,
          clickableIcons: false,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "greedy",
          styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }],
        });
        new maps.Marker({
          map: m,
          position: car,
          title: "Seu carro",
          zIndex: 10,
          icon: {
            url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(CAR_ICON_SVG)}`,
            scaledSize: new maps.Size(36, 44),
            anchor: new maps.Point(18, 44),
          },
        });
        map.current = m;
        setState((s) => (s === "error" ? s : "ready"));
      })
      .catch(() => !cancelled && setState("error"));
    return () => {
      cancelled = true;
    };
  }, [car]);

  // Update user position, accuracy circle and trail.
  useEffect(() => {
    const m = map.current;
    if (state !== "ready" || !m || !fix) return;
    const maps = window.google.maps;
    const pos = { lat: fix.lat, lng: fix.lng };
    try {
      if (!userMarker.current) {
        userMarker.current = new maps.Marker({
          map: m,
          title: "Você",
          zIndex: 20,
          icon: {
            path: maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: USER_COLOR,
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 3,
          },
        });
        accuracy.current = new maps.Circle({
          map: m,
          strokeOpacity: 0,
          fillColor: USER_COLOR,
          fillOpacity: 0.15,
          clickable: false,
        });
        path.current = new maps.Polyline({
          map: m,
          strokeColor: TRAIL_COLOR,
          strokeOpacity: 0.85,
          strokeWeight: 5,
          clickable: false,
        });
      }
      userMarker.current.setPosition(pos);
      accuracy.current?.setCenter(pos);
      accuracy.current?.setRadius(fix.accuracy ?? 0);
      path.current?.setPath(trail.map((p) => ({ lat: p.lat, lng: p.lng })));

      if (!fitted.current) {
        fitted.current = true;
        fitBoth(m, car, pos);
      }
    } catch {
      setState("error");
    }
  }, [state, fix, trail, car]);

  const recenter = () => {
    if (map.current) {
      if (fix) fitBoth(map.current, car, fix);
      else map.current.panTo(car);
    }
  };

  if (state === "error") return <MapFallback />;

  return (
    <div className="relative h-72 overflow-hidden rounded-3xl border border-border bg-surface shadow-card">
      <div ref={el} className="absolute inset-0" />
      {state === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin" /> Carregando mapa…
        </div>
      )}
      {state === "ready" && (
        <Button
          variant="secondary"
          size="iconLg"
          className="absolute bottom-3 left-3 rounded-full shadow-card"
          onClick={recenter}
          aria-label="Centralizar em você e no carro"
        >
          <Crosshair />
        </Button>
      )}
    </div>
  );
}

function fitBoth(m: google.maps.Map, a: Coords, b: Coords) {
  const bounds = new window.google.maps.LatLngBounds();
  bounds.extend(a);
  bounds.extend(b);
  m.fitBounds(bounds, 56);
  const listener = window.google.maps.event.addListenerOnce(m, "idle", () => {
    if ((m.getZoom() ?? 0) > 20) m.setZoom(20);
  });
  void listener;
}
