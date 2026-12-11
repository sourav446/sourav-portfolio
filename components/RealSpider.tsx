"use client";

import { forwardRef, useId, useImperativeHandle, useRef } from "react";

/*
 * A realistic spider seen from above (SVG <g>), shared by the Projects timer and the Skills web.
 * Brown-black body with a patterned, hairy abdomen, eight eyes, fangs and twitching palps, and
 * eight banded, hairy legs.
 *
 * Gait: two alternating sets of four legs (L1 R2 L3 R4 / R1 L2 R3 L4). A planted foot stays put
 * while the body moves past it, then lifts and swings forward; knees come from 2-bone IK.
 * The parent drives it every frame through the ref: `update(x, y, heading, dist, time)` —
 * `dist` is how far it has walked (in body units), which sets where each leg is in its step.
 * Drawn facing +x at ~100px across; `scale` shrinks it.
 */

export type RealSpiderHandle = {
  /** Place the spider at (x, y) facing `heading` (radians), legs posed for `dist` walked. */
  update: (x: number, y: number, heading: number, dist: number, time: number) => void;
};

export const STRIDE = 13; // body units travelled per half gait cycle

// Hip on the cephalothorax edge, resting foot position, femur (a) and lower-leg (b) lengths.
const LEGS = [
  { hx: 6, hy: 6.5, rx: 40, ry: 30, a: 20, b: 28 },
  { hx: 3.5, hy: 8.5, rx: 20, ry: 42, a: 18, b: 27 },
  { hx: -0.5, hy: 8.8, rx: -8, ry: 42, a: 18, b: 26 },
  { hx: -4.5, hy: 7.5, rx: -34, ry: 34, a: 21, b: 29 },
];
const SIDES = [-1, 1] as const; // -1 = upper side of the body, 1 = lower

/** Knee position for a hip→foot reach with segment lengths a, b, bending outward (side s). */
function knee(hx: number, hy: number, fx: number, fy: number, a: number, b: number, s: number) {
  const d = Math.min(Math.hypot(fx - hx, fy - hy), a + b - 0.5);
  const ang = Math.atan2(fy - hy, fx - hx);
  const A = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  return [hx + Math.cos(ang + s * A) * a, hy + Math.sin(ang + s * A) * a] as const;
}

const f1 = (n: number) => n.toFixed(1);

