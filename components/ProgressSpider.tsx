"use client";

import { useEffect, useRef } from "react";
import RealSpider, { STRIDE, type RealSpiderHandle } from "@/components/RealSpider";

/*
 * The Projects auto-play timer, as a real spider (seen from above) running along a line at the
 * bottom of the open card. Its silk trail is the progress; when it reaches the end, `onDone` fires
 * and the next project opens. It runs in quick bursts with short pauses, like a real spider, and
 * freezes mid-stride while `paused` (the cards are hovered/focused, off screen, or the tab is hidden).
 */

const SCALE = 0.32; // the spider is drawn at ~100px across; this shrinks it to ~32px

/** Progress over time in bursts: [share of the run done, at share of the time]. */
const PLAN: [number, number][] = [
  [0, 0], [0.17, 0.15], [0.2, 0.27], [0.45, 0.42], [0.49, 0.53], [0.76, 0.68], [0.79, 0.78], [1, 0.95], [1, 1],
];
function progressAt(k: number) {
  for (let i = 1; i < PLAN.length; i++) {
    const [x0, t0] = PLAN[i - 1];
    const [x1, t1] = PLAN[i];
    if (k <= t1) {
      const u = (k - t0) / (t1 - t0 || 1);
      const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      return x0 + (x1 - x0) * e;
    }
  }
  return 1;
}

export default function ProgressSpider({
  duration,
  paused,
  onDone,
}: {
  duration: number;
  paused: boolean;
  onDone: () => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const silk = useRef<HTMLSpanElement>(null);
  const spider = useRef<RealSpiderHandle>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    let dist = 0;
    let prevX = 0;
    let finished = false;
    const frame = (t: number) => {
      const dt = Math.min(50, t - last);
      last = t;
      if (!pausedRef.current && !finished) elapsed += dt;
      const p = progressAt(Math.min(1, elapsed / duration));
      const x = p * (track.current?.clientWidth ?? 0);
      dist += (x - prevX) / SCALE;
      prevX = x;
      const sway = Math.sin((dist / STRIDE) * Math.PI) * 0.6 * SCALE;
      spider.current?.update(x, sway, 0, dist, t);
      if (silk.current) silk.current.style.transform = `scaleX(${p})`;
      if (p >= 1 && !finished) {
        finished = true;
        doneRef.current();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [duration]);

  return (
    <div ref={track} aria-hidden className="pointer-events-none absolute right-10 bottom-7 left-[50%] h-[2px]">
      <span className="absolute inset-0 rounded-full bg-white/55" />
      {/* Silk trail = progress */}
      <span ref={silk} className="absolute inset-0 origin-left rounded-full bg-[#8a7a69]/75" style={{ transform: "scaleX(0)" }} />
      <svg className="absolute top-1/2 left-0 h-px w-px overflow-visible">
        <RealSpider ref={spider} scale={SCALE} />
      </svg>
    </div>
  );
}
