"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, GraduationCap, KanbanSquare, Plus, ShoppingBag, Video } from "lucide-react";
import type { Project } from "@/lib/content";
import { EASE } from "@/components/motion/Reveal";
import { useMediaQuery } from "@/components/motion/useMediaQuery";
import CaseStudyLink from "@/components/CaseStudyLink";
import ProgressSpider from "@/components/ProgressSpider";
import LiveClassVisual from "@/components/LiveClassVisual";
import StoreVisual from "@/components/StoreVisual";
import { LmsVisual, PmtVisual } from "@/components/ProjectMocks";

/*
 * Projects as expanding cards (desktop): one wide open card — big title, summary, stat, the
 * "Read case study" pill and the project's live demo in a glass pill frame — between narrow
 * pastel tabs (number, glass icon, vertical title). Hovering or focusing a tab opens it in place.
 * Web touch, in the spider's style: a small orb web spins into the open card's corner. Phones/tablets: the same cards
 * stacked, opening downward.
 */

type Theme = { tab: string; open: string; Icon: typeof Video };
const THEMES: Record<Project["visual"], Theme> = {
  webrtc: {
    tab: "linear-gradient(180deg,#f9dcc6 0%,#fbeee3 45%,#fdf6ef 100%)",
    open: "radial-gradient(120% 90% at 85% 0%,#f6c9a8 0%,transparent 60%),linear-gradient(135deg,#fdf1e7 0%,#fbe3d1 100%)",
    Icon: Video,
  },
  store: {
    tab: "linear-gradient(180deg,#cdd9f3 0%,#e6ecf8 45%,#f1f4fb 100%)",
    open: "radial-gradient(120% 90% at 85% 0%,#a9bfe9 0%,transparent 60%),linear-gradient(135deg,#eef2fb 0%,#d6e1f5 100%)",
    Icon: ShoppingBag,
  },
  lms: {
    tab: "linear-gradient(180deg,#ddd2fb 0%,#ece6fd 45%,#f4f1fd 100%)",
    open: "radial-gradient(120% 90% at 85% 0%,#c9b8f5 0%,transparent 60%),linear-gradient(135deg,#f3effd 0%,#e2d9fa 100%)",
    Icon: GraduationCap,
  },
  pmt: {
    tab: "linear-gradient(180deg,#cfe6da 0%,#e4f1ea 45%,#f0f7f3 100%)",
    open: "radial-gradient(120% 90% at 85% 0%,#a9d3bf 0%,transparent 60%),linear-gradient(135deg,#eef6f2 0%,#d5eadf 100%)",
    Icon: KanbanSquare,
  },
};

function Visual({ p }: { p: Project }) {
  switch (p.visual) {
    case "webrtc":
      return <LiveClassVisual />;
    case "store":
      return <StoreVisual />;
    case "lms":
      return <LmsVisual />;
    case "pmt":
      return <PmtVisual />;
  }
}

/** Renders a demo at its natural width (`base` px) and scales it down to fit its box. */
function Fit({ base = 560, children }: { base?: number; children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.6);
  const [h, setH] = useState(0);
  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const scale = Math.min(1, o.clientWidth / base);
      setK(scale);
      setH(i.offsetHeight * scale);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, [base]);
  return (
    <div ref={outer} className="w-full" style={{ height: h || undefined }}>
      <div ref={inner} style={{ width: base, transform: `scale(${k})`, transformOrigin: "top left" }}>
        {children}
      </div>
    </div>
  );
}

/** Renders its children only after `delay` ms (with a fade), showing `placeholder` until then. */
function Later({ delay, placeholder, children }: { delay: number; placeholder: React.ReactNode; children: React.ReactNode }) {
  const [ready, setReady] = useState(delay === 0);
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setReady(true), delay);
    return () => clearTimeout(t);
  }, [delay, ready]);
  return ready ? (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, ease: EASE }}>
      {children}
    </motion.div>
  ) : (
    <>{placeholder}</>
  );
}

