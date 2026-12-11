"use client";

import { useEffect, useRef } from "react";

/*
 * Liquid buttons: when the cursor comes within ~1–2 cm of a button marked `data-slime`, the
 * button's own colour flows out of its edge as ONE smooth liquid body (like water with surface
 * tension), reaches the cursor, wraps a mouth around it and keeps biting at it, following it with
 * a slight sticky lag. Further away nothing happens; leave and it slurps back in. The button itself
 * stretches a touch toward the pull and springs back with a small jelly wobble.
 *
 * How it stays seamless: per button, a copy of its pill shape plus a chain of blobs are blurred
 * and thresholded together ("metaball" goo filter), so they melt into one smooth shape with a wet
 * highlight. The inside of the real button is then masked out of that layer, so only the liquid
 * outside the edge shows, flowing straight out of the real button; its text and clicks are untouched.
 *
 * One fixed, click-through SVG layer serves every marked element, and one rAF loop runs only while
 * something is moving. Desktop with a mouse only; off for reduced motion.
 *
 * Mark an element with `data-slime` (colour taken from its background) or `data-slime="#hex"`.
 */

const RANGE = 75; // px from the button's edge (about 1–2 cm) where it reacts
const BLOBS = 14; // pieces of the liquid body, packed close so it never breaks apart
const NS = "http://www.w3.org/2000/svg";
const f1 = (n: number) => n.toFixed(1);

type Blob = { c: SVGCircleElement; x: number; y: number; r: number };
type Target = {
  el: HTMLElement;
  root: SVGGElement; // masked group (hidden while idle)
  mask: SVGMaskElement;
  holeRect: SVGRectElement; // the button's inside, cut out of the layer
  pill: SVGRectElement; // copy of the button's shape inside the goo
  body: Blob[];
  lips: Blob[];
  reach: number;
  cx: number; // the point the mouth holds (eases after the cursor)
  cy: number;
  ux: number;
  uy: number;
  sk: number; // jelly spring: how much the button is stretched
  sv: number;
};

function colorOf(el: HTMLElement) {
  const own = el.dataset.slime;
  if (own) return own;
  const bg = getComputedStyle(el).backgroundColor;
  return !bg || bg === "transparent" || bg.endsWith(", 0)") ? "#0c0c0f" : bg;
}

