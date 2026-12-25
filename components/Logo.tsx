"use client";

import { useEffect, useRef } from "react";
import { LOGO, LOGO_COLORS } from "@/lib/logo";

const EVENT = "snr:refresh";
const LAP_MS = 1500;
const LAND_MS = 450;

/** Tell the header logo that a score refresh has started or finished. */
export function signalRefresh(busy: boolean) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: busy }));
}

const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/** The mark. The ball runs down the S and back round the outside: once on load and hover, and for as long as scores are refreshing. */
export function LogoMark() {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const q = <T extends SVGElement>(name: string) => svg.querySelector<T>(`[data-part="${name}"]`)!;
    const trail = q<SVGPathElement>("path");
    const outside = q<SVGPathElement>("outside");
    const [page, rest, moving, hole, ball] = ["page", "rest", "moving", "hole", "ball"].map((n) => q(n));
    const trailLen = trail.getTotalLength();
    const total = trailLen + outside.getTotalLength();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let busy = false;

    const at = (u: number) => {
      const d = u * total;
      return d < trailLen ? trail.getPointAtLength(trailLen - d) : outside.getPointAtLength(d - trailLen);
    };
    const show = (travelling: boolean) => {
      rest.style.display = travelling ? "none" : "";
      moving.style.display = travelling ? "" : "none";
    };
    const settle = () => {
      raf = 0;
      show(false);
      page.removeAttribute("transform");
      ball.setAttribute("transform", `translate(${LOGO.ball.x} ${LOGO.ball.y})`);
    };
    const run = () => {
      if (raf || reduce.matches) return;
      let start = performance.now();
      const step = (now: number) => {
        const ms = Math.max(0, now - start);
        if (ms >= LAP_MS && busy && !reduce.matches) {
          start = now;
          raf = requestAnimationFrame(step);
          return;
        }
        if (ms >= LAP_MS + LAND_MS || reduce.matches) return settle();
        if (ms < LAP_MS) {
          const u = ease(ms / LAP_MS);
          const a = at(u);
          const b = at(ease(Math.min(1, (ms + 16) / LAP_MS)));
          const stretch = 1 + Math.min(0.17, Math.hypot(b.x - a.x, b.y - a.y) * 0.04);
          const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
          const size = 1 - 0.22 * Math.sin(Math.PI * u);
          show(true);
          hole.setAttribute("cx", String(a.x));
          hole.setAttribute("cy", String(a.y));
          hole.setAttribute("r", String(19 * size));
          page.setAttribute("transform", `rotate(${-6 * Math.sin(2 * Math.PI * u) * (1 - u * 0.4)} 50 50)`);
          ball.setAttribute("transform", `translate(${a.x} ${a.y}) rotate(${angle}) scale(${size * stretch} ${size / stretch})`);
        } else {
          const t = (ms - LAP_MS) / 1000;
          const hit = Math.exp(-8 * t) * Math.sin(24 * t);
          show(false);
          page.setAttribute("transform", `translate(0 ${hit * 3}) rotate(${hit * 2} 50 50)`);
          ball.setAttribute("transform", `translate(85 ${16 + hit * 2}) scale(${1 + hit * 0.2} ${1 - hit * 0.2})`);
        }
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };

    const onRefresh = (e: Event) => {
      busy = (e as CustomEvent<boolean>).detail;
      if (busy) run();
    };
    const link = svg.closest("a");
    const hello = window.setTimeout(run, 500);
    window.addEventListener(EVENT, onRefresh);
    link?.addEventListener("pointerenter", run);
    return () => {
      window.clearTimeout(hello);
      window.removeEventListener(EVENT, onRefresh);
      link?.removeEventListener("pointerenter", run);
      cancelAnimationFrame(raf);
      settle();
    };
  }, []);

  return (
    <svg ref={ref} className="brand__mark" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <mask id="snr-cut" maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120">
          <rect x="-10" y="-10" width="120" height="120" fill="#fff" />
          <path d={LOGO.trail} fill="#000" />
          <circle cx="85" cy="16" r="19" fill="#000" />
          <circle data-part="hole" cx="85" cy="16" r="19" fill="#000" />
        </mask>
      </defs>
      <path data-part="path" d={LOGO.path} fill="none" />
      <path data-part="outside" d={LOGO.outside} fill="none" />
      <g data-part="page">
        <g data-part="rest">
          <path d={LOGO.page} fill="currentColor" />
          <path d={LOGO.turf} fill={LOGO_COLORS.turf} />
        </g>
        <g data-part="moving" mask="url(#snr-cut)" style={{ display: "none" }}>
          <path d={LOGO.pageWhole} fill="currentColor" />
          <path d={LOGO.turfWhole} fill={LOGO_COLORS.turf} />
        </g>
      </g>
      <g data-part="ball" transform={`translate(${LOGO.ball.x} ${LOGO.ball.y})`}>
        <circle r={LOGO.ball.r} fill={LOGO_COLORS.coral} />
      </g>
    </svg>
  );
}

/** The name, outlined so it never waits for a font. */
export function LogoWord({ label }: { label: string }) {
  return (
    <svg className="brand__word" role="img" aria-label={label} viewBox={`0 ${-LOGO.capHeight - 20} ${LOGO.wordWidth} ${LOGO.capHeight + 230}`}>
      <path d={LOGO.word} fill="currentColor" />
    </svg>
  );
}