/** Small deterministic jitter, so webs look hand-spun but render the same every time. */
const jitter = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v) - 0.5;
};

/**
 * A small orb web spun into the open card's top-right corner, like the one on the hero: the hub
 * sits a little inside the (rounded) corner, spokes run out to the top and right edges like
 * anchor threads, one spiral winds out from the hub, and the silk fades toward the card.
 */
function CornerSilk() {
  const id = useId();
  const { spokes, spiral } = useMemo(() => {
    const W = 200;
    const H = 190;
    const hx = 150;
    const hy = 44;
    const f = (n: number) => n.toFixed(1);
    const angles = [-160, -122, -88, -52, -16, 18, 56, 94, 128, 162].map((a, i) => ((a + jitter(i) * 7) * Math.PI) / 180);
    const reach = (a: number) => {
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const tx = dx > 0 ? (W - hx) / dx : dx < 0 ? -hx / dx : Infinity;
      const ty = dy > 0 ? (H - hy) / dy : dy < 0 ? -hy / dy : Infinity;
      return Math.min(tx, ty);
    };
    const pt = (a: number, r: number) => [hx + Math.cos(a) * r, hy + Math.sin(a) * r] as const;
    const spokes = angles.map((a) => {
      const [x, y] = pt(a, reach(a) + 2);
      return `M${hx} ${hy}L${f(x)} ${f(y)}`;
    });
    let spiral = "";
    let pen = false;
    const n = angles.length;
    for (let k = 0; k < n * 14; k++) {
      const i = k % n;
      const j = (i + 1) % n;
      const r1 = 8 + k * 1.05 + jitter(k) * 1.6;
      const r2 = 8 + (k + 1) * 1.05 + jitter(k + 1) * 1.6;
      const a1 = angles[i];
      let a2 = angles[j];
      if (a2 < a1) a2 += Math.PI * 2;
      if (r1 > reach(a1) - 2 || r2 > reach(angles[j]) - 2) {
        pen = false;
        continue;
      }
      const [x1, y1] = pt(a1, r1);
      const [x2, y2] = pt(a2, r2);
      const [mx, my] = pt((a1 + a2) / 2, ((r1 + r2) / 2) * 0.88); // silk sags toward the hub
      spiral += `${pen ? "" : `M${f(x1)} ${f(y1)} `}Q${f(mx)} ${f(my)} ${f(x2)} ${f(y2)} `;
      pen = true;
    }
    return { spokes, spiral };
  }, []);
  const mask = `silk-fade${id.replace(/:/g, "")}`;
  return (
    <svg aria-hidden viewBox="0 0 200 190" className="project-silk pointer-events-none absolute top-0 right-0 h-[190px] w-[200px]">
      <defs>
        <radialGradient id={`${mask}-g`} cx="75%" cy="23%" r="80%">
          <stop offset="45%" stopColor="#fff" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id={mask}>
          <rect width="200" height="190" fill={`url(#${mask}-g)`} />
        </mask>
      </defs>
      <g mask={`url(#${mask})`}>
        {spokes.map((d, i) => (
          <path key={i} className="project-silk-spoke" style={{ "--i": i } as React.CSSProperties} pathLength={1} d={d} />
        ))}
        <path className="project-silk-spiral" pathLength={1} d={spiral} />
      </g>
    </svg>
  );
}

const TAB_W = 104; // px, a closed tab
const GAP = 12; // px between cards (gap-3)
const HOVER_INTENT_MS = 90;
const SLIDE_MS = 420; // how long a card takes to open/close
const SLIDE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)"; // fast start, soft landing
const AUTO_MS = 6000; // auto-play: each project stays open this long

