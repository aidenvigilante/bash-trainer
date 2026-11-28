import React, { useEffect, useRef } from 'react';

const SNOW_THEMES = {
  darkBlack: {
    flake: '241, 245, 249',
    bankTop: 'rgba(248, 250, 252, 0.92)',
    bankBottom: 'rgba(148, 163, 184, 0.72)',
    rim: 'rgba(255, 255, 255, 0.95)',
    dust: '226, 232, 240',
  },
  neon: {
    flake: '224, 242, 254',
    bankTop: 'rgba(236, 254, 255, 0.92)',
    bankBottom: 'rgba(34, 211, 238, 0.48)',
    rim: 'rgba(103, 232, 249, 0.95)',
    dust: '165, 243, 252',
  },
  lightWhite: {
    flake: '56, 189, 248',
    bankTop: 'rgba(224, 242, 254, 0.94)',
    bankBottom: 'rgba(147, 197, 253, 0.88)',
    rim: 'rgba(14, 165, 233, 0.75)',
    dust: '125, 211, 252',
  },
  lightCreamy: {
    flake: '96, 165, 250',
    bankTop: 'rgba(255, 255, 255, 0.95)',
    bankBottom: 'rgba(191, 219, 254, 0.88)',
    rim: 'rgba(100, 116, 139, 0.50)',
    dust: '219, 234, 254',
  },
};

const COL_WIDTH = 3;

function createFlake(width, height, startAtTop = false) {
  return {
    x: Math.random() * width,
    y: startAtTop ? -Math.random() * 40 - 6 : Math.random() * height,
    r: 1.4 + Math.random() * 2.3,
    vx: (Math.random() - 0.5) * 0.4,
    vy: 0.95 + Math.random() * 1.45,
    swayPhase: Math.random() * Math.PI * 2,
    swaySpeed: 0.015 + Math.random() * 0.02,
    bucket: Math.floor(Math.random() * 3), // 0, 1, 2 for batched alpha rendering
  };
}

