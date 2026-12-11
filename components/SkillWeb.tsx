"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { projects, projectsUsing, skillInfo, skills } from "@/lib/content";
import RealSpider, { type RealSpiderHandle } from "@/components/RealSpider";

/*
 * Interactive Skills view (full screen): the skills caught in a real orb web.
 *
 * A natural orb web: evenly spread spokes and one continuous capture spiral winding out from the
 * hub, in a single soft silk tone. Each category owns a part of the web (sized by how many skills
 * it has) and every skill sits on its own spoke, on rings chosen so labels never collide. Core
 * skills sit close around the hub.
 *
 * Hovering or focusing a skill sends a real spider to it ALONG THE SILK: down its spoke, around a
 * ring, then out along the target's spoke. The left panel shows where the skill was used (the
 * projects whose tech includes it) and its summary; clicking a skill opens its usual flip card.
 */

const PANEL = 340; // left panel width (px)
const RINGS = 15; // sticky rings, hub → frame
const ringR = (i: number) => 0.1 + (i * 0.9) / (RINGS - 1); // ring i as a share of the web radius
const SPIDER_SCALE = 0.42;
const SPEED = 340; // px per second along the silk

const TINT: Record<string, string> = { webrtc: "#f8d6bf", store: "#cdd9f3", lms: "#ddd2fb", pmt: "#cfe6da" };
const projectTint = Object.fromEntries(projects.map((p) => [p.short, TINT[p.visual]]));

const jitter = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v) - 0.5;
};
const f1 = (n: number) => n.toFixed(1);
const TAU = Math.PI * 2;
const norm = (a: number) => ((a % TAU) + TAU) % TAU;

type Node = { skill: string; group: string; gi: number; a: number; r: number; core: boolean };

/** Lay the skills out on the web: angles (radians) and radii (share of the web radius). */
function layout() {
  const [core, ...rest] = skills;
  const nodes: Node[] = core.items.map((skill, i) => ({
    skill,
    group: core.group,
    gi: -1,
    a: norm(((-135 + i * 90) * Math.PI) / 180),
    r: ringR(2),
    core: true,
  }));
  // Wedges sized by skill count (with a minimum so small groups still breathe)
  const weights = rest.map((g) => Math.max(g.items.length, 3));
  const total = weights.reduce((a, b) => a + b, 0);
  let start = -Math.PI / 2 - (Math.PI * weights[0]) / total; // first wedge centred at the top
  const wedges = rest.map((g, gi) => {
    const span = (TAU * weights[gi]) / total;
    const w = { group: g.group, gi, start, end: start + span, mid: start + span / 2 };
    const n = g.items.length;
    // Ring for the k-th skill of a wedge. Chosen by searching for the pattern with no label
    // overlaps at 1920×1080 and 1440×900 full screen (neighbours land on far-apart rings).
    const LEVELS = [12, 9, 13, 13, 8, 14, 13, 7, 12];
    g.items.forEach((skill, k) => {
      const a = start + (span * (k + 0.5)) / Math.max(n, weights[gi]) + (span * (weights[gi] - n)) / (2 * weights[gi]);
      nodes.push({ skill, group: g.group, gi, a: norm(a), r: ringR(LEVELS[k % LEVELS.length]), core: false });
    });
    start += span;
    return w;
  });
  return { nodes, wedges };
}