/** Card copy: label, title, summary, my role, top highlights, tech, then the stat and the CTA. */
function Copy({ p, big }: { p: Project; big: boolean }) {
  const [who] = p.role.split(" — ");
  // The live classroom has the longest copy: drop the "(WebRTC)" suffix from the big title (the
  // domain and tech already say it) and show one row of tech, so its button stays inside the card.
  const title = p.title.replace(/\s*\(.*\)/, "");
  const compact = title !== p.title;
  return (
    <div>
      <p className="label">{p.domain}</p>
      <h3
        className={`mt-2 font-display font-semibold tracking-[-0.035em] text-[#1c2226] ${
          big ? "text-[clamp(1.8rem,2.4vw,2.4rem)] leading-[1.04]" : "text-[26px] leading-[1.08]"
        }`}
      >
        {title}
      </h3>
      <p className="mt-3 line-clamp-2 max-w-[44ch] text-[14px] leading-relaxed text-[#4e555b]">{p.summary}</p>

      <p className="mt-3 flex items-center gap-2 text-[13px]">
        <span className="rounded-full bg-white/60 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.08em] text-accent uppercase">
          My role
        </span>
        <span className="font-medium text-[#1c2226]">{who}</span>
      </p>

      <ul className="mt-4 space-y-1.5">
        {p.highlights.slice(0, 3).map((h) => (
          <li key={h} className="flex gap-2.5 text-[13px] leading-snug text-[#3d4349]">
            <span className="mt-[0.6em] h-px w-3 shrink-0 bg-accent" />
            <span className="line-clamp-1">{h}</span>
          </li>
        ))}
      </ul>

      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Tech used">
        {p.tech.slice(0, compact ? 4 : 5).map((t) => (
          <li key={t} className="rounded-full border border-white/80 bg-white/50 px-2.5 py-1 font-mono text-[11px] text-[#3d4349]">
            {t}
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <p className="flex items-baseline gap-2">
          <span className="font-display text-2xl font-semibold tracking-[-0.03em] text-accent">{p.stat.value}</span>
          <span className="text-[13px] text-[#4e555b]">{p.stat.label}</span>
        </p>
        {p.slug && <CaseStudyLink slug={p.slug} />}
        {p.url && (
          <a
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#1c2226] underline-offset-4 hover:underline"
          >
            Live site <ArrowUpRight className="h-4 w-4" />
          </a>
        )}
      </div>
    </div>
  );
}

/** The demo in a glass pill-shaped frame, like a product on a stand. */
function Stage({ p, delay = 0 }: { p: Project; delay?: number }) {
  // The demo is a whole animated mini app: mount it once the card has opened, so it never
  // competes with the opening animation, then fade it in.
  const [ready, setReady] = useState(delay === 0);
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setReady(true), delay);
    return () => clearTimeout(t);
  }, [delay, ready]);
  return (
    <div className="relative flex h-full items-center justify-center">
      <span
        aria-hidden
        className="absolute inset-x-0 inset-y-[4%] rounded-full border border-white/90 bg-[radial-gradient(ellipse_at_50%_40%,rgba(255,255,255,0.5),rgba(255,255,255,0.08)_70%)] shadow-[inset_0_0_0_6px_rgba(255,255,255,0.14)]"
      />
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={ready ? { opacity: 1, y: 0, scale: 1 } : undefined}
        transition={{ duration: 0.4, ease: EASE }}
        className="relative w-[86%] overflow-hidden rounded-2xl shadow-[0_28px_50px_-30px_rgba(20,20,30,0.55)]"
      >
        {ready ? (
          <Fit>
            <Visual p={p} />
          </Fit>
        ) : (
          <div className="aspect-[16/10] w-full" />
        )}
      </motion.div>
    </div>
  );
}

export default function ProjectAccordion({ items }: { items: Project[] }) {
  const isLg = useMediaQuery("(min-width: 1024px)");
  return isLg ? <Row items={items} /> : <Stack items={items} />;
}

