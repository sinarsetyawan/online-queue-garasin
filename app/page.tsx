"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { authApi, type AntrianItem } from "./lib/api";
import { useAntrianSocket, type ConnStatus } from "./lib/useAntrianSocket";
import { enableAudio, isAudioEnabled, onAudioStateChange } from "./lib/announcer";

const SERVING = new Set(["CALLING", "ON_PROGRESS"]);

function cmpNomor(a: AntrianItem, b: AntrianItem) {
  return a.nomorAntrian.localeCompare(b.nomorAntrian, undefined, { numeric: true });
}

// ─── Auth guard ────────────────────────────────────────────────────────────
export default function Page() {
  const router = useRouter();
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((res) => {
        if (!active) return;
        // Sesi ada tapi gate 2FA belum lolos (mfa=false) → /auth/me memang exempt,
        // tapi /auth/ws-token & /antrian akan kena 403. Balikkan ke login agar
        // user menyelesaikan verifikasi TOTP dulu, bukan masuk ke socket yang gagal.
        if (res.data?.totpEnabled && !res.data?.mfaVerified) {
          setAuthed(false);
          router.replace("/login");
          return;
        }
        setAuthed(true);
      })
      .catch(() => {
        if (active) {
          setAuthed(false);
          router.replace("/login");
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  if (authed === null) {
    return (
      <div className="flex flex-1 items-center justify-center text-slate-500">
        Memuat…
      </div>
    );
  }
  if (!authed) return null;
  return <Display />;
}

// ─── Status koneksi badge ────────────────────────────────────────────────────
function ConnBadge({ status }: { status: ConnStatus }) {
  const map: Record<ConnStatus, { label: string; dot: string }> = {
    connecting: { label: "Menyambung", dot: "bg-amber-400" },
    live: { label: "Live", dot: "bg-emerald-500 animate-pulse" },
    reconnecting: { label: "Menyambung ulang", dot: "bg-amber-400 animate-pulse" },
    offline: { label: "Terputus", dot: "bg-red-500" },
  };
  const s = map[status];
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-medium text-slate-600 ring-1 ring-slate-200 shadow-sm">
      <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

// ─── Display ──────────────────────────────────────────────────────────────
function Display() {
  const router = useRouter();
  const { items, status, cabangNama } = useAntrianSocket();
  const [now, setNow] = useState(() => new Date());
  const [audioOn, setAudioOn] = useState(() => isAudioEnabled());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Munculkan lagi tombol "Aktifkan Suara" kalau iOS diam-diam mencabut izin
  // autoplay (mis. setelah tab lama di-background).
  useEffect(() => {
    return onAudioStateChange(setAudioOn);
  }, []);

  // Keep-alive: refresh access token tiap 20 menit (< umur 30 menit) agar layar
  // kiosk tetap login berhari-hari tanpa terlempar ke /login.
  useEffect(() => {
    const t = setInterval(() => {
      authApi.refresh().catch(() => {});
    }, 20 * 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const handleLogout = async () => {
    // Sesi mungkin sudah kedaluwarsa (kiosk dibiarkan berhari-hari) → logout
    // bisa 401. Abaikan error apa pun; yang penting kembali ke halaman login.
    try {
      await authApi.logout();
    } catch {
      /* abaikan — tetap arahkan ke login */
    } finally {
      router.replace("/login");
    }
  };

  // Loket yang dipakai hari ini (punya nomorLoket)
  const loketNumbers = useMemo(() => {
    const set = new Set<number>();
    for (const it of items) if (it.nomorLoket != null) set.add(it.nomorLoket);
    return Array.from(set).sort((a, b) => a - b);
  }, [items]);

  // Antrian yang sedang dilayani per loket (prioritas CALLING, lalu ON_PROGRESS)
  const servingByLoket = useMemo(() => {
    const map = new Map<number, AntrianItem>();
    for (const it of items) {
      if (it.nomorLoket == null || !SERVING.has(it.statusAntrian)) continue;
      const cur = map.get(it.nomorLoket);
      if (!cur) {
        map.set(it.nomorLoket, it);
      } else if (it.statusAntrian === "CALLING" && cur.statusAntrian !== "CALLING") {
        map.set(it.nomorLoket, it);
      }
    }
    return map;
  }, [items]);

  const waiting = useMemo(
    () => items.filter((i) => i.statusAntrian === "WAITING").sort(cmpNomor),
    [items]
  );

  const jam = now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const tanggal = now.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const handleEnableAudio = async () => {
    await enableAudio();
    setAudioOn(true);
  };

  return (
    <div className="flex min-h-screen flex-1 flex-col p-4 lg:p-6">
      {/* Header */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white/70 px-5 py-4 shadow-sm ring-1 ring-slate-200 backdrop-blur">
        <div>
          <h1 className="bg-gradient-to-r from-indigo-600 to-sky-500 bg-clip-text text-2xl font-black tracking-tight text-transparent lg:text-4xl">
            {cabangNama || "Antrian Bengkel"}
          </h1>
          <p className="mt-0.5 text-sm capitalize text-slate-500 lg:text-base">{tanggal}</p>
        </div>
        <div className="flex items-center gap-3">
          {!audioOn && (
            <button
              onClick={handleEnableAudio}
              className="rounded-full bg-gradient-to-r from-indigo-600 to-sky-500 px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90"
            >
              🔊 Aktifkan Suara
            </button>
          )}
          <ConnBadge status={status} />
          <div className="rounded-2xl bg-white px-4 py-2 font-mono text-2xl font-bold tabular-nums text-indigo-600 shadow-sm ring-1 ring-slate-200 lg:text-3xl">
            {jam}
          </div>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-medium text-red-500 ring-1 ring-slate-200 shadow-sm transition-colors hover:bg-red-50"
          >
            🚪 Keluar
          </button>
        </div>
      </header>

      <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Panel loket (2/3) */}
        <section className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-slate-400">
            Loket
          </h2>
          {loketNumbers.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-3xl border-2 border-dashed border-slate-200 bg-white/50 text-slate-400">
              Belum ada loket yang melayani
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {loketNumbers.map((no) => {
                const serving = servingByLoket.get(no);
                const calling = serving?.statusAntrian === "CALLING";
                const active = Boolean(serving);
                return (
                  <div
                    key={no}
                    className={`rounded-3xl p-5 shadow-lg transition-all ${
                      calling
                        ? "calling-pulse bg-gradient-to-br from-amber-400 to-orange-500 text-white"
                        : active
                          ? "bg-gradient-to-br from-indigo-500 to-sky-500 text-white"
                          : "bg-white text-slate-800 ring-1 ring-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-sm font-bold uppercase tracking-widest ${
                          active ? "text-white/80" : "text-slate-400"
                        }`}
                      >
                        Loket {no}
                      </span>
                      {active && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            calling ? "bg-white text-orange-600" : "bg-white/25 text-white"
                          }`}
                        >
                          {calling ? "MEMANGGIL" : "DILAYANI"}
                        </span>
                      )}
                    </div>
                    <div className="mt-3 text-center">
                      <div
                        className={`font-mono text-6xl font-black tabular-nums lg:text-7xl ${
                          active ? "text-white" : "text-slate-300"
                        }`}
                      >
                        {serving ? serving.nomorAntrian : "—"}
                      </div>
                      <div className={`mt-2 truncate text-base font-medium ${active ? "text-white/90" : "text-slate-400"}`}>
                        {serving?.namaPelanggan || " "}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Kolom menunggu (1/3) */}
        <section className="flex flex-col">
          <h2 className="mb-3 flex items-center justify-between text-sm font-bold uppercase tracking-widest text-slate-400">
            <span>Menunggu</span>
            <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-indigo-600">
              {waiting.length}
            </span>
          </h2>
          <div className="flex-1 overflow-y-auto rounded-3xl bg-white/70 p-4 shadow-sm ring-1 ring-slate-200 backdrop-blur">
            {waiting.length === 0 ? (
              <p className="py-10 text-center text-slate-400">Tidak ada antrian menunggu</p>
            ) : (
              <ul className="space-y-2.5">
                {waiting.map((it, idx) => (
                  <li
                    key={it.id}
                    className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-100"
                  >
                    <span className="flex h-12 w-14 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 font-mono text-xl font-black tabular-nums text-white">
                      {it.nomorAntrian}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-base font-semibold text-slate-800">
                      {it.namaPelanggan || "-"}
                    </span>
                    <span className="flex-shrink-0 text-xs font-medium text-slate-400">
                      #{idx + 1}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
