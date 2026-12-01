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
    catchRoll: Math.random(), // Determines whether a flake catches on a UI ledge or falls past
    bucket: Math.floor(Math.random() * 3),
  };
}

function createSurface(startX, spanWidth, baseY, maxH, initialSeedHeight) {
  const cols = Math.max(1, Math.ceil(spanWidth / COL_WIDTH));
  const heights = new Float32Array(cols);
  if (initialSeedHeight > 0) {
    for (let i = 0; i < cols; i++) {
      heights[i] = Math.max(
        0,
        initialSeedHeight * 0.65 +
          Math.sin(i * 0.06) * (initialSeedHeight * 0.25) +
          Math.cos(i * 0.14) * (initialSeedHeight * 0.15)
      );
    }
  }
  return { startX, spanWidth, baseY, maxH, cols, heights };
}

function resizeSurface(surface, nextStartX, nextSpanWidth, nextBaseY, nextMaxH) {
  const nextCols = Math.max(1, Math.ceil(nextSpanWidth / COL_WIDTH));
  if (nextCols !== surface.cols) {
    const oldCols = surface.cols;
    const oldHeights = surface.heights;
    const nextHeights = new Float32Array(nextCols);
    for (let i = 0; i < nextCols; i++) {
      const srcIdx = Math.min(oldCols - 1, Math.floor((i / nextCols) * oldCols));
      nextHeights[i] = Math.min(nextMaxH, oldHeights[srcIdx] || 0);
    }
    surface.heights = nextHeights;
    surface.cols = nextCols;
  }
  surface.startX = nextStartX;
  surface.spanWidth = nextSpanWidth;
  surface.baseY = nextBaseY;
  surface.maxH = nextMaxH;
}

