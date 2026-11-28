import React, { useEffect, useRef } from 'react';

// Theme-adaptive Tokyo Ghoul Mukade (Red-Headed Centipede) color palettes
const THEME_PALETTES = {
  darkBlack: {
    armorFill: 'rgba(20, 26, 33, 0.92)',
    armorStroke: 'rgba(203, 213, 225, 0.85)',
    spineRidge: 'rgba(220, 38, 38, 0.82)',
    limb: 'rgba(226, 232, 240, 0.80)',
    accent: 'rgba(239, 68, 68, 0.96)', // Kaneki mukade crimson
    glow: 'rgba(220, 38, 38, 0.42)',
    glowBlur: 7,
  },
  neon: {
    armorFill: 'rgba(18, 13, 38, 0.90)',
    armorStroke: 'rgba(34, 211, 238, 0.92)',
    spineRidge: 'rgba(244, 63, 94, 0.88)',
    limb: 'rgba(232, 121, 249, 0.84)',
    accent: 'rgba(251, 113, 133, 0.98)',
    glow: 'rgba(244, 63, 94, 0.65)',
    glowBlur: 10,
  },
  lightWhite: {
    armorFill: 'rgba(24, 24, 27, 0.90)', // Manga black-ink carapace
    armorStroke: 'rgba(24, 24, 27, 0.92)',
    spineRidge: 'rgba(185, 28, 28, 0.88)', // Crimson ink ridge
    limb: 'rgba(39, 39, 42, 0.82)',
    accent: 'rgba(220, 38, 38, 0.96)',
    glow: 'transparent',
    glowBlur: 0,
  },
  lightCreamy: {
    armorFill: 'rgba(54, 41, 30, 0.90)',
    armorStroke: 'rgba(46, 36, 28, 0.90)',
    spineRidge: 'rgba(153, 27, 27, 0.84)',
    limb: 'rgba(82, 60, 42, 0.82)',
    accent: 'rgba(185, 28, 28, 0.94)',
    glow: 'transparent',
    glowBlur: 0,
  },
};

function normalizeAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

class Segment {
  constructor(parent, size, absAngle, isSegment = true) {
    this.parent = parent;
    this.size = size;
    this.absAngle = absAngle;
    this.isSegment = isSegment;
    this.x = parent ? parent.x + Math.cos(absAngle) * size : 0;
    this.y = parent ? parent.y + Math.sin(absAngle) * size : 0;
  }
}

class LimbSystem {
  constructor(end, length, side = 1, hipAngleRef = null) {
    this.side = side;
    this.hipAngleRef = hipAngleRef;
    this.nodes = [];
    let node = end;
    for (let i = 0; i < length; i++) {
      this.nodes.unshift(node);
      node = node.parent;
      if (!node || !node.isSegment) break;
    }
    this.hip = this.nodes[0].parent;
    this.lengths = this.nodes.map((n) => n.size);
    this.maxReach = this.lengths.reduce((acc, v) => acc + v, 0);
  }

  moveTo(targetX, targetY) {
    const count = this.nodes.length;
    if (count === 0) return;

    const pts = [{ x: this.hip.x, y: this.hip.y }];
    for (let i = 0; i < count; i++) {
      pts.push({ x: this.nodes[i].x, y: this.nodes[i].y });
    }

    // Bias femur knee slightly forward-outward so centipede legs hook backward naturally
    const refAngle = this.hipAngleRef ? this.hipAngleRef.absAngle : this.hip.absAngle;
    const forwardAngle = refAngle + Math.PI;
    const outAngle = forwardAngle + this.side * 0.95;
    const kneeBias = this.lengths[0] * 0.55;
    pts[1].x = this.hip.x + Math.cos(outAngle) * kneeBias;
    pts[1].y = this.hip.y + Math.sin(outAngle) * kneeBias;

    for (let iter = 0; iter < 3; iter++) {
      // Backward pass from target to hip
      pts[count].x = targetX;
      pts[count].y = targetY;
      for (let i = count - 1; i >= 0; i--) {
        const dx = pts[i].x - pts[i + 1].x;
        const dy = pts[i].y - pts[i + 1].y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        pts[i].x = pts[i + 1].x + (dx / dist) * this.lengths[i];
        pts[i].y = pts[i + 1].y + (dy / dist) * this.lengths[i];
      }

      // Forward pass keeping hip pinned to moving trunk segment
      pts[0].x = this.hip.x;
      pts[0].y = this.hip.y;
      for (let i = 0; i < count; i++) {
        const dx = pts[i + 1].x - pts[i].x;
        const dy = pts[i + 1].y - pts[i].y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        pts[i + 1].x = pts[i].x + (dx / dist) * this.lengths[i];
        pts[i + 1].y = pts[i].y + (dy / dist) * this.lengths[i];
      }
    }

    for (let i = 0; i < count; i++) {
      const node = this.nodes[i];
      node.x = pts[i + 1].x;
      node.y = pts[i + 1].y;
      node.absAngle = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
    }
  }
}

