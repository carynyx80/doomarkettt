import { Redis } from "ioredis";

/** Withdrawal queue: Redis list in production, in-memory fallback for local/tests. */
export interface Queue {
  push(id: string): Promise<void>;
  pop(timeoutSec: number): Promise<string | null>;
  close(): Promise<void>;
}

export function createQueue(redisUrl?: string, name = "doomarket:withdrawals"): Queue {
  if (redisUrl) {
    const r = new Redis(redisUrl, { maxRetriesPerRequest: null });
    const blocking = r.duplicate();
    return {
      push: async (id) => void (await r.lpush(name, id)),
      pop: async (t) => {
        const res = await blocking.brpop(name, t);
        return res ? res[1] : null;
      },
      close: async () => {
        r.disconnect();
        blocking.disconnect();
      },
    };
  }
  const items: string[] = [];
  const waiters: ((v: string | null) => void)[] = [];
  return {
    push: async (id) => {
      const w = waiters.shift();
      if (w) w(id);
      else items.unshift(id);
    },
    pop: (t) =>
      new Promise((resolve) => {
        const v = items.pop();
        if (v !== undefined) return resolve(v);
        const timer = setTimeout(() => {
          const i = waiters.indexOf(done);
          if (i >= 0) waiters.splice(i, 1);
          resolve(null);
        }, t * 1000);
        const done = (x: string | null) => {
          clearTimeout(timer);
          resolve(x);
        };
        waiters.push(done);
      }),
    close: async () => {
      waiters.splice(0).forEach((w) => w(null));
    },
  };
}
