import React, { useEffect, useRef } from 'react';

interface ConfettiCanvasProps {
  active: boolean;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  sizeW: number;
  sizeH: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  tiltAngle: number;
  tiltSpeed: number;
  opacity: number;
  life: number;
  maxLife: number;
  shape: 'rect' | 'ribbon' | 'circle';
}

// Royal Blue, Golden Amber, and Red-Orange festive palette
const CONFETTI_COLORS = [
  '#2563EB', // Royal Blue
  '#3B82F6', // Bright Blue
  '#1D4ED8', // Deep Royal Blue
  '#F59E0B', // Golden Amber
  '#FBBF24', // Bright Gold
  '#FCD34D', // Light Gold
  '#EF4444', // Crimson Red
  '#F97316', // Fire Orange
  '#FB923C', // Warm Orange
];

function createBurstParticles(
  originX: number,
  originY: number,
  count: number,
  angleMinDeg: number,
  angleMaxDeg: number,
  speedMin: number,
  speedMax: number
): ConfettiParticle[] {
  const result: ConfettiParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const deg = angleMinDeg + Math.random() * (angleMaxDeg - angleMinDeg);
    const rad = (deg * Math.PI) / 180;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    const shapes: ConfettiParticle['shape'][] = ['rect', 'ribbon', 'circle'];
    const shape = shapes[i % shapes.length];

    result.push({
      x: originX + (Math.random() - 0.5) * 32,
      y: originY + (Math.random() - 0.5) * 20,
      vx: Math.cos(rad) * speed,
      vy: Math.sin(rad) * speed,
      sizeW: shape === 'ribbon' ? 6 + Math.random() * 4 : 7 + Math.random() * 5,
      sizeH: shape === 'ribbon' ? 14 + Math.random() * 6 : 6 + Math.random() * 5,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.22,
      tiltAngle: Math.random() * Math.PI * 2,
      tiltSpeed: 0.08 + Math.random() * 0.14,
      opacity: 1,
      life: 0,
      maxLife: 160 + Math.random() * 90,
      shape,
    });
  }
  return result;
}

export const ConfettiCanvas: React.FC<ConfettiCanvasProps> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const w = window.innerWidth;
    const h = window.innerHeight;

    // Initial twin side cannons + top shower
    const particles: ConfettiParticle[] = [
      ...createBurstParticles(w * 0.14, h * 0.42, 48, -78, -22, 8.5, 16),
      ...createBurstParticles(w * 0.86, h * 0.42, 48, -158, -102, 8.5, 16),
      ...createBurstParticles(w * 0.5, -16, 44, 55, 125, 2.5, 7.5),
    ];

    // Secondary celebratory burst 480ms later
    const secondBurstTimer = window.setTimeout(() => {
      const cw = window.innerWidth;
      particles.push(
        ...createBurstParticles(cw * 0.3, -12, 26, 65, 115, 2.8, 6.5),
        ...createBurstParticles(cw * 0.7, -12, 26, 65, 115, 2.8, 6.5)
      );
    }, 480);

    let lastTime = performance.now();

    const draw = (now: number) => {
      const dtScale = Math.min((now - lastTime) / 16.67, 2.2);
      lastTime = now;

      const width = window.innerWidth;
      const height = window.innerHeight;
      ctx.clearRect(0, 0, width, height);

      let aliveCount = 0;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (p.life >= p.maxLife || p.y > height + 40) continue;

        aliveCount += 1;
        p.life += dtScale;
        p.vx *= Math.pow(0.985, dtScale);
        p.vy = p.vy * Math.pow(0.992, dtScale) + 0.24 * dtScale;
        p.x += (p.vx + Math.sin(p.tiltAngle) * 0.9) * dtScale;
        p.y += p.vy * dtScale;
        p.rotation += p.rotationSpeed * dtScale;
        p.tiltAngle += p.tiltSpeed * dtScale;

        const fadeStart = p.maxLife * 0.72;
        if (p.life > fadeStart) {
          p.opacity = Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart));
        }

        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const flutterScaleY = Math.max(0.22, Math.abs(Math.cos(p.tiltAngle)));
        ctx.scale(1, flutterScaleY);
        ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.sizeW * 0.48, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.sizeW / 2, -p.sizeH / 2, p.sizeW, p.sizeH);
        }
        ctx.restore();
      }

      if (aliveCount > 0) {
        rafId = window.requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.clearTimeout(secondBurstTimer);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="victory-confetti-canvas"
      data-active="true"
      className="pointer-events-none fixed inset-0 z-50"
    />
  );
};
