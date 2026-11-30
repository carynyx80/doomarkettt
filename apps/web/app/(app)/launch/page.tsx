"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Eye, EyeOff, ImagePlus, Loader2, Rocket, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { api, uploadImage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useConfig, usePortfolio } from "@/lib/hooks";
import { fmtHype } from "@/lib/format";
import { ProgressBar, TokenAvatar, Redacted } from "@/components/ui";
import { Field, PageTitle, Panel, Toggle, inputCls } from "@/components/app/bits";
import { SignInButton } from "@/components/app/AuthGate";
import { SealingOverlay } from "@/components/app/SealingOverlay";
import { useToasts } from "@/components/app/Toast";
import { cleanDecimal, cn, errMsg, toWei } from "@/components/app/util";

type Form = {
  name: string;
  ticker: string;
  description: string;
  x: string;
  telegram: string;
  website: string;
  devBuy: string;
  stealth: boolean;
  stealthAt: string;
  showX: boolean;
};

const AMOUNT_RE = /^\d+(\.\d{1,18})?$/;
const IMG_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

/** Mirrors packages/shared launchBody. */
function validate(f: Form): Partial<Record<keyof Form | "image", string>> {
  const e: Partial<Record<keyof Form | "image", string>> = {};
  const name = f.name.trim();
  if (!name) e.name = "Required";
  else if (name.length > 32) e.name = "Max 32 characters";
  const t = f.ticker.trim();
  if (!t) e.ticker = "Required";
  else if (t.length > 10) e.ticker = "Max 10 characters";
  else if (!/^[A-Za-z0-9]+$/.test(t)) e.ticker = "Letters and numbers only";
  if (f.description.length > 500) e.description = "Max 500 characters";
  if (f.x.length > 100) e.x = "Too long";
  if (f.telegram.length > 200) e.telegram = "Too long";
  if (f.website) {
    try {
      const u = new URL(f.website);
      if (!/^https?:$/.test(u.protocol)) throw new Error();
      if (f.website.length > 200) e.website = "Too long";
    } catch {
      e.website = "Must be a full URL (https://…)";
    }
  }
  if (f.devBuy && (!AMOUNT_RE.test(f.devBuy) || toWei(f.devBuy) === null)) e.devBuy = "Invalid amount";
  if (f.stealth) {
    const d = new Date(f.stealthAt);
    if (!f.stealthAt || isNaN(d.getTime())) e.stealthAt = "Pick a date and time";
    else if (d.getTime() < Date.now() + 60_000) e.stealthAt = "Must be in the future";
    else if (d.getTime() > Date.now() + 7 * 86_400_000) e.stealthAt = "Within 7 days";
  }
  return e;
}

const localInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export default function LaunchPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { status, me } = useAuth();
  const cfg = useConfig();
  const pf = usePortfolio();
  const { toast, toasts } = useToasts();

  const [f, setF] = useState<Form>({ name: "", ticker: "", description: "", x: "", telegram: "", website: "", devBuy: "", stealth: false, stealthAt: "", showX: false });
  const [touched, setTouched] = useState<Partial<Record<string, boolean>>>({});
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [imgErr, setImgErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [phase, setPhase] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const errors = useMemo(() => validate(f), [f]);
  const show = (k: keyof Form) => (touched[k] || touched.__submit ? errors[k] : undefined);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pickFile = (fl: File | undefined) => {
    setImgErr(null);
    if (!fl) return;
    if (!IMG_TYPES.includes(fl.type)) return setImgErr("PNG, JPG, WEBP or GIF only");
    if (fl.size > 2 * 1024 * 1024) return setImgErr("Max 2MB");
    setFile(fl);
  };

  const launchFee = cfg.data ? toWei(cfg.data.launchFeeHype) ?? 0n : null;
  const devBuyWei = toWei(f.devBuy) ?? 0n;
  const total = launchFee !== null ? launchFee + devBuyWei : null;
  const hypeBal = pf.data ? BigInt(pf.data.balances.HYPE) : null;
  const insufficient = total !== null && hypeBal !== null && total > hypeBal;
  const paused = !!cfg.data?.paused.launches;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched((t) => ({ ...t, __submit: true }));
    if (Object.keys(errors).length || imgErr) return;
    setSubmitting(true);
    try {
      let imageUrl: string | undefined;
      if (file) {
        setPhase("Encrypting image…");
        imageUrl = await uploadImage(file);
      }
      setPhase(f.stealth ? "Sealing stealth launch…" : "Launching in the dark…");
      const socials: Record<string, string> = {};
      if (f.x.trim()) socials.x = f.x.trim();
      if (f.telegram.trim()) socials.telegram = f.telegram.trim();
      if (f.website.trim()) socials.website = f.website.trim();
      const r = await api<{ id: string; status: string; liveAt: string }>("/launches", {
        json: {
          name: f.name.trim(),
          ticker: f.ticker.trim().toUpperCase(),
          description: f.description,
          ...(imageUrl ? { imageUrl } : {}),
          socials,
          ...(f.devBuy && devBuyWei > 0n ? { devBuyHype: f.devBuy } : {}),
          ...(f.stealth ? { stealthAt: new Date(f.stealthAt).toISOString() } : {}),
          showCreatorX: f.showX,
        },
      });
      void qc.invalidateQueries({ queryKey: ["tokens"] });
      void qc.invalidateQueries({ queryKey: ["portfolio"] });
      void qc.invalidateQueries({ queryKey: ["my-launches"] });
      if (r.status === "STEALTH") {
        toast("success", `$${f.ticker.toUpperCase()} sealed`, `Goes live ${new Date(r.liveAt).toLocaleString()}. Track it in your portfolio.`);
        setTimeout(() => router.push("/portfolio"), 1200);
      } else {
        router.push(`/token/${r.id}`);
      }
    } catch (err) {
      toast("error", "Launch failed", errMsg(err));
      setSubmitting(false);
    }
  };

  const minStealth = localInput(new Date(Date.now() + 5 * 60_000));
  const maxStealth = localInput(new Date(Date.now() + 7 * 86_400_000 - 60_000));

  const previewCard = (
    <motion.div layout className="relative overflow-hidden rounded-2xl border border-purple/30 bg-ink-800 p-4 shadow-[0_10px_40px_-10px_rgba(124,58,237,0.45)]">
      <div className="flex items-start gap-3">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
        ) : (
          <TokenAvatar ticker={f.ticker || "?"} size={48} className="shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-white">{f.name.trim() || "Your token"}</p>
          <p className="truncate text-xs text-white/45">
            <span className="font-mono text-purple-light">${f.ticker || "TICKER"}</span> · {f.showX && me?.xHandle ? `@${me.xHandle}` : me?.handle ?? "Shade #????"}
          </p>
        </div>
        {f.stealth && <EyeOff className="h-4 w-4 shrink-0 text-purple-light" />}
      </div>
      {f.description && <p className="mt-3 line-clamp-3 break-words text-xs text-white/55">{f.description}</p>}
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">Holders</p>
          <p className="font-mono tabular-nums text-white">{devBuyWei > 0n ? 1 : 0}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">Dev buy</p>
          <Redacted value="000000" className="text-white/30" />
        </div>
      </div>
      <div className="mt-4">
        <ProgressBar bps={0} />
      </div>
    </motion.div>
  );

  const costs = (
    <div className="space-y-2 text-sm">
      <div className="flex justify-between gap-3">
        <span className="text-white/50">Launch fee</span>
        <span className="font-mono tabular-nums text-white">{cfg.data ? `${cfg.data.launchFeeHype} HYPE` : "…"}</span>
      </div>
      {devBuyWei > 0n && (
        <div className="flex justify-between gap-3">
          <span className="text-white/50">Dev buy</span>
          <span className="truncate font-mono tabular-nums text-white">{fmtHype(devBuyWei)} HYPE</span>
        </div>
      )}
      <div className="flex justify-between gap-3 border-t border-white/5 pt-2">
        <span className="text-white/70">Total</span>
        <span className="truncate font-mono tabular-nums text-white">{total !== null ? `${fmtHype(total)} HYPE` : "…"}</span>
      </div>
      {cfg.data && (
        <p className="pt-1 text-[11px] text-white/35">
          Trade fee {(cfg.data.tradeFeeBps + cfg.data.creatorFeeBps) / 100}% · you earn {cfg.data.creatorFeeBps / 100}% of every trade as creator.
        </p>
      )}
      {status === "authed" && hypeBal !== null && (
        <p className={cn("text-[11px]", insufficient ? "text-amber-300" : "text-white/35")}>
          Your balance: <Redacted reveal value={`${fmtHype(hypeBal)} HYPE`} />
        </p>
      )}
    </div>
  );

  const submitBtn =
    status !== "authed" ? (
      <SignInButton full className="h-12" />
    ) : (
      <button
        type="submit"
        disabled={submitting || paused || insufficient}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-purple px-3 text-sm font-semibold text-white shadow-glow transition hover:shadow-glow-lg active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-white/[0.06] disabled:text-white/40 disabled:shadow-none"
      >
        {submitting ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Rocket className="h-4 w-4 shrink-0" />}
        <span className="truncate">{paused ? "Launches are paused" : insufficient ? "Insufficient HYPE" : f.stealth ? "Seal stealth launch" : "Launch token"}</span>
      </button>
    );

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageTitle title="Launch" sub="Fair launch on a bonding curve. No presale, no team allocation. Graduates to the Elysium DEX when the curve fills." />

      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          {/* mobile: collapsible live preview */}
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              aria-expanded={showPreview}
              className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl border border-white/[0.06] bg-ink-800 px-4 py-2.5 text-left"
            >
              <Eye className="h-4 w-4 shrink-0 text-purple-light" />
              <span className="min-w-0 flex-1 truncate text-sm text-white">
                Live preview
                <span className="ml-2 font-mono text-xs text-white/40">
                  {f.name.trim() || "Your token"} · ${f.ticker || "TICKER"}
                </span>
              </span>
              <ChevronDown className={cn("h-4 w-4 shrink-0 text-white/50 transition-transform", showPreview && "rotate-180")} />
            </button>
            <AnimatePresence initial={false}>
              {showPreview && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="pt-3">{previewCard}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <Panel title="Token">
            <div className="flex flex-col gap-5 sm:flex-row">
              {/* image */}
              <div className="flex shrink-0 items-center gap-4 sm:block">
                <input ref={fileRef} type="file" accept={IMG_TYPES.join(",")} className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    pickFile(e.dataTransfer.files?.[0]);
                  }}
                  className={cn(
                    "group relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed transition sm:h-32 sm:w-32",
                    preview ? "border-purple/40" : "border-white/15 hover:border-purple/60 hover:bg-purple/5",
                  )}
                >
                  {preview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview} alt="Token image preview" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex flex-col items-center gap-1.5 text-xs text-white/40 group-hover:text-white/70">
                      <ImagePlus className="h-6 w-6" /> Image
                    </span>
                  )}
                </button>
                <div className="min-w-0">
                  {file && (
                    <button type="button" onClick={() => setFile(null)} className="inline-flex min-h-[40px] items-center gap-1 text-xs text-white/40 hover:text-white sm:mt-1 sm:min-h-0 sm:text-[11px]">
                      <Trash2 className="h-3 w-3" /> Remove
                    </button>
                  )}
                  {imgErr && <p className="text-[11px] text-red-300 sm:mt-1">{imgErr}</p>}
                  {!file && !imgErr && <p className="text-[11px] text-white/30 sm:mt-1.5">≤2MB · png/jpg/webp/gif</p>}
                </div>
              </div>

              <div className="grid flex-1 gap-4 sm:grid-cols-[1fr_160px]">
                <Field label="Name" hint={`${f.name.length}/32`} error={show("name")}>
                  <input className={inputCls} value={f.name} maxLength={40} onBlur={() => setTouched((t) => ({ ...t, name: true }))} onChange={(e) => set("name", e.target.value)} placeholder="Midnight Protocol" />
                </Field>
                <Field label="Ticker" error={show("ticker")}>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-white/30">$</span>
                    <input
                      className={cn(inputCls, "pl-7 font-mono uppercase")}
                      value={f.ticker}
                      maxLength={10}
                      onBlur={() => setTouched((t) => ({ ...t, ticker: true }))}
                      onChange={(e) => set("ticker", e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase())}
                      placeholder="DARK"
                    />
                  </div>
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Description" hint={`${f.description.length}/500`} error={show("description")}>
                    <textarea className={cn(inputCls, "min-h-[96px] resize-y")} value={f.description} maxLength={500} onChange={(e) => set("description", e.target.value)} placeholder="What is this token about?" />
                  </Field>
                </div>
              </div>
            </div>
          </Panel>

          <Panel title="Socials · optional">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="X" error={show("x")}>
                <input className={inputCls} value={f.x} onBlur={() => setTouched((t) => ({ ...t, x: true }))} onChange={(e) => set("x", e.target.value)} placeholder="@project" />
              </Field>
              <Field label="Telegram" error={show("telegram")}>
                <input className={inputCls} value={f.telegram} onBlur={() => setTouched((t) => ({ ...t, telegram: true }))} onChange={(e) => set("telegram", e.target.value)} placeholder="t.me/project" />
              </Field>
              <Field label="Website" error={show("website")}>
                <input className={inputCls} value={f.website} onBlur={() => setTouched((t) => ({ ...t, website: true }))} onChange={(e) => set("website", e.target.value)} placeholder="https://…" />
              </Field>
            </div>
          </Panel>

          <Panel title="Launch options">
            <div className="space-y-5">
              <Field label="Dev buy" hint="optional · bought privately at launch" error={show("devBuy")}>
                <div className="relative">
                  <input
                    className={cn(inputCls, "pr-16 font-mono tabular-nums")}
                    inputMode="decimal"
                    value={f.devBuy}
                    onBlur={() => setTouched((t) => ({ ...t, devBuy: true }))}
                    onChange={(e) => set("devBuy", cleanDecimal(e.target.value))}
                    placeholder="0.0"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-white/40">HYPE</span>
                </div>
              </Field>

              <div className="rounded-xl border border-white/[0.06] bg-ink p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-medium text-white">
                      <EyeOff className="h-4 w-4 text-purple-light" /> Stealth launch
                    </p>
                    <p className="mt-0.5 text-xs text-white/45">Hidden from everyone until the time you pick (max 7 days). Only you can see it.</p>
                  </div>
                  <Toggle
                    label="Stealth launch"
                    checked={f.stealth}
                    onChange={(v) => {
                      set("stealth", v);
                      if (v && !f.stealthAt) set("stealthAt", localInput(new Date(Date.now() + 60 * 60_000)));
                    }}
                  />
                </div>
                {f.stealth && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-3">
                    <Field label="Goes live at" hint={Intl.DateTimeFormat().resolvedOptions().timeZone} error={show("stealthAt")}>
                      <input type="datetime-local" className={cn(inputCls, "font-mono [color-scheme:dark]")} min={minStealth} max={maxStealth} value={f.stealthAt} onChange={(e) => set("stealthAt", e.target.value)} />
                    </Field>
                  </motion.div>
                )}
              </div>

              <div className="flex items-start justify-between gap-4 rounded-xl border border-white/[0.06] bg-ink p-4">
                <div>
                  <p className="text-sm font-medium text-white">Show my X handle as creator</p>
                  <p className="mt-0.5 text-xs text-white/45">
                    {me?.xHandle ? (
                      <>
                        Displays <span className="text-white/70">@{me.xHandle}</span> instead of your anonymous handle.
                      </>
                    ) : (
                      "Off: you appear as an anonymous Shade. Set an X handle in your portfolio to use this."
                    )}
                  </p>
                </div>
                <Toggle label="Show my X handle" checked={f.showX} onChange={(v) => set("showX", v)} />
              </div>
            </div>
          </Panel>
        </div>

        {/* desktop: sticky preview + submit */}
        <div className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
          <div className="relative space-y-4 overflow-hidden rounded-2xl">
            <SealingOverlay show={submitting} label={phase} />
            <div className="text-[11px] uppercase tracking-[0.2em] text-white/35">Live preview</div>
            {previewCard}
            <Panel>
              {costs}
              <div className="mt-4">{submitBtn}</div>
            </Panel>
          </div>
        </div>

        {/* mobile: costs + sticky submit above the tab bar */}
        <div className="lg:hidden">
          <Panel title="Cost">{costs}</Panel>
        </div>
        <div className="sticky bottom-[var(--app-bottomnav-h,calc(64px+env(safe-area-inset-bottom)))] z-30 -mx-[var(--app-gutter,16px)] -mb-8 border-t border-white/[0.06] bg-ink-900/90 px-[var(--app-gutter,16px)] py-2.5 backdrop-blur-xl md:-mb-16 md:pb-[calc(env(safe-area-inset-bottom)+10px)] lg:hidden">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="min-w-0 shrink-0">
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">Total</p>
              <p className="font-mono text-sm tabular-nums text-white">{total !== null ? `${fmtHype(total)} HYPE` : "…"}</p>
            </div>
            <div className="min-w-0 flex-1">{submitBtn}</div>
          </div>
        </div>
        <div className={cn("fixed inset-0 z-[96] lg:hidden", !submitting && "pointer-events-none")}>
          <SealingOverlay show={submitting} label={phase} />
        </div>
      </form>
      {toasts}
    </div>
  );
}
