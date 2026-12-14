'use client';

import { useEffect, useRef } from 'react';
import { HYPERSPACE_EVENT } from '@/lib/events';

interface Star {
  /** Position as a fraction of the viewport (0–1). */
  x: number;
  y: number;
  /** Depth 0 (far) – 1 (near): drives size, brightness and streak length. */
  z: number;
  twinkle: number;
  /** A few stars carry the amber "speed force" tint instead of white. */
  amber: boolean;
}

const STAR_DENSITY = 1 / 6500; // stars per CSS pixel²
const MAX_STARS = 320;
const MAX_STARS_LITE = 110; // phones, tablets and low-power devices
const MAX_STREAK = 140; // px

/** Small or low-power screens get fewer stars, a lower DPR and a slower idle cadence. */
const isLiteDevice = (): boolean => {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    window.innerWidth < 768 ||
    (nav.hardwareConcurrency ?? 8) <= 4 ||
    (nav.deviceMemory ?? 8) <= 4
  );
};

/**
 * Fixed deep-space backdrop. Stars twinkle at rest; scrolling quickly stretches
 * them into radial hyperspace streaks whose length tracks scroll velocity, so the
 * page literally "jumps to lightspeed" as you move through it.
 *
 * Respects prefers-reduced-motion (draws one static frame), pauses while the tab
 * is hidden, and idles the animation loop once everything has settled.
 */
const Starfield: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = motionQuery.matches;

    let width = 0;
    let height = 0;
    let lite = isLiteDevice();
    let stars: Star[] = [];
    let raf = 0;
    let timer = 0;
    let velocity = 0; // smoothed px/frame
    let boost = 0; // extra warp from the "Jump to lightspeed" command, decays over ~1.5s
    let lastScrollY = window.scrollY;
    let lastTime = performance.now();
    let idleFrames = 0;

    const seed = () => {
      const count = Math.min(lite ? MAX_STARS_LITE : MAX_STARS, Math.round(width * height * STAR_DENSITY));
      stars = Array.from({ length: count }, () => ({
        x: Math.random(),
        y: Math.random(),
        z: Math.random() ** 2,
        twinkle: Math.random() * Math.PI * 2,
        amber: Math.random() < 0.08,
      }));
    };

    /*
     * Mobile browsers fire `resize` constantly while the address bar shows/hides.
     * Resetting canvas.width clears it (a visible flash) and re-seeding makes the
     * stars jump, so: size to the LARGEST height seen at this width (the fixed
     * container clips the overflow), and only rebuild when the width really
     * changes (rotation, desktop window resize) or the height grows.
     */
    const viewportHeight = () =>
      Math.max(window.innerHeight, document.documentElement.clientHeight, window.visualViewport?.height ?? 0);

    const resize = (force = false) => {
      const nextWidth = window.innerWidth;
      const nextHeight = viewportHeight();
      const widthChanged = nextWidth !== width;
      if (!force && !widthChanged && nextHeight <= height) return;

      lite = isLiteDevice();
      const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2);
      // Same width, taller viewport (bar hidden): grow in place, keep the stars.
      height = widthChanged || force ? nextHeight : Math.max(height, nextHeight);
      width = nextWidth;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (widthChanged || force || stars.length === 0) seed();
      draw(performance.now());
    };

    let resizeFrame = 0;
    const onResize = () => {
      if (resizeFrame) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        resize();
      });
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height * 0.45;
      const warp = Math.min(1, (Math.abs(velocity) + boost) / 40);

      for (const star of stars) {
        const px = star.x * width;
        const py = star.y * height;
        const size = 0.4 + star.z * 1.4;
        const pulse = reduced ? 1 : 0.65 + 0.35 * Math.sin(time / 900 + star.twinkle);
        const alpha = (0.25 + star.z * 0.65) * pulse;
        const color = star.amber ? `rgba(226, 169, 69, ${alpha})` : `rgba(237, 237, 240, ${alpha})`;

        if (warp > 0.02) {
          // Radial streak away from the vanishing point.
          const dx = px - cx;
          const dy = py - cy;
          const dist = Math.hypot(dx, dy) || 1;
          const len = warp * MAX_STREAK * (0.3 + star.z) * (dist / Math.max(width, height));
          ctx.strokeStyle = color;
          ctx.lineWidth = size;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - (dx / dist) * len, py - (dy / dist) * len);
          ctx.stroke();
        } else {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(px, py, size / 2 + 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = (time: number) => {
      const dt = Math.max(1, time - lastTime) / 16.67;
      lastTime = time;
      const scrollY = window.scrollY;
      const instant = (scrollY - lastScrollY) / dt;
      lastScrollY = scrollY;
      velocity += (instant - velocity) * 0.18;
      boost = boost > 0.5 ? boost * Math.pow(0.95, dt) : 0;
      const speed = Math.abs(velocity) + boost;

      // Drift stars outward while warping so streaks feel like forward motion.
      if (speed > 0.5) {
        const push = Math.min(speed, 60) * 0.00004 * dt;
        for (const star of stars) {
          star.x += (star.x - 0.5) * push * (0.5 + star.z);
          star.y += (star.y - 0.45) * push * (0.5 + star.z);
          if (star.x < 0 || star.x > 1 || star.y < 0 || star.y > 1) {
            star.x = 0.5 + (Math.random() - 0.5) * 0.6;
            star.y = 0.45 + (Math.random() - 0.5) * 0.6;
          }
        }
      }

      draw(time);
      // Keep twinkling, but at a lower cadence once scrolling has settled.
      idleFrames = speed < 0.05 ? idleFrames + 1 : 0;
      if (idleFrames > 120) {
        timer = window.setTimeout(() => {
          raf = requestAnimationFrame(tick);
        }, lite ? 160 : 80);
      } else {
        raf = requestAnimationFrame(tick);
      }
    };

    const start = () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      if (reduced || document.hidden) {
        draw(performance.now());
        return;
      }
      lastTime = performance.now();
      lastScrollY = window.scrollY;
      raf = requestAnimationFrame(tick);
    };

    const onMotionChange = () => {
      reduced = motionQuery.matches;
      velocity = 0;
      start();
    };

    const onHyperspace = () => {
      if (reduced) return;
      boost = 60;
      idleFrames = 0;
      start();
    };

    resize(true);
    start();
    window.addEventListener(HYPERSPACE_EVENT, onHyperspace);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', start);
    motionQuery.addEventListener('change', onMotionChange);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      cancelAnimationFrame(resizeFrame);
      window.removeEventListener('resize', onResize);
      window.removeEventListener(HYPERSPACE_EVENT, onHyperspace);
      document.removeEventListener('visibilitychange', start);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return (
    <div className="starfield" aria-hidden="true">
      <canvas ref={canvasRef} />
      <div className="starfield__nebula" />
    </div>
  );
};

export default Starfield;
