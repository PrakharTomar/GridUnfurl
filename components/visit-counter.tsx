"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const ENDPOINT = "/api/visits";
const POLL_MS = 15_000;

/**
 * Live homepage-visit total. Each homepage open adds one; every page polls
 * while visible so the number ticks up in real time. Hidden if the count
 * can't be fetched (e.g. local preview without the worker).
 */
export function VisitCounter() {
  const pathname = usePathname();
  const [count, setCount] = useState<number | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const [bump, setBump] = useState(false);
  const counted = useRef(false);

  useEffect(() => {
    let alive = true;
    const load = async (method: "GET" | "POST") => {
      try {
        const response = await fetch(ENDPOINT, { method, cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { count?: unknown };
        if (alive && typeof data.count === "number") setCount(data.count);
      } catch {
        /* stay hidden */
      }
    };
    const isHome = pathname === "/";
    void load(isHome && !counted.current ? "POST" : "GET");
    if (isHome) counted.current = true;

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load("GET");
    }, POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [pathname]);

  // Count up smoothly to the latest total.
  useEffect(() => {
    if (count === null) return;
    if (shown === null) {
      setShown(count);
      return;
    }
    if (count === shown) return;
    setBump(true);
    const from = shown;
    const started = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / 700);
      setShown(Math.round(from + (count - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const done = window.setTimeout(() => setBump(false), 900);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(done);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  if (shown === null) return null;
  return (
    <p aria-live="polite" className="flex items-center gap-2 text-xs text-slate-500" title="Times the GridUnfurl homepage has been opened">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      <span className={`font-semibold tabular-nums text-slate-800 transition-colors duration-500 ${bump ? "text-emerald-600" : ""}`}>{shown.toLocaleString()}</span>
      visits so far
    </p>
  );
}
