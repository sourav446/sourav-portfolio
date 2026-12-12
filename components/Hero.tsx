"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ArrowUpRight, FileText, MessageCircle, Sparkles } from "lucide-react";
import { openResume } from "@/components/ResumeModal";
import { whenIntroDone } from "@/components/Intro";
import { EASE } from "@/components/motion/Reveal";
import { openContact } from "@/components/Contact";
import Magnetic from "@/components/motion/Magnetic";
import FillButton from "@/components/motion/FillButton";
import ExperienceText from "@/components/ExperienceText";
import { CAREER_START_LABEL } from "@/lib/experience";
import { useFinePointer } from "@/components/motion/useFinePointer";
import { useMediaQuery } from "@/components/motion/useMediaQuery";

// Transparent WebP (background already removed) — keep it WebP/PNG so the transparency survives.
const PORTRAIT = "/Images/sourav-portrait.webp";

// Core four first (as in the mock), then the rest of the stack so the marquee loop has length.
const HERO_SKILLS = [
  "React.js",
  "Next.js",
  "TypeScript",
  "Node.js",
  "JavaScript",
  "Tailwind CSS",
  "React Query",
  "Zustand",
  "Socket.IO",
  "WebRTC",
  "Redis",
  "REST APIs",
];
const ACCENT_WORDS = ["MERN", "Stack", "Developer."];

/**
 * "MERN Stack Developer." — a one-time smoke reveal on first load: each word drifts
 * up out of a heavy blur and settles, then stays still.
 */
function AccentLine({ play }: { play: boolean }) {
  return (
    <p
      aria-label={ACCENT_WORDS.join(" ")}
      className="mt-3 flex flex-wrap gap-x-[0.3em] md:justify-center desk:justify-start font-serif text-[clamp(1.7rem,2.8vw,2.6rem)] leading-[1.15] tracking-[-0.01em] text-[hsl(18_70%_62%)] italic"
    >
      {ACCENT_WORDS.map((word, i) => (
        <motion.span
          key={word}
          aria-hidden
          initial={{ opacity: 0, y: "40%", scale: 1.08, filter: "blur(14px)" }}
          animate={
            play
              ? { opacity: 1, y: "0%", scale: 1, filter: "blur(0px)" }
              : undefined
          }
          transition={{ duration: 1.2, ease: EASE, delay: 0.35 + i * 0.22 }}
          className="inline-block pb-[0.12em]"
        >
          {word}
        </motion.span>
      ))}
    </p>
  );
}

/**
 * Career timeline under the title: a short line grows from "Feb 2025" to a live, pulsing dot
 * and the live experience ("1 yr 10 mos of experience", from lib/experience.ts).
 */
function ExperienceLine({ play }: { play: boolean }) {
  const start = 0.35 + ACCENT_WORDS.length * 0.22 + 0.2;
  return (
    <motion.p
      initial={{ opacity: 0 }}
      animate={play ? { opacity: 1 } : undefined}
      transition={{ duration: 0.6, ease: EASE, delay: start }}
      className="mt-2 flex items-center gap-2 font-mono text-[11px] tracking-[0.04em] uppercase min-[380px]:gap-2.5 min-[380px]:tracking-[0.1em] sm:gap-3 sm:tracking-[0.14em] md:justify-center desk:justify-start"
    >
      <span className="whitespace-nowrap text-foreground/55">{CAREER_START_LABEL}</span>
      <motion.span
        aria-hidden
        initial={{ scaleX: 0 }}
        animate={play ? { scaleX: 1 } : undefined}
        transition={{ duration: 1.1, ease: EASE, delay: start + 0.1 }}
        className="h-px w-14 min-w-5 origin-left bg-gradient-to-r from-foreground/20 to-accent sm:w-20"
      />
      <span aria-hidden className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inset-0 rounded-full bg-accent/60 motion-safe:animate-ping" />
        <span className="relative h-2 w-2 rounded-full bg-accent" />
      </span>
      <span className="whitespace-nowrap text-foreground">
        <ExperienceText className="font-semibold" /> of experience
      </span>
    </motion.p>
  );
}

/**
 * Endless skills marquee under the buttons. The list is rendered twice so the
 * -50% loop is seamless; edges fade out and hovering pauses it.
 */
