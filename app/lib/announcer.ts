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
    const done = () => {
      a.removeEventListener("ended", done);
      a.removeEventListener("error", done);
      resolve();
    };
    a.addEventListener("ended", done);
    a.addEventListener("error", done);
    a.play().catch(() => done());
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
  enabled = true;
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
