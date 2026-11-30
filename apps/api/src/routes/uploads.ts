import type { FastifyInstance } from "fastify";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { HttpError, type Ctx } from "../ctx.js";
import { requireUser } from "../auth.js";

const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const LOCAL_DIR = join(process.cwd(), ".uploads");

/** Image upload to S3-compatible storage (R2/S3/MinIO); local disk fallback for dev. */
export function uploadRoutes(app: FastifyInstance, ctx: Ctx) {
  const e = ctx.env;
  const s3 =
    e.STORAGE_ENDPOINT && e.STORAGE_BUCKET && e.STORAGE_KEY && e.STORAGE_SECRET
      ? new S3Client({ endpoint: e.STORAGE_ENDPOINT, region: e.STORAGE_REGION, credentials: { accessKeyId: e.STORAGE_KEY, secretAccessKey: e.STORAGE_SECRET }, forcePathStyle: true })
      : null;

  app.post("/uploads", { preHandler: requireUser(ctx), config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req) => {
    const file = await req.file({ limits: { fileSize: 2 * 1024 * 1024, files: 1 } });
    if (!file) throw new HttpError(400, "no file");
    const ext = TYPES[file.mimetype];
    if (!ext) throw new HttpError(400, "png, jpg, webp or gif only");
    const buf = await file.toBuffer();
    if (file.file.truncated) throw new HttpError(413, "max 2MB");
    const key = `tokens/${randomUUID()}.${ext}`;
    if (s3) {
      await s3.send(new PutObjectCommand({ Bucket: e.STORAGE_BUCKET, Key: key, Body: buf, ContentType: file.mimetype, CacheControl: "public, max-age=31536000, immutable" }));
      const base = e.STORAGE_PUBLIC_URL ?? `${e.STORAGE_ENDPOINT}/${e.STORAGE_BUCKET}`;
      return { url: `${base.replace(/\/$/, "")}/${key}` };
    }
    await mkdir(join(LOCAL_DIR, "tokens"), { recursive: true });
    await writeFile(join(LOCAL_DIR, key), buf);
    return { url: `${e.PUBLIC_API_URL.replace(/\/$/, "")}/uploads/${key}` };
  });

  app.get("/uploads/tokens/:file", async (req, reply) => {
    const { file } = z.object({ file: z.string().regex(/^[a-f0-9-]{36}\.(png|jpg|webp|gif)$/) }).parse(req.params);
    const ext = file.split(".").pop()!;
    const type = Object.entries(TYPES).find(([, v]) => v === ext)![0];
    const data = await readFile(join(LOCAL_DIR, "tokens", file)).catch(() => null);
    if (!data) throw new HttpError(404, "not found");
    return reply.header("content-type", type).header("cache-control", "public, max-age=31536000").send(data);
  });
}
