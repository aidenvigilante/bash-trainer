import React, { useEffect, useRef, useState } from 'react';
import { sound } from '../utils/soundEffects';

const FREEZE_DURATION_MS = 3000;
const SHATTER_DURATION_MS = 1650;

function generateCrackBranch(startX, startY, angle, length, segments, thresholdBase, isMagenta, list) {
  let x = startX;
  let y = startY;
  const pts = [{ x, y }];
  const stepLen = length / segments;
  let curAngle = angle;

  for (let i = 1; i <= segments; i++) {
    curAngle += (Math.random() - 0.5) * 0.56;
    x += Math.cos(curAngle) * stepLen;
    y += Math.sin(curAngle) * stepLen;
    pts.push({ x, y });

    if (segments >= 4 && i > 1 && i < segments && Math.random() < 0.4) {
      generateCrackBranch(
        x,
        y,
        curAngle + (Math.random() < 0.5 ? 1 : -1) * (0.48 + Math.random() * 0.52),
        length * 0.48,
        Math.max(2, Math.floor(segments * 0.5)),
        Math.min(0.92, thresholdBase + 0.14),
        !isMagenta && Math.random() < 0.55,
        list
      );
    }
  }

  list.push({
    pts,
    threshold: thresholdBase,
    width: 1.1 + Math.random() * 1.4,
    isMagenta,
  });
}

function generateNeonFern(x, y, angle, len, depth, isMagenta, list) {
  const ex = x + Math.cos(angle) * len;
  const ey = y + Math.sin(angle) * len;
  list.push({ x1: x, y1: y, x2: ex, y2: ey, isMagenta });

  if (depth <= 0 || len < 9) return;

  const branches = depth >= 2 ? 3 : 2;
  for (let b = 1; b <= branches; b++) {
    const t = b / (branches + 0.45);
    const bx = x + (ex - x) * t;
    const by = y + (ey - y) * t;
    const spread = 0.52 + Math.random() * 0.25;
    generateNeonFern(bx, by, angle + spread, len * 0.54, depth - 1, isMagenta, list);
    generateNeonFern(bx, by, angle - spread, len * 0.54, depth - 1, isMagenta, list);
  }
}