const RealSpider = forwardRef<RealSpiderHandle, { scale: number }>(function RealSpider({ scale }, ref) {
  const uid = useId().replace(/:/g, "");
  const body = useRef<SVGGElement>(null);
  const legPaths = useRef<SVGPathElement[][]>([]); // per leg: [hairs, base, bands, tarsus]
  const palps = useRef<(SVGPathElement | null)[]>([]);

  useImperativeHandle(
    ref,
    () => ({
      update(x, y, heading, dist, t) {
        let n = 0;
        for (const s of SIDES) {
          LEGS.forEach((c, i) => {
            const paths = legPaths.current[n++];
            if (!paths) return;
            const group = (i + (s > 0 ? 1 : 0)) % 2;
            const cyc = (((dist / STRIDE + group) % 2) + 2) % 2;
            let off: number;
            let lift = 0;
            if (cyc < 1) {
              off = STRIDE * (0.5 - cyc); // planted: slides back as the body moves forward
            } else {
              const u = cyc - 1;
              off = STRIDE * (-0.5 + u * u * (3 - 2 * u)); // swinging forward
              lift = Math.sin(Math.PI * u);
            }
            const hy = s * c.hy;
            const fx = c.rx + off;
            const fy = s * (c.ry + lift * 3);
            const [kx, ky] = knee(c.hx, hy, fx, fy, c.a, c.b, s);
            const ax = kx + (fx - kx) * 0.72;
            const ay = ky + (fy - ky) * 0.72 + s * 1.2;
            const d = `M${c.hx} ${hy}L${f1(kx)} ${f1(ky)}L${f1(ax)} ${f1(ay)}`;
            paths[0].setAttribute("d", d);
            paths[1].setAttribute("d", d);
            paths[2].setAttribute("d", d);
            paths[3].setAttribute("d", `M${f1(ax)} ${f1(ay)}L${f1(fx)} ${f1(fy)}`);
          });
        }
        const w = Math.sin(t / 140) * 1.4; // palps twitch
        palps.current[0]?.setAttribute("d", `M10 -3.4 L15 ${f1(-6 + w)} L19.5 ${f1(-5.2 + w)}`);
        palps.current[1]?.setAttribute("d", `M10 3.4 L15 ${f1(6 - w)} L19.5 ${f1(5.2 - w)}`);
        body.current?.setAttribute(
          "transform",
          `translate(${f1(x)} ${y.toFixed(2)}) rotate(${f1((heading * 180) / Math.PI)}) scale(${scale})`,
        );
      },
    }),
    [scale],
  );

  const legEls = SIDES.flatMap((s) =>
    LEGS.map((_, i) => {
      const n = (s > 0 ? 4 : 0) + i;
      const set = (k: number) => (el: SVGPathElement | null) => {
        if (!el) return;
        (legPaths.current[n] ||= [])[k] = el;
      };
      const w = i === 3 ? 2.9 : 2.6;
      return (
        <g key={n} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path ref={set(0)} stroke="#3a2b21" strokeWidth={4.4} strokeDasharray=".35 1.1" opacity={0.55} />
          <path ref={set(1)} stroke="#1f1712" strokeWidth={w} />
          <path ref={set(2)} stroke="#8c6b52" strokeWidth={w} strokeDasharray="1.6 6.5" opacity={0.85} />
          <path ref={set(3)} stroke="#1a130f" strokeWidth={1.3} />
        </g>
      );
    }),
  );

  return (
    <>
      <defs>
        <radialGradient id={`${uid}a`} cx="38%" cy="34%" r="72%">
          <stop offset="0" stopColor="#7a5f4b" />
          <stop offset=".5" stopColor="#3a2b21" />
          <stop offset="1" stopColor="#140e0a" />
        </radialGradient>
        <radialGradient id={`${uid}c`} cx="42%" cy="36%" r="70%">
          <stop offset="0" stopColor="#6e5644" />
          <stop offset=".6" stopColor="#33261e" />
          <stop offset="1" stopColor="#17110d" />
        </radialGradient>
        <radialGradient id={`${uid}s`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="rgba(40,28,20,.3)" />
          <stop offset="1" stopColor="rgba(40,28,20,0)" />
        </radialGradient>
      </defs>
      <g ref={body} transform={`scale(${scale})`}>
        <ellipse cx="-6" cy="6" rx="46" ry="30" fill={`url(#${uid}s)`} />
        {legEls}
        {/* Abdomen: hairy edge, pale heart stripe, chevrons, spots, spinnerets */}
        <ellipse cx="-24" cy="0" rx="18" ry="13" fill={`url(#${uid}a)`} />
        <ellipse cx="-24" cy="0" rx="18.4" ry="13.4" fill="none" stroke="#4a382b" strokeWidth="1.6" strokeDasharray=".5 1.3" opacity=".75" />
        <path d="M-12 0 L-36 0" stroke="#c9a785" strokeWidth="2.2" opacity=".35" strokeLinecap="round" />
        <path
          d="M-15 -4 L-19 0 L-15 4 M-21 -5 L-25 0 L-21 5 M-27 -4.5 L-31 0 L-27 4.5 M-33 -3 L-36 0 L-33 3"
          stroke="#d9b896"
          strokeWidth="1"
          fill="none"
          opacity=".55"
          strokeLinejoin="round"
        />
        <g fill="#e8cfb4" opacity=".55">
          <circle cx="-17" cy="-6" r=".8" />
          <circle cx="-17" cy="6" r=".8" />
          <circle cx="-26" cy="-7.5" r=".7" />
          <circle cx="-26" cy="7.5" r=".7" />
        </g>
        <ellipse cx="-27" cy="-6" rx="7" ry="2.6" fill="#fff" opacity=".1" />
        <path d="M-41.5 -1 l-2 -.6 M-41.5 1 l-2 .6" stroke="#2a1f19" strokeWidth=".9" strokeLinecap="round" />
        <rect x="-8" y="-2.4" width="4" height="4.8" rx="2" fill="#241a14" />
        {/* Palps */}
        <path ref={(el) => void (palps.current[0] = el)} stroke="#2a1f19" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <path ref={(el) => void (palps.current[1] = el)} stroke="#2a1f19" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        {/* Cephalothorax: grooves, fovea, eight eyes, fangs */}
        <ellipse cx="1" cy="0" rx="11" ry="9.5" fill={`url(#${uid}c)`} />
        <ellipse cx="1" cy="0" rx="11.3" ry="9.8" fill="none" stroke="#3d2e24" strokeWidth="1.2" strokeDasharray=".4 1.2" opacity=".8" />
        <path d="M1 0 L-8 -6 M1 0 L-9 0 M1 0 L-8 6 M1 0 L-2 -8.5 M1 0 L-2 8.5 M1 0 L6 -8 M1 0 L6 8" stroke="#1a130f" strokeWidth=".6" opacity=".55" />
        <ellipse cx="-2.5" cy="0" rx="1.6" ry=".6" fill="#120c09" />
        <path d="M-4 0 L9 0" stroke="#b9977a" strokeWidth="1.6" opacity=".25" strokeLinecap="round" />
        <g fill="#0a0706">
          <circle cx="10" cy="-1.7" r="1.35" />
          <circle cx="10" cy="1.7" r="1.35" />
          <circle cx="8.6" cy="-4" r=".8" />
          <circle cx="8.6" cy="4" r=".8" />
          <circle cx="6.8" cy="-2.4" r=".75" />
          <circle cx="6.8" cy="2.4" r=".75" />
          <circle cx="6.2" cy="-5" r=".6" />
          <circle cx="6.2" cy="5" r=".6" />
        </g>
        <circle cx="10.3" cy="-2.1" r=".38" fill="#fff" opacity=".8" />
        <circle cx="10.3" cy="1.3" r=".38" fill="#fff" opacity=".8" />
        <path d="M11.5 -2.2 q2.6 -.4 3.4 -1.4 M11.5 2.2 q2.6 .4 3.4 1.4" stroke="#1b130f" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </g>
    </>
  );
});

export default RealSpider;
