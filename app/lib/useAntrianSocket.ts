"use client";

import { useEffect, useState } from "react";
import { antrianApi, authApi, type AntrianItem } from "./api";
import { announceCalling } from "./announcer";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8082/ws/antrian";

export type ConnStatus = "connecting" | "live" | "reconnecting" | "offline";

interface WsEvent {
  type: "ANTRIAN_CREATED" | "ANTRIAN_UPDATED" | "ANTRIAN_CALLING" | "ANTRIAN_RECALL" | "ANTRIAN_DELETED";
  antrian: Partial<AntrianItem> & { id: number };
}

function todayISO(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function useAntrianSocket() {
  const [items, setItems] = useState<AntrianItem[]>([]);
  const [status, setStatus] = useState<ConnStatus>("connecting");
  const [cabangNama, setCabangNama] = useState<string | null>(null);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let stopped = false;

    const applyEvent = (evt: WsEvent) => {
      if (evt.type === "ANTRIAN_DELETED") {
        setItems((prev) => prev.filter((i) => i.id !== evt.antrian.id));
        return;
      }
      const incoming = evt.antrian as AntrianItem;
      if (incoming.namaCabang) setCabangNama(incoming.namaCabang);
      setItems((prev) => {
        const idx = prev.findIndex((i) => i.id === incoming.id);
        if (idx === -1) return [...prev, incoming];
        const next = [...prev];
        next[idx] = { ...next[idx], ...incoming };
        return next;
      });
      if (evt.type === "ANTRIAN_CALLING") {
        announceCalling(incoming.nomorAntrian, incoming.nomorLoket ?? null);
      } else if (evt.type === "ANTRIAN_RECALL") {
        announceCalling(incoming.nomorAntrian, incoming.nomorLoket ?? null, { recall: true });
      }
    };

    // Seed snapshot hari ini lewat REST (initial & saat reconnect).
    const seed = async () => {
      try {
        const today = todayISO();
        const res = await antrianApi.getAll({ startDate: today, endDate: today, perPage: 200 });
        const list = res.data?.data ?? [];
        if (stopped) return;
        setItems(Array.isArray(list) ? list : []);
        const firstCabang = list.find((i) => i.namaCabang)?.namaCabang ?? null;
        if (firstCabang) setCabangNama(firstCabang);
      } catch {
        /* biarkan WS event yang mengisi */
      }
    };

    const scheduleReconnect = () => {
      if (stopped) return;
      attempt += 1;
      const delay = Math.min(1000 * 2 ** attempt, 15000); // backoff max 15s
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        seed();
        connect();
      }, delay);
    };

    const connect = async () => {
      if (stopped) return;
      try {
        const res = await authApi.wsToken();
        const token = res.data?.token;
        if (stopped) return;
        if (!token) {
          setStatus("offline");
          scheduleReconnect();
          return;
        }
        ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
        ws.onopen = () => {
          attempt = 0;
          setStatus("live");
        };
        ws.onmessage = (e) => {
          try {
            applyEvent(JSON.parse(e.data) as WsEvent);
          } catch {
            /* abaikan payload non-JSON */
          }
        };
        ws.onclose = () => {
          ws = null;
          if (!stopped) {
            setStatus("reconnecting");
            scheduleReconnect();
          }
        };
        ws.onerror = () => ws?.close();
      } catch {
        if (!stopped) {
          setStatus("reconnecting");
          scheduleReconnect();
        }
      }
    };

    // Nama cabang diambil dari profil user (selalu ada), bukan dari item antrian
    // — agar judul tetap tampil walau belum ada antrian hari ini.
    authApi
      .me()
      .then((res) => {
        if (stopped) return;
        const nama = res.data?.namaCabang ?? res.data?.namaPerusahaan ?? null;
        if (nama) setCabangNama(nama);
      })
      .catch(() => {
        /* fallback: nama akan diisi dari item antrian bila ada */
      });

    // iOS Safari menyuspend WS lebih agresif saat tab di-background; begitu
    // tab kembali aktif, coba reconnect seketika alih-alih menunggu backoff.
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && (!ws || ws.readyState !== WebSocket.OPEN)) {
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        attempt = 0;
        seed();
        connect();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    seed();
    connect();

    return () => {
      stopped = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      document.removeEventListener("visibilitychange", handleVisibility);
      ws?.close();
    };
  }, []);

  return { items, status, cabangNama };
}
