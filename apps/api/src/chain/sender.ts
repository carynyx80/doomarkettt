import type { Hex, TransactionReceipt } from "viem";
import type { Chainish } from "./clients.js";

/**
 * Serialises every transaction from the company wallet (one nonce stream shared by the
 * withdrawal and graduation workers). Explicit nonces; if a tx is not mined within
 * `timeoutMs`, it is re-sent with the same nonce and fees bumped 30% (up to maxBumps).
 */
export class TxSender {
  private chainLock: Promise<unknown> = Promise.resolve();
  constructor(
    private c: Chainish,
    private opts = { timeoutMs: 45_000, maxBumps: 4 },
  ) {}

  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chainLock.then(fn, fn);
    this.chainLock = run.catch(() => undefined);
    return run;
  }

  /** Sends tx and resolves when mined. onHash is called for every broadcast hash (persist it!). */
  send(req: { to?: `0x${string}`; data?: Hex; value?: bigint }, onHash?: (hash: Hex, nonce: number) => Promise<void>): Promise<TransactionReceipt> {
    return this.serial(async () => {
      const wallet = this.c.wallet;
      if (!wallet) throw new Error("company wallet signer not configured");
      const pc = this.c.publicClient;
      const nonce = await pc.getTransactionCount({ address: wallet.account.address, blockTag: "pending" });
      const gas = await pc.estimateGas({ account: wallet.account, to: req.to, data: req.data, value: req.value });
      const fees = await pc.estimateFeesPerGas().catch(() => null);
      let maxFeePerGas = fees?.maxFeePerGas ?? (await pc.getGasPrice()) * 2n;
      let maxPriorityFeePerGas = fees?.maxPriorityFeePerGas ?? maxFeePerGas / 10n;
      const hashes: Hex[] = [];

      for (let bump = 0; bump <= this.opts.maxBumps; bump++) {
        try {
          const hash = await wallet.sendTransaction({
            to: req.to ?? null,
            data: req.data,
            value: req.value,
            nonce,
            gas: (gas * 12n) / 10n,
            maxFeePerGas,
            maxPriorityFeePerGas,
          } as Parameters<typeof wallet.sendTransaction>[0]);
          hashes.push(hash);
          await onHash?.(hash, nonce);
        } catch (e) {
          // "nonce too low" means an earlier broadcast was mined; fall through to waiting.
          if (!/nonce too low|already known/i.test(String(e)) || hashes.length === 0) throw e;
        }
        const receipt = await this.waitAny(hashes, this.opts.timeoutMs);
        if (receipt) return receipt;
        maxFeePerGas = (maxFeePerGas * 13n) / 10n;
        maxPriorityFeePerGas = (maxPriorityFeePerGas * 13n) / 10n;
      }
      const final = await this.waitAny(hashes, this.opts.timeoutMs * 2);
      if (final) return final;
      throw new Error(`tx not mined after ${this.opts.maxBumps} gas bumps (nonce ${nonce})`);
    });
  }

  async waitAny(hashes: Hex[], timeoutMs: number): Promise<TransactionReceipt | null> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      for (const h of hashes) {
        const r = await this.c.publicClient.getTransactionReceipt({ hash: h }).catch(() => null);
        if (r) return r;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    return null;
  }

  receipt(hash: Hex) {
    return this.c.publicClient.getTransactionReceipt({ hash }).catch(() => null);
  }
}
