import type { WebSocket } from "ws";

/**
 * WebSocket fan-out. Channels:
 *  - prices          public token ticks (price/mcap/progress/holderCount only)
 *  - feed            public anonymous trades (token, side, time)
 *  - account:{addr}  private, only for the authenticated owner
 */
export class Hub {
  private channels = new Map<string, Set<WebSocket>>();
  /** test hook: every message published (for privacy tests) */
  public tap?: (channel: string, data: string) => void;

  subscribe(channel: string, ws: WebSocket) {
    let set = this.channels.get(channel);
    if (!set) this.channels.set(channel, (set = new Set()));
    set.add(ws);
    ws.once("close", () => set!.delete(ws));
  }

  publish(channel: string, payload: unknown) {
    const data = JSON.stringify({ channel, data: payload });
    this.tap?.(channel, data);
    const set = this.channels.get(channel);
    if (!set) return;
    for (const ws of set) if (ws.readyState === 1) ws.send(data);
  }

  account(address: string, payload: unknown) {
    this.publish(`account:${address.toLowerCase()}`, payload);
  }
}