export default function SnowEffect({ enabled, themeId }) {
  const canvasRef = useRef(null);
  const themeIdRef = useRef(themeId);

  useEffect(() => {
    themeIdRef.current = themeId;
  }, [themeId]);

  useEffect(() => {
    if (!enabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let cols = Math.max(1, Math.ceil(width / COL_WIDTH));
    let heights = new Float32Array(cols);
    const getMaxHeight = () => Math.min(135, height * 0.24);

    // Seed a gentle initial snowdrift along the bottom so it can be swept immediately
    const seedInitialDrift = (arr) => {
      for (let i = 0; i < arr.length; i++) {
        arr[i] = 10 + Math.sin(i * 0.045) * 4 + Math.cos(i * 0.11) * 2.5;
      }
    };
    seedInitialDrift(heights);

    const targetFlakeCount = width < 768 ? 50 : 85;
    const flakes = [];
    for (let i = 0; i < targetFlakeCount; i++) {
      flakes.push(createFlake(width, height, false));
    }

    const dust = [];
    let isMouseDown = false;
    let hasMouse = false;
    let prevMouseX = 0;
    let prevMouseY = 0;
    let smoothSweepDir = 1;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const oldCols = heights.length;
      const oldHeights = heights;

      width = window.innerWidth;
      height = window.innerHeight;
      cols = Math.max(1, Math.ceil(width / COL_WIDTH));

      const nextHeights = new Float32Array(cols);
      const maxH = getMaxHeight();
      for (let i = 0; i < cols; i++) {
        const srcIdx = Math.min(oldCols - 1, Math.floor((i / cols) * oldCols));
        nextHeights[i] = Math.min(maxH, oldHeights[srcIdx] || 0);
      }
      heights = nextHeights;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const spawnDust = (x, y, vx, vy, amount) => {
      const count = Math.min(5, Math.max(1, Math.ceil(amount * 0.18)));
      for (let k = 0; k < count; k++) {
        if (dust.length >= 160) dust.shift();
        dust.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 10,
          vx: vx * (0.28 + Math.random() * 0.32) + (Math.random() - 0.5) * 2.6,
          vy: -Math.abs(vx * 0.08) - 1.2 - Math.random() * 2.8 + vy * 0.12,
          r: 1.4 + Math.random() * 2.2,
          life: 1.0,
          decay: 0.022 + Math.random() * 0.02,
        });
      }
    };

    const sweepCircle = (cx, cy, mvx, mvy, speed) => {
      const baseR = isMouseDown ? 42 : 30;
      const brushR = Math.min(54, baseR + speed * 0.2);
      const rSq = brushR * brushR;
      const startCol = Math.max(0, Math.floor((cx - brushR) / COL_WIDTH));
      const endCol = Math.min(cols - 1, Math.ceil((cx + brushR) / COL_WIDTH));

      let totalRemoved = 0;
      let dustSpawnCounter = 0;

      for (let c = startCol; c <= endCol; c++) {
        const currentH = heights[c];
        if (currentH <= 0.1) continue;

        const colX = c * COL_WIDTH + COL_WIDTH * 0.5;
        const dx = colX - cx;
        const dxSq = dx * dx;
        if (dxSq >= rSq) continue;

        const dyCap = Math.sqrt(rSq - dxSq);
        const brushBottomY = cy + dyCap;
        const snowTopY = height - currentH;

        // Only sweep columns that physically intersect the cursor brush
        if (brushBottomY > snowTopY) {
          const targetHeight = Math.max(0, height - brushBottomY);
          if (targetHeight < currentH) {
            const removed = currentH - targetHeight;
            heights[c] = targetHeight;
            totalRemoved += removed;

            dustSpawnCounter++;
            if (dustSpawnCounter % 3 === 1 && removed > 0.6) {
              spawnDust(colX, Math.max(snowTopY, cy), mvx, mvy, removed);
            }
          }
        }
      }

      // Gently nudge a tiny fraction of slow-swept snow outward along swipe direction
      if (totalRemoved > 2 && speed < 24) {
        const dir = mvx !== 0 ? Math.sign(mvx) : 1;
        const edgeCol = Math.max(
          0,
          Math.min(cols - 1, Math.round((cx + dir * (brushR + 4)) / COL_WIDTH))
        );
        const spill = Math.min(6, totalRemoved * 0.08);
        const maxH = getMaxHeight();
        heights[edgeCol] = Math.min(maxH, heights[edgeCol] + spill);
        if (edgeCol + dir >= 0 && edgeCol + dir < cols) {
          heights[edgeCol + dir] = Math.min(maxH, heights[edgeCol + dir] + spill * 0.6);
        }
      }
    };

    const handleSweepMove = (x, y) => {
      if (!hasMouse) {
        hasMouse = true;
        prevMouseX = x;
        prevMouseY = y;
        return;
      }

      const dx = x - prevMouseX;
      const dy = y - prevMouseY;
      const dist = Math.hypot(dx, dy);

      if (dist > 1) {
        // Interpolate fast swipes so sweeping across snow never skips columns
        const steps = Math.min(12, Math.max(1, Math.ceil(dist / 12)));
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          sweepCircle(prevMouseX + dx * t, prevMouseY + dy * t, dx, dy, dist);
        }

        // Blow nearby mid-air falling flakes lightly with swipe breeze
        if (dist > 4) {
          const windRadiusSq = 95 * 95;
          for (const f of flakes) {
            const fdx = f.x - x;
            const fdy = f.y - y;
            const d2 = fdx * fdx + fdy * fdy;
            if (d2 < windRadiusSq) {
              const falloff = 1 - Math.sqrt(d2) / 95;
              f.vx = Math.max(-5, Math.min(5, f.vx + dx * 0.035 * falloff));
              f.vy = Math.max(0.2, Math.min(4.5, f.vy + dy * 0.015 * falloff));
            }
          }
        }
      }

      prevMouseX = x;
      prevMouseY = y;
    };

    const onMouseMove = (e) => handleSweepMove(e.clientX, e.clientY);
    const onMouseDown = () => {
      isMouseDown = true;
    };
    const onMouseUp = () => {
      isMouseDown = false;
    };
    const onTouchMove = (e) => {
      if (e.touches && e.touches[0]) {
        handleSweepMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mousedown', onMouseDown, { passive: true });
    window.addEventListener('mouseup', onMouseUp, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });

    let animId = 0;
    let lastTime = 0;

    const render = (time) => {
      const dt = lastTime ? Math.min(2.2, Math.max(0.25, (time - lastTime) / 16.667)) : 1;
      lastTime = time;

      if (!document.hidden) {
        const palette = SNOW_THEMES[themeIdRef.current] || SNOW_THEMES.darkBlack;
        const maxH = getMaxHeight();

        ctx.clearRect(0, 0, width, height);

        // 1. Update snowflakes & accumulate on snowbank surface
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.swayPhase += f.swaySpeed * dt;
          f.vx *= Math.pow(0.96, dt);
          f.vy += (1.1 + f.r * 0.35 - f.vy) * 0.03 * dt;

          f.x += (f.vx + Math.sin(f.swayPhase) * 0.42) * dt;
          f.y += f.vy * dt;

          if (f.x < -8) f.x = width + 8;
          else if (f.x > width + 8) f.x = -8;

          const col = Math.max(0, Math.min(cols - 1, Math.floor(f.x / COL_WIDTH)));
          const surfaceY = height - heights[col];

          if (f.y >= surfaceY) {
            const deposit = 0.45 + f.r * 0.22;
            heights[col] = Math.min(maxH, heights[col] + deposit);
            if (col > 0) heights[col - 1] = Math.min(maxH, heights[col - 1] + deposit * 0.55);
            if (col < cols - 1) heights[col + 1] = Math.min(maxH, heights[col + 1] + deposit * 0.55);

            Object.assign(f, createFlake(width, height, true));
          }
        }

        // 2. Smooth steep snow cliffs via alternating avalanche pass
        smoothSweepDir = -smoothSweepDir;
        const startI = smoothSweepDir > 0 ? 0 : cols - 2;
        const endI = smoothSweepDir > 0 ? cols - 1 : -1;
        for (let i = startI; i !== endI; i += smoothSweepDir) {
          const diff = heights[i] - heights[i + 1];
          if (diff > 3.2) {
            const flow = (diff - 3.2) * 0.28;
            heights[i] -= flow;
            heights[i + 1] += flow;
          } else if (diff < -3.2) {
            const flow = (-diff - 3.2) * 0.28;
            heights[i + 1] -= flow;
            heights[i] += flow;
          }
        }

        // 3. Draw accumulated snowbank in one clean filled shape
        const grad = ctx.createLinearGradient(0, height - maxH, 0, height);
        grad.addColorStop(0, palette.bankTop);
        grad.addColorStop(1, palette.bankBottom);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, height + 2);
        for (let i = 0; i < cols; i++) {
          const h = heights[i];
          const x = i * COL_WIDTH;
          const y = h > 0.35 ? height - h : height + 2;
          if (i === 0) {
            ctx.lineTo(x, y);
          } else {
            const prevH = heights[i - 1];
            const prevX = (i - 1) * COL_WIDTH;
            const prevY = prevH > 0.35 ? height - prevH : height + 2;
            const midX = (prevX + x) * 0.5;
            const midY = (prevY + y) * 0.5;
            ctx.quadraticCurveTo(prevX, prevY, midX, midY);
          }
        }
        const lastH = heights[cols - 1];
        ctx.lineTo(width, lastH > 0.35 ? height - lastH : height + 2);
        ctx.lineTo(width, height + 2);
        ctx.closePath();
        ctx.fill();

        // Draw top icy rim only where snow exists
        ctx.strokeStyle = palette.rim;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        let drawingRim = false;
        for (let i = 0; i < cols; i++) {
          const h = heights[i];
          const x = i * COL_WIDTH;
          if (h > 0.5) {
            const y = height - h;
            if (!drawingRim) {
              ctx.moveTo(x, y);
              drawingRim = true;
            } else {
              ctx.lineTo(x, y);
            }
          } else {
            drawingRim = false;
          }
        }
        ctx.stroke();

        // 4. Batched falling snowflakes across 3 opacity buckets
        const alphas = [0.55, 0.75, 0.94];
        for (let b = 0; b < 3; b++) {
          ctx.fillStyle = `rgba(${palette.flake}, ${alphas[b]})`;
          ctx.beginPath();
          for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];
            if (f.bucket === b) {
              ctx.moveTo(f.x + f.r, f.y);
              ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            }
          }
          ctx.fill();
        }

        // 5. Update and render swept snow puffs
        for (let i = dust.length - 1; i >= 0; i--) {
          const d = dust[i];
          d.vy += 0.11 * dt;
          d.vx *= Math.pow(0.97, dt);
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.life -= d.decay * dt;

          if (d.life <= 0 || d.y > height + 10 || d.x < -20 || d.x > width + 20) {
            dust.splice(i, 1);
          }
        }

        if (dust.length > 0) {
          ctx.fillStyle = `rgba(${palette.dust}, 0.85)`;
          ctx.beginPath();
          for (let i = 0; i < dust.length; i++) {
            const d = dust[i];
            const dr = d.r * d.life;
            ctx.moveTo(d.x + dr, d.y);
            ctx.arc(d.x, d.y, dr, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ willChange: 'transform' }}
      className="fixed inset-0 pointer-events-none z-[44]"
    />
  );
}