export default function SkillWeb({
  onOpen,
}: {
  onOpen: (skill: string, el: HTMLButtonElement) => void;
}) {
  const reduce = useReducedMotion();
  const { nodes, wedges } = useMemo(layout, []);

  // ── Size: the web fills everything right of the panel ──
  const outer = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = outer.current;
    if (!el) return;
    const fit = () => setSize({ w: el.clientWidth, h: Math.max(520, el.clientHeight) });
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const cx = PANEL + (size.w - PANEL) / 2;
  const cy = size.h / 2;
  const RX = ((size.w - PANEL) / 2) * 0.76;
  const RY = (size.h / 2) * 0.8;
  const pos = (a: number, r: number) => [cx + Math.cos(a) * r * RX, cy + Math.sin(a) * r * RY] as const;

  // ── Web geometry (px): the natural orb web — evenly spread spokes and ONE continuous capture
  // spiral winding out from the hub, sagging a little between spokes, all in one soft silk tone ──
  const web = useMemo(() => {
    if (!size.w) return null;
    // Spokes: every skill's own spoke (so each skill sits on a thread), filled in so the gaps
    // stay even (~16°), with a touch of hand-spun jitter.
    const list0 = [...new Set(nodes.map((n) => +n.a.toFixed(4)))].sort((a, b) => a - b);
    const list: number[] = [];
    list0.forEach((a, i) => {
      list.push(a);
      const b = i + 1 < list0.length ? list0[i + 1] : list0[0] + TAU;
      const extra = Math.floor((b - a) / 0.28);
      for (let k = 1; k <= extra; k++) list.push(norm(a + ((b - a) * k) / (extra + 1)));
    });
    list.sort((a, b) => a - b);

    const spokes = list.map((a, i) => {
      const [x, y] = pos(a, 1.06 + jitter(i) * 0.03);
      return `M${f1(cx)} ${f1(cy)}L${f1(x)} ${f1(y)}`;
    });
    // One continuous spiral: the radius grows a little at every spoke it crosses
    const n = list.length;
    const TURNS = 16;
    const r0 = 0.06;
    const dr = (1 - r0) / (TURNS * n);
    let spiral = "";
    for (let k = 0; k < TURNS * n; k++) {
      const i = k % n;
      const j = (i + 1) % n;
      const a1 = list[i] + Math.floor(k / n) * TAU;
      let a2 = list[j] + Math.floor((k + 1) / n) * TAU;
      if (a2 <= a1) a2 += TAU;
      const r1 = r0 + k * dr + jitter(k) * dr * 0.6;
      const r2 = r0 + (k + 1) * dr + jitter(k + 1) * dr * 0.6;
      const [x1, y1] = pos(a1, r1);
      const [x2, y2] = pos(a2, r2);
      const [mx, my] = pos((a1 + a2) / 2, ((r1 + r2) / 2) * 0.9); // silk sags toward the hub
      spiral += `${k ? "" : `M${f1(x1)} ${f1(y1)} `}Q${f1(mx)} ${f1(my)} ${f1(x2)} ${f1(y2)} `;
    }
    return { spokes, spiral };
    // pos depends on size only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h, nodes]);

  // ── The spider: runs along the threads to the hovered/focused skill ──
  const [active, setActive] = useState<Node | null>(null);
  const spider = useRef<RealSpiderHandle>(null);
  const sim = useRef({ x: 0, y: 0, head: -Math.PI / 2, dist: 0, a: -Math.PI / 2, r: 0, path: [] as [number, number][], placed: false });
  const geo = useRef({ cx, cy, RX, RY });
  geo.current = { cx, cy, RX, RY };

  // Plan a route along the silk: down the current spoke to the lower ring, around it, out the target spoke.
  useEffect(() => {
    if (!active || !size.w) return;
    const s = sim.current;
    const { cx: X, cy: Y, RX: AX, RY: AY } = geo.current;
    const at = (a: number, r: number): [number, number] => [X + Math.cos(a) * r * AX, Y + Math.sin(a) * r * AY];
    const r0 = s.r;
    const a0 = s.a;
    const r1 = active.r;
    const a1 = active.a;
    const rm = Math.max(0.05, Math.min(r0, r1));
    const path: [number, number][] = [];
    const steps = 6;
    for (let k = 1; k <= steps; k++) path.push(at(a0, r0 + ((rm - r0) * k) / steps));
    let da = norm(a1 - a0);
    if (da > Math.PI) da -= TAU;
    const arcSteps = Math.max(1, Math.ceil(Math.abs(da) / 0.06));
    for (let k = 1; k <= arcSteps; k++) path.push(at(a0 + (da * k) / arcSteps, rm));
    for (let k = 1; k <= steps; k++) path.push(at(a1, rm + ((r1 - rm) * k) / steps));
    s.path = reduce ? [path[path.length - 1]] : path;
    s.a = a1;
    s.r = r1;
  }, [active, size.w, reduce]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      const s = sim.current;
      const { cx: X, cy: Y } = geo.current;
      if (!s.placed && X) {
        s.x = X;
        s.y = Y;
        s.placed = true;
      }
      let budget = SPEED * dt;
      while (s.path.length && budget > 0) {
        const [tx, ty] = s.path[0];
        const dx = tx - s.x;
        const dy = ty - s.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.5) {
          s.path.shift();
          continue;
        }
        let da = Math.atan2(dy, dx) - s.head;
        while (da > Math.PI) da -= TAU;
        while (da < -Math.PI) da += TAU;
        s.head += da * Math.min(1, dt * 14);
        const step = Math.min(d, budget);
        s.x += (dx / d) * step;
        s.y += (dy / d) * step;
        s.dist += step / SPIDER_SCALE;
        budget -= step;
      }
      if (s.placed) spider.current?.update(s.x, s.y, s.head, s.dist, t);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Start on the primary skill
  useEffect(() => {
    if (!size.w) return;
    const t = setTimeout(() => setActive((a) => a ?? nodes[0]), reduce ? 0 : 1100);
    return () => clearTimeout(t);
  }, [nodes, reduce, size.w]);

  const used = active ? projectsUsing(active.skill) : [];
  const info = active ? skillInfo[active.skill] : undefined;
  const draw = (delay: number, dur: number): React.CSSProperties =>
    reduce ? {} : { strokeDasharray: 1, strokeDashoffset: 1, animation: `spider-draw ${dur}s cubic-bezier(0.22,1,0.36,1) ${delay}s forwards` };

  return (
    <div ref={outer} className="relative h-full min-h-[520px] w-full">
      {/* Left panel: the active skill + the categories */}
      <aside className="absolute top-0 bottom-0 left-0 z-10 flex flex-col justify-center gap-6" style={{ width: PANEL - 40 }}>
        <div className="rounded-3xl border border-border bg-card/80 p-6 shadow-[0_24px_50px_-36px_rgba(0,0,0,0.5)]">
          {active ? (
            <>
              <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">{active.group}</p>
              <p className="mt-1 font-display text-[28px] leading-tight font-medium tracking-[-0.03em]">{active.skill}</p>
              {info?.summary && <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{info.summary}</p>}
              <p className="mt-5 font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">Used in</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {used.length ? (
                  used.map((p) => (
                    <span key={p} className="rounded-full border border-white px-3 py-1 text-[12px] font-medium" style={{ background: projectTint[p] }}>
                      {p}
                    </span>
                  ))
                ) : (
                  <span className="rounded-full bg-background px-3 py-1 text-[12px] text-muted-foreground">Toolkit skill</span>
                )}
              </div>
              <p className="mt-5 text-[12px] text-muted-foreground">Click any skill on the web for details</p>
            </>
          ) : (
            <p className="text-[14px] text-muted-foreground">Hover a skill on the web</p>
          )}
        </div>
        <ul className="space-y-1.5 px-2">
          {skills.map((g, i) => (
            <li key={g.group} className="flex items-center gap-2.5 text-[13px]">
              <span className="h-2 w-2 rounded-full" style={{ background: i === 0 ? "hsl(var(--foreground))" : "hsl(var(--accent))" }} />
              <span className={active?.group === g.group ? "font-medium text-foreground" : "text-muted-foreground"}>{g.group}</span>
              <span className="font-mono text-[10px] text-muted-foreground">{g.items.length}</span>
            </li>
          ))}
        </ul>
      </aside>

      {web && (
        <>
          <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
            <g fill="none" stroke="rgba(110,92,80,0.42)" strokeLinecap="round">
              {web.spokes.map((d, i) => (
                <path key={i} d={d} pathLength={1} strokeWidth={1} style={draw(i * 0.03, 0.7)} />
              ))}
              <path d={web.spiral} pathLength={1} strokeWidth={0.8} style={draw(0.4, 2.2)} />
            </g>
            {/* Category names at the end of their part of the web */}
            {wedges.map((w) => {
              const [px, y] = pos(w.mid, 1.1);
              const c = Math.cos(w.mid);
              const anchor = c > 0.25 ? "start" : c < -0.25 ? "end" : "middle";
              // Keep the name on screen: ~9.6px per uppercase letter at this size
              const tw = w.group.length * 9.6;
              const x =
                anchor === "start" ? Math.min(px, size.w - 12 - tw) : anchor === "end" ? Math.max(px, PANEL + tw) : px;
              return (
                <text
                  key={w.group}
                  x={x}
                  y={y + (Math.sin(w.mid) > 0.5 ? 14 : 4)}
                  textAnchor={anchor}
                  className="fill-muted-foreground font-mono text-[12px] tracking-[0.16em] uppercase"
                >
                  {w.group}
                </text>
              );
            })}
            <RealSpider ref={spider} scale={SPIDER_SCALE} />
          </svg>

          {/* Skills caught in the web: real buttons (keyboard reachable; click opens the flip card) */}
          {nodes.map((n) => {
            const [x, y] = pos(n.a, n.r);
            const c = Math.cos(n.a);
            const right = c >= -0.15;
            const on = active?.skill === n.skill;
            return (
              <button
                key={n.skill}
                type="button"
                onMouseEnter={() => setActive(n)}
                onFocus={() => setActive(n)}
                onClick={(e) => onOpen(n.skill, e.currentTarget)}
                aria-haspopup="dialog"
                className={`group absolute z-[5] flex cursor-pointer items-center gap-1.5 rounded-full py-0.5 whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  right ? "pr-2" : "flex-row-reverse pl-2"
                }`}
                style={{ left: x, top: y, transform: right ? "translate(-7px,-50%)" : "translate(calc(-100% + 7px),-50%)" }}
              >
                <span className="relative flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                  <span className={`absolute rounded-full bg-accent transition-all duration-300 ${on ? "h-8 w-8 opacity-20" : "h-0 w-0 opacity-0"}`} />
                  <span
                    className={`relative rounded-full ring-2 ring-background transition-transform duration-300 group-hover:scale-125 ${
                      n.core ? "h-3.5 w-3.5 bg-foreground" : "h-2.5 w-2.5 bg-accent"
                    }`}
                  />
                </span>
                <span
                  className={`rounded-md bg-background/70 px-1 transition-colors duration-200 ${n.core ? "text-[16px] font-semibold" : "text-[13px]"} ${
                    on ? "text-accent" : "text-foreground/85 group-hover:text-foreground"
                  }`}
                >
                  {n.skill}
                </span>
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}
