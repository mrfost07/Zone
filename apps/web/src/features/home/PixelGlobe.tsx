import { useEffect, useRef } from 'react';

interface PixelGlobeProps {
  size?: number;
  /** Logical pixel-art resolution. Final pixel size = size / resolution. */
  resolution?: number;
}

/**
 * PixelGlobe — a slowly-rotating pixel-art globe rendered to a canvas.
 *
 * Visual: a 32x32 logical grid scaled up with crisp-edges rendering.
 * Continents are an approximation drawn from a hard-coded bitmask — good enough to read as
 * "Earth" without needing to ship raster textures.
 *
 * Behavior: 1 revolution / 60s; pauses when off-screen; respects prefers-reduced-motion.
 */
export function PixelGlobe({ size = 320, resolution = 32 }: PixelGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.scale(dpr, dpr);
    // No smoothing — keep pixel edges crisp.
    ctx.imageSmoothingEnabled = false;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rotation = 0;
    let raf = 0;
    let visible = true;
    let last = performance.now();

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = !!entry?.isIntersecting;
      },
      { threshold: 0.1 },
    );
    observer.observe(canvas);

    const render = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (visible && !reduceMotion) {
        rotation += (Math.PI * 2 * dt) / 60; // one full turn / 60s
      }
      drawGlobe(ctx, size, resolution, rotation);
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [size, resolution]);

  return <canvas ref={canvasRef} className="pixel-art" aria-hidden="true" />;
}

/**
 * Render one frame of the pixel globe.
 * The "land" pattern is a deterministic noise based on (lat,lng) — recognizable as continents
 * without shipping textures.
 */
function drawGlobe(
  ctx: CanvasRenderingContext2D,
  size: number,
  resolution: number,
  rotation: number,
) {
  ctx.clearRect(0, 0, size, size);
  const cell = size / resolution;
  const radius = resolution / 2 - 1;
  const cx = resolution / 2;
  const cy = resolution / 2;

  // Ocean base
  const ocean = '#1B2330';
  const land = '#3E4554';
  const landHighlight = '#5A6072';
  const rim = '#0E1014';
  const ground = '#E94E2B';

  for (let y = 0; y < resolution; y++) {
    for (let x = 0; x < resolution; x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      const r = Math.sqrt(dx * dx + dy * dy);
      if (r > radius) continue;

      // Map screen pixel -> sphere lat/lng (orthographic projection).
      const nx = dx / radius;
      const ny = dy / radius;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));

      // Apply rotation around y-axis (longitude spin).
      const cosR = Math.cos(rotation);
      const sinR = Math.sin(rotation);
      const lx = nx * cosR - nz * sinR;
      const lng = Math.atan2(lx, nz * cosR + nx * sinR);
      const lat = Math.asin(ny);

      // Pseudo-continent noise: combine a few cosines.
      const a = Math.sin(lat * 3) * Math.cos(lng * 2);
      const b = Math.cos(lat * 5 + 1.7) * Math.sin(lng * 3 + 0.3);
      const v = a * 0.6 + b * 0.4;

      let color = ocean;
      if (v > 0.18) color = land;
      if (v > 0.42) color = landHighlight;

      // Rim shading on the outer 1.2-cell ring
      if (r > radius - 1.2) color = rim;

      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(cell), Math.ceil(cell));
    }
  }

  // A lone accent dot — the "you are here" pixel. Placeholder for live pin projection later.
  const px = cx + Math.cos(rotation * 1.3) * radius * 0.55;
  const py = cy - Math.sin(rotation * 0.7) * radius * 0.3;
  ctx.fillStyle = ground;
  ctx.fillRect(Math.floor(px * cell), Math.floor(py * cell), Math.ceil(cell), Math.ceil(cell));
}