function buildNeonIceMesh(width, height) {
  const epicenters = [
    { x: width * (0.32 + Math.random() * 0.16), y: height * (0.38 + Math.random() * 0.14) },
    { x: width * (0.58 + Math.random() * 0.16), y: height * (0.5 + Math.random() * 0.16) },
  ];

  const cols = Math.max(7, Math.min(11, Math.round(width / 160)));
  const rows = Math.max(5, Math.min(8, Math.round(height / 145)));
  const cellW = width / cols;
  const cellH = height / rows;

  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const rowPts = [];
    for (let c = 0; c <= cols; c++) {
      let px = c * cellW;
      let py = r * cellH;
      if (c > 0 && c < cols) px += (Math.random() - 0.5) * cellW * 0.68;
      if (r > 0 && r < rows) py += (Math.random() - 0.5) * cellH * 0.68;
      rowPts.push({ x: px, y: py });
    }
    grid.push(rowPts);
  }

  const rawTriangles = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tl = grid[r][c];
      const tr = grid[r][c + 1];
      const br = grid[r + 1][c + 1];
      const bl = grid[r + 1][c];

      const midX = (tl.x + tr.x + br.x + bl.x) * 0.25;
      const midY = (tl.y + tr.y + br.y + bl.y) * 0.25;
      const d1 = Math.hypot(midX - epicenters[0].x, midY - epicenters[0].y);
      const d2 = Math.hypot(midX - epicenters[1].x, midY - epicenters[1].y);

      if (Math.min(d1, d2) < Math.min(width, height) * 0.26) {
        const center = {
          x: midX + (Math.random() - 0.5) * cellW * 0.24,
          y: midY + (Math.random() - 0.5) * cellH * 0.24,
        };
        rawTriangles.push([tl, tr, center], [tr, br, center], [br, bl, center], [bl, tl, center]);
      } else if (Math.random() < 0.5) {
        rawTriangles.push([tl, tr, br], [tl, br, bl]);
      } else {
        rawTriangles.push([tl, tr, bl], [tr, br, bl]);
      }
    }
  }

  const shards = rawTriangles.map((tri) => {
    const cx = (tri[0].x + tri[1].x + tri[2].x) / 3;
    const cy = (tri[0].y + tri[1].y + tri[2].y) / 3;

    const d0 = Math.hypot(cx - epicenters[0].x, cy - epicenters[0].y);
    const d1 = Math.hypot(cx - epicenters[1].x, cy - epicenters[1].y);
    const ep = d0 < d1 ? epicenters[0] : epicenters[1];
    const dist = Math.max(25, Math.min(d0, d1));

    const outAngle = Math.atan2(cy - ep.y, cx - ep.x);
    const impulse = Math.max(1.6, 9.8 - dist / 95) * (0.65 + Math.random() * 0.75);

    return {
      cx,
      cy,
      pts: tri.map((p) => ({ dx: p.x - cx, dy: p.y - cy })),
      vx: Math.cos(outAngle) * impulse * 0.85 + (Math.random() - 0.5) * 2.5,
      vy: Math.sin(outAngle) * impulse * 0.55 - 1.3 + Math.random() * 2.3,
      rot: 0,
      vr: (Math.random() - 0.5) * 0.15,
      tumble: Math.random() * Math.PI * 2,
      tumbleSpeed: (Math.random() < 0.5 ? -1 : 1) * (0.045 + Math.random() * 0.085),
      shade: Math.random(),
      hueMode: Math.random() < 0.34 ? 'magenta' : 'cyan',
      alpha: 0.94,
    };
  });

  const cracks = [];
  epicenters.forEach((ep, epIdx) => {
    const rays = 8 + Math.floor(Math.random() * 4);
    for (let k = 0; k < rays; k++) {
      const a = (k / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const len = Math.min(width, height) * (0.28 + Math.random() * 0.45);
      generateCrackBranch(
        ep.x,
        ep.y,
        a,
        len,
        5 + Math.floor(Math.random() * 3),
        epIdx === 0 ? Math.random() * 0.35 : 0.25 + Math.random() * 0.4,
        k % 3 === 0,
        cracks
      );
    }
  });

  const neonFerns = [];
  const edgeSeeds = Math.max(16, Math.round((width + height) / 100));
  for (let i = 0; i < edgeSeeds; i++) {
    const edge = i % 4;
    let sx = 0;
    let sy = 0;
    let angle = 0;
    if (edge === 0) {
      sx = Math.random() * width;
      sy = 0;
      angle = Math.PI * 0.5 + (Math.random() - 0.5) * 0.55;
    } else if (edge === 1) {
      sx = Math.random() * width;
      sy = height;
      angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.55;
    } else if (edge === 2) {
      sx = 0;
      sy = Math.random() * height;
      angle = (Math.random() - 0.5) * 0.55;
    } else {
      sx = width;
      sy = Math.random() * height;
      angle = Math.PI + (Math.random() - 0.5) * 0.55;
    }
    const len = 58 + Math.random() * 96;
    generateNeonFern(sx, sy, angle, len, 2, i % 3 === 0, neonFerns);
  }

  const crystals = Array.from({ length: 130 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 0.8 + Math.random() * 2.1,
    isMagenta: Math.random() < 0.32,
  }));

  return { shards, cracks, neonFerns, crystals, epicenters };
}

