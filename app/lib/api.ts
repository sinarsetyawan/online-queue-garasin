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

// ── Silent refresh ─────────────────────────────────────────────────────────
// Saat access token (HttpOnly cookie) kedaluwarsa, request akan 401. Kita coba
// refresh sekali via /auth/refresh (refresh token 7 hari), lalu ulang request.
// Pola disederhanakan dari ui-bengkel/src/lib/api.ts.
let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

function buildHeaders(method: string, hasBody: boolean): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (hasBody) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    const xsrf = getCookie("XSRF-TOKEN");
    if (xsrf) headers["X-XSRF-TOKEN"] = xsrf;
  }
  return headers;
}

async function refreshAccessToken(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: buildHeaders("POST", false),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function request<T = unknown>(
  method: string,
  endpoint: string,
  body?: unknown
): Promise<ApiResponse<T>> {
  const makeRequest = () =>
    fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      credentials: "include",
      headers: buildHeaders(method, body !== undefined),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

  let res = await makeRequest();

  // 401 → coba silent refresh sekali (dedupe), lalu retry request asli.
  if (res.status === 401 && endpoint !== "/auth/refresh") {
    let refreshed: boolean;
    if (isRefreshing && refreshPromise) {
      refreshed = await refreshPromise;
    } else {
      isRefreshing = true;
      refreshPromise = refreshAccessToken();
      refreshed = await refreshPromise;
      isRefreshing = false;
      refreshPromise = null;
    }
    if (refreshed) {
      res = await makeRequest();
    } else if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      // Refresh gagal → sesi benar-benar habis → kembali ke login.
      window.location.href = "/login";
    }
  }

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
  totpVerify: (code: string) => request("POST", "/auth/totp/verify", { code }),
  wsToken: () => request<{ token: string }>("GET", "/auth/ws-token"),
  me: () =>
    request<{
      namaCabang: string | null;
      namaPerusahaan: string | null;
      totpEnabled?: boolean;
      mfaVerified?: boolean;
    }>("GET", "/auth/me"),
  logout: () => request("POST", "/auth/logout"),
  refresh: () => request("POST", "/auth/refresh"),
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