function HeroSkills({ play }: { play: boolean }) {
  const row = (copy: number) =>
    HERO_SKILLS.map((skill) => (
      <li
        key={`${copy}-${skill}`}
        aria-hidden={copy > 0 || undefined}
        className="flex shrink-0 items-center gap-6 pr-6 text-sm font-medium whitespace-nowrap text-foreground/60 transition-colors duration-300 hover:text-accent"
      >
        {skill}
        <span aria-hidden className="h-1 w-1 rounded-full bg-accent/70" />
      </li>
    ));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={play ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.8, ease: EASE, delay: 0.8 }}
      className="group mt-8 max-w-xl overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_12%,#000_88%,transparent)]"
    >
      <ul
        aria-label="Skills"
        className="flex w-max animate-[marquee_28s_linear_infinite] group-hover:[animation-play-state:paused]"
      >
        {row(0)}
        {row(1)}
      </ul>
    </motion.div>
  );
}

export default function Hero() {
  // The portrait shows from tablet width up; phones never download it.
  const showPortrait = useMediaQuery("(min-width: 768px)");
  // Entrance plays once the page has hydrated.
  const [ready, setReady] = useState(false);
  useEffect(() => whenIntroDone(() => setReady(true)), []);
  const fine = useFinePointer();

  // Scroll-linked motion as the hero leaves the viewport.
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const p = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    restDelta: 0.0005,
  });
  const line1X = useTransform(p, [0, 1], ["0%", "-10%"]);
  const line3X = useTransform(p, [0, 1], ["0%", "-16%"]);
  const textOpacity = useTransform(p, [0, 0.55], [1, 0]);
  // Phone scroll cue: visible at the top of the page, gone after the first ~120px of scrolling.
  const { scrollY } = useScroll();
  const textY = useTransform(p, [0, 1], ["0%", "-18%"]);
  const portraitY = useTransform(p, [0, 1], ["0%", "-14%"]);
  const portraitScale = useTransform(p, [0, 1], [1, 1.12]);
  const portraitRotate = useTransform(p, [0, 1], [0, -5]);
  const glowScale = useTransform(p, [0, 1], [1, 1.45]);

  // 3D sticker tilt toward the cursor.
  const spring = { stiffness: 110, damping: 18, mass: 0.6 };
  const mx = useSpring(useMotionValue(0), spring);
  const my = useSpring(useMotionValue(0), spring);
  const rotateY = useTransform(mx, (v) => v * 9);
  const rotateX = useTransform(my, (v) => -v * 7);
  const glowX = useTransform(mx, (v) => v * 30);
  const glowY = useTransform(my, (v) => v * 30);

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!fine) return;
    mx.set((e.clientX / window.innerWidth - 0.5) * 2);
    my.set((e.clientY / window.innerHeight - 0.5) * 2);
  };
  const onPointerLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const line = (delay: number) => ({
    initial: { y: "110%" },
    animate: ready ? { y: "0%" } : undefined,
    transition: { duration: 1.1, ease: EASE, delay },
  });
  const fade = (delay: number) => ({
    initial: { opacity: 0, y: 18 },
    animate: ready ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: 0.9, ease: EASE, delay },
  });

  return (
    <section
      id="top"
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      // Exactly one screen on phones (copy only) and desktop; tablets stack copy over the portrait.
      className="relative min-h-[100svh] overflow-hidden md:flex md:flex-col desk:block desk:h-[100svh] desk:min-h-[640px]"
    >
      {/* Phones: warm sunrise background — peach fading into the page cream, with an orange glow top-right */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(170deg,#ffe4d3_0%,#fbeee6_45%,hsl(var(--background))_100%)] md:hidden"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-28 h-80 w-80 rounded-full bg-[radial-gradient(circle,hsl(18_100%_58%/0.32)_0%,transparent_70%)] md:hidden"
      />

      {/* Peach glow behind the portrait */}
      <motion.div
        aria-hidden
        style={{ scale: glowScale, x: glowX, y: glowY }}
        className="pointer-events-none absolute top-[10%] right-[-12%] h-[80vh] w-[80vh] rounded-full bg-[radial-gradient(circle,hsl(18_100%_76%/0.38)_0%,hsl(18_100%_84%/0.17)_40%,transparent_70%)] will-change-transform desk:right-[2%]"
      />

      {/* Copy — phones: centred above the pinned scroll badge; tablet: top; desktop: centred-left */}
      <div className="shell relative z-10 flex min-h-[100svh] flex-col justify-center pt-24 pb-28 md:min-h-0 md:justify-start md:pt-28 md:pb-0 desk:h-full desk:flex-row desk:items-center desk:pt-16">
        <motion.div
          style={{ opacity: textOpacity, y: textY }}
          className="w-full max-w-xl md:mx-auto md:max-w-2xl md:text-center desk:mx-0 desk:max-w-[48%] desk:text-left"
        >
          <motion.span
            {...fade(0.1)}
            className="inline-flex items-center gap-2 text-[13px] font-medium tracking-[0.06em] text-foreground/65 uppercase"
          >
            <Sparkles className="h-4 w-4 text-accent" />
            Available for MERN stack roles
          </motion.span>

          <h1 className="mt-5 text-balance font-display text-[clamp(2.4rem,4.6vw,4.4rem)] leading-[1.06] font-medium tracking-[-0.035em]">
            <motion.span
              style={{ x: line1X }}
              className="block overflow-hidden pb-[0.08em]"
            >
              <motion.span {...line(0.15)} className="block">
                I Build Digital Products That Make an Impact.
              </motion.span>
            </motion.span>
          </h1>

          <motion.div style={{ x: line3X }}>
            <AccentLine play={ready} />
            <ExperienceLine play={ready} />
          </motion.div>

          <motion.p
            {...fade(0.5)}
            className="mt-6 max-w-xl text-base md:mx-auto desk:mx-0 leading-relaxed text-muted-foreground sm:text-[17px]"
          >
            I&apos;m Sourav Gokul V, building responsive, production-ready
            applications with React, Next.js and TypeScript, backed by Node.js,
            Express and MongoDB. From
            e-commerce to real-time WebRTC platforms, I turn complex
            requirements into seamless user experiences.
          </motion.p>

          <motion.div
            {...fade(0.65)}
            className="mt-8 grid grid-cols-2 gap-3 md:flex md:flex-wrap md:items-center md:justify-center desk:justify-start"
          >
            <Magnetic className="col-span-2 md:col-span-1">
              <FillButton
                href="#projects"
                fillClass="hidden"
                className="h-12 w-full border border-foreground/15 bg-background/80 px-6 text-sm font-medium transition-colors duration-300 md:w-auto hover:border-foreground hover:bg-foreground hover:text-background"
              >
                View My Work
                <ArrowUpRight className="h-4 w-4 transition-transform duration-500 ease-out-expo group-hover/fill:translate-x-0.5 group-hover/fill:-translate-y-0.5" />
              </FillButton>
            </Magnetic>
            <Magnetic className="w-full md:w-auto">
              <button
                type="button"
                onClick={openContact}
                className="group inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 md:w-auto rounded-full border border-foreground/15 bg-background/80 px-6 text-sm font-medium transition-colors duration-300 hover:border-foreground hover:bg-foreground hover:text-background"
              >
                Let&apos;s Talk
                <MessageCircle className="h-4 w-4" />
              </button>
            </Magnetic>
            <Magnetic className="w-full md:w-auto">
              <button
                type="button"
                onClick={openResume}
                data-slime=""
                className="group inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 md:w-auto rounded-full bg-foreground px-6 text-sm font-medium text-background shadow-[0_14px_30px_-10px_rgba(0,0,0,0.45)]"
              >
                Resume
                <FileText className="h-4 w-4" />
              </button>
            </Magnetic>
          </motion.div>

          <HeroSkills play={ready} />
        </motion.div>

      </div>

      {/* Portrait — transparent photo used as-is, so the page and peach glow show around it */}
      <motion.div
        style={{ y: portraitY, scale: portraitScale, rotate: portraitRotate }}
        // Tablets: below the copy, rising from the bottom. Desktop: bottom-right. Phones skip it.
        className="hidden origin-bottom md:relative md:mx-auto md:mt-auto md:block md:aspect-[1402/1122] md:w-[70%] desk:absolute desk:right-[4vw] desk:bottom-0 desk:mx-0 desk:mt-0 desk:h-[calc(90%+20px)] desk:w-auto desk:max-w-[78%]"
      >
        <motion.div
          initial={{ opacity: 0, y: 80, scale: 0.96 }}
          animate={ready ? { opacity: 1, y: 0, scale: 1 } : undefined}
          transition={{ duration: 1.4, ease: EASE, delay: 0.3 }}
          style={{ rotateX, rotateY, transformPerspective: 1400 }}
          className="relative h-full w-full [mask-image:linear-gradient(to_bottom,#000_78%,transparent_100%)]"
        >
          {showPortrait && (
            <Image
              src={PORTRAIT}
              alt="Sourav Gokul V"
              fill
              sizes="(min-width: 1024px) 60vw, 70vw"
              loading="eager"
              fetchPriority="high"
              className="object-contain object-bottom"
            />
          )}
        </motion.div>
      </motion.div>
    </section>
  );
}