class LegSystem extends LimbSystem {
  constructor(end, length, side, segIndex, scale) {
    super(end, length, side);
    this.segIndex = segIndex;
    this.scale = scale;
    // Slight backward sweep angle along the body
    this.restAngleOffset = 1.68 + Math.min(0.35, segIndex * 0.015);
    this.restDist = (20 + Math.sin((segIndex / 20) * Math.PI) * 5) * scale;
    this.stepThreshold = 13.5 * scale;

    const ideal = this.getIdealPos(0);
    this.footX = ideal.x;
    this.footY = ideal.y;
    this.startX = ideal.x;
    this.startY = ideal.y;
    this.goalX = ideal.x;
    this.goalY = ideal.y;
    this.stepProgress = 1;
  }

  getIdealPos(leadAmount = 0) {
    const forwardAngle = this.hip.absAngle + Math.PI;
    const lateralAngle = forwardAngle + this.side * this.restAngleOffset;
    return {
      x:
        this.hip.x +
        Math.cos(lateralAngle) * this.restDist +
        Math.cos(forwardAngle) * leadAmount,
      y:
        this.hip.y +
        Math.sin(lateralAngle) * this.restDist +
        Math.sin(forwardAngle) * leadAmount,
    };
  }

  update(speed, crawlPhase) {
    const forwardLead = Math.min(11 * this.scale, speed * 1.15);
    const ideal = this.getIdealPos(forwardLead);

    const distHipToFoot = Math.hypot(this.footX - this.hip.x, this.footY - this.hip.y);
    const distFromGoal = Math.hypot(ideal.x - this.goalX, ideal.y - this.goalY);

    // Emergency snap if cursor jumped far so legs never look like they're trailing in midair
    if (distHipToFoot > this.maxReach * 1.38) {
      this.footX = ideal.x;
      this.footY = ideal.y;
      this.goalX = ideal.x;
      this.goalY = ideal.y;
      this.startX = ideal.x;
      this.startY = ideal.y;
      this.stepProgress = 1;
      this.moveTo(this.footX, this.footY);
      return;
    }

    // Metachronal wave preference so legs scuttle sequentially down the body
    const wavePhase = Math.sin(crawlPhase - this.segIndex * 0.58 + (this.side === 1 ? Math.PI : 0));
    const waveTrigger = wavePhase > 0.25 && distFromGoal > this.stepThreshold * 0.72;
    const urgentTrigger = distFromGoal > this.stepThreshold * 1.18 || distHipToFoot > this.maxReach * 0.96;

    if (this.stepProgress >= 1 && (urgentTrigger || waveTrigger)) {
      this.startX = this.footX;
      this.startY = this.footY;
      this.goalX = ideal.x;
      this.goalY = ideal.y;
      this.stepProgress = 0;
    }

    if (this.stepProgress < 1) {
      // Stride frequency scales smoothly with walking speed so legs visibly plant and push
      const stepRate = Math.min(0.50, 0.20 + speed * 0.042);
      this.stepProgress = Math.min(1, this.stepProgress + stepRate);
      const t = this.stepProgress * this.stepProgress * (3 - 2 * this.stepProgress);
      const lift = Math.sin(this.stepProgress * Math.PI) * (5 * this.scale);
      const outAngle = this.hip.absAngle + Math.PI + this.side * (Math.PI * 0.5);
      this.footX = this.startX + (this.goalX - this.startX) * t + Math.cos(outAngle) * lift * 0.45;
      this.footY = this.startY + (this.goalY - this.startY) * t + Math.sin(outAngle) * lift * 0.45;
    }

    this.moveTo(this.footX, this.footY);
  }
}

