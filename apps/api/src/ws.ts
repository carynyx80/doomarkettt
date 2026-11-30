import type { FastifyInstance } from "fastify";
import type { Ctx } from "./ctx.js";

/**
 * GET /ws  — client sends {"op":"sub","channel":"prices"|"feed"|"account"}.
 * The private "account" channel requires ?token= from /auth/ws-token and only ever
 * subscribes the socket to its OWN address's channel.
 */
export function wsRoutes(app: FastifyInstance, ctx: Ctx) {
  app.get("/ws", { websocket: true }, (socket, req) => {
    let addr: string | null = null;
    const token = (req.query as { token?: string })?.token;
    if (token) {
      try {
        const p = app.jwt.verify<{ addr: string; typ?: string }>(token);
        if (p.typ === "ws") addr = p.addr.toLowerCase();
      } catch {
        /* anonymous */
      }
    }
    socket.on("message", (raw: Buffer) => {
      let msg: { op?: string; channel?: string };
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (msg.op !== "sub") return;
      if (msg.channel === "prices" || msg.channel === "feed") ctx.hub.subscribe(msg.channel, socket);
      else if (msg.channel === "account" || msg.channel?.startsWith("account:")) {
        if (!addr || (msg.channel !== "account" && msg.channel !== `account:${addr}`)) {
          socket.send(JSON.stringify({ error: "unauthorized" }));
          return;
        }
        ctx.hub.subscribe(`account:${addr}`, socket);
      }
      socket.send(JSON.stringify({ ok: true, channel: msg.channel === "account" ? `account:${addr}` : msg.channel }));
    });
    const ping = setInterval(() => socket.readyState === 1 && socket.ping(), 25_000);
    socket.on("close", () => clearInterval(ping));
  });
}
