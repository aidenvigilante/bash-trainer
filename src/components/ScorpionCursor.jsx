import React, { useEffect, useRef } from 'react';

const THEME_PALETTES = {
  darkBlack: {
    bone: 'rgba(226, 232, 240, 0.86)',
    rib: 'rgba(148, 163, 184, 0.55)',
    limb: 'rgba(203, 213, 225, 0.78)',
    accent: 'rgba(52, 211, 153, 0.92)',
    glow: 'rgba(52, 211, 153, 0.35)',
    glowBlur: 6,
  },
  neon: {
    bone: 'rgba(34, 211, 238, 0.92)',
    rib: 'rgba(232, 121, 249, 0.65)',
    limb: 'rgba(103, 232, 249, 0.86)',
    accent: 'rgba(240, 171, 252, 0.98)',
    glow: 'rgba(34, 211, 238, 0.65)',
    glowBlur: 10,
  },
  lightWhite: {
    bone: 'rgba(30, 41, 59, 0.82)',
    rib: 'rgba(71, 85, 105, 0.48)',
    limb: 'rgba(51, 65, 85, 0.74)',
    accent: 'rgba(5, 150, 105, 0.92)',
    glow: 'transparent',
    glowBlur: 0,
  },
  lightCreamy: {
    bone: 'rgba(61, 49, 38, 0.84)',
    rib: 'rgba(139, 90, 43, 0.54)',
    limb: 'rgba(92, 66, 44, 0.76)',
    accent: 'rgba(46, 107, 114, 0.95)',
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
  constructor(end, length, creature, side = 1, hipAngleRef = null) {
    this.creature = creature;
    this.side = side;
    this.hipAngleRef = hipAngleRef;
    this.nodes = [];
    let node = end;
    for (let i = 0; i < length; i++) {
      this.nodes.unshift(node);
      node = node.parent;
      if (!node || !node.isSegment) {
        break;
      }
    }
    this.hip = this.nodes[0].parent;
    this.lengths = this.nodes.map((n) => n.size);
  }

  moveTo(targetX, targetY) {
    const count = this.nodes.length;
    if (count === 0) return;

    const pts = [{ x: this.hip.x, y: this.hip.y }];
    for (let i = 0; i < count; i++) {
      pts.push({ x: this.nodes[i].x, y: this.nodes[i].y });
    }

    // Subtle outward knee bias so joints bend naturally away from the spine
    const refAngle = this.hipAngleRef ? this.hipAngleRef.absAngle : this.hip.absAngle;
    const outAngle = refAngle + Math.PI + this.side * (Math.PI * 0.5);
    const kneeScale = this.lengths[0] * 0.45;
    pts[1].x += Math.cos(outAngle) * kneeScale;
    pts[1].y += Math.sin(outAngle) * kneeScale;

    for (let iter = 0; iter < 3; iter++) {
      // Backward pass: pull end toward target
      pts[count].x = targetX;
      pts[count].y = targetY;
      for (let i = count - 1; i >= 0; i--) {
        const dx = pts[i].x - pts[i + 1].x;
        const dy = pts[i].y - pts[i + 1].y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        pts[i].x = pts[i + 1].x + (dx / dist) * this.lengths[i];
        pts[i].y = pts[i + 1].y + (dy / dist) * this.lengths[i];
      }

      // Forward pass: pin hip strictly to spine segment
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
  constructor(end, length, creature, side, restAngleOffset, restDist, stepThreshold, gaitGroup) {
    super(end, length, creature, side);
    this.restAngleOffset = restAngleOffset;
    this.restDist = restDist;
    this.stepThreshold = stepThreshold;
    this.gaitGroup = gaitGroup;

    const ideal = this.getIdealPos();
    this.footX = ideal.x;
    this.footY = ideal.y;
    this.startX = ideal.x;
    this.startY = ideal.y;
    this.goalX = ideal.x;
    this.goalY = ideal.y;
    this.stepProgress = 1;
  }

  getIdealPos(leadX = 0, leadY = 0) {
    // Hip angle points tail-ward; invert for forward-facing lateral offset
    const forwardAngle = this.hip.absAngle + Math.PI;
    const angle = forwardAngle + this.side * this.restAngleOffset;
    return {
      x: this.hip.x + Math.cos(angle) * this.restDist + leadX,
      y: this.hip.y + Math.sin(angle) * this.restDist + leadY,
    };
  }

  update(velX, velY, canStepAlternate) {
    const ideal = this.getIdealPos(velX * 2.2, velY * 2.2);
    const distFromGoal = Math.hypot(ideal.x - this.goalX, ideal.y - this.goalY);

    if (this.stepProgress >= 1) {
      if (
        distFromGoal > this.stepThreshold * 1.45 ||
        (distFromGoal > this.stepThreshold && canStepAlternate)
      ) {
        this.startX = this.footX;
        this.startY = this.footY;
        this.goalX = ideal.x;
        this.goalY = ideal.y;
        this.stepProgress = 0;
      }
    }

    if (this.stepProgress < 1) {
      this.stepProgress = Math.min(1, this.stepProgress + 0.25);
      const t = this.stepProgress * this.stepProgress * (3 - 2 * this.stepProgress);
      const lift = Math.sin(this.stepProgress * Math.PI) * 6;
      const outAngle = this.hip.absAngle + Math.PI + this.side * (Math.PI * 0.5);
      this.footX = this.startX + (this.goalX - this.startX) * t + Math.cos(outAngle) * lift * 0.35;
      this.footY = this.startY + (this.goalY - this.startY) * t + Math.sin(outAngle) * lift * 0.35;
    }

    this.moveTo(this.footX, this.footY);
  }
}

class Creature {
  constructor(startX, startY, scale = 0.9) {
    this.scale = scale;
    this.headAngle = 0;
    this.velX = 0;
    this.velY = 0;
    this.speed = 0;
    this.spine = [];
    this.legs = [];
    this.pincers = [];

    // Root segment (skull tip)
    const root = new Segment(null, 0, Math.PI, false);
    root.x = startX;
    root.y = startY;
    this.spine.push(root);

    // 35 trailing vertebrae: neck -> thorax -> abdomen -> tapered scorpion tail
    const spineCount = 35;
    let prev = root;
    for (let i = 1; i <= spineCount; i++) {
      let segLen = 9.5 * scale;
      if (i <= 3) segLen = 8.5 * scale;
      else if (i > 20) segLen = Math.max(4.5, 9.5 - (i - 20) * 0.32) * scale;

      const seg = new Segment(prev, segLen, Math.PI, true);
      this.spine.push(seg);
      prev = seg;
    }

    // 4 pairs of articulated legs attached along the thorax (indices 6, 10, 14, 18)
    const legSpecs = [
      { idx: 6, angleOffset: 0.95, restDist: 42 * scale, lengths: [16, 18, 16] },
      { idx: 10, angleOffset: 1.25, restDist: 52 * scale, lengths: [20, 22, 18] },
      { idx: 14, angleOffset: 1.55, restDist: 54 * scale, lengths: [20, 23, 19] },
      { idx: 18, angleOffset: 1.85, restDist: 46 * scale, lengths: [18, 20, 16] },
    ];

    legSpecs.forEach((spec, pairIdx) => {
      const hipSeg = this.spine[spec.idx];
      [-1, 1].forEach((side) => {
        let nodeParent = hipSeg;
        for (let j = 0; j < spec.lengths.length; j++) {
          const segAngle = hipSeg.absAngle + Math.PI + side * spec.angleOffset;
          const seg = new Segment(nodeParent, spec.lengths[j] * scale, segAngle, true);
          nodeParent = seg;
        }
        const gaitGroup = (pairIdx + (side === 1 ? 1 : 0)) % 2;
        const leg = new LegSystem(
          nodeParent,
          spec.lengths.length,
          this,
          side,
          spec.angleOffset,
          spec.restDist,
          24 * scale,
          gaitGroup
        );
        this.legs.push(leg);
      });
    });

    // Two articulated front pincer arms (chelae) attached near head (index 2)
    const pincerHip = this.spine[2];
    [-1, 1].forEach((side) => {
      let nodeParent = pincerHip;
      const pincerLengths = [13 * scale, 15 * scale, 11 * scale];
      pincerLengths.forEach((len) => {
        nodeParent = new Segment(nodeParent, len, 0, true);
      });
      this.pincers.push({
        side,
        limb: new LimbSystem(nodeParent, pincerLengths.length, this, side, pincerHip),
      });
    });
  }

  update(mouseX, mouseY, time) {
    const head = this.spine[0];
    const dx = mouseX - head.x;
    const dy = mouseY - head.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 4) {
      const targetAngle = Math.atan2(dy, dx);
      const diff = normalizeAngle(targetAngle - this.headAngle);
      const maxTurn = 0.24;
      this.headAngle = normalizeAngle(this.headAngle + Math.max(-maxTurn, Math.min(maxTurn, diff * 0.3)));

      const targetSpeed = Math.min(dist * 0.17, 13.5);
      this.speed += (targetSpeed - this.speed) * 0.35;
      this.velX = Math.cos(this.headAngle) * this.speed;
      this.velY = Math.sin(this.headAngle) * this.speed;
      head.x += this.velX;
      head.y += this.velY;
    } else {
      this.speed *= 0.65;
      this.velX *= 0.65;
      this.velY *= 0.65;
    }

    head.absAngle = this.headAngle + Math.PI;

    // Update spine segments with smooth angular constraints
    const swayAmt = Math.min(1, this.speed / 6) * 0.04;
    for (let i = 1; i < this.spine.length; i++) {
      const prev = this.spine[i - 1];
      const seg = this.spine[i];
      const rawAngle = Math.atan2(seg.y - prev.y, seg.x - prev.x);
      const refAngle = prev.absAngle;
      const maxBend = i > 20 ? 0.36 : 0.30;
      let rel = normalizeAngle(rawAngle - refAngle);
      rel = Math.max(-maxBend, Math.min(maxBend, rel));

      // Gentle tail wave while moving
      const wave = i > 20 ? Math.sin(time * 0.012 - i * 0.35) * swayAmt : 0;
      seg.absAngle = normalizeAngle(refAngle + rel * 0.94 + wave);
      seg.x = prev.x + Math.cos(seg.absAngle) * seg.size;
      seg.y = prev.y + Math.sin(seg.absAngle) * seg.size;
    }

    // Check which gait group is actively stepping so legs alternate cleanly
    const group0Stepping = this.legs.some((l) => l.gaitGroup === 0 && l.stepProgress < 1);
    const group1Stepping = this.legs.some((l) => l.gaitGroup === 1 && l.stepProgress < 1);

    for (const leg of this.legs) {
      const otherGroupBusy = leg.gaitGroup === 0 ? group1Stepping : group0Stepping;
      leg.update(this.velX, this.velY, !otherGroupBusy);
    }

    // Update front scorpion pincers reaching slightly ahead of head
    const breath = Math.sin(time * 0.004) * 0.06;
    const pincerForward = this.headAngle;
    for (const pincer of this.pincers) {
      const reachAngle = pincerForward + pincer.side * (0.48 + breath);
      const reachDist = 29 * this.scale;
      const targetX = head.x + Math.cos(reachAngle) * reachDist;
      const targetY = head.y + Math.sin(reachAngle) * reachDist;
      pincer.limb.moveTo(targetX, targetY);
    }
  }

  getRibWidth(index) {
    const s = this.scale;
    if (index <= 1) return 3 * s;
    if (index <= 8) return (4 + (index - 1) * 2.5) * s;
    if (index <= 18) return (21.5 - (index - 8) * 0.7) * s;
    if (index <= 33) return Math.max(2 * s, (14.5 - (index - 18) * 0.85) * s);
    return 2.5 * s;
  }

  draw(ctx, palette) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = palette.glowBlur;

    // 1. Curved skeletal ribs along the spine
    ctx.strokeStyle = palette.rib;
    ctx.lineWidth = 1.25 * this.scale;
    for (let i = 2; i < this.spine.length - 1; i++) {
      const seg = this.spine[i];
      const ribLen = this.getRibWidth(i);
      const backSweep = seg.absAngle; // already points tail-ward

      [-1, 1].forEach((side) => {
        const perpAngle = backSweep + side * (Math.PI * 0.5);
        const endAngle = backSweep + side * 1.15;
        const cpX = seg.x + Math.cos(perpAngle) * (ribLen * 0.65);
        const cpY = seg.y + Math.sin(perpAngle) * (ribLen * 0.65);
        const tipX = seg.x + Math.cos(endAngle) * ribLen;
        const tipY = seg.y + Math.sin(endAngle) * ribLen;

        ctx.beginPath();
        ctx.moveTo(seg.x, seg.y);
        ctx.quadraticCurveTo(cpX, cpY, tipX, tipY);
        ctx.stroke();
      });
    }

    // 2. Articulated 3-segment legs + 3-prong skeletal toes
    for (const leg of this.legs) {
      ctx.strokeStyle = palette.limb;
      ctx.lineWidth = 1.45 * this.scale;
      ctx.beginPath();
      ctx.moveTo(leg.hip.x, leg.hip.y);
      for (const n of leg.nodes) {
        ctx.lineTo(n.x, n.y);
      }
      ctx.stroke();

      // Joint dots
      ctx.fillStyle = palette.bone;
      for (let j = 0; j < leg.nodes.length - 1; j++) {
        const n = leg.nodes[j];
        ctx.beginPath();
        ctx.arc(n.x, n.y, 1.5 * this.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3-prong foot claws
      const tip = leg.nodes[leg.nodes.length - 1];
      const tipAngle = tip.absAngle;
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.1 * this.scale;
      [-0.45, 0, 0.45].forEach((offset) => {
        const clawLen = (offset === 0 ? 6.5 : 5) * this.scale;
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(
          tip.x + Math.cos(tipAngle + offset) * clawLen,
          tip.y + Math.sin(tipAngle + offset) * clawLen
        );
        ctx.stroke();
      });
    }

    // 3. Front pincers (chelae)
    for (const pincer of this.pincers) {
      const nodes = pincer.limb.nodes;
      ctx.strokeStyle = palette.limb;
      ctx.lineWidth = 1.6 * this.scale;
      ctx.beginPath();
      ctx.moveTo(pincer.limb.hip.x, pincer.limb.hip.y);
      for (const n of nodes) {
        ctx.lineTo(n.x, n.y);
      }
      ctx.stroke();

      const clawBase = nodes[nodes.length - 1];
      const baseAngle = clawBase.absAngle;
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.4 * this.scale;
      [-0.48, 0.48].forEach((spread) => {
        const cpAngle = baseAngle + spread * 1.35;
        const tipAngle = baseAngle + spread * 0.35;
        const tipLen = 8.5 * this.scale;
        ctx.beginPath();
        ctx.moveTo(clawBase.x, clawBase.y);
        ctx.quadraticCurveTo(
          clawBase.x + Math.cos(cpAngle) * tipLen * 0.65,
          clawBase.y + Math.sin(cpAngle) * tipLen * 0.65,
          clawBase.x + Math.cos(tipAngle) * tipLen,
          clawBase.y + Math.sin(tipAngle) * tipLen
        );
        ctx.stroke();
      });
    }

    // 4. Main vertebral spine column
    ctx.strokeStyle = palette.bone;
    ctx.lineWidth = 2 * this.scale;
    ctx.beginPath();
    ctx.moveTo(this.spine[0].x, this.spine[0].y);
    for (let i = 1; i < this.spine.length; i++) {
      ctx.lineTo(this.spine[i].x, this.spine[i].y);
    }
    ctx.stroke();

    // Spine vertebrae dots
    ctx.fillStyle = palette.bone;
    for (let i = 0; i < this.spine.length; i += 2) {
      const seg = this.spine[i];
      ctx.beginPath();
      ctx.arc(seg.x, seg.y, 1.4 * this.scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Skull & Stinger accents
    const head = this.spine[0];
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 2.3 * this.scale, 0, Math.PI * 2);
    ctx.fill();

    const tail = this.spine[this.spine.length - 1];
    const stingerLen = 9 * this.scale;
    const stingerAngle = tail.absAngle + 0.35;
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5 * this.scale;
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.quadraticCurveTo(
      tail.x + Math.cos(tail.absAngle) * stingerLen * 0.7,
      tail.y + Math.sin(tail.absAngle) * stingerLen * 0.7,
      tail.x + Math.cos(stingerAngle) * stingerLen,
      tail.y + Math.sin(stingerAngle) * stingerLen
    );
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(
      tail.x + Math.cos(stingerAngle) * stingerLen,
      tail.y + Math.sin(stingerAngle) * stingerLen,
      1.8 * this.scale,
      0,
      Math.PI * 2
    );
    ctx.fill();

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
    const creature = new Creature(width * 0.35, height * 0.45, width < 768 ? 0.72 : 0.92);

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