class Centipede {
  constructor(startX, startY, scale = 0.88) {
    this.scale = scale;
    this.headAngle = 0;
    this.speed = 0;
    this.crawlPhase = 0;
    this.spine = [];
    this.legs = [];
    this.antennae = [];
    this.tailForks = [];

    // Spine[0]: Head
    const head = new Segment(null, 0, Math.PI, false);
    head.x = startX;
    head.y = startY;
    this.spine.push(head);

    // Trunk segments 1..20 + Tail terminal segment 21
    const trunkCount = 20;
    let prev = head;
    for (let i = 1; i <= trunkCount + 1; i++) {
      const segLen = i === 1 ? 10 * scale : i > trunkCount ? 9 * scale : 10.5 * scale;
      const seg = new Segment(prev, segLen, Math.PI, true);
      this.spine.push(seg);
      prev = seg;
    }

    // 19 pairs (38 legs) along trunk segments 1..19
    for (let idx = 1; idx <= 19; idx++) {
      const hipSeg = this.spine[idx];
      const lenScale = 0.85 + Math.sin((idx / 20) * Math.PI) * 0.24;
      const segLengths = [10.5 * scale * lenScale, 13 * scale * lenScale, 10.5 * scale * lenScale];

      [-1, 1].forEach((side) => {
        let parentNode = hipSeg;
        for (let j = 0; j < segLengths.length; j++) {
          const initAngle = hipSeg.absAngle + Math.PI + side * 1.65;
          parentNode = new Segment(parentNode, segLengths[j], initAngle, true);
        }
        this.legs.push(new LegSystem(parentNode, segLengths.length, side, idx, scale));
      });
    }

    // Two long multi-segmented antennae attached to head
    [-1, 1].forEach((side) => {
      const nodes = [];
      let parentNode = head;
      for (let k = 0; k < 5; k++) {
        const seg = new Segment(parentNode, (6.5 - k * 0.7) * scale, side * 0.55, true);
        nodes.push(seg);
        parentNode = seg;
      }
      this.antennae.push({ side, nodes });
    });

    // Two elongated rear trailing terminal legs (uropods) on tail end
    const tailEnd = this.spine[this.spine.length - 1];
    [-1, 1].forEach((side) => {
      const nodes = [];
      let parentNode = tailEnd;
      const lens = [10 * scale, 10 * scale, 8 * scale];
      lens.forEach((len) => {
        const seg = new Segment(parentNode, len, Math.PI + side * 0.45, true);
        nodes.push(seg);
        parentNode = seg;
      });
      this.tailForks.push({ side, nodes });
    });
  }

  update(mouseX, mouseY, time) {
    const head = this.spine[0];
    const dx = mouseX - head.x;
    const dy = mouseY - head.y;
    const dist = Math.hypot(dx, dy);
    const maxRunSpeed = 7.2 * this.scale;

    if (dist > 5) {
      const targetAngle = Math.atan2(dy, dx);
      const diff = normalizeAngle(targetAngle - this.headAngle);
      const maxTurn = 0.21;
      this.headAngle = normalizeAngle(
        this.headAngle + Math.max(-maxTurn, Math.min(maxTurn, diff * 0.28))
      );

      // Smooth ground-running acceleration instead of instant flying speed
      const desiredSpeed = Math.min(dist * 0.14, maxRunSpeed);
      this.speed += (desiredSpeed - this.speed) * 0.24;

      const speedRatio = Math.min(1, this.speed / maxRunSpeed);
      this.crawlPhase += this.speed * 0.28;

      // Subtle lateral head search oscillation while sprinting
      const headWeave = Math.sin(this.crawlPhase) * 0.08 * speedRatio;
      const moveAngle = this.headAngle + headWeave;

      head.x += Math.cos(moveAngle) * this.speed;
      head.y += Math.sin(moveAngle) * this.speed;
    } else {
      this.speed *= 0.55;
    }

    const speedRatio = Math.min(1, this.speed / maxRunSpeed);
    head.absAngle = this.headAngle + Math.PI;

    // Serpentine crawling undulation down the spine
    for (let i = 1; i < this.spine.length; i++) {
      const prev = this.spine[i - 1];
      const seg = this.spine[i];
      const rawAngle = Math.atan2(seg.y - prev.y, seg.x - prev.x);
      const refAngle = prev.absAngle;
      const maxBend = 0.36;
      let rel = normalizeAngle(rawAngle - refAngle);
      rel = Math.max(-maxBend, Math.min(maxBend, rel));

      // Sinusoidal S-curve crawling wave proportional to walking velocity
      const wave = Math.sin(this.crawlPhase - i * 0.52) * 0.055 * speedRatio;
      seg.absAngle = normalizeAngle(refAngle + rel * 0.92 + wave);
      seg.x = prev.x + Math.cos(seg.absAngle) * seg.size;
      seg.y = prev.y + Math.sin(seg.absAngle) * seg.size;
    }

    // Update all 38 walking legs with grounded step cycles
    for (const leg of this.legs) {
      leg.update(this.speed, this.crawlPhase);
    }

    // Update swaying front antennae
    for (const ant of this.antennae) {
      let prev = head;
      let angle = this.headAngle + ant.side * (0.58 + Math.sin(time * 0.008 + ant.side) * 0.12);
      for (let k = 0; k < ant.nodes.length; k++) {
        const n = ant.nodes[k];
        angle += ant.side * (0.14 + Math.sin(time * 0.01 - k * 0.6) * 0.05);
        n.absAngle = angle;
        n.x = prev.x + Math.cos(angle) * n.size;
        n.y = prev.y + Math.sin(angle) * n.size;
        prev = n;
      }
    }

    // Update trailing rear fork (uropods)
    const tailEnd = this.spine[this.spine.length - 1];
    for (const fork of this.tailForks) {
      let prev = tailEnd;
      let angle = tailEnd.absAngle + fork.side * (0.44 + Math.sin(this.crawlPhase - 8) * 0.06 * speedRatio);
      for (let k = 0; k < fork.nodes.length; k++) {
        const n = fork.nodes[k];
        angle -= fork.side * 0.10;
        n.absAngle = angle;
        n.x = prev.x + Math.cos(angle) * n.size;
        n.y = prev.y + Math.sin(angle) * n.size;
        prev = n;
      }
    }
  }

