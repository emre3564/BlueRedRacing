// track.js — Point-to-point rally track with dirt, concrete, asphalt, side trees, and beach finish

(function (global) {
  "use strict";

  const SURFACE_PROPS = {
    dirt: {
      id: "dirt",
      label: "TOPRAK YOL",
      badgeClass: "surface-dirt",
      grip: 0.85,
      topSpeedMult: 0.94,
      drag: 0.011,
      particleColor: "rgba(182, 132, 84, 0.55)"
    },
    concrete: {
      id: "concrete",
      label: "BETON YOL",
      badgeClass: "surface-concrete",
      grip: 0.95,
      topSpeedMult: 0.99,
      drag: 0.008,
      particleColor: "rgba(203, 213, 225, 0.35)"
    },
    asphalt: {
      id: "asphalt",
      label: "ASFALT YOL",
      badgeClass: "surface-asphalt",
      grip: 1.0,
      topSpeedMult: 1.04,
      drag: 0.006,
      particleColor: "rgba(70, 75, 85, 0.35)"
    },
    beach: {
      id: "beach",
      label: "SAHİL KUMSAL",
      badgeClass: "surface-beach",
      grip: 0.80,
      topSpeedMult: 0.91,
      drag: 0.014,
      particleColor: "rgba(244, 206, 128, 0.6)"
    },
    offroad: {
      id: "offroad",
      label: "YOL DIŞI",
      badgeClass: "surface-dirt",
      grip: 0.68,
      topSpeedMult: 0.64,
      drag: 0.032,
      particleColor: "rgba(120, 145, 75, 0.5)"
    }
  };

  // Seeded PRNG for deterministic scenery
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return {
      x:
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      y:
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
    };
  }

  function getSurfaceForRatio(r) {
    // Mostly dirt road, with concrete and asphalt sections, ending on beach sand
    if (r >= 0.90) return "beach";
    if (r >= 0.74 && r < 0.84) return "asphalt";
    if (r >= 0.56 && r < 0.65) return "concrete";
    if (r >= 0.36 && r < 0.46) return "asphalt";
    if (r >= 0.16 && r < 0.24) return "concrete";
    return "dirt";
  }

  class RallyTrack {
    constructor() {
      this.roadHalfWidth = 128;
      this.points = [];
      this.trees = [];
      this.umbrellas = [];
      this.pebbles = [];
      this.totalLength = 0;
      this.finishIndex = 0;
      this.finishDist = 0;
      this.build();
    }

    build() {
      // Control points heading generally East/Northeast toward the coast
      const control = [
        { x: -200, y: 0 },
        { x: 0, y: 0 },
        { x: 650, y: -40 },
        { x: 1350, y: -260 },
        { x: 2050, y: -120 },
        { x: 2700, y: 340 },
        { x: 3450, y: 420 },
        { x: 4150, y: 80 },
        { x: 4750, y: -420 },
        { x: 5550, y: -560 },
        { x: 6350, y: -200 },
        { x: 7000, y: 260 },
        { x: 7800, y: 380 },
        { x: 8600, y: 40 },
        { x: 9350, y: -320 },
        { x: 10150, y: -240 },
        { x: 10950, y: 60 },
        { x: 11750, y: 120 },
        { x: 12450, y: 120 }
      ];

      const raw = [];
      const stepsPerSeg = 26;
      for (let i = 1; i < control.length - 2; i++) {
        for (let s = 0; s < stepsPerSeg; s++) {
          const t = s / stepsPerSeg;
          raw.push(catmullRom(control[i - 1], control[i], control[i + 1], control[i + 2], t));
        }
      }
      raw.push(control[control.length - 2]);

      // Compute arc length, tangents, normals, and surfaces
      let dist = 0;
      for (let i = 0; i < raw.length; i++) {
        const p = raw[i];
        if (i > 0) {
          dist += Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y);
        }
        this.points.push({ x: p.x, y: p.y, dist, tx: 1, ty: 0, nx: 0, ny: 1, surface: "dirt" });
      }
      this.totalLength = dist;
      this.finishIndex = Math.floor(this.points.length * 0.94);
      this.finishDist = this.points[this.finishIndex].dist;

      for (let i = 0; i < this.points.length; i++) {
        const prev = this.points[Math.max(0, i - 1)];
        const next = this.points[Math.min(this.points.length - 1, i + 1)];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        const tx = dx / len;
        const ty = dy / len;
        this.points[i].tx = tx;
        this.points[i].ty = ty;
        this.points[i].nx = -ty;
        this.points[i].ny = tx;
        this.points[i].surface = getSurfaceForRatio(this.points[i].dist / this.finishDist);
      }

      this.generateScenery();
    }

    generateScenery() {
      const rand = mulberry32(20261229);

      // Place trees along both sides of the road
      for (let i = 2; i < this.points.length - 8; i += 2) {
        const pt = this.points[i];
        const ratio = pt.dist / this.finishDist;

        for (const side of [-1, 1]) {
          // Primary row of trees near road shoulder
          if (rand() < 0.78) {
            const offset = this.roadHalfWidth + 68 + rand() * 95;
            const jitterAlong = (rand() - 0.5) * 45;
            const tx = pt.x + pt.nx * side * offset + pt.tx * jitterAlong;
            const ty = pt.y + pt.ny * side * offset + pt.ty * jitterAlong;
            const treeType = ratio > 0.80 ? "palm" : rand() < 0.55 ? "pine" : "oak";
            this.trees.push({
              x: tx,
              y: ty,
              type: treeType,
              radius: 26 + rand() * 18,
              rotation: rand() * Math.PI * 2,
              shade: 0.85 + rand() * 0.3
            });
          }

          // Secondary deeper forest row
          if (rand() < 0.65 && ratio < 0.90) {
            const offset2 = this.roadHalfWidth + 190 + rand() * 210;
            const jitter2 = (rand() - 0.5) * 80;
            const tx2 = pt.x + pt.nx * side * offset2 + pt.tx * jitter2;
            const ty2 = pt.y + pt.ny * side * offset2 + pt.ty * jitter2;
            const treeType2 = ratio > 0.82 ? "palm" : rand() < 0.5 ? "pine" : "oak";
            this.trees.push({
              x: tx2,
              y: ty2,
              type: treeType2,
              radius: 30 + rand() * 22,
              rotation: rand() * Math.PI * 2,
              shade: 0.8 + rand() * 0.3
            });
          }
        }

        // Road surface texture pebbles for dirt sections
        if (pt.surface === "dirt" || pt.surface === "beach") {
          for (let k = 0; k < 3; k++) {
            const lat = (rand() - 0.5) * this.roadHalfWidth * 1.7;
            this.pebbles.push({
              x: pt.x + pt.nx * lat + (rand() - 0.5) * 30,
              y: pt.y + pt.ny * lat + (rand() - 0.5) * 30,
              r: 2 + rand() * 3.5,
              color: pt.surface === "beach" ? "rgba(212, 168, 92, 0.5)" : "rgba(110, 74, 42, 0.45)"
            });
          }
        }
      }

      // Add colorful beach umbrellas near the finish beach
      const fin = this.points[this.finishIndex];
      const umbrellaColors = ["#ff4757", "#1e90ff", "#ffa502", "#2ed573", "#ff6b81"];
      for (let u = 0; u < 10; u++) {
        const side = u % 2 === 0 ? -1 : 1;
        const backDist = -120 + rand() * 280;
        const lat = (this.roadHalfWidth + 60 + rand() * 180) * side;
        this.umbrellas.push({
          x: fin.x + fin.tx * backDist + fin.nx * lat,
          y: fin.y + fin.ty * backDist + fin.ny * lat,
          color: umbrellaColors[u % umbrellaColors.length],
          r: 22 + rand() * 8
        });
      }
    }

    findNearestPoint(x, y, hintIdx = 0) {
      const start = Math.max(0, hintIdx - 25);
      const end = Math.min(this.points.length - 1, hintIdx + 35);
      let bestIdx = start;
      let bestDistSq = Infinity;

      for (let i = start; i <= end; i++) {
        const dx = x - this.points[i].x;
        const dy = y - this.points[i].y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }

      // Fallback full scan if far away
      if (bestDistSq > 450 * 450) {
        for (let i = 0; i < this.points.length; i++) {
          const dx = x - this.points[i].x;
          const dy = y - this.points[i].y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            bestIdx = i;
          }
        }
      }

      return {
        index: bestIdx,
        point: this.points[bestIdx],
        lateralDist: Math.sqrt(bestDistSq)
      };
    }

    getSurfaceInfo(x, y, hintIdx = 0) {
      const nearest = this.findNearestPoint(x, y, hintIdx);
      const onRoad = nearest.lateralDist <= this.roadHalfWidth;
      const surfaceId = onRoad ? nearest.point.surface : "offroad";
      return {
        nearestIndex: nearest.index,
        point: nearest.point,
        lateralDist: nearest.lateralDist,
        onRoad,
        props: SURFACE_PROPS[surfaceId]
      };
    }

    draw(ctx, camX, camY, viewW, viewH, timeSec) {
      const margin = 320;
      const minX = camX - viewW / 2 - margin;
      const maxX = camX + viewW / 2 + margin;
      const minY = camY - viewH / 2 - margin;
      const maxY = camY + viewH / 2 + margin;

      // Base terrain background
      ctx.fillStyle = "#3f6a34";
      ctx.fillRect(minX, minY, maxX - minX, maxY - minY);

      // Beach sand zone & ocean near the end
      const fin = this.points[this.finishIndex];
      const beachStartX = fin.x - 900;
      if (maxX > beachStartX) {
        // Golden sand gradient blending into grass
        const grad = ctx.createLinearGradient(beachStartX, 0, beachStartX + 420, 0);
        grad.addColorStop(0, "rgba(63, 106, 52, 0)");
        grad.addColorStop(1, "#e8c987");
        ctx.fillStyle = grad;
        ctx.fillRect(beachStartX, minY, maxX - beachStartX + 400, maxY - minY);

        ctx.fillStyle = "#e8c987";
        ctx.fillRect(beachStartX + 420, minY, maxX - beachStartX + 800, maxY - minY);

        // Ocean water beyond finish line
        const waterX = fin.x + 170;
        if (maxX > waterX) {
          // Wet sand strip
          ctx.fillStyle = "#cfa861";
          ctx.fillRect(waterX - 36, minY, 55, maxY - minY);

          // Shallow turquoise water
          const seaGrad = ctx.createLinearGradient(waterX, 0, waterX + 550, 0);
          seaGrad.addColorStop(0, "#38bdf8");
          seaGrad.addColorStop(0.35, "#0284c7");
          seaGrad.addColorStop(1, "#0369a1");
          ctx.fillStyle = seaGrad;
          ctx.fillRect(waterX, minY, maxX - waterX + 400, maxY - minY);

          // Animated white sea foam waves
          ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
          ctx.lineWidth = 6;
          ctx.lineCap = "round";
          for (let w = 0; w < 3; w++) {
            const waveOffset = Math.sin(timeSec * 2.2 + w * 1.8) * 14 + w * 48;
            ctx.beginPath();
            for (let wy = minY; wy <= maxY; wy += 40) {
              const wx = waterX + 12 + waveOffset + Math.sin(wy * 0.02 + timeSec * 2 + w) * 8;
              if (wy === minY) ctx.moveTo(wx, wy);
              else ctx.lineTo(wx, wy);
            }
            ctx.stroke();
          }
        }
      }

      // Find visible road segment range
      const hw = this.roadHalfWidth;
      for (let i = 0; i < this.points.length - 1; i++) {
        const p0 = this.points[i];
        const p1 = this.points[i + 1];
        if (
          (p0.x < minX && p1.x < minX) ||
          (p0.x > maxX && p1.x > maxX) ||
          (p0.y < minY && p1.y < minY) ||
          (p0.y > maxY && p1.y > maxY)
        ) {
          continue;
        }

        // Road shoulder
        ctx.beginPath();
        ctx.moveTo(p0.x + p0.nx * (hw + 14), p0.y + p0.ny * (hw + 14));
        ctx.lineTo(p1.x + p1.nx * (hw + 14), p1.y + p1.ny * (hw + 14));
        ctx.lineTo(p1.x - p1.nx * (hw + 14), p1.y - p1.ny * (hw + 14));
        ctx.lineTo(p0.x - p0.nx * (hw + 14), p0.y - p0.ny * (hw + 14));
        ctx.closePath();
        ctx.fillStyle = p0.surface === "beach" ? "#d6b36d" : "#6c583f";
        ctx.fill();

        // Main surface quad
        ctx.beginPath();
        ctx.moveTo(p0.x + p0.nx * hw, p0.y + p0.ny * hw);
        ctx.lineTo(p1.x + p1.nx * hw, p1.y + p1.ny * hw);
        ctx.lineTo(p1.x - p1.nx * hw, p1.y - p1.ny * hw);
        ctx.lineTo(p0.x - p0.nx * hw, p0.y - p0.ny * hw);
        ctx.closePath();

        if (p0.surface === "dirt") {
          ctx.fillStyle = "#b07d4f";
        } else if (p0.surface === "concrete") {
          ctx.fillStyle = "#9aa5b1";
        } else if (p0.surface === "asphalt") {
          ctx.fillStyle = "#333942";
        } else {
          ctx.fillStyle = "#e3c07b";
        }
        ctx.fill();

        // Surface markings
        if (p0.surface === "asphalt" && i % 2 === 0) {
          ctx.strokeStyle = "rgba(255, 214, 102, 0.85)";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        } else if (p0.surface === "concrete" && i % 3 === 0) {
          // Concrete slab expansion joints
          ctx.strokeStyle = "rgba(65, 75, 86, 0.45)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p0.x + p0.nx * hw, p0.y + p0.ny * hw);
          ctx.lineTo(p0.x - p0.nx * hw, p0.y - p0.ny * hw);
          ctx.stroke();
        } else if (p0.surface === "dirt") {
          // Subtle tire ruts on dirt
          ctx.strokeStyle = "rgba(130, 88, 52, 0.35)";
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(p0.x + p0.nx * 44, p0.y + p0.ny * 44);
          ctx.lineTo(p1.x + p1.nx * 44, p1.y + p1.ny * 44);
          ctx.moveTo(p0.x - p0.nx * 44, p0.y - p0.ny * 44);
          ctx.lineTo(p1.x - p1.nx * 44, p1.y - p1.ny * 44);
          ctx.stroke();
        }
      }

      // Draw pebbles on visible dirt/sand
      for (let i = 0; i < this.pebbles.length; i++) {
        const pb = this.pebbles[i];
        if (pb.x < minX || pb.x > maxX || pb.y < minY || pb.y > maxY) continue;
        ctx.fillStyle = pb.color;
        ctx.beginPath();
        ctx.arc(pb.x, pb.y, pb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Start Line
      this.drawCheckeredLine(ctx, this.points[2], "BAŞLANGIÇ");

      // Finish Line at the Beach
      this.drawCheckeredLine(ctx, fin, "SAHİL BİTİŞ 🏖️");

      // Beach Umbrellas
      for (const umb of this.umbrellas) {
        if (umb.x < minX || umb.x > maxX || umb.y < minY || umb.y > maxY) continue;
        ctx.save();
        ctx.translate(umb.x, umb.y);
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.beginPath();
        ctx.arc(5, 6, umb.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = umb.color;
        ctx.beginPath();
        ctx.arc(0, 0, umb.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        for (let s = 0; s < 4; s++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, umb.r, s * Math.PI * 0.5, s * Math.PI * 0.5 + 0.4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawTrees(ctx, camX, camY, viewW, viewH) {
      const margin = 160;
      const minX = camX - viewW / 2 - margin;
      const maxX = camX + viewW / 2 + margin;
      const minY = camY - viewH / 2 - margin;
      const maxY = camY + viewH / 2 + margin;

      for (let i = 0; i < this.trees.length; i++) {
        const t = this.trees[i];
        if (t.x < minX || t.x > maxX || t.y < minY || t.y > maxY) continue;

        ctx.save();
        ctx.translate(t.x, t.y);

        // Soft ground shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
        ctx.beginPath();
        ctx.arc(8, 10, t.radius * 0.9, 0, Math.PI * 2);
        ctx.fill();

        if (t.type === "pine") {
          ctx.fillStyle = "#1b4332";
          ctx.beginPath();
          ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#2d6a4f";
          ctx.beginPath();
          ctx.arc(-2, -2, t.radius * 0.72, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#40916c";
          ctx.beginPath();
          ctx.arc(-3, -3, t.radius * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (t.type === "oak") {
          ctx.fillStyle = "#2b5e20";
          ctx.beginPath();
          ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#4a8c2a";
          ctx.beginPath();
          ctx.arc(-4, -4, t.radius * 0.78, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#6ab04c";
          ctx.beginPath();
          ctx.arc(-6, -6, t.radius * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Palm tree
          ctx.rotate(t.rotation);
          ctx.fillStyle = "#8d6e63";
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();

          for (let f = 0; f < 6; f++) {
            ctx.save();
            ctx.rotate((f * Math.PI) / 3);
            ctx.fillStyle = f % 2 === 0 ? "#2ecc71" : "#27ae60";
            ctx.beginPath();
            ctx.ellipse(t.radius * 0.55, 0, t.radius * 0.55, 7, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        ctx.restore();
      }
    }

    drawCheckeredLine(ctx, pt, label) {
      const hw = this.roadHalfWidth;
      const squares = 12;
      const sqSize = (hw * 2) / squares;

      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(Math.atan2(pt.ty, pt.tx));

      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < squares; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? "#ffffff" : "#111827";
          ctx.fillRect(-sqSize + r * sqSize, -hw + c * sqSize, sqSize, sqSize);
        }
      }

      // Label pill on the side
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(-75, -hw - 42, 150, 26);
      ctx.fillStyle = "#ffd166";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 0, -hw - 29);

      ctx.restore();
    }
  }

  global.SURFACE_PROPS = SURFACE_PROPS;
  global.RallyTrack = RallyTrack;
})(window);
