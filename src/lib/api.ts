const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:3001";
const API_KEY = (import.meta.env.VITE_API_KEY as string | undefined) || "onde-parei-chave-123";

export interface ApiSpot {
  id: number;
  lat: number;
  lng: number;
  accuracy: number | null;
  level: string;
  sector: string;
  notes: string;
  photo: string | null;
  status: "active" | "completed";
  created_at: string;
}

export interface SpotsResponse {
  active: ApiSpot | null;
  history: ApiSpot[];
  all: ApiSpot[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "x-api-key": API_KEY,
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Erro HTTP ${res.status}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export function fetchSpots() {
  return request<SpotsResponse>("/api/spots");
}

export function createSpot(payload: {
  lat: number;
  lng: number;
  accuracy?: number;
  level?: string;
  sector?: string;
  notes?: string;
  photo?: string | null;
}) {
  return request<ApiSpot>("/api/spots", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function completeSpot(id: number) {
  return request<ApiSpot>(`/api/spots/${id}/complete`, {
    method: "PATCH",
  });
}

export function deleteSpot(id: number) {
  return request<void>(`/api/spots/${id}`, {
    method: "DELETE",
  });
}