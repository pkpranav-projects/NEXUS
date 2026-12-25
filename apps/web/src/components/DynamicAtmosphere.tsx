"use client";

import { useEffect, useRef } from "react";

interface DynamicAtmosphereProps {
  /** Normalized scroll progress 0..1 */
  progress: number;
  /** Explicit theme polarity: dark or light (never flips unexpectedly on scroll!) */
  theme: "dark" | "light";
  /** Whether to apply a softer calm opacity behind authenticated reading views */
  subtle?: boolean;
}

/**
 * Scroll-driven cartographic meridian & signal-node canvas.
 * Reacts purely to scroll position (no cursor tracking) for calm, deliberate motion.
 */
export function DynamicAtmosphere({ progress, theme, subtle = false }: DynamicAtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(progress);
  const themeRef = useRef(theme);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let raf = 0;
    let renderedProgress = progressRef.current;

    const nodes = Array.from({ length: 30 }, (_, i) => {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 0.14 + ((i * 0.173) % 0.44);
      return {
        a,
        r,
        turn: (i % 2 === 0 ? 1 : -1) * (1.2 + (i % 4) * 0.45),
        size: 1.5 + (i % 3) * 0.85,
        parallax: 0.6 + (i % 4) * 0.35,
      };
    });

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas!.width = Math.floor(width * dpr);
      canvas!.height = Math.floor(height * dpr);
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawFrame(p: number) {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const isLight = themeRef.current === "light";
      const inkRgb = isLight ? "17, 29, 56" : "238, 229, 211";
      const accentRgb = isLight ? "22, 77, 214" : "128, 170, 255";
      const baseAlpha = subtle ? (isLight ? 0.065 : 0.07) : isLight ? 0.11 : 0.15;

      const minDim = Math.min(width, height);
      const cx = width * (0.52 - Math.sin(p * Math.PI) * 0.16);
      const cy = height * (0.48 + Math.cos(p * Math.PI * 2) * 0.1);

      // Concentric celestial meridian ellipses reacting to scroll
      ctx.lineWidth = 1;
      for (let i = 1; i <= 5; i++) {
        const radius = minDim * (0.16 + i * 0.12 + p * 0.08);
        ctx.strokeStyle = `rgba(${inkRgb}, ${baseAlpha * (0.95 - i * 0.13)})`;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy + (p - 0.5) * 40 * (i % 2 === 0 ? 1 : -1),
          radius * (1.12 + Math.sin(p * 3.14 + i) * 0.1),
          radius * (0.64 + Math.cos(p * 2.4 + i) * 0.12),
          p * 0.85 * (i % 2 === 0 ? 1 : -1) + i * 0.16,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      // Sweeping scroll-shifted latitude arcs
      ctx.strokeStyle = `rgba(${inkRgb}, ${baseAlpha * 0.6})`;
      for (let j = -1; j <= 1; j++) {
        const yOff = cy + j * minDim * 0.24 + (p - 0.5) * 190 * j;
        ctx.beginPath();
        ctx.moveTo(-20, yOff);
        ctx.quadraticCurveTo(
          cx,
          yOff + Math.sin(p * Math.PI * 2 + j) * 75,
          width + 20,
          yOff - j * 45 + (p - 0.5) * 60
        );
        ctx.stroke();
      }

      // Scroll-orbiting signal constellation nodes & proximity edges
      const projected = nodes.map((n) => {
        const angle = n.a + p * n.turn;
        const px = cx + Math.cos(angle) * minDim * n.r * 1.4;
        const py = cy + Math.sin(angle) * minDim * n.r * 0.94 - (p - 0.5) * 140 * n.parallax;
        return { x: px, y: py, size: n.size };
      });

      ctx.lineWidth = 0.75;
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const a = projected[i]!;
          const b = projected[j]!;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 140) {
            ctx.strokeStyle = `rgba(${accentRgb}, ${(1 - d / 140) * baseAlpha * 1.2})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (let i = 0; i < projected.length; i++) {
        const pt = projected[i]!;
        ctx.fillStyle =
          i % 4 === 0
            ? `rgba(${accentRgb}, ${baseAlpha * 4.5})`
            : `rgba(${inkRgb}, ${baseAlpha * 2.9})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function tick() {
      const target = progressRef.current;
      // Smooth spring-like scroll damping (no cursor input at all!)
      renderedProgress += (target - renderedProgress) * (reduceMotion ? 1 : 0.12);
      drawFrame(renderedProgress);
      if (!reduceMotion) {
        raf = requestAnimationFrame(tick);
      }
    }

    resize();
    if (reduceMotion) {
      drawFrame(progressRef.current);
      const onScrollStatic = () => drawFrame(progressRef.current);
      window.addEventListener("scroll", onScrollStatic, { passive: true });
      window.addEventListener("resize", () => {
        resize();
        drawFrame(progressRef.current);
      });
      return () => {
        window.removeEventListener("scroll", onScrollStatic);
      };
    }

    tick();
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [subtle]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0"
      />
      <svg
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-0 opacity-[0.045] mix-blend-overlay"
      >
        <filter id="nx-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#nx-grain)" />
      </svg>
    </>
  );
}
