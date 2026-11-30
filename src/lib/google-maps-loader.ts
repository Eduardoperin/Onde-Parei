/** Loads the Google Maps JavaScript API once (async + callback, as Google requires). */
let loading: Promise<typeof google.maps> | null = null;
let authFailed = false;
const authListeners = new Set<() => void>();

/** Google calls window.gm_authFailure when the key is rejected (e.g. unauthorized domain). */
export function onMapsAuthFailure(listener: () => void) {
  if (authFailed) listener();
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

declare global {
  interface Window {
    __ondePareiMapsReady?: () => void;
    gm_authFailure?: () => void;
  }
}

export function loadGoogleMaps(): Promise<typeof google.maps> {
  if (typeof window === "undefined") return Promise.reject(new Error("Somente no navegador"));
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  if (loading) return loading;

  const key = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"] as
    string | undefined;
  const channel = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID"] as
    string | undefined;
  if (!key) return Promise.reject(new Error("Mapa não configurado"));

  window.gm_authFailure = () => {
    authFailed = true;
    authListeners.forEach((l) => l());
  };

  loading = new Promise((resolve, reject) => {
    window.__ondePareiMapsReady = () => resolve(window.google.maps);
    const params = new URLSearchParams({
      key,
      loading: "async",
      callback: "__ondePareiMapsReady",
      language: "pt-BR",
      region: "BR",
      ...(channel ? { channel } : {}),
    });
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.async = true;
    script.onerror = () => {
      loading = null;
      reject(new Error("Não foi possível carregar o mapa"));
    };
    document.head.appendChild(script);
  });
  return loading;
}