  getSegmentHalfWidth(index) {
    const s = this.scale;
    if (index === 0) return 7.5 * s;
    if (index <= 3) return (6.5 + index * 0.9) * s;
    if (index >= 18) return Math.max(4.5 * s, (9.2 - (index - 17) * 1.1) * s);
    return (8.8 + Math.sin((index / 20) * Math.PI) * 1.6) * s;
  }

  draw(ctx, palette) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = palette.glowBlur;

    // 1. Draw all 38 articulated centipede legs underneath the armor plates
    for (const leg of this.legs) {
      const isStepping = leg.stepProgress < 1;

      ctx.strokeStyle = palette.limb;
      ctx.lineWidth = (isStepping ? 1.55 : 1.35) * this.scale;
      ctx.beginPath();
      ctx.moveTo(leg.hip.x, leg.hip.y);
      for (const n of leg.nodes) {
        ctx.lineTo(n.x, n.y);
      }
      ctx.stroke();

      // Knee joint dot
      ctx.fillStyle = palette.armorStroke;
      const knee = leg.nodes[1];
      ctx.beginPath();
      ctx.arc(knee.x, knee.y, 1.2 * this.scale, 0, Math.PI * 2);
      ctx.fill();

      // Sharp crimson hooked claw tip
      const tip = leg.nodes[leg.nodes.length - 1];
      const clawAngle = tip.absAngle - leg.side * 0.38;
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.25 * this.scale;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(
        tip.x + Math.cos(clawAngle) * 4.5 * this.scale,
        tip.y + Math.sin(clawAngle) * 4.5 * this.scale
      );
      ctx.stroke();

      // Subtle anchor point when foot is planted on ground
      if (!isStepping) {
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 1.0 * this.scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Trailing forked rear uropods
    for (const fork of this.tailForks) {
      const tailEnd = this.spine[this.spine.length - 1];
      ctx.strokeStyle = palette.limb;
      ctx.lineWidth = 1.8 * this.scale;
      ctx.beginPath();
      ctx.moveTo(tailEnd.x, tailEnd.y);
      for (const n of fork.nodes) {
        ctx.lineTo(n.x, n.y);
      }
      ctx.stroke();

      const last = fork.nodes[fork.nodes.length - 1];
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(last.x, last.y, 1.5 * this.scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Overlapping chitin carapace tergite plates from tail to neck
    for (let i = this.spine.length - 1; i >= 1; i--) {
      const seg = this.spine[i];
      const prev = this.spine[i - 1];
      const w = this.getSegmentHalfWidth(i);
      const forward = seg.absAngle + Math.PI;
      const perp = forward + Math.PI * 0.5;

      const midX = (seg.x + prev.x) * 0.5;
      const midY = (seg.y + prev.y) * 0.5;
      const halfL = seg.size * 0.62;

      const fx = midX + Math.cos(forward) * halfL;
      const fy = midY + Math.sin(forward) * halfL;
      const bx = midX - Math.cos(forward) * halfL;
      const by = midY - Math.sin(forward) * halfL;

      ctx.fillStyle = palette.armorFill;
      ctx.strokeStyle = palette.armorStroke;
      ctx.lineWidth = 1.2 * this.scale;

      ctx.beginPath();
      ctx.moveTo(fx + Math.cos(perp) * (w * 0.72), fy + Math.sin(perp) * (w * 0.72));
      ctx.lineTo(midX + Math.cos(perp) * w, midY + Math.sin(perp) * w);
      ctx.lineTo(bx + Math.cos(perp) * (w * 0.78), by + Math.sin(perp) * (w * 0.78));
      ctx.lineTo(bx - Math.cos(perp) * (w * 0.78), by - Math.sin(perp) * (w * 0.78));
      ctx.lineTo(midX - Math.cos(perp) * w, midY - Math.sin(perp) * w);
      ctx.lineTo(fx - Math.cos(perp) * (w * 0.72), fy - Math.sin(perp) * (w * 0.72));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson dorsal ridge stripe per segment
      ctx.strokeStyle = palette.spineRidge;
      ctx.lineWidth = 1.4 * this.scale;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }

    // 4. Head shield, venomous curved fangs (forcipules), crimson eyes, and antennae
    const head = this.spine[0];
    const f = this.headAngle;
    const p = f + Math.PI * 0.5;

    // Antennae
    for (const ant of this.antennae) {
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.2 * this.scale;
      ctx.beginPath();
      ctx.moveTo(head.x + Math.cos(f) * 3 * this.scale, head.y + Math.sin(f) * 3 * this.scale);
      for (const n of ant.nodes) {
        ctx.lineTo(n.x, n.y);
      }
      ctx.stroke();
    }

    // Venomous curved pincer-fangs (forcipules) snapping slightly with motion
    const snap = Math.sin(this.crawlPhase * 0.7) * 0.1;
    [-1, 1].forEach((side) => {
      const baseX = head.x + Math.cos(f + side * 0.7) * (5 * this.scale);
      const baseY = head.y + Math.sin(f + side * 0.7) * (5 * this.scale);
      const outerX = head.x + Math.cos(f + side * (0.95 - snap)) * (13 * this.scale);
      const outerY = head.y + Math.sin(f + side * (0.95 - snap)) * (13 * this.scale);
      const tipX = head.x + Math.cos(f + side * (0.22 - snap * 0.5)) * (15.5 * this.scale);
      const tipY = head.y + Math.sin(f + side * (0.22 - snap * 0.5)) * (15.5 * this.scale);

      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.9 * this.scale;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(outerX, outerY, tipX, tipY);
      ctx.stroke();
    });

    // Armored crimson-rimmed head plate
    const hw = 7.8 * this.scale;
    const hl = 8.5 * this.scale;
    ctx.fillStyle = palette.armorFill;
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5 * this.scale;
    ctx.beginPath();
    ctx.moveTo(head.x + Math.cos(f) * hl, head.y + Math.sin(f) * hl);
    ctx.lineTo(head.x + Math.cos(p) * hw, head.y + Math.sin(p) * hw);
    ctx.lineTo(head.x - Math.cos(f) * (hl * 0.65) + Math.cos(p) * (hw * 0.8), head.y - Math.sin(f) * (hl * 0.65) + Math.sin(p) * (hw * 0.8));
    ctx.lineTo(head.x - Math.cos(f) * (hl * 0.65) - Math.cos(p) * (hw * 0.8), head.y - Math.sin(f) * (hl * 0.65) - Math.sin(p) * (hw * 0.8));
    ctx.lineTo(head.x - Math.cos(p) * hw, head.y - Math.sin(p) * hw);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing ghoul eye spots
    ctx.fillStyle = palette.accent;
    [-1, 1].forEach((side) => {
      const ex = head.x + Math.cos(f + side * 0.65) * (4.6 * this.scale);
      const ey = head.y + Math.sin(f + side * 0.65) * (4.6 * this.scale);
      ctx.beginPath();
      ctx.arc(ex, ey, 1.5 * this.scale, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }
}

export default function ScorpionCursor({ enabled, themeId }) {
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
    const mouse = { x: width * 0.55, y: height * 0.45 };
    const creature = new Centipede(width * 0.35, height * 0.45, width < 768 ? 0.70 : 0.88);

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };

    const handleTouchMove = (e) => {
      if (e.touches && e.touches[0]) {
        mouse.x = e.touches[0].clientX;
        mouse.y = e.touches[0].clientY;
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    let animId = 0;
    const render = (time) => {
      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);
        const palette = THEME_PALETTES[themeIdRef.current] || THEME_PALETTES.darkBlack;
        creature.update(mouse.x, mouse.y, time);
        creature.draw(ctx, palette);
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[45]"
    />
  );
}
