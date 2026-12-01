import React, { useEffect, useRef } from 'react';

// Theme-adaptive Tokyo Ghoul Mukade (Red-Headed Centipede) color palettes
const THEME_PALETTES = {
  darkBlack: {
    armorFill: 'rgba(20, 26, 33, 0.92)',
    armorStroke: 'rgba(203, 213, 225, 0.85)',
    spineRidge: 'rgba(220, 38, 38, 0.82)',
    limb: 'rgba(226, 232, 240, 0.80)',
    accent: 'rgba(239, 68, 68, 0.96)',
    pulse: 'rgba(254, 202, 202, 0.98)',
    glow: 'rgba(220, 38, 38, 0.45)',
    glowBlur: 7,
  },
  neon: {
    armorFill: 'rgba(18, 13, 38, 0.90)',
    armorStroke: 'rgba(34, 211, 238, 0.92)',
    spineRidge: 'rgba(244, 63, 94, 0.88)',
    limb: 'rgba(232, 121, 249, 0.84)',
    accent: 'rgba(251, 113, 133, 0.98)',
    pulse: 'rgba(165, 243, 252, 0.98)',
    glow: 'rgba(244, 63, 94, 0.65)',
    glowBlur: 10,
  },
  lightWhite: {
    armorFill: 'rgba(24, 24, 27, 0.90)',
    armorStroke: 'rgba(24, 24, 27, 0.92)',
    spineRidge: 'rgba(185, 28, 28, 0.88)',
    limb: 'rgba(39, 39, 42, 0.82)',
    accent: 'rgba(220, 38, 38, 0.96)',
    pulse: 'rgba(248, 113, 113, 0.98)',
    glow: 'transparent',
    glowBlur: 0,
  },
  lightCreamy: {
    armorFill: 'rgba(54, 41, 30, 0.90)',
    armorStroke: 'rgba(46, 36, 28, 0.90)',
    spineRidge: 'rgba(153, 27, 27, 0.84)',
    limb: 'rgba(82, 60, 42, 0.82)',
    accent: 'rgba(185, 28, 28, 0.94)',
    pulse: 'rgba(239, 68, 68, 0.95)',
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
  constructor(parent, baseSize, absAngle, isSegment = true) {
    this.parent = parent;
    this.baseSize = baseSize;
    this.size = baseSize;
    this.absAngle = absAngle;
    this.isSegment = isSegment;
    this.x = parent ? parent.x + Math.cos(absAngle) * baseSize : 0;
    this.y = parent ? parent.y + Math.sin(absAngle) * baseSize : 0;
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
    this.baseLengths = this.nodes.map((n) => n.baseSize);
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
      pts[count].x = targetX;
      pts[count].y = targetY;
      for (let i = count - 1; i >= 0; i--) {
        const dx = pts[i].x - pts[i + 1].x;
        const dy = pts[i].y - pts[i + 1].y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        pts[i].x = pts[i + 1].x + (dx / dist) * this.lengths[i];
        pts[i].y = pts[i + 1].y + (dy / dist) * this.lengths[i];
      }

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
  constructor(end, length, side, segIndex, scale, trunkCount) {
    super(end, length, side);
    this.segIndex = segIndex;
    this.scale = scale;
    this.restAngleOffset = 1.68;
    this.restDist = 22 * scale;
    this.stepThreshold = 13.5 * scale;
    this.applyScale(scale, trunkCount);

    const ideal = this.getIdealPos(0);
    this.footX = ideal.x;
    this.footY = ideal.y;
    this.startX = ideal.x;
    this.startY = ideal.y;
    this.goalX = ideal.x;
    this.goalY = ideal.y;
    this.stepProgress = 1;
  }

  applyScale(scale, trunkCount) {
    this.scale = scale;
    const t = this.segIndex / Math.max(1, trunkCount + 1);
    const bodyProfile = 0.85 + Math.sin(t * Math.PI) * 0.24;
    this.restAngleOffset = 1.66 + Math.min(0.32, t * 0.34);
    this.restDist = (19 + Math.sin(t * Math.PI) * 5.5) * scale;
    this.stepThreshold = 13.5 * scale;

    for (let i = 0; i < this.nodes.length; i++) {
      const len = this.baseLengths[i] * bodyProfile * scale;
      this.nodes[i].size = len;
      this.lengths[i] = len;
    }
    this.maxReach = this.lengths.reduce((acc, v) => acc + v, 0);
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

  update(speed, crawlPhase, dt = 1) {
    const forwardLead = Math.min(13 * this.scale, speed * 1.15);
    const ideal = this.getIdealPos(forwardLead);

    const distHipToFoot = Math.hypot(this.footX - this.hip.x, this.footY - this.hip.y);
    const distFromGoal = Math.hypot(ideal.x - this.goalX, ideal.y - this.goalY);

    if (distHipToFoot > this.maxReach * 1.28) {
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

    const wavePhase = Math.sin(crawlPhase - this.segIndex * 0.58 + (this.side === 1 ? Math.PI : 0));
    const waveTrigger = wavePhase > 0.25 && distFromGoal > this.stepThreshold * 0.72;
    const urgentTrigger = distFromGoal > this.stepThreshold * 1.15 || distHipToFoot > this.maxReach * 0.94;

    if (this.stepProgress >= 1 && (urgentTrigger || waveTrigger)) {
      this.startX = this.footX;
      this.startY = this.footY;
      this.goalX = ideal.x;
      this.goalY = ideal.y;
      this.stepProgress = 0;
    }

    if (this.stepProgress < 1) {
      const stepRate = Math.min(0.88, (0.28 + speed * 0.06) * dt);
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
  constructor(startX, startY, initialTrunk = 14, initialScale = 0.8) {
    this.scale = initialScale;
    this.targetScale = initialScale;
    this.targetTrunkCount = initialTrunk;
    this.headAngle = 0;
    this.speed = 0;
    this.crawlPhase = 0;
    this.bitePulse = 0;
    this.pulses = [];
    this.growthTimer = 0;
    this._lastAppliedScale = -1;
    this._lastAppliedTrunk = -1;
    this.spine = [];
    this.legs = [];
    this.antennae = [];
    this.tailForks = [];

    // Spine[0]: Head
    const head = new Segment(null, 0, Math.PI, false);
    head.x = startX;
    head.y = startY;
    this.spine.push(head);

    // Trunk segments 1..initialTrunk
    let prev = head;
    for (let i = 1; i <= initialTrunk; i++) {
      const baseLen = i === 1 ? 10 : 10.5;
      const seg = new Segment(prev, baseLen, Math.PI, true);
      seg.size = baseLen * initialScale;
      this.spine.push(seg);
      prev = seg;
    }

    // Tail terminal uropod anchor segment
    const tailEnd = new Segment(prev, 9, Math.PI, true);
    tailEnd.size = 9 * initialScale;
    this.spine.push(tailEnd);

    // Attach pairs of legs to each trunk segment
    for (let idx = 1; idx <= initialTrunk; idx++) {
      this._attachLegPair(this.spine[idx], idx, initialTrunk);
    }

    // Two long multi-segmented antennae on head
    [-1, 1].forEach((side) => {
      const nodes = [];
      let parentNode = head;
      for (let k = 0; k < 5; k++) {
        const baseLen = 6.8 - k * 0.7;
        const seg = new Segment(parentNode, baseLen, side * 0.55, true);
        seg.size = baseLen * initialScale;
        nodes.push(seg);
        parentNode = seg;
      }
      this.antennae.push({ side, nodes });
    });

    // Two elongated rear trailing uropod forks on tailEnd
    [-1, 1].forEach((side) => {
      const nodes = [];
      let parentNode = tailEnd;
      [10.5, 10.5, 8.5].forEach((baseLen) => {
        const seg = new Segment(parentNode, baseLen, Math.PI + side * 0.45, true);
        seg.size = baseLen * initialScale;
        nodes.push(seg);
        parentNode = seg;
      });
      this.tailForks.push({ side, nodes });
    });
  }

  get trunkCount() {
    return this.spine.length - 2;
  }

  _attachLegPair(hipSeg, segIndex, trunkCount) {
    const baseSegLengths = [10.5, 13, 10.5];
    [-1, 1].forEach((side) => {
      let parentNode = hipSeg;
      for (let j = 0; j < baseSegLengths.length; j++) {
        const initAngle = hipSeg.absAngle + Math.PI + side * 1.65;
        parentNode = new Segment(parentNode, baseSegLengths[j], initAngle, true);
      }
      this.legs.push(new LegSystem(parentNode, baseSegLengths.length, side, segIndex, this.scale, trunkCount));
    });
  }

  addTrunkSegment() {
    if (this.trunkCount >= 48) return;
    const tailIdx = this.spine.length - 1;
    const lastTrunk = this.spine[tailIdx - 1];
    const tailEnd = this.spine[tailIdx];

    const newSeg = new Segment(lastTrunk, 10.5, lastTrunk.absAngle, true);
    newSeg.x = tailEnd.x;
    newSeg.y = tailEnd.y;
    newSeg.size = 10.5 * this.scale;

    tailEnd.parent = newSeg;
    this.spine.splice(tailIdx, 0, newSeg);

    this._attachLegPair(newSeg, this.trunkCount, this.trunkCount);
    this._reindexLegs();
  }

  removeTrunkSegment() {
    if (this.trunkCount <= 10) return;
    const removeIdx = this.spine.length - 2;
    const newLastTrunk = this.spine[removeIdx - 1];
    const tailEnd = this.spine[this.spine.length - 1];

    tailEnd.parent = newLastTrunk;
    this.spine.splice(removeIdx, 1);
    this.legs.splice(this.legs.length - 2, 2);
    this._reindexLegs();
  }

  _reindexLegs() {
    const total = this.trunkCount;
    for (let i = 0; i < this.legs.length; i++) {
      this.legs[i].segIndex = Math.floor(i / 2) + 1;
      this.legs[i].applyScale(this.scale, total);
    }
  }

  setTargets(targetTrunkCount, targetScale) {
    this.targetTrunkCount = Math.max(10, Math.min(48, targetTrunkCount));
    this.targetScale = Math.max(0.62, Math.min(1.38, targetScale));
  }

  triggerRipple(strength = 1.0, kind = 'grow') {
    this.pulses.push({ pos: 0, strength, kind });
    if (this.pulses.length > 4) this.pulses.shift();
  }

  triggerBite() {
    this.bitePulse = 1.0;
  }

  update(targetX, targetY, time, dt = 1, isAutonomous = false, screenWidth = 0, screenHeight = 0) {
    // Animate dynamic segment growth/shrink smoothly
    this.growthTimer++;
    if (this.trunkCount < this.targetTrunkCount && this.growthTimer % 3 === 0) {
      this.addTrunkSegment();
    } else if (this.trunkCount > this.targetTrunkCount && this.growthTimer % 3 === 0) {
      this.removeTrunkSegment();
    }

    // Smooth scale transitions + brief bite swell
    this.scale += (this.targetScale - this.scale) * Math.min(1, 0.1 * dt);
    this.bitePulse *= Math.pow(0.85, dt);
    if (this.bitePulse < 0.01) this.bitePulse = 0;

    // Advance growth/command pulses from head to tail
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      this.pulses[i].pos += 0.65 * dt;
      if (this.pulses[i].pos > this.spine.length + 3) {
        this.pulses.splice(i, 1);
      }
    }

    const activePulseScale =
      this.bitePulse * 0.13 + (this.pulses.length > 0 ? 0.05 : 0);
    const effectiveScale = this.scale * (1 + activePulseScale);
    const totalTrunk = this.trunkCount;

    // Only rescale segments/legs when scale or trunk length actually changed
    if (
      Math.abs(effectiveScale - this._lastAppliedScale) > 0.0008 ||
      totalTrunk !== this._lastAppliedTrunk
    ) {
      this._lastAppliedScale = effectiveScale;
      this._lastAppliedTrunk = totalTrunk;
      for (let i = 1; i < this.spine.length; i++) {
        this.spine[i].size = this.spine[i].baseSize * effectiveScale;
      }
      for (const leg of this.legs) {
        leg.applyScale(effectiveScale, totalTrunk);
      }
      for (const ant of this.antennae) {
        for (const n of ant.nodes) n.size = n.baseSize * effectiveScale;
      }
      for (const fork of this.tailForks) {
        for (const n of fork.nodes) n.size = n.baseSize * effectiveScale;
      }
    }

    const head = this.spine[0];
    const dx = targetX - head.x;
    const dy = targetY - head.y;
    const dist = Math.hypot(dx, dy);
    // Auto mode is calm, creeping and predatory (~2.5px/frame), while cursor tracking remains brisk
    const maxRunSpeed = (isAutonomous ? 2.5 : 10.4) * Math.max(0.88, effectiveScale);

    if (dist > (isAutonomous ? 12 : 5)) {
      let targetAngle = Math.atan2(dy, dx);

      // Boundary steering in autonomous mode: turn inward if close to edges
      if (isAutonomous && screenWidth > 0 && screenHeight > 0) {
        const edgePad = 65;
        if (head.x < edgePad && Math.cos(targetAngle) < 0) {
          targetAngle = 0; // steer right
        } else if (head.x > screenWidth - edgePad && Math.cos(targetAngle) > 0) {
          targetAngle = Math.PI; // steer left
        }
        if (head.y < edgePad && Math.sin(targetAngle) < 0) {
          targetAngle = Math.PI * 0.5; // steer down
        } else if (head.y > screenHeight - edgePad && Math.sin(targetAngle) > 0) {
          targetAngle = -Math.PI * 0.5; // steer up
        }
      }

      const diff = normalizeAngle(targetAngle - this.headAngle);
      const turnRate = (isAutonomous ? 0.18 : 0.44) * dt;
      this.headAngle = normalizeAngle(
        this.headAngle + Math.max(-turnRate, Math.min(turnRate, diff * (isAutonomous ? 0.25 : 0.46)))
      );

      const desiredSpeed = Math.min(dist * (isAutonomous ? 0.06 : 0.24), maxRunSpeed);
      this.speed += (desiredSpeed - this.speed) * Math.min(1, (isAutonomous ? 0.16 : 0.34) * dt);

      const speedRatio = Math.min(1, this.speed / maxRunSpeed);
      this.crawlPhase += this.speed * (isAutonomous ? 0.45 : 0.32) * dt;

      const headWeave = Math.sin(this.crawlPhase) * (isAutonomous ? 0.08 : 0.08) * speedRatio;
      const moveAngle = this.headAngle + headWeave;

      head.x += Math.cos(moveAngle) * this.speed * dt;
      head.y += Math.sin(moveAngle) * this.speed * dt;

      if (isAutonomous && screenWidth > 0 && screenHeight > 0) {
        head.x = Math.max(25, Math.min(screenWidth - 25, head.x));
        head.y = Math.max(25, Math.min(screenHeight - 25, head.y));
      }
    } else {
      this.speed *= Math.pow(0.55, dt);
    }

    const speedRatio = Math.min(1, this.speed / maxRunSpeed);
    head.absAngle = this.headAngle + Math.PI;

    for (let i = 1; i < this.spine.length; i++) {
      const prev = this.spine[i - 1];
      const seg = this.spine[i];
      const rawAngle = Math.atan2(seg.y - prev.y, seg.x - prev.x);
      const refAngle = prev.absAngle;
      const maxBend = 0.45;
      let rel = normalizeAngle(rawAngle - refAngle);
      rel = Math.max(-maxBend, Math.min(maxBend, rel));

      const wave = Math.sin(this.crawlPhase - i * 0.52) * 0.065 * speedRatio;
      seg.absAngle = normalizeAngle(refAngle + rel * 0.92 + wave);
      seg.x = prev.x + Math.cos(seg.absAngle) * seg.size;
      seg.y = prev.y + Math.sin(seg.absAngle) * seg.size;
    }

    for (const leg of this.legs) {
      leg.update(this.speed, this.crawlPhase, dt);
    }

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

  getPulseBoostAt(index) {
    let boost = 0;
    for (const p of this.pulses) {
      const d = Math.abs(index - p.pos);
      if (d < 3) {
        boost = Math.max(boost, ((3 - d) / 3) * p.strength);
      }
    }
    return boost;
  }

  getSegmentHalfWidth(index) {
    const s = this.scale * (1 + this.bitePulse * 0.13);
    const total = this.spine.length - 1;
    const t = index / Math.max(1, total);
    const pulseBoost = 1 + this.getPulseBoostAt(index) * 0.42;

    if (index === 0) return 7.6 * s * pulseBoost;
    if (index <= 2) return (6.6 + index * 0.85) * s * pulseBoost;
    if (t > 0.85) return Math.max(4.5 * s, (9.4 - ((t - 0.85) / 0.15) * 4.5) * s) * pulseBoost;
    return (8.6 + Math.sin(t * Math.PI) * 1.9) * s * pulseBoost;
  }

  draw(ctx, palette) {
    const s = this.scale * (1 + this.bitePulse * 0.13);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Lightweight GPU-friendly aura stroke (replaces expensive per-path shadowBlur)
    if (palette.glowBlur > 0) {
      ctx.save();
      ctx.globalAlpha = 0.16 + this.bitePulse * 0.12 + (this.pulses.length > 0 ? 0.12 : 0);
      ctx.strokeStyle = palette.spineRidge;
      ctx.lineWidth = 14 * s;
      ctx.beginPath();
      ctx.moveTo(this.spine[0].x, this.spine[0].y);
      for (let i = 1; i < this.spine.length; i++) {
        ctx.lineTo(this.spine[i].x, this.spine[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 1. Batched articulated centipede legs (4 GPU draw calls total instead of ~400)
    ctx.strokeStyle = palette.limb;
    ctx.lineWidth = 1.42 * s;
    ctx.beginPath();
    for (const leg of this.legs) {
      ctx.moveTo(leg.hip.x, leg.hip.y);
      for (const n of leg.nodes) {
        ctx.lineTo(n.x, n.y);
      }
    }
    ctx.stroke();

    const kneeR = 1.2 * s;
    ctx.fillStyle = palette.armorStroke;
    ctx.beginPath();
    for (const leg of this.legs) {
      const knee = leg.nodes[1];
      ctx.moveTo(knee.x + kneeR, knee.y);
      ctx.arc(knee.x, knee.y, kneeR, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.25 * s;
    ctx.beginPath();
    for (const leg of this.legs) {
      const tip = leg.nodes[leg.nodes.length - 1];
      const clawAngle = tip.absAngle - leg.side * 0.38;
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(
        tip.x + Math.cos(clawAngle) * 4.5 * s,
        tip.y + Math.sin(clawAngle) * 4.5 * s
      );
    }
    ctx.stroke();

    const footR = 1.0 * s;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    for (const leg of this.legs) {
      if (leg.stepProgress >= 1) {
        const tip = leg.nodes[leg.nodes.length - 1];
        ctx.moveTo(tip.x + footR, tip.y);
        ctx.arc(tip.x, tip.y, footR, 0, Math.PI * 2);
      }
    }
    ctx.fill();

    // 2. Trailing forked rear uropods
    const tailEnd = this.spine[this.spine.length - 1];
    ctx.strokeStyle = palette.limb;
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    for (const fork of this.tailForks) {
      ctx.moveTo(tailEnd.x, tailEnd.y);
      for (const n of fork.nodes) {
        ctx.lineTo(n.x, n.y);
      }
    }
    ctx.stroke();

    const uropodR = 1.5 * s;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    for (const fork of this.tailForks) {
      const last = fork.nodes[fork.nodes.length - 1];
      ctx.moveTo(last.x + uropodR, last.y);
      ctx.arc(last.x, last.y, uropodR, 0, Math.PI * 2);
    }
    ctx.fill();

    // 3. Overlapping chitin carapace tergite plates
    const ridgeSegments = [];
    for (let i = this.spine.length - 1; i >= 1; i--) {
      const seg = this.spine[i];
      const prev = this.spine[i - 1];
      const w = this.getSegmentHalfWidth(i);
      const pulse = this.getPulseBoostAt(i);
      const forward = seg.absAngle + Math.PI;
      const perp = forward + Math.PI * 0.5;

      const midX = (seg.x + prev.x) * 0.5;
      const midY = (seg.y + prev.y) * 0.5;
      const halfL = seg.size * 0.62;

      const fx = midX + Math.cos(forward) * halfL;
      const fy = midY + Math.sin(forward) * halfL;
      const bx = midX - Math.cos(forward) * halfL;
      const by = midY - Math.sin(forward) * halfL;
      const px = Math.cos(perp);
      const py = Math.sin(perp);

      ctx.fillStyle = palette.armorFill;
      ctx.strokeStyle = pulse > 0.35 ? palette.pulse : palette.armorStroke;
      ctx.lineWidth = (1.2 + pulse * 0.9) * s;

      ctx.beginPath();
      ctx.moveTo(fx + px * (w * 0.72), fy + py * (w * 0.72));
      ctx.lineTo(midX + px * w, midY + py * w);
      ctx.lineTo(bx + px * (w * 0.78), by + py * (w * 0.78));
      ctx.lineTo(bx - px * (w * 0.78), by - py * (w * 0.78));
      ctx.lineTo(midX - px * w, midY - py * w);
      ctx.lineTo(fx - px * (w * 0.72), fy - py * (w * 0.72));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ridgeSegments.push({ fx, fy, bx, by, pulse });
    }

    // Batch non-pulsing dorsal ridges into one stroke
    ctx.strokeStyle = palette.spineRidge;
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    for (const r of ridgeSegments) {
      if (r.pulse <= 0.35) {
        ctx.moveTo(r.fx, r.fy);
        ctx.lineTo(r.bx, r.by);
      }
    }
    ctx.stroke();

    if (this.pulses.length > 0) {
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2.4 * s;
      ctx.beginPath();
      for (const r of ridgeSegments) {
        if (r.pulse > 0.35) {
          ctx.moveTo(r.fx, r.fy);
          ctx.lineTo(r.bx, r.by);
        }
      }
      ctx.stroke();
    }

    // 4. Head shield, venomous curved fangs, eyes, and antennae
    const head = this.spine[0];
    const f = this.headAngle;
    const p = f + Math.PI * 0.5;

    for (const ant of this.antennae) {
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.moveTo(head.x + Math.cos(f) * 3 * s, head.y + Math.sin(f) * 3 * s);
      for (const n of ant.nodes) {
        ctx.lineTo(n.x, n.y);
      }
      ctx.stroke();
    }

    // Fangs widen and snap sharply on click or crawl motion
    const biteSnap = this.bitePulse * 0.45;
    const snap = Math.sin(this.crawlPhase * 0.7) * 0.1 + biteSnap;
    [-1, 1].forEach((side) => {
      const baseX = head.x + Math.cos(f + side * 0.7) * (5 * s);
      const baseY = head.y + Math.sin(f + side * 0.7) * (5 * s);
      const outerX = head.x + Math.cos(f + side * (0.95 + snap * 0.35)) * ((13 + this.bitePulse * 4) * s);
      const outerY = head.y + Math.sin(f + side * (0.95 + snap * 0.35)) * ((13 + this.bitePulse * 4) * s);
      const tipX = head.x + Math.cos(f + side * (0.22 - biteSnap * 0.18)) * ((15.5 + this.bitePulse * 3.5) * s);
      const tipY = head.y + Math.sin(f + side * (0.22 - biteSnap * 0.18)) * ((15.5 + this.bitePulse * 3.5) * s);

      ctx.strokeStyle = this.bitePulse > 0.3 ? palette.pulse : palette.accent;
      ctx.lineWidth = (1.9 + this.bitePulse * 0.8) * s;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(outerX, outerY, tipX, tipY);
      ctx.stroke();
    });

    const hw = 7.8 * s;
    const hl = 8.5 * s;
    ctx.fillStyle = palette.armorFill;
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(head.x + Math.cos(f) * hl, head.y + Math.sin(f) * hl);
    ctx.lineTo(head.x + Math.cos(p) * hw, head.y + Math.sin(p) * hw);
    ctx.lineTo(head.x - Math.cos(f) * (hl * 0.65) + Math.cos(p) * (hw * 0.8), head.y - Math.sin(f) * (hl * 0.65) + Math.sin(p) * (hw * 0.8));
    ctx.lineTo(head.x - Math.cos(f) * (hl * 0.65) - Math.cos(p) * (hw * 0.8), head.y - Math.sin(f) * (hl * 0.65) - Math.sin(p) * (hw * 0.8));
    ctx.lineTo(head.x - Math.cos(p) * hw, head.y - Math.sin(p) * hw);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    [-1, 1].forEach((side) => {
      const ex = head.x + Math.cos(f + side * 0.65) * (4.6 * s);
      const ey = head.y + Math.sin(f + side * 0.65) * (4.6 * s);
      ctx.beginPath();
      ctx.arc(ex, ey, (1.5 + this.bitePulse * 0.5) * s, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }
}

export default function ScorpionCursor({
  enabled,
  themeId,
  completedCount = 0,
  bonusGrowth = 0,
  pulseSignal = null,
  plowRef = null,
  followCursor = false,
  frozen = false,
}) {
  const canvasRef = useRef(null);
  const creatureRef = useRef(null);
  const themeIdRef = useRef(themeId);
  const plowRefRef = useRef(plowRef);
  const followCursorRef = useRef(followCursor);
  const frozenRef = useRef(frozen);
  const targetStatsRef = useRef({ trunkCount: 14, scale: 0.82 });

  useEffect(() => {
    frozenRef.current = frozen;
  }, [frozen]);

  useEffect(() => {
    followCursorRef.current = followCursor;
  }, [followCursor]);

  useEffect(() => {
    plowRefRef.current = plowRef;
  }, [plowRef]);

  useEffect(() => {
    themeIdRef.current = themeId;
  }, [themeId]);

  useEffect(() => {
    const mobileFactor = typeof window !== 'undefined' && window.innerWidth < 768 ? 0.78 : 1;
    // Grow longer with completed Linux tasks + bonus commands/feeding
    const progressExtra = Math.min(20, completedCount) + Math.floor(Math.max(0, completedCount - 20) / 3);
    const trunkCount = Math.min(48, 12 + progressExtra + bonusGrowth);
    const scale = (0.78 + Math.min(0.46, completedCount * 0.0085 + bonusGrowth * 0.02)) * mobileFactor;

    targetStatsRef.current = { trunkCount, scale };
    if (creatureRef.current) {
      creatureRef.current.setTargets(trunkCount, scale);
    }
  }, [completedCount, bonusGrowth]);

  useEffect(() => {
    if (pulseSignal && creatureRef.current) {
      const strength = pulseSignal.type === 'grow' ? 1.25 : pulseSignal.type === 'error' ? 1.1 : 0.8;
      creatureRef.current.triggerRipple(strength, pulseSignal.type);
      if (pulseSignal.type === 'grow' || pulseSignal.type === 'error') {
        creatureRef.current.triggerBite();
      }
    }
  }, [pulseSignal]);

  useEffect(() => {
    if (!enabled) {
      creatureRef.current = null;
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const mouse = { x: width * 0.55, y: height * 0.45 };
    const { trunkCount, scale } = targetStatsRef.current;
    const creature = new Centipede(width * 0.35, height * 0.45, trunkCount, scale);
    creatureRef.current = creature;

    const wanderState = {
      x: width * 0.5,
      y: height * 0.45,
      mode: 'crawl', // 'crawl' | 'pause'
      nextActionTime: 0,
    };

    const pickAutonomousTarget = (curHeadX, curHeadY) => {
      const margin = 60;
      const chooseLedge = Math.random() < 0.45;

      if (chooseLedge && typeof document !== 'undefined') {
        const ledgeEls = document.querySelectorAll('[data-snow-ledge]');
        if (ledgeEls.length > 0 && Math.random() < 0.65) {
          const el = ledgeEls[Math.floor(Math.random() * ledgeEls.length)];
          const rect = el.getBoundingClientRect();
          if (rect.width > 50 && rect.height > 5 && rect.bottom > 50 && rect.top < height - 30) {
            const mode = el.getAttribute('data-snow-ledge');
            const targetY = mode === 'top' ? rect.top : rect.bottom;
            const targetX = rect.left + 25 + Math.random() * Math.max(20, rect.width - 50);
            return {
              x: Math.max(margin, Math.min(width - margin, targetX)),
              y: Math.max(margin, Math.min(height - margin, targetY)),
            };
          }
        }
        // Bottom snowbank area
        return {
          x: margin + Math.random() * (width - margin * 2),
          y: height - 16 - Math.random() * 15,
        };
      }

      // Open screen wandering across different quadrants
      let targetX = margin + Math.random() * (width - margin * 2);
      let targetY = margin + Math.random() * (height - margin * 2);

      if (Math.hypot(targetX - curHeadX, targetY - curHeadY) < 140) {
        targetX = width - targetX;
        targetY = height - targetY;
      }

      return {
        x: Math.max(margin, Math.min(width - margin, targetX)),
        y: Math.max(margin, Math.min(height - margin, targetY)),
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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

    const handleMouseDown = (e) => {
      creature.triggerBite();
      if (!followCursorRef.current && e && typeof e.clientX === 'number') {
        // In autonomous mode, Mukade turns towards click with curiosity
        wanderState.mode = 'crawl';
        wanderState.x = e.clientX;
        wanderState.y = e.clientY;
        wanderState.nextActionTime = performance.now() + 2600;
      }
    };

    const handleTouchMove = (e) => {
      if (e.touches && e.touches[0]) {
        mouse.x = e.touches[0].clientX;
        mouse.y = e.touches[0].clientY;
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mousedown', handleMouseDown, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    let animId = 0;
    let lastTime = 0;
    let renderedFrozen = false;
    const plowContainer = plowRefRef.current;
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
        ctx.clearRect(0, 0, width, height);
        const palette = THEME_PALETTES[themeIdRef.current] || THEME_PALETTES.darkBlack;

        const isAutonomous = !followCursorRef.current;
        let targetX = mouse.x;
        let targetY = mouse.y;

        if (isAutonomous) {
          const head = creature.spine[0];
          const distToWander = Math.hypot(head.x - wanderState.x, head.y - wanderState.y);

          if (wanderState.mode === 'pause') {
            if (time > wanderState.nextActionTime) {
              wanderState.mode = 'crawl';
              const nextPt = pickAutonomousTarget(head.x, head.y);
              wanderState.x = nextPt.x;
              wanderState.y = nextPt.y;
              wanderState.nextActionTime = time + 4500 + Math.random() * 3500;
            }
            targetX = head.x;
            targetY = head.y;
          } else {
            // 'crawl'
            if (distToWander < 30 || time > wanderState.nextActionTime) {
              if (Math.random() < 0.32) {
                // Calm scenting pause
                wanderState.mode = 'pause';
                wanderState.nextActionTime = time + 1100 + Math.random() * 1100;
                targetX = head.x;
                targetY = head.y;
              } else {
                const nextPt = pickAutonomousTarget(head.x, head.y);
                wanderState.x = nextPt.x;
                wanderState.y = nextPt.y;
                wanderState.nextActionTime = time + 4500 + Math.random() * 3500;
                targetX = wanderState.x;
                targetY = wanderState.y;
              }
            } else {
              targetX = wanderState.x;
              targetY = wanderState.y;
            }
          }
        }

        creature.update(targetX, targetY, time, dt, isAutonomous, width, height);
        creature.draw(ctx, palette);

        const plow = plowContainer?.current;
        if (plow) {
          plow.active = true;
          plow.speed = creature.speed;
          plow.bite = creature.bitePulse;
          plow.vx = Math.cos(creature.headAngle) * creature.speed;
          plow.vy = Math.sin(creature.headAngle) * creature.speed;

          const s = creature.scale * (1 + creature.bitePulse * 0.13);
          const pts = plow.points;
          let pIdx = 0;

          const head = creature.spine[0];
          const hx = head.x + Math.cos(creature.headAngle) * 8 * s;
          const hy = head.y + Math.sin(creature.headAngle) * 8 * s;
          if (!pts[pIdx]) pts[pIdx] = { x: 0, y: 0, r: 0 };
          pts[pIdx].x = hx;
          pts[pIdx].y = hy;
          pts[pIdx].r = 20 * s;
          pIdx++;

          for (let i = 1; i < creature.spine.length; i++) {
            const seg = creature.spine[i];
            if (!pts[pIdx]) pts[pIdx] = { x: 0, y: 0, r: 0 };
            pts[pIdx].x = seg.x;
            pts[pIdx].y = seg.y;
            pts[pIdx].r = creature.getSegmentHalfWidth(i) + 17 * s;
            pIdx++;
          }
          pts.length = pIdx;
        }
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      creatureRef.current = null;
      if (plowContainer?.current) {
        plowContainer.current.active = false;
        plowContainer.current.points.length = 0;
      }
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ willChange: 'transform' }}
      className="fixed inset-0 pointer-events-none z-[45]"
    />
  );
}
