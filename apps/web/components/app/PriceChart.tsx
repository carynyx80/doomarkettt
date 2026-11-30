"use client";

import { useEffect, useRef, useState } from "react";
import { createChart, ColorType, CrosshairMode, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { useQuery } from "@tanstack/react-query";
import type { Candle } from "@doomarket/shared";
import { api } from "@/lib/api";
import { weiToNumber, cn } from "./util";

export const INTERVALS = [
  { v: 60, label: "1m" },
  { v: 300, label: "5m" },
  { v: 900, label: "15m" },
  { v: 3600, label: "1h" },
  { v: 14400, label: "4h" },
] as const;

type Bar = { time: UTCTimestamp; open: number; high: number; low: number; close: number };

const toBar = (c: Candle): Bar => ({
  time: c.time as UTCTimestamp,
  open: weiToNumber(c.open),
  high: weiToNumber(c.high),
  low: weiToNumber(c.low),
  close: weiToNumber(c.close),
});

/** Real candlestick chart from /tokens/:id/candles. `livePrice` (wei) extends the last bar on ws ticks. */
export function PriceChart({ tokenId, livePrice }: { tokenId: string; livePrice?: string | null }) {
  const [interval, setInterval_] = useState<number>(60);
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const last = useRef<Bar | null>(null);

  const q = useQuery({
    queryKey: ["candles", tokenId, interval],
    queryFn: () => api<{ candles: Candle[] }>(`/tokens/${tokenId}/candles?interval=${interval}`),
    refetchInterval: 60_000,
  });

  // create chart once
  useEffect(() => {
    if (!box.current) return;
    // canvas can't resolve CSS vars: read the actual mono font family
    const mono = getComputedStyle(box.current).getPropertyValue("--font-mono").trim();
    const c = createChart(box.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: "#8b8794", fontFamily: `${mono ? mono + ", " : ""}ui-monospace, monospace`, fontSize: 11 },
      grid: { vertLines: { color: "rgba(255,255,255,0.03)" }, horzLines: { color: "rgba(255,255,255,0.04)" } },
      rightPriceScale: { borderColor: "rgba(255,255,255,0.06)", scaleMargins: { top: 0.15, bottom: 0.1 } },
      timeScale: { borderColor: "rgba(255,255,255,0.06)", timeVisible: true, secondsVisible: false },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "rgba(167,139,250,0.4)", labelBackgroundColor: "#7C3AED" },
        horzLine: { color: "rgba(167,139,250,0.4)", labelBackgroundColor: "#7C3AED" },
      },
      localization: { priceFormatter: (p: number) => fmtChartPrice(p) },
    });
    const s = c.addCandlestickSeries({
      upColor: "#22c55e",
      downColor: "#ef4444",
      borderUpColor: "#22c55e",
      borderDownColor: "#ef4444",
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
      priceFormat: { type: "custom", minMove: 1e-12, formatter: (p: number) => fmtChartPrice(p) },
    });
    chart.current = c;
    series.current = s;
    return () => {
      c.remove();
      chart.current = null;
      series.current = null;
    };
  }, []);

  // load data
  useEffect(() => {
    if (!series.current || !q.data) return;
    const bars = q.data.candles.map(toBar);
    series.current.setData(bars);
    last.current = bars[bars.length - 1] ?? null;
    chart.current?.timeScale().fitContent();
  }, [q.data]);

  // live ticks
  useEffect(() => {
    if (!series.current || !livePrice) return;
    const p = weiToNumber(livePrice);
    if (!p) return;
    const now = Math.floor(Date.now() / 1000);
    const bucket = (Math.floor(now / interval) * interval) as UTCTimestamp;
    const prev = last.current;
    let bar: Bar;
    if (prev && prev.time === bucket) bar = { ...prev, high: Math.max(prev.high, p), low: Math.min(prev.low, p), close: p };
    else if (prev && prev.time > bucket) return;
    else {
      const o = prev?.close ?? p;
      bar = { time: bucket, open: o, high: Math.max(o, p), low: Math.min(o, p), close: p };
    }
    series.current.update(bar);
    last.current = bar;
  }, [livePrice, interval]);

  const empty = q.data && q.data.candles.length === 0;

  return (
    <div className="relative">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="hidden text-xs uppercase tracking-[0.2em] text-white/40 sm:inline">Price · HYPE</span>
        <div role="tablist" aria-label="Chart interval" className="grid w-full grid-cols-5 gap-1 rounded-lg border border-white/5 bg-white/[0.02] p-0.5 sm:flex sm:w-auto">
          {INTERVALS.map((i) => (
            <button
              key={i.v}
              role="tab"
              aria-selected={interval === i.v}
              onClick={() => setInterval_(i.v)}
              className={cn(
                "h-10 rounded-md font-mono text-xs tabular-nums transition sm:h-7 sm:px-2.5",
                interval === i.v ? "bg-purple text-white shadow-[0_0_16px_rgba(124,58,237,0.35)]" : "text-white/50 hover:text-white",
              )}
            >
              {i.label}
            </button>
          ))}
        </div>
      </div>
      <div ref={box} className="h-[300px] w-full sm:h-[360px] xl:h-[400px]" />
      {(q.isLoading || empty) && (
        <div className="pointer-events-none absolute inset-0 top-12 flex items-center justify-center text-sm text-white/40">
          {q.isLoading ? <span className="animate-pulse">Decrypting chart…</span> : "No trades yet. Be the first."}
        </div>
      )}
    </div>
  );
}

function fmtChartPrice(p: number): string {
  if (!isFinite(p) || p === 0) return "0";
  if (p >= 1) return p.toFixed(4);
  const s = p.toPrecision(4);
  return s.includes("e") ? p.toFixed(12).replace(/0+$/, "") : s;
}