/** Desktop: tabs in a row, one open. */
function Row({ items }: { items: Project[] }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(0);
  const rowRef = useRef<HTMLDivElement>(null);
  // Width the open card ends up at. Its content is laid out at this width from the start, so
  // while the card widens it only reveals the content (like a curtain) instead of re-flowing it.
  const [openW, setOpenW] = useState(0);
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const measure = () => setOpenW(row.clientWidth - (items.length - 1) * (TAB_W + GAP));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(row);
    return () => ro.disconnect();
  }, [items.length]);
  // Hover intent: open a tab only when the pointer settles on it, not while sweeping across.
  const hover = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(hover.current), []);
  const choose = (i: number) => setOpen(i);

  // Auto-play: the next project opens every AUTO_MS. Paused while the pointer is over the cards,
  // while a card has keyboard focus, while the section is off screen or the tab is hidden, and
  // never for reduced motion. The thin line along the open card shows the time left.
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    io.observe(row);
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  // The progress line itself is the timer: when its animation ends the next project opens, so
  // pausing (animation-play-state) and resuming always stay in step with what the line shows.
  const paused = hovering || focused || !inView || !tabVisible;
  const next = () => setOpen((o) => (o + 1) % items.length);

  // The card that just closed keeps its content (faded out) until the slide has finished, so its
  // demo — a whole animated mini app — is torn down after the motion, not in the middle of it.
  const [closing, setClosing] = useState<number | null>(null);
  const lastOpen = useRef(open);
  useEffect(() => {
    if (lastOpen.current === open) return;
    setClosing(lastOpen.current);
    lastOpen.current = open;
    const t = setTimeout(() => setClosing(null), SLIDE_MS + 80);
    return () => clearTimeout(t);
  }, [open]);

  // Layout without layout animation: every card is the open card's full width, absolutely placed.
  // Opening a card only changes each card's translateX (GPU-composited) and how much of it its
  // clip-path shows — the browser never re-lays-out the row mid-transition, so it stays smooth.
  const xs: number[] = [];
  let x = 0;
  items.forEach((_, i) => {
    xs.push(x);
    x += (i === open ? openW : TAB_W) + GAP;
  });
  const motionStyle = reduce
    ? undefined
    : `transform ${SLIDE_MS}ms ${SLIDE_EASE}, clip-path ${SLIDE_MS}ms ${SLIDE_EASE}`;

  return (
    <div className="shell mt-10 md:mt-14">
      <div
        ref={rowRef}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
        }}
        className="relative h-[clamp(480px,68vh,580px)]"
      >
        {openW > 0 &&
          items.map((p, i) => {
            const on = i === open;
            const showContent = on || i === closing;
            const t = THEMES[p.visual];
            const hidden = on ? 0 : openW - TAB_W; // px of the card clipped away on the right
            return (
              <article
                key={p.title}
                onMouseEnter={() => {
                  clearTimeout(hover.current);
                  hover.current = setTimeout(() => choose(i), HOVER_INTENT_MS);
                }}
                onMouseLeave={() => clearTimeout(hover.current)}
                className="absolute inset-y-0 left-0 overflow-hidden rounded-[30px] will-change-transform"
                style={{
                  width: openW,
                  transform: `translate3d(${xs[i]}px,0,0)`,
                  clipPath: `inset(0 ${hidden}px 0 0 round 30px)`,
                  transition: motionStyle,
                  background: t.tab,
                }}
              >
                {/* The open colour fades in over the tab colour (gradients themselves can't be animated) */}
                <span
                  aria-hidden
                  className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${on ? "opacity-100" : "opacity-0"}`}
                  style={{ background: t.open }}
                />
                <span className="absolute top-5 left-5 z-10 font-mono text-[11px] tracking-[0.08em] text-[#6d665f]">
                  {String(i + 1).padStart(2, "0")}
                </span>

                {/* Closed: glass icon + vertical title in the visible 104px strip (a button, so
                    keyboard users can open it too) */}
                <button
                  type="button"
                  onClick={() => choose(i)}
                  onFocus={() => choose(i)}
                  aria-expanded={on}
                  aria-label={`Show ${p.title}`}
                  tabIndex={on ? -1 : 0}
                  className={`absolute inset-y-0 left-0 cursor-pointer transition-opacity duration-200 ${on ? "pointer-events-none opacity-0" : "opacity-100"}`}
                  style={{ width: TAB_W }}
                >
                  <span className="absolute top-12 left-1/2 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full border border-white bg-white/35 shadow-[inset_0_0_0_4px_rgba(255,255,255,0.25)]">
                    <t.Icon className="h-6 w-6 text-[#1f1b18]" strokeWidth={1.6} />
                  </span>
                  <span className="absolute bottom-6 left-1/2 -translate-x-1/2 rotate-180 font-display text-[14px] font-semibold whitespace-nowrap text-[#1f1b18] [writing-mode:vertical-rl]">
                    {p.title.replace(/\s*\(.*\)/, "")}
                  </span>
                </button>

                {/* Open: copy on the left, the demo on its glass stand on the right */}
                {showContent && (
                  <motion.div
                    initial={{ opacity: 0, x: 12 }}
                    animate={on ? { opacity: 1, x: 0 } : { opacity: 0, x: 0 }}
                    transition={on ? { duration: 0.35, ease: EASE, delay: reduce ? 0 : 0.12 } : { duration: 0.15 }}
                    className={`absolute inset-0 grid grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] gap-6 p-8 pt-14 ${on ? "" : "pointer-events-none"}`}
                  >
                    {!reduce && on && <CornerSilk />}
                    {/* Time left until the next project opens: a spider running along the bottom,
                        its silk trail is the progress (freezes mid-stride while paused) */}
                    {!reduce && on && <ProgressSpider key={open} duration={AUTO_MS} paused={paused} onDone={next} />}
                    <div className="flex flex-col justify-center">
                      <Copy p={p} big />
                    </div>
                    <Stage p={p} delay={reduce ? 0 : SLIDE_MS} />
                  </motion.div>
                )}
              </article>
            );
          })}
      </div>
    </div>
  );
}

/** Phones and tablets: the same cards stacked, opening downward. */
function Stack({ items }: { items: Project[] }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(0);
  return (
    <div className="shell mt-8 flex flex-col gap-3">
      {items.map((p, i) => {
        const on = i === open;
        const t = THEMES[p.visual];
        return (
          <article
            key={p.title}
            className="relative overflow-hidden rounded-[26px] border border-white/90 shadow-[0_18px_34px_-28px_rgba(40,30,20,0.4)]"
            style={{ background: on ? t.open : t.tab }}
          >
            <button
              type="button"
              onClick={() => setOpen(on ? -1 : i)}
              aria-expanded={on}
              className="flex w-full cursor-pointer items-center gap-4 px-5 py-4 text-left"
            >
              <span className="font-mono text-[11px] tracking-[0.08em] text-[#6d665f]">{String(i + 1).padStart(2, "0")}</span>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white bg-white/35">
                <t.Icon className="h-5 w-5 text-[#1f1b18]" strokeWidth={1.6} />
              </span>
              <span className="flex-1 font-display text-[16px] font-semibold text-[#1f1b18]">{p.short}</span>
              <Plus className={`h-5 w-5 transition-transform duration-300 ${on ? "rotate-45" : ""}`} />
            </button>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.32, ease: EASE }}
                  className="overflow-hidden"
                >
                  <div className="relative px-5 pb-6">
                    {!reduce && <CornerSilk />}
                    <div className="relative mb-6">
                      <Copy p={p} big={false} />
                    </div>
                    <div className="relative overflow-hidden rounded-2xl shadow-[0_24px_40px_-28px_rgba(20,20,30,0.5)]">
                      <Later delay={reduce ? 0 : 320} placeholder={<div className="aspect-[16/10] w-full bg-white/40" />}>
                        <Fit base={420}>
                          <Visual p={p} />
                        </Fit>
                      </Later>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </article>
        );
      })}
    </div>
  );
}