export default function SlimeLayer() {
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const layer = svg.current;
    if (!layer) return;
    const fine = window.matchMedia("(pointer: fine) and (min-width: 768px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduce.matches) return;

    const make = <T extends SVGElement>(tag: string, parent: Element, attrs: Record<string, string> = {}) => {
      const e = document.createElementNS(NS, tag) as T;
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      parent.appendChild(e);
      return e;
    };

    // Shared "water" filter: blur + alpha threshold melts the shapes into one smooth body, then a
    // soft specular highlight and shadow make it read as wet liquid.
    const defs = make<SVGDefsElement>("defs", layer);
    defs.innerHTML = `
      <filter id="slime-water" x="-60%" y="-150%" width="220%" height="400%" color-interpolation-filters="sRGB">
        <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b"/>
        <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 28 -12" result="goo"/>
        <feGaussianBlur in="goo" stdDeviation="2" result="soft"/>
        <feSpecularLighting in="soft" surfaceScale="6" specularConstant="0.9" specularExponent="32" lighting-color="#ffffff" result="spec">
          <fePointLight x="-300" y="-600" z="500"/>
        </feSpecularLighting>
        <feComposite in="spec" in2="goo" operator="in" result="shine"/>
        <feComposite in="goo" in2="shine" operator="arithmetic" k1="0" k2="1" k3="0.4" k4="0" result="lit"/>
        <feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#000" flood-opacity=".2"/>
      </filter>`;

    const targets = new Map<HTMLElement, Target>();
    let uid = 0;
    const add = (el: HTMLElement) => {
      if (targets.has(el)) return;
      const color = colorOf(el);
      const id = `slime-hole-${uid++}`;
      // Mask: everything visible except the button's own inside (inset a hair so the liquid
      // overlaps the edge and there is no seam)
      const mask = make<SVGMaskElement>("mask", defs, { id, maskUnits: "userSpaceOnUse", x: "-10000", y: "-10000", width: "30000", height: "30000" });
      make("rect", mask, { x: "-10000", y: "-10000", width: "30000", height: "30000", fill: "#fff" });
      const holeRect = make<SVGRectElement>("rect", mask, { fill: "#000" });
      const root = make<SVGGElement>("g", layer, { mask: `url(#${id})`, style: "display:none" });
      const goo = make<SVGGElement>("g", root, { filter: "url(#slime-water)", fill: color });
      const pill = make<SVGRectElement>("rect", goo);
      const blob = () => ({ c: make<SVGCircleElement>("circle", goo, { r: "0" }), x: 0, y: 0, r: 0 });
      targets.set(el, {
        el,
        root,
        mask,
        holeRect,
        pill,
        body: Array.from({ length: BLOBS }, blob),
        lips: [blob(), blob()],
        reach: 0,
        cx: 0,
        cy: 0,
        ux: 0,
        uy: 1,
        sk: 0,
        sv: 0,
      });
    };
    const scan = () => {
      document.querySelectorAll<HTMLElement>("[data-slime]").forEach(add);
      targets.forEach((t, el) => {
        if (!el.isConnected) {
          t.root.remove();
          t.mask.remove();
          targets.delete(el);
        }
      });
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });

    let mouse: { x: number; y: number } | null = null;
    let lastMove = 0;
    let raf = 0;
    let last = performance.now();

    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      let busy = t - lastMove < 1200;

      targets.forEach((tg) => {
        const r = tg.el.getBoundingClientRect();
        const visible = r.width > 0 && r.bottom > 0 && r.top < window.innerHeight;
        const rr = Math.min(r.height, r.width) / 2;
        const midY = r.top + r.height / 2;

        // Within reach?
        let want = 0;
        if (mouse && visible) {
          const inside = mouse.x >= r.left && mouse.x <= r.right && mouse.y >= r.top && mouse.y <= r.bottom;
          const qx = Math.max(r.left + rr, Math.min(r.right - rr, mouse.x));
          const edge = Math.hypot(mouse.x - qx, mouse.y - midY) - rr;
          if (!inside && edge < RANGE) {
            want = 1;
            if (tg.reach < 0.02) {
              tg.cx = qx;
              tg.cy = midY;
            }
          }
        }
        tg.reach += (want - tg.reach) * Math.min(1, dt * (want > tg.reach ? 5 : 8));

        // Jelly stretch of the real button toward the pull
        const skWant = tg.reach * 0.04;
        tg.sv += (200 * (skWant - tg.sk) - 12 * tg.sv) * dt;
        tg.sk += tg.sv * dt;

        const k = tg.reach;
        if (k < 0.01 && Math.abs(tg.sk) < 0.0008 && Math.abs(tg.sv) < 0.002) {
          if (tg.root.style.display !== "none") {
            tg.root.style.display = "none";
            tg.el.style.transform = "";
            tg.sk = 0;
            tg.sv = 0;
            tg.body.forEach((b) => ((b.r = 0), b.c.setAttribute("r", "0")));
            tg.lips.forEach((b) => ((b.r = 0), b.c.setAttribute("r", "0")));
          }
          return;
        }
        busy = true;
        tg.root.style.display = "";

        // The mouth eases after the cursor (sticky, like it is watching it)
        if (want > 0 && mouse) {
          const e = Math.min(1, dt * 10);
          tg.cx += (mouse.x - tg.cx) * e;
          tg.cy += (mouse.y - tg.cy) * e;
        }
        const qx = Math.max(r.left + rr, Math.min(r.right - rr, tg.cx));
        let ux = tg.cx - qx;
        let uy = tg.cy - midY;
        const ul = Math.hypot(ux, uy) || 1;
        ux /= ul;
        uy /= ul;
        tg.ux += (ux - tg.ux) * Math.min(1, dt * 10);
        tg.uy += (uy - tg.uy) * Math.min(1, dt * 10);
        const nl = Math.hypot(tg.ux, tg.uy) || 1;
        const dx = tg.ux / nl;
        const dy = tg.uy / nl;
        const nx = -dy;
        const ny = dx;

        const sk = tg.sk;
        const a = 1 + sk * dx * dx - 0.45 * sk * nx * nx;
        const b = sk * dx * dy - 0.45 * sk * nx * ny;
        const d2 = 1 + sk * dy * dy - 0.45 * sk * ny * ny;
        const sh = sk * 40;
        tg.el.style.transform = `matrix(${a.toFixed(4)},${b.toFixed(4)},${b.toFixed(4)},${d2.toFixed(4)},${(dx * sh).toFixed(2)},${(dy * sh).toFixed(2)})`;

        // Button shape: in the goo (to melt with the liquid) and as the hole cut out of the layer
        const setPill = (el: SVGRectElement, inset: number) => {
          el.setAttribute("x", f1(r.left + inset));
          el.setAttribute("y", f1(r.top + inset));
          el.setAttribute("width", f1(Math.max(0, r.width - inset * 2)));
          el.setAttribute("height", f1(Math.max(0, r.height - inset * 2)));
          el.setAttribute("rx", f1(Math.max(0, rr - inset)));
        };
        setPill(tg.pill, 0);
        setPill(tg.holeRect, 1.5);

        // One continuous body from the edge to the cursor: thick at the button, a neck, a mouth
        const sx = qx + dx * rr * 0.5;
        const sy = midY + dy * rr * 0.5;
        const ex = sx + (tg.cx - sx) * k;
        const ey = sy + (tg.cy - sy) * k;
        const len = Math.hypot(ex - sx, ey - sy);
        const cxm = (sx + ex) / 2 + nx * Math.sin(t / 420) * len * 0.06;
        const cym = (sy + ey) / 2 + ny * Math.sin(t / 420) * len * 0.06 + len * 0.05;
        const scale = Math.min(1, rr / 26); // smaller buttons (the coin) get a smaller liquid
        tg.body.forEach((d, i) => {
          const u = i / (BLOBS - 1);
          const v = 1 - u;
          const tx = v * v * sx + 2 * v * u * cxm + u * u * ex;
          const ty = v * v * sy + 2 * v * u * cym + u * u * ey;
          const f = Math.min(1, dt * (24 - i * 0.6));
          d.x += (tx - d.x) * f;
          d.y += (ty - d.y) * f;
          const neck = Math.max(6 * scale, rr * 0.6 * Math.pow(v, 1.2));
          const mouth = 11 * scale * Math.max(0, (u - 0.7) / 0.3) ** 1.4;
          const tr = k > 0.02 ? Math.max(neck, mouth + 4 * scale * (u > 0.7 ? 1 : 0)) * (0.55 + 0.45 * k) + Math.sin(t / 160 + i * 0.7) * 0.5 : 0;
          d.r += (tr - d.r) * Math.min(1, dt * 12);
          d.c.setAttribute("cx", f1(d.x));
          d.c.setAttribute("cy", f1(d.y));
          d.c.setAttribute("r", f1(Math.max(0, d.r)));
        });
        // Lips close around the cursor and keep biting
        const bite = (Math.sin(t / 110) + 1) / 2;
        tg.lips.forEach((l, i) => {
          const side = i ? 1 : -1;
          const open = (8 + 4 * bite) * scale;
          const tx = ex + dx * 5 * scale + nx * side * open;
          const ty = ey + dy * 5 * scale + ny * side * open;
          const f = Math.min(1, dt * 18);
          l.x += (tx - l.x) * f;
          l.y += (ty - l.y) * f;
          const tr = k > 0.6 ? 7.5 * scale * ((k - 0.6) / 0.4) : 0;
          l.r += (tr - l.r) * Math.min(1, dt * 12);
          l.c.setAttribute("cx", f1(l.x));
          l.c.setAttribute("cy", f1(l.y));
          l.c.setAttribute("r", f1(Math.max(0, l.r)));
        });
      });
      raf = busy ? requestAnimationFrame(frame) : 0;
    };

    const wake = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mouse = { x: e.clientX, y: e.clientY };
      lastMove = performance.now();
      wake();
    };
    const onLeave = () => {
      mouse = null;
      wake();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    window.addEventListener("scroll", wake, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("scroll", wake);
      targets.forEach((t) => {
        t.root.remove();
        t.el.style.transform = "";
      });
      defs.remove();
    };
  }, []);

  return <svg ref={svg} aria-hidden className="pointer-events-none fixed inset-0 z-[60] h-full w-full overflow-visible" />;
}
