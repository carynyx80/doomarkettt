"use client";

import { useEffect, useRef } from "react";
import { api } from "./api";

export type Channel = "prices" | "feed" | "account";
type Listener = (data: unknown) => void;

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:4000/ws";

/**
 * One shared, reconnecting socket for public channels, plus a separate
 * authenticated socket for the private "account" channel (needs a short-lived
 * ?token= from /auth/ws-token, fetched fresh on every (re)connect).
 */
class SharedSocket {
  private ws: WebSocket | null = null;
  private listeners = new Map<Channel, Set<Listener>>();
  private retry = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private closing = false;

  constructor(private readonly authed: boolean) {}

  subscribe(channel: Channel, fn: Listener): () => void {
    let set = this.listeners.get(channel);
    const isNew = !set;
    if (!set) this.listeners.set(channel, (set = new Set()));
    set.add(fn);
    if (!this.ws) void this.connect();
    else if (isNew && this.ws.readyState === WebSocket.OPEN) this.send(channel);
    return () => {
      set!.delete(fn);
      if (set!.size === 0) this.listeners.delete(channel);
      if (this.listeners.size === 0) this.shutdown();
    };
  }

  private send(channel: Channel) {
    try {
      this.ws?.send(JSON.stringify({ op: "sub", channel }));
    } catch {
      /* ignore */
    }
  }

  private async connect() {
    if (typeof window === "undefined") return;
    this.closing = false;
    let url = WS_URL;
    if (this.authed) {
      try {
        const { token } = await api<{ token: string }>("/auth/ws-token");
        url += (url.includes("?") ? "&" : "?") + "token=" + encodeURIComponent(token);
      } catch {
        this.schedule();
        return;
      }
    }
    if (this.listeners.size === 0) return;
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.schedule();
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      for (const ch of this.listeners.keys()) this.send(ch);
    };
    ws.onmessage = (ev) => {
      let msg: { channel?: string; data?: unknown };
      try {
        msg = JSON.parse(typeof ev.data === "string" ? ev.data : "");
      } catch {
        return;
      }
      if (!msg?.channel || msg.data === undefined) return;
      const ch: Channel | null = msg.channel === "prices" ? "prices" : msg.channel === "feed" ? "feed" : msg.channel.startsWith("account") ? "account" : null;
      if (!ch) return;
      this.listeners.get(ch)?.forEach((fn) => {
        try {
          fn(msg.data);
        } catch (e) {
          console.error(e);
        }
      });
    };
    ws.onclose = () => {
      if (this.ws === ws) this.ws = null;
      if (!this.closing && this.listeners.size > 0) this.schedule();
    };
    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    };
  }

  private schedule() {
    if (this.timer) return;
    const delay = Math.min(30_000, 1000 * 2 ** this.retry) + Math.random() * 500;
    this.retry = Math.min(this.retry + 1, 6);
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.listeners.size > 0 && !this.ws) void this.connect();
    }, delay);
  }

  private shutdown() {
    this.closing = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.ws?.close();
    this.ws = null;
  }
}

let publicSocket: SharedSocket | null = null;
let accountSocket: SharedSocket | null = null;
const socketFor = (channel: Channel) =>
  channel === "account" ? (accountSocket ??= new SharedSocket(true)) : (publicSocket ??= new SharedSocket(false));

/** Subscribe to a websocket channel for the lifetime of the component. */
export function useChannel<T>(channel: Channel, onMessage: (data: T) => void, enabled = true): void {
  const ref = useRef(onMessage);
  ref.current = onMessage;
  useEffect(() => {
    if (!enabled) return;
    return socketFor(channel).subscribe(channel, (d) => ref.current(d as T));
  }, [channel, enabled]);
}
