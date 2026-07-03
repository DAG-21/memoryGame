"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";

export type DuelConfettiHandle = {
  fire: (kind: "match" | "win") => void;
};

const COLORS = ["#FF5C8A", "#4DD4FF", "#45E0A8", "#FFC94D", "#B98CFF", "#7C5CFF"];

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  c: string;
  rot: number;
  vr: number;
};

const DuelConfetti = forwardRef<DuelConfettiHandle>(function DuelConfetti(_props, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | undefined>(undefined);

  useImperativeHandle(ref, () => ({
    fire(kind) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const w = (canvas.width = canvas.offsetWidth);
      const h = (canvas.height = canvas.offsetHeight);
      const n = kind === "win" ? 180 : 55;
      const parts: Particle[] = [];
      for (let i = 0; i < n; i += 1) {
        parts.push({
          x: Math.random() * w,
          y: kind === "win" ? -20 - Math.random() * 60 : h * 0.4 + Math.random() * 60,
          vx: (Math.random() - 0.5) * 7,
          vy: kind === "win" ? Math.random() * 3 + 2 : -(Math.random() * 9 + 4),
          r: Math.random() * 7 + 4,
          c: COLORS[i % COLORS.length],
          rot: Math.random() * 6,
          vr: (Math.random() - 0.5) * 0.35,
        });
      }

      let frame = 0;
      const max = kind === "win" ? 150 : 75;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);

      const step = () => {
        ctx.clearRect(0, 0, w, h);
        for (const p of parts) {
          p.vy += 0.16;
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vr;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = Math.max(0, 1 - frame / max);
          ctx.fillStyle = p.c;
          ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.62);
          ctx.restore();
        }
        frame += 1;
        if (frame < max) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          ctx.clearRect(0, 0, w, h);
        }
      };
      step();
    },
  }));

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[60] h-full w-full"
    />
  );
});

export default DuelConfetti;
