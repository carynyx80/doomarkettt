import type { PrismaClient } from "@prisma/client";
import type { Logger } from "pino";
import type { Env } from "./env.js";
import type { Hub } from "./hub.js";
import type { Queue } from "./queue.js";
import type { PriceFeed } from "./price.js";
import type { Chainish } from "./chain/clients.js";
import type { TxSender } from "./chain/sender.js";

export interface Ctx {
  env: Env;
  db: PrismaClient;
  hub: Hub;
  queue: Queue;
  price: PriceFeed;
  log: Logger;
  chain?: Chainish;
  sender?: TxSender;
  /** wake the graduation worker */
  kickGraduation?: (tokenId: string) => void;
}

export class HttpError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code = "ERROR",
  ) {
    super(message);
  }
}
