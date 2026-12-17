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
  /** 0–1 fade-in, so stars recycled from the edges never pop into view. */
  life: number;
}

const STAR_DENSITY = 1 / 6500; // stars per CSS pixel²
const MAX_STARS = 320;
const MAX_STARS_LITE = 110; // phones, tablets and low-power devices
const MAX_STREAK = 140; // px

/** Outward drift per 60fps frame, as a fraction of a star's distance from the vanishing point. */
const CRUISE = 0.0011; // slow, steady flow once the hero has been scrolled past
const SCROLL_PUSH = 0.00005; // added per px/frame of scroll speed (capped below)
const MAX_SPEED = 60; // px/frame
/** Short streaks that stay on while flowing, so the vortex never collapses back to dots. */
const CRUISE_WARP = 0.12;
/** Scrolling only hints at warp; full-length streaks are kept for "Jump to lightspeed". */
const SCROLL_WARP = 0.45;
const FADE_IN_FRAMES = 70;
/** Behind the hero the stars only twinkle, so ~30fps looks the same and halves the work. */
const STILL_FRAME_MS = 30;

/** Small or low-power screens get fewer stars and a lower DPR. */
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
 * Fixed deep-space backdrop. Stars only twinkle behind the hero; once it has been
 * scrolled past they become a hyperspace vortex: short streaks that keep flowing
 * slowly out of the vanishing point for as long as the page is visible. Scrolling
 * makes the flow faster and the streaks longer, then it eases back to the slow flow.
 *
 * Respects prefers-reduced-motion (draws one static frame), pauses while the tab
 * is hidden, and runs at ~30fps while the stars are only twinkling.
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
    let velocity = 0; // smoothed px/frame
    let pastHero = false;
    let cruise = 0; // 0 (still) – 1 (full glide), eased so the drift never starts abruptly
    let boost = 0; // extra warp from the "Jump to lightspeed" command, decays over ~1.5s
    let lastScrollY = window.scrollY;
    let lastTime = performance.now();

    const seed = () => {
      const count = Math.min(lite ? MAX_STARS_LITE : MAX_STARS, Math.round(width * height * STAR_DENSITY));
      stars = Array.from({ length: count }, () => ({
        x: Math.random(),
        y: Math.random(),
        z: Math.random() ** 2,
        twinkle: Math.random() * Math.PI * 2,
        amber: Math.random() < 0.08,
        life: 1,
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
      const scrollWarp = Math.min(1, Math.abs(velocity) / 40) * SCROLL_WARP;
      const warp = Math.min(1, cruise * CRUISE_WARP + scrollWarp + boost / 40);
      ctx.lineCap = 'round';

      for (const star of stars) {
        const px = star.x * width;
        const py = star.y * height;
        const size = 0.8 + star.z * 1.4;
        const pulse = reduced ? 1 : 0.65 + 0.35 * Math.sin(time / 900 + star.twinkle);
        ctx.globalAlpha = (0.25 + star.z * 0.65) * pulse * star.life;
        const color = star.amber ? '#E2A945' : '#EDEDF0';

        // Radial streak trailing back towards the vanishing point.
        const dx = px - cx;
        const dy = py - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const len = warp * MAX_STREAK * (0.3 + star.z) * (dist / Math.max(width, height));
        ctx.beginPath();
        if (len > 0.5) {
          ctx.strokeStyle = color;
          ctx.lineWidth = size;
          ctx.moveTo(px, py);
          ctx.lineTo(px - (dx / dist) * len, py - (dy / dist) * len);
          ctx.stroke();
        } else {
          ctx.fillStyle = color;
          ctx.arc(px, py, size / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    const tick = (time: number) => {
      raf = requestAnimationFrame(tick);
      const scrollY = window.scrollY;
      const still = scrollY === lastScrollY && !pastHero && cruise < 0.01 && Math.abs(velocity) < 0.1 && boost === 0;
      if (still && time - lastTime < STILL_FRAME_MS) return;

      const dt = Math.max(1, time - lastTime) / 16.67;
      lastTime = time;
      const instant = (scrollY - lastScrollY) / dt;
      lastScrollY = scrollY;
      // Ease towards the scroll speed (frame-rate independent): quick to respond, slow to let go,
      // so the flow never drops abruptly when scrolling stops.
      const ease = Math.abs(instant) > Math.abs(velocity) ? 0.9 : 0.965;
      velocity += (instant - velocity) * (1 - Math.pow(ease, dt));
      boost = boost > 0.5 ? boost * Math.pow(0.95, dt) : 0;

      cruise += ((pastHero ? 1 : 0) - cruise) * (1 - Math.pow(0.97, dt));

      const step = Math.min(dt, 4); // no leap after a stalled frame
      const speed = Math.min(Math.abs(velocity) + boost, MAX_SPEED);
      const push = (cruise * CRUISE + speed * SCROLL_PUSH) * step;
      for (const star of stars) {
        star.life = Math.min(1, star.life + step / FADE_IN_FRAMES);
        star.x += (star.x - 0.5) * push * (0.5 + star.z);
        star.y += (star.y - 0.45) * push * (0.5 + star.z);
        if (star.x < 0 || star.x > 1 || star.y < 0 || star.y > 1) {
          // Recycle anywhere on screen: spreading evenly keeps the sky's density constant.
          star.x = Math.random();
          star.y = Math.random();
          star.life = 0;
        }
      }

      draw(time);
    };

    const start = () => {
      cancelAnimationFrame(raf);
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
    };

    // The hero counts as passed once it has left the lower half of the viewport.
    const hero = document.getElementById('home');
    const heroObserver = new IntersectionObserver(
      ([entry]) => { pastHero = !entry.isIntersecting; },
      { rootMargin: '-50% 0px 0px 0px' },
    );
    if (hero) heroObserver.observe(hero);
    else pastHero = true;

    resize(true);
    start();
    window.addEventListener(HYPERSPACE_EVENT, onHyperspace);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', start);
    motionQuery.addEventListener('change', onMotionChange);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(resizeFrame);
      heroObserver.disconnect();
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
