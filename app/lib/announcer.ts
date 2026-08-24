// Pengumuman suara antrian dengan merangkai klip mp3 di /public/sounds.
// Contoh: "mohon perhatian nomor antrian" -> eja "012" -> "silahkan menuju ke loket" -> eja "3".
// Browser butuh gesture user sebelum bisa autoplay; panggil enableAudio() sekali dari tombol.

const BASE = "/sounds";

const CLIP = {
  intro: "intro.mp3",
  perhatian: "mohon perhatian nomor antrian.mp3",
  menujuLoket: "silahkan menuju ke loket.mp3",
  ulang: "pemanggilan ulang.mp3",
} as const;

let enabled = false;
const cache = new Map<string, HTMLAudioElement>();

// Batas waktu satu klip sebelum dianggap macet (umum terjadi di iOS Safari saat
// interupsi sesi audio OS / tab di-background) — mencegah chain macet permanen.
const CLIP_TIMEOUT_MS = 8000;

type Listener = (enabled: boolean) => void;
const listeners = new Set<Listener>();

function setEnabled(v: boolean) {
  if (enabled === v) return;
  enabled = v;
  listeners.forEach((l) => l(v));
}

// Dipakai UI untuk tahu kapan status enabled berubah (mis. iOS mencabut izin
// autoplay setelah tab lama di-background) agar tombol "Aktifkan Suara" bisa
// dimunculkan lagi otomatis.
export function onAudioStateChange(cb: Listener): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getAudio(file: string): HTMLAudioElement {
  let a = cache.get(file);
  if (!a) {
    a = new Audio(`${BASE}/${encodeURIComponent(file)}`);
    a.preload = "auto";
    cache.set(file, a);
  }
  return a;
}

function playOne(file: string): Promise<void> {
  return new Promise((resolve) => {
    const a = getAudio(file);
    a.currentTime = 0;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      a.removeEventListener("ended", finish);
      a.removeEventListener("error", finish);
      resolve();
    };
    const timer = setTimeout(finish, CLIP_TIMEOUT_MS);
    a.addEventListener("ended", finish);
    a.addEventListener("error", finish);
    a.play().catch((err) => {
      // iOS mencabut izin autoplay / interupsi sesi audio OS — perlu gesture
      // user baru lagi, jadi arm-kan ulang tombol "Aktifkan Suara".
      if (err?.name === "NotAllowedError" || err?.name === "AbortError") setEnabled(false);
      finish();
    });
  });
}

// Map karakter ke nama file klip (digit 0-9 dan huruf A).
function charToFile(ch: string): string | null {
  if (/[0-9]/.test(ch)) return `${ch}.mp3`;
  if (ch.toUpperCase() === "A") return "A.mp3";
  return null;
}

function spell(text: string): string[] {
  return text
    .split("")
    .map(charToFile)
    .filter((f): f is string => f !== null);
}

// Antrian agar pengumuman tidak tumpang tindih.
let chain: Promise<void> = Promise.resolve();

export function isAudioEnabled(): boolean {
  return enabled;
}

export async function enableAudio(): Promise<void> {
  // Putar intro singkat sebagai "unlock" dalam konteks gesture user.
  try {
    await playOne(CLIP.intro);
  } catch {
    /* ignore */
  }
  setEnabled(true);
}

export function announceCalling(
  nomorAntrian: string,
  nomorLoket: number | null,
  opts?: { recall?: boolean }
): void {
  if (!enabled) return;
  const sequence: string[] = [
    CLIP.intro,
    ...(opts?.recall ? [CLIP.ulang] : []),
    CLIP.perhatian,
    ...spell(nomorAntrian),
    CLIP.menujuLoket,
    ...(nomorLoket != null ? spell(String(nomorLoket)) : []),
  ];
  chain = chain.then(async () => {
    for (const file of sequence) {
      await playOne(file);
    }
  });
}
