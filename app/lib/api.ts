// API client ringkas untuk display antrian.
// Pola disederhanakan dari ui-bengkel/src/lib/api.ts:
//  - same-origin via Next.js rewrite (/api/* -> backend Spring)
//  - auth pakai cookie HttpOnly (credentials: 'include')
//  - CSRF double-submit: kirim header X-XSRF-TOKEN dari cookie XSRF-TOKEN untuk non-GET

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "/api";

export interface ApiResponse<T = unknown> {
  status: boolean;
  message: string;
  data?: T;
  errors?: Record<string, string[]>;
}

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp("(^|;\\s*)" + name + "=([^;]*)"));
  return match ? decodeURIComponent(match[2]) : null;
}

async function request<T = unknown>(
  method: string,
  endpoint: string,
  body?: unknown
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    const xsrf = getCookie("XSRF-TOKEN");
    if (xsrf) headers["X-XSRF-TOKEN"] = xsrf;
  }

  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    credentials: "include",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let json: ApiResponse<T>;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    json = { status: res.ok, message: res.statusText } as ApiResponse<T>;
  }

  if (!res.ok) {
    throw new Error(json?.message || `Request gagal (${res.status})`);
  }
  return json;
}

export interface AntrianItem {
  id: number;
  nomorAntrian: string;
  statusAntrian: string;
  tanggalAntrian: string;
  namaPelanggan: string | null;
  noHpPelanggan: string | null;
  cabangId: number | null;
  namaCabang: string | null;
  loketId: number | null;
  nomorLoket: number | null;
  updatedAt?: string | null;
}

export const authApi = {
  login: (email: string, password: string) =>
    request("POST", "/auth/login", { email, password }),
  wsToken: () => request<{ token: string }>("GET", "/auth/ws-token"),
  me: () => request("GET", "/auth/me"),
  logout: () => request("POST", "/auth/logout"),
};

export const antrianApi = {
  getAll: (params: { startDate?: string; endDate?: string; perPage?: number }) => {
    const q = new URLSearchParams();
    q.append("page", "1");
    q.append("perPage", String(params.perPage ?? 200));
    if (params.startDate) q.append("startDate", params.startDate);
    if (params.endDate) q.append("endDate", params.endDate);
    return request<{ data: AntrianItem[] }>("GET", `/antrian?${q.toString()}`);
  },
};