export default function NeonIceIntro({ onShatterStart, onComplete }) {
  const overlayRef = useRef(null);
  const canvasRef = useRef(null);
  const [phase, setPhase] = useState('frozen'); // 'frozen' -> 'shattering'
  const [showAudioHint, setShowAudioHint] = useState(false);

  const onShatterStartRef = useRef(onShatterStart);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onShatterStartRef.current = onShatterStart;
    onCompleteRef.current = onComplete;
  }, [onShatterStart, onComplete]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let mesh = buildNeonIceMesh(width, height);
    let sparks = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mesh = buildNeonIceMesh(width, height);
    };

    resize();

    let currentPhase = 'frozen';
    let freezePlayed = false;
    let crackStage = 0;
    let lastBlur = -1;
    let shatterTime = 0;
    let prevTime = performance.now();
    const startTime = prevTime;

    sound.unlockAudio().then((ok) => {
      if (ok && currentPhase === 'frozen' && !freezePlayed) {
        freezePlayed = true;
        sound.playNeonIceFreeze();
        setShowAudioHint(false);
      } else if (!ok && currentPhase === 'frozen') {
        setShowAudioHint(true);
      }
    });

    const handleUserGesture = (e) => {
      sound.unlockAudio().then((ok) => {
        if (ok) {
          setShowAudioHint(false);
          if (currentPhase === 'frozen') {
            sound.playNeonIceCrack(0.8);
          }
        }
      });

      if (currentPhase === 'frozen' && e && typeof e.clientX === 'number') {
        for (let k = 0; k < 4; k++) {
          generateCrackBranch(
            e.clientX,
            e.clientY,
            Math.random() * Math.PI * 2,
            65 + Math.random() * 90,
            4,
            0,
            k % 2 === 1,
            mesh.cracks
          );
        }
      }
    };

    const handleKeyCapture = (e) => {
      if (currentPhase === 'frozen') {
        sound.unlockAudio().then((ok) => {
          if (ok) setShowAudioHint(false);
        });
        if (!e.ctrlKey && !e.metaKey && !e.altKey && !/^F\d{1,2}$/.test(e.key)) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointerdown', handleUserGesture, { passive: true });
    window.addEventListener('keydown', handleKeyCapture, { capture: true });

    let animId = 0;

    const render = (now) => {
      const dt = Math.min(2.2, Math.max(0.25, (now - prevTime) / 16.667));
      prevTime = now;
      const elapsed = now - startTime;

      ctx.clearRect(0, 0, width, height);

      if (currentPhase === 'frozen') {
        const freezeRatio = Math.min(1, elapsed / 380);
        const easedFrost = 1 - Math.pow(1 - freezeRatio, 3);

        const targetBlur = +(easedFrost * 6.5).toFixed(1);
        if (Math.abs(targetBlur - lastBlur) >= 0.3 && overlayRef.current) {
          lastBlur = targetBlur;
          const blurVal = `blur(${targetBlur}px) saturate(1.25)`;
          overlayRef.current.style.backdropFilter = blurVal;
          overlayRef.current.style.webkitBackdropFilter = blurVal;
        }

        if (elapsed >= 2050 && crackStage < 1) {
          crackStage = 1;
          sound.playNeonIceCrack(0.55);
        } else if (elapsed >= 2480 && crackStage < 2) {
          crackStage = 2;
          sound.playNeonIceCrack(0.8);
        } else if (elapsed >= 2800 && crackStage < 3) {
          crackStage = 3;
          sound.playNeonIceCrack(1.0);
        }

        if (elapsed >= FREEZE_DURATION_MS) {
          currentPhase = 'shattering';
          shatterTime = now;
          if (overlayRef.current) {
            overlayRef.current.style.backdropFilter = 'none';
            overlayRef.current.style.webkitBackdropFilter = 'none';
          }
          setPhase('shattering');
          setShowAudioHint(false);
          window.removeEventListener('keydown', handleKeyCapture, { capture: true });

          sound.playNeonIceShatter();
          if (onShatterStartRef.current) onShatterStartRef.current();

          // Burst of glowing neon-cyan and neon-magenta cryo sparks
          sparks = Array.from({ length: 150 }, () => {
            const ep = mesh.epicenters[Math.floor(Math.random() * mesh.epicenters.length)];
            const angle = Math.random() * Math.PI * 2;
            const speed = 1.8 + Math.random() * 11;
            const roll = Math.random();
            return {
              x: Math.random() < 0.55 ? ep.x + (Math.random() - 0.5) * 260 : Math.random() * width,
              y: Math.random() < 0.55 ? ep.y + (Math.random() - 0.5) * 220 : Math.random() * height * 0.85,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 1.6,
              r: 1.1 + Math.random() * 2.8,
              color: roll < 0.5 ? '34, 211, 238' : roll < 0.82 ? '232, 121, 249' : '236, 254, 255',
              alpha: 0.9,
            };
          });
        } else {
          ctx.save();
          if (elapsed > 2740) {
            const amp = ((elapsed - 2740) / 260) * 2.4;
            ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
          }

          // 1. Cyber cryo-ice frosted tint gradient (cyan center -> neon purple-cyan edges)
          const cryoGrad = ctx.createRadialGradient(
            width * 0.5,
            height * 0.5,
            Math.min(width, height) * 0.14,
            width * 0.5,
            height * 0.5,
            Math.max(width, height) * 0.82
          );
          cryoGrad.addColorStop(0, `rgba(14, 165, 233, ${0.13 * easedFrost})`);
          cryoGrad.addColorStop(0.55, `rgba(34, 211, 238, ${0.24 * easedFrost})`);
          cryoGrad.addColorStop(0.85, `rgba(192, 38, 211, ${0.26 * easedFrost})`);
          cryoGrad.addColorStop(1, `rgba(56, 189, 248, ${0.46 * easedFrost})`);
          ctx.fillStyle = cryoGrad;
          ctx.fillRect(-10, -10, width + 20, height + 20);

          // 2. Faint glowing neon polygonal cryo lattice
          ctx.strokeStyle = `rgba(34, 211, 238, ${0.18 * easedFrost})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          for (let i = 0; i < mesh.shards.length; i++) {
            const s = mesh.shards[i];
            ctx.moveTo(s.cx + s.pts[0].dx, s.cy + s.pts[0].dy);
            ctx.lineTo(s.cx + s.pts[1].dx, s.cy + s.pts[1].dy);
            ctx.lineTo(s.cx + s.pts[2].dx, s.cy + s.pts[2].dy);
          }
          ctx.stroke();

          // 3. Electric neon dendritic frost ferns along edges (cyan + magenta split)
          ctx.lineWidth = 1.25;
          ctx.strokeStyle = `rgba(103, 232, 249, ${0.65 * easedFrost})`;
          ctx.beginPath();
          for (let i = 0; i < mesh.neonFerns.length; i++) {
            const f = mesh.neonFerns[i];
            if (!f.isMagenta) {
              const p = Math.min(1, easedFrost * 1.15);
              ctx.moveTo(f.x1, f.y1);
              ctx.lineTo(f.x1 + (f.x2 - f.x1) * p, f.y1 + (f.y2 - f.y1) * p);
            }
          }
          ctx.stroke();

          ctx.strokeStyle = `rgba(232, 121, 249, ${0.52 * easedFrost})`;
          ctx.beginPath();
          for (let i = 0; i < mesh.neonFerns.length; i++) {
            const f = mesh.neonFerns[i];
            if (f.isMagenta) {
              const p = Math.min(1, easedFrost * 1.15);
              ctx.moveTo(f.x1, f.y1);
              ctx.lineTo(f.x1 + (f.x2 - f.x1) * p, f.y1 + (f.y2 - f.y1) * p);
            }
          }
          ctx.stroke();

          // 4. Batched neon crystal flecks
          ctx.fillStyle = `rgba(165, 243, 252, ${0.72 * easedFrost})`;
          ctx.beginPath();
          for (let i = 0; i < mesh.crystals.length; i++) {
            const c = mesh.crystals[i];
            if (!c.isMagenta) {
              ctx.moveTo(c.x + c.r, c.y);
              ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
            }
          }
          ctx.fill();

          ctx.fillStyle = `rgba(240, 171, 252, ${0.68 * easedFrost})`;
          ctx.beginPath();
          for (let i = 0; i < mesh.crystals.length; i++) {
            const c = mesh.crystals[i];
            if (c.isMagenta) {
              ctx.moveTo(c.x + c.r, c.y);
              ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
            }
          }
          ctx.fill();

          // 5. High-voltage glowing neon cracks splitting before 3.0s
          const crackProgress = elapsed < 1920 ? 0 : Math.min(1, (elapsed - 1920) / 1000);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let i = 0; i < mesh.cracks.length; i++) {
            const cr = mesh.cracks[i];
            if (crackProgress >= cr.threshold || cr.threshold === 0) {
              const localGrow = cr.threshold === 0
                ? 1
                : Math.min(1, (crackProgress - cr.threshold) * 3.5);
              const maxSeg = Math.max(1, Math.floor(localGrow * (cr.pts.length - 1)));

              ctx.beginPath();
              ctx.moveTo(cr.pts[0].x, cr.pts[0].y);
              for (let k = 1; k <= maxSeg; k++) {
                ctx.lineTo(cr.pts[k].x, cr.pts[k].y);
              }

              // Neon outer plasma glow first, then blazing cryo-white core
              ctx.strokeStyle = cr.isMagenta
                ? 'rgba(232, 121, 249, 0.72)'
                : 'rgba(34, 211, 238, 0.78)';
              ctx.lineWidth = cr.width + 3.2;
              ctx.stroke();

              ctx.strokeStyle = 'rgba(236, 254, 255, 0.96)';
              ctx.lineWidth = cr.width;
              ctx.stroke();
            }
          }

          ctx.restore();
        }
      }

      if (currentPhase === 'shattering') {
        const shatterElapsed = now - shatterTime;

        let anyVisible = false;
        for (let i = 0; i < mesh.shards.length; i++) {
          const s = mesh.shards[i];
          s.cx += s.vx * dt;
          s.cy += s.vy * dt;
          s.vy += 0.46 * dt;
          s.vx *= Math.pow(0.992, dt);
          s.rot += s.vr * dt;
          s.tumble += s.tumbleSpeed * dt;

          if (s.cy > height * 0.78 || shatterElapsed > 980) {
            s.alpha = Math.max(0, s.alpha - 0.025 * dt);
          }

          if (s.alpha <= 0.01 || s.cy > height + 260) continue;
          anyVisible = true;

          const tiltScale = 0.3 + Math.abs(Math.cos(s.tumble)) * 0.7;
          const glint = Math.pow(Math.max(0, Math.sin(s.tumble * 2)), 3);

          ctx.save();
          ctx.translate(s.cx, s.cy);
          ctx.rotate(s.rot);
          ctx.scale(1, tiltScale);

          ctx.beginPath();
          ctx.moveTo(s.pts[0].dx, s.pts[0].dy);
          ctx.lineTo(s.pts[1].dx, s.pts[1].dy);
          ctx.lineTo(s.pts[2].dx, s.pts[2].dy);
          ctx.closePath();

          // Neon crystal shard fill + glowing cyan/magenta rim
          const baseLight = 0.2 + s.shade * 0.18 + glint * 0.36;
          ctx.fillStyle = s.hueMode === 'magenta'
            ? `rgba(192, 38, 211, ${(baseLight * s.alpha).toFixed(3)})`
            : `rgba(34, 211, 238, ${(baseLight * s.alpha).toFixed(3)})`;
          ctx.fill();

          ctx.strokeStyle = s.hueMode === 'magenta'
            ? `rgba(232, 121, 249, ${(0.75 * s.alpha).toFixed(3)})`
            : `rgba(34, 211, 238, ${(0.8 * s.alpha).toFixed(3)})`;
          ctx.lineWidth = 3.0;
          ctx.stroke();

          ctx.strokeStyle = `rgba(236, 254, 255, ${((0.82 + glint * 0.18) * s.alpha).toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();

          ctx.restore();
        }

        // Update and render glowing neon burst sparks in 3 batched draw calls
        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 0.15 * dt;
          p.alpha -= 0.019 * dt;
          if (p.alpha <= 0.02 || p.y > height + 30) {
            sparks.splice(i, 1);
          }
        }
        const sparkBuckets = ['34, 211, 238', '232, 121, 249', '236, 254, 255'];
        for (let b = 0; b < sparkBuckets.length; b++) {
          const bucketColor = sparkBuckets[b];
          let bucketAlpha = 0;
          let countInBucket = 0;
          for (let i = 0; i < sparks.length; i++) {
            if (sparks[i].color === bucketColor) {
              bucketAlpha += sparks[i].alpha;
              countInBucket++;
            }
          }
          if (countInBucket > 0) {
            anyVisible = true;
            ctx.fillStyle = `rgba(${bucketColor}, ${(bucketAlpha / countInBucket).toFixed(2)})`;
            ctx.beginPath();
            for (let i = 0; i < sparks.length; i++) {
              const p = sparks[i];
              if (p.color === bucketColor) {
                ctx.moveTo(p.x + p.r, p.y);
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
              }
            }
            ctx.fill();
          }
        }

        if (!anyVisible || shatterElapsed >= SHATTER_DURATION_MS) {
          cancelAnimationFrame(animId);
          if (onCompleteRef.current) onCompleteRef.current();
          return;
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('keydown', handleKeyCapture, { capture: true });
    };
  }, []);

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-[100] select-none transition-none ${
        phase === 'frozen' ? 'pointer-events-auto cursor-wait' : 'pointer-events-none'
      }`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {phase === 'frozen' && showAudioHint && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-[#090d1f]/80 border border-cyan-400/60 backdrop-blur-md text-[10px] font-mono tracking-wider uppercase text-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.35)] pointer-events-none animate-pulse">
          Ovoz uchun ekranni bosing // NEON MUZ
        </div>
      )}
    </div>
  );
}
