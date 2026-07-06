"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { authApi } from "../lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Tahap login: kredensial dulu, lalu gate 2FA (TOTP) bila akun mengaktifkannya.
  const [stage, setStage] = useState<"credentials" | "otp">("credentials");
  const [otp, setOtp] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await authApi.login(email, password);
      const data = res.data as
        | {
            requires_tenant_selection?: boolean;
            totpEnabled?: boolean;
            mfaVerified?: boolean;
          }
        | undefined;
      if (data?.requires_tenant_selection) {
        setError(
          "Akun ini terhubung ke beberapa perusahaan. Gunakan akun yang terikat pada satu cabang untuk display."
        );
        setLoading(false);
        return;
      }
      // Akun ber-2FA: cookie sesi sudah terset tapi mfa=false → butuh verifikasi
      // kode Google Authenticator sebelum boleh masuk (jika tidak, semua request
      // berikutnya kena 403 MFA_REQUIRED dan socket tak pernah connect).
      if (data?.totpEnabled && !data?.mfaVerified) {
        setStage("otp");
        setLoading(false);
        return;
      }
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal");
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await authApi.totpVerify(otp.trim());
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verifikasi 2FA gagal");
      setLoading(false);
    }
  };

  const handleBackToCredentials = () => {
    setStage("credentials");
    setOtp("");
    setError("");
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
            <span className="text-sm font-semibold tracking-wide">Display Antrian</span>
          </div>

          <div className="relative my-8 flex justify-center">
            <div className="rounded-3xl bg-white p-6 shadow-2xl shadow-indigo-900/30">
              <Image
                src="/logo.png"
                alt="Garasin"
                width={120}
                height={120}
                className="object-contain"
              />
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
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600">
              <Image src="/logo.png" alt="Garasin" width={36} height={36} className="object-contain" />
            </span>
            <span className="text-sm font-semibold tracking-wide text-slate-700">
              Display Antrian
            </span>
          </div>

          {stage === "credentials" ? (
            <>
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
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Verifikasi 2FA
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Masukkan kode 6 digit dari aplikasi Google Authenticator.
              </p>

              <form onSubmit={handleVerifyOtp} className="mt-8 space-y-5">
                <div>
                  <label
                    htmlFor="otp"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Kode Google Authenticator
                  </label>
                  <input
                    id="otp"
                    type="text"
                    required
                    autoFocus
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center font-mono text-2xl tracking-[0.4em] tabular-nums text-slate-900 placeholder-slate-300 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                    placeholder="000000"
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-600">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || otp.length < 6}
                  className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 py-3 font-semibold text-white shadow-sm transition hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? "Memverifikasi…" : "Verifikasi"}
                </button>

                <button
                  type="button"
                  onClick={handleBackToCredentials}
                  className="w-full text-center text-sm font-medium text-slate-400 transition hover:text-indigo-600"
                >
                  ← Kembali
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
