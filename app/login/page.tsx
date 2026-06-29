"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "../lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await authApi.login(email, password);
      const data = res.data as { requires_tenant_selection?: boolean } | undefined;
      if (data?.requires_tenant_selection) {
        setError(
          "Akun ini terhubung ke beberapa perusahaan. Gunakan akun yang terikat pada satu cabang untuk display."
        );
        setLoading(false);
        return;
      }
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal");
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-slate-200 md:grid-cols-2">
        {/* ── Panel brand: cuplikan layar antrian sungguhan ── */}
        <aside className="relative hidden flex-col justify-between bg-gradient-to-br from-indigo-600 to-sky-500 p-10 text-white md:flex">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          />

          <div className="relative flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 font-mono text-lg font-black ring-1 ring-white/30">
              A
            </span>
            <span className="text-sm font-semibold tracking-wide">Display Antrian</span>
          </div>

          {/* Tiket "sedang dilayani" — menyamai kartu loket di layar */}
          <div className="relative my-8">
            <div className="rounded-3xl bg-white p-5 text-slate-800 shadow-2xl shadow-indigo-900/30">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                  Loket 3
                </span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-600">
                  DILAYANI
                </span>
              </div>
              <div className="mt-2 text-center font-mono text-6xl font-black tabular-nums text-indigo-600">
                A-014
              </div>
              <div className="mt-1 text-center text-sm font-medium text-slate-400">
                Budi Santoso
              </div>
            </div>
          </div>

          <div className="relative">
            <p className="text-2xl font-bold leading-snug">
              Layar antrian cabang,
              <br />
              selalu update realtime.
            </p>
            <p className="mt-2 max-w-xs text-sm text-indigo-100/90">
              Masuk dengan akun cabang untuk menampilkan panggilan loket di layar.
            </p>
          </div>
        </aside>

        {/* ── Panel form ── */}
        <div className="p-8 sm:p-10">
          {/* Mark kecil untuk tampilan mobile (panel kiri disembunyikan) */}
          <div className="mb-8 flex items-center gap-2.5 md:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 font-mono text-lg font-black text-white">
              A
            </span>
            <span className="text-sm font-semibold tracking-wide text-slate-700">
              Display Antrian
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Masuk</h1>
          <p className="mt-1 text-sm text-slate-500">
            Tampilkan antrian realtime di layar cabang.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 placeholder-slate-400 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                placeholder="email@bengkel.com"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-16 text-slate-900 placeholder-slate-400 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute inset-y-0 right-0 px-4 text-sm font-medium text-slate-400 transition hover:text-indigo-600"
                >
                  {showPw ? "Sembunyi" : "Lihat"}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-600">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 py-3 font-semibold text-white shadow-sm transition hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Memproses…" : "Masuk"}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-slate-400">
            Akun terikat satu cabang · sesi tetap aktif di mode kiosk
          </p>
        </div>
      </div>
    </div>
  );
}