export default function SnowEffect({ enabled, themeId, mukadePlowRef = null, frozen = false }) {
  const canvasRef = useRef(null);
  const themeIdRef = useRef(themeId);
  const plowRefRef = useRef(mukadePlowRef);
  const frozenRef = useRef(frozen);

  useEffect(() => {
    frozenRef.current = frozen;
  }, [frozen]);

  useEffect(() => {
    themeIdRef.current = themeId;
  }, [themeId]);

  useEffect(() => {
    plowRefRef.current = mukadePlowRef;
  }, [mukadePlowRef]);

  useEffect(() => {
    if (!enabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const getBottomMaxH = () => Math.min(135, height * 0.24);

    const bottomSurface = createSurface(0, width, height, getBottomMaxH(), 13);
    const ledgeMap = new Map(); // DOM Element -> surface

    const syncLedges = () => {
      const els = document.querySelectorAll('[data-snow-ledge]');
      const activeSet = new Set();

      els.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width < 40 || rect.height <= 0) return;

        const mode = el.getAttribute('data-snow-ledge');
        const baseY = mode === 'top' ? rect.top : rect.bottom - 1;

        // Hide ledges scrolled outside their overflow container or off-screen
        let visible = baseY > 12 && baseY < height - 10;
        const parent = el.parentElement;
        if (visible && parent && getComputedStyle(parent).overflowY === 'auto') {
          const pRect = parent.getBoundingClientRect();
          if (baseY < pRect.top + 4 || baseY > pRect.bottom + 2) {
            visible = false;
          }
        }

        if (!visible) return;
        activeSet.add(el);

        const maxH = mode === 'top' ? 16 : 10;
        const existing = ledgeMap.get(el);
        if (existing) {
          resizeSurface(existing, rect.left, rect.width, baseY, maxH);
        } else {
          ledgeMap.set(el, createSurface(rect.left, rect.width, baseY, maxH, 4.0));
        }
      });

      for (const key of ledgeMap.keys()) {
        if (!activeSet.has(key)) {
          ledgeMap.delete(key);
        }
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;

      resizeSurface(bottomSurface, 0, width, height, getBottomMaxH());
      syncLedges();

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const targetFlakeCount = width < 768 ? 55 : 95;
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
    let ledgeSyncCounter = 0;
    let needsLedgeSync = false;

    const spawnDust = (x, y, vx, vy, amount) => {
      const count = Math.min(5, Math.max(1, Math.ceil(amount * 0.2)));
      for (let k = 0; k < count; k++) {
        if (dust.length >= 160) dust.shift();
        dust.push({
          x: x + (Math.random() - 0.5) * 12,
          y: y + (Math.random() - 0.5) * 8,
          vx: vx * (0.28 + Math.random() * 0.32) + (Math.random() - 0.5) * 2.5,
          vy: -Math.abs(vx * 0.08) - 1.1 - Math.random() * 2.5 + vy * 0.12,
          r: 1.3 + Math.random() * 2.0,
          life: 1.0,
          decay: 0.024 + Math.random() * 0.02,
        });
      }
    };

    const sweepSurface = (surface, cx, cy, mvx, mvy, speed, isScreenBottom, customRadius = null) => {
      const baseR = isMouseDown ? 38 : 28;
      const brushR = customRadius !== null ? customRadius : Math.min(52, baseR + speed * 0.18);

      // Quick Y bounds reject: ignore mid-screen ledges when brush is far above or below the ledge line
      if (!isScreenBottom && (cy > surface.baseY + Math.min(18, brushR * 0.75) || cy + brushR < surface.baseY - surface.maxH)) {
        return;
      }
      if (isScreenBottom && cy + brushR < surface.baseY - surface.maxH) {
        return;
      }

      // Quick X bounds reject
      if (cx + brushR < surface.startX || cx - brushR > surface.startX + surface.spanWidth) {
        return;
      }

      const rSq = brushR * brushR;
      const startCol = Math.max(0, Math.floor((cx - brushR - surface.startX) / COL_WIDTH));
      const endCol = Math.min(surface.cols - 1, Math.ceil((cx + brushR - surface.startX) / COL_WIDTH));

      let totalRemoved = 0;
      let dustSpawnCounter = 0;

      for (let c = startCol; c <= endCol; c++) {
        const currentH = surface.heights[c];
        if (currentH <= 0.1) continue;

        const colX = surface.startX + c * COL_WIDTH + COL_WIDTH * 0.5;
        const dx = colX - cx;
        const dxSq = dx * dx;
        if (dxSq >= rSq) continue;

        const dyCap = Math.sqrt(rSq - dxSq);
        const brushBottomY = cy + dyCap;
        const brushTopY = cy - dyCap;
        const snowTopY = surface.baseY - currentH;

        if (brushBottomY > snowTopY && brushTopY < surface.baseY) {
          const targetHeight = Math.max(0, surface.baseY - brushBottomY);
          if (targetHeight < currentH) {
            const removed = currentH - targetHeight;
            surface.heights[c] = targetHeight;
            totalRemoved += removed;

            dustSpawnCounter++;
            if (dustSpawnCounter % 3 === 1 && removed > 0.5) {
              spawnDust(colX, Math.max(snowTopY, cy), mvx, mvy, removed);
            }
          }
        }
      }

      if (totalRemoved > 2 && speed < 24) {
        const dir = mvx !== 0 ? Math.sign(mvx) : 1;
        const edgeCol = Math.max(
          0,
          Math.min(surface.cols - 1, Math.round((cx + dir * (brushR + 4) - surface.startX) / COL_WIDTH))
        );
        const spill = Math.min(4, totalRemoved * 0.08);
        surface.heights[edgeCol] = Math.min(surface.maxH, surface.heights[edgeCol] + spill);
      }
    };

    const sweepAllSurfaces = (x, y, vx, vy, speed, customRadius = null) => {
      sweepSurface(bottomSurface, x, y, vx, vy, speed, true, customRadius);
      for (const surface of ledgeMap.values()) {
        sweepSurface(surface, x, y, vx, vy, speed, false, customRadius);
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

      // Mouse cursor sweeps snow ONLY while mouse button / touch is held down
      if (isMouseDown && dist > 1) {
        const steps = Math.min(12, Math.max(1, Math.ceil(dist / 12)));
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          sweepAllSurfaces(prevMouseX + dx * t, prevMouseY + dy * t, dx, dy, dist);
        }
      }

      prevMouseX = x;
      prevMouseY = y;
    };

    const onMouseMove = (e) => {
      // Always sync hardware left-button state so hover never gets stuck in sweep mode
      isMouseDown = (e.buttons & 1) === 1;
      handleSweepMove(e.clientX, e.clientY);
    };
    const onMouseDown = (e) => {
      if (e.button !== 0) return;
      isMouseDown = true;
      hasMouse = true;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
      sweepAllSurfaces(e.clientX, e.clientY, 0, -2, 10, 36);
    };
    const onMouseUp = () => {
      isMouseDown = false;
    };
    const onTouchStart = (e) => {
      if (e.touches && e.touches[0]) {
        const tx = e.touches[0].clientX;
        const ty = e.touches[0].clientY;
        isMouseDown = true;
        hasMouse = true;
        prevMouseX = tx;
        prevMouseY = ty;
        sweepAllSurfaces(tx, ty, 0, -2, 10, 34);
      }
    };
    const onTouchMove = (e) => {
      if (e.touches && e.touches[0]) {
        handleSweepMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchEnd = () => {
      isMouseDown = false;
    };
    const onWindowBlur = () => {
      isMouseDown = false;
    };
    const onScroll = () => {
      needsLedgeSync = true;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mousedown', onMouseDown, { passive: true });
    window.addEventListener('mouseup', onMouseUp, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('blur', onWindowBlur);

    const smoothSurface = (surface, dir) => {
      const arr = surface.heights;
      const len = surface.cols;
      if (len < 2) return;
      const startI = dir > 0 ? 0 : len - 2;
      const endI = dir > 0 ? len - 1 : -1;
      for (let i = startI; i !== endI; i += dir) {
        const diff = arr[i] - arr[i + 1];
        if (diff > 2.8) {
          const flow = (diff - 2.8) * 0.28;
          arr[i] -= flow;
          arr[i + 1] += flow;
        } else if (diff < -2.8) {
          const flow = (-diff - 2.8) * 0.28;
          arr[i + 1] -= flow;
          arr[i] += flow;
        }
      }
    };

    const drawSurface = (surface, palette, isScreenBottom) => {
      const arr = surface.heights;
      const cols = surface.cols;
      const baseY = surface.baseY;
      const sx = surface.startX;

      if (isScreenBottom) {
        const grad = ctx.createLinearGradient(0, baseY - surface.maxH, 0, baseY);
        grad.addColorStop(0, palette.bankTop);
        grad.addColorStop(1, palette.bankBottom);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = palette.bankTop;
      }

      const dropY = isScreenBottom ? baseY + 2 : baseY;
      ctx.beginPath();
      ctx.moveTo(sx, dropY);
      for (let i = 0; i < cols; i++) {
        const h = arr[i];
        const x = sx + i * COL_WIDTH;
        const y = h > 0.35 ? baseY - h : dropY;
        if (i === 0) {
          ctx.lineTo(x, y);
        } else {
          const prevH = arr[i - 1];
          const prevX = sx + (i - 1) * COL_WIDTH;
          const prevY = prevH > 0.35 ? baseY - prevH : dropY;
          ctx.quadraticCurveTo(prevX, prevY, (prevX + x) * 0.5, (prevY + y) * 0.5);
        }
      }
      const lastH = arr[cols - 1];
      ctx.lineTo(sx + surface.spanWidth, lastH > 0.35 ? baseY - lastH : dropY);
      ctx.lineTo(sx + surface.spanWidth, dropY);
      ctx.closePath();
      ctx.fill();

      // Top icy rim only where snow exists
      ctx.strokeStyle = palette.rim;
      ctx.lineWidth = isScreenBottom ? 1.3 : 1.05;
      ctx.beginPath();
      let drawingRim = false;
      for (let i = 0; i < cols; i++) {
        const h = arr[i];
        const x = sx + i * COL_WIDTH;
        if (h > 0.45) {
          const y = baseY - h;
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
    };

    let animId = 0;
    let lastTime = 0;
    let renderedFrozen = false;

    const render = (time) => {
      if (frozenRef.current && renderedFrozen) {
        lastTime = time;
        animId = requestAnimationFrame(render);
        return;
      }
      if (frozenRef.current) renderedFrozen = true;
      const dt = lastTime ? Math.min(2.2, Math.max(0.25, (time - lastTime) / 16.667)) : 1;
      lastTime = time;

      if (!document.hidden) {
        ledgeSyncCounter++;
        if (needsLedgeSync || ledgeSyncCounter % 15 === 0) {
          needsLedgeSync = false;
          syncLedges();
        }

        const palette = SNOW_THEMES[themeIdRef.current] || SNOW_THEMES.darkBlack;
        const ledges = Array.from(ledgeMap.values());

        ctx.clearRect(0, 0, width, height);

        // 1. Update snowflakes & land onto ledges or bottom snowbank
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          const prevY = f.y;
          f.swayPhase += f.swaySpeed * dt;
          f.vx *= Math.pow(0.96, dt);
          f.vy += (1.1 + f.r * 0.35 - f.vy) * 0.03 * dt;

          f.x += (f.vx + Math.sin(f.swayPhase) * 0.42) * dt;
          f.y += f.vy * dt;

          if (f.x < -8) f.x = width + 8;
          else if (f.x > width + 8) f.x = -8;

          let landedOnLedge = false;
          // Some flakes catch cleanly on UI horizontal divider lines while others fall further down
          if (f.catchRoll < 0.48) {
            for (let l = 0; l < ledges.length; l++) {
              const ledge = ledges[l];
              if (f.x >= ledge.startX && f.x <= ledge.startX + ledge.spanWidth) {
                const col = Math.max(0, Math.min(ledge.cols - 1, Math.floor((f.x - ledge.startX) / COL_WIDTH)));
                const surfaceY = ledge.baseY - ledge.heights[col];
                if (prevY <= surfaceY + 4 && f.y >= surfaceY && ledge.heights[col] < ledge.maxH - 0.5) {
                  const deposit = 0.55 + f.r * 0.25;
                  ledge.heights[col] = Math.min(ledge.maxH, ledge.heights[col] + deposit);
                  if (col > 0) ledge.heights[col - 1] = Math.min(ledge.maxH, ledge.heights[col - 1] + deposit * 0.55);
                  if (col < ledge.cols - 1) ledge.heights[col + 1] = Math.min(ledge.maxH, ledge.heights[col + 1] + deposit * 0.55);

                  Object.assign(f, createFlake(width, height, true));
                  landedOnLedge = true;
                  break;
                }
              }
            }
          }

          if (landedOnLedge) continue;

          const col = Math.max(0, Math.min(bottomSurface.cols - 1, Math.floor(f.x / COL_WIDTH)));
          const bottomSurfaceY = bottomSurface.baseY - bottomSurface.heights[col];
          if (f.y >= bottomSurfaceY) {
            const deposit = 0.45 + f.r * 0.22;
            bottomSurface.heights[col] = Math.min(bottomSurface.maxH, bottomSurface.heights[col] + deposit);
            if (col > 0) bottomSurface.heights[col - 1] = Math.min(bottomSurface.maxH, bottomSurface.heights[col - 1] + deposit * 0.55);
            if (col < bottomSurface.cols - 1) bottomSurface.heights[col + 1] = Math.min(bottomSurface.maxH, bottomSurface.heights[col + 1] + deposit * 0.55);

            Object.assign(f, createFlake(width, height, true));
          }
        }

        // 1.5. Mukade clears snow wherever its body & legs pass
        const plow = plowRefRef.current?.current;
        if (plow && plow.active) {
          const pts = plow.points;
          for (let p = 0; p < pts.length; p++) {
            const pt = pts[p];
            sweepAllSurfaces(pt.x, pt.y, plow.vx, plow.vy, Math.max(4, plow.speed * 1.6), pt.r);
          }
        }

        // 2. Avalanche smoothing across bottom & UI ledges
        smoothSweepDir = -smoothSweepDir;
        smoothSurface(bottomSurface, smoothSweepDir);
        for (let l = 0; l < ledges.length; l++) {
          smoothSurface(ledges[l], smoothSweepDir);
        }

        // 3. Draw accumulated snow on UI divider ledges and screen bottom
        for (let l = 0; l < ledges.length; l++) {
          drawSurface(ledges[l], palette, false);
        }
        drawSurface(bottomSurface, palette, true);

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
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('blur', onWindowBlur);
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
