// cars.js — Technically identical Red (Hyper GT) & Blue (1972 Nostalgic) cars + shared physics

(function (global) {
  "use strict";

  // Both Red and Blue cars use this exact same technical specification
  const CAR_SPECS = Object.freeze({
    maxSpeed: 640,       // world px/s (displayed as 240 km/h)
    accel: 465,          // world px/s^2
    brakeForce: 640,     // world px/s^2
    reverseMax: 190,     // world px/s
    turnRate: 3.1,       // rad/s at optimal speed
    length: 48,
    width: 24,
    radius: 19
  });

  function drawRedSupercar(ctx, isBraking, steerAngle) {
    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
    ctx.beginPath();
    ctx.roundRect(-25, -13, 52, 28, 8);
    ctx.fill();

    // Front wheels (visible slightly when steering)
    ctx.fillStyle = "#111827";
    for (const wy of [-12, 12]) {
      ctx.save();
      ctx.translate(14, wy);
      ctx.rotate(steerAngle * 0.45);
      ctx.fillRect(-5, -2.5, 10, 5);
      ctx.restore();
      // Rear wheels
      ctx.fillRect(-19, wy - 2.5, 10, 5);
    }

    // Carbon front splitter
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(22, -12);
    ctx.lineTo(27, -8);
    ctx.lineTo(27, 8);
    ctx.lineTo(22, 12);
    ctx.closePath();
    ctx.fill();

    // Main aerodynamic body
    const bodyGrad = ctx.createLinearGradient(-24, -12, 24, 12);
    bodyGrad.addColorStop(0, "#991b1b");
    bodyGrad.addColorStop(0.5, "#ef4444");
    bodyGrad.addColorStop(1, "#dc2626");

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-23, -11);
    ctx.lineTo(10, -12);
    ctx.quadraticCurveTo(23, -11, 25, -5);
    ctx.lineTo(25, 5);
    ctx.quadraticCurveTo(23, 11, 10, 12);
    ctx.lineTo(-23, 11);
    ctx.closePath();
    ctx.fill();

    // Dual racing stripes
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    ctx.fillRect(-21, -3.5, 44, 2.2);
    ctx.fillRect(-21, 1.3, 44, 2.2);

    // Side aero intakes
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(-4, -11.5);
    ctx.lineTo(4, -9.5);
    ctx.lineTo(-4, -8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-4, 11.5);
    ctx.lineTo(4, 9.5);
    ctx.lineTo(-4, 8);
    ctx.closePath();
    ctx.fill();

    // Sleek dark glass cockpit
    const glassGrad = ctx.createLinearGradient(-8, 0, 13, 0);
    glassGrad.addColorStop(0, "#0f172a");
    glassGrad.addColorStop(0.5, "#334155");
    glassGrad.addColorStop(1, "#020617");
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.lineTo(7, -8.5);
    ctx.quadraticCurveTo(14, 0, 7, 8.5);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fill();

    // Roof highlight
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.roundRect(-8, -5.5, 11, 11, 3);
    ctx.fill();

    // Aggressive LED V-headlights
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.moveTo(19, -9.5);
    ctx.lineTo(24.5, -6.5);
    ctx.lineTo(21, -5.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(19, 9.5);
    ctx.lineTo(24.5, 6.5);
    ctx.lineTo(21, 5.5);
    ctx.closePath();
    ctx.fill();

    // Carbon GT Rear Wing / Spoiler
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-25.5, -13, 5.5, 26);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-25.5, -13, 2, 3);
    ctx.fillRect(-25.5, 10, 2, 3);

    // Neon tail light bar
    ctx.fillStyle = isBraking ? "#ff99a8" : "#ff1e42";
    ctx.fillRect(-23.5, -8.5, 2.2, 17);
  }

  function drawBlueNostalgic(ctx, isBraking, steerAngle) {
    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
    ctx.beginPath();
    ctx.roundRect(-24, -13, 50, 28, 9);
    ctx.fill();

    // Wheels
    ctx.fillStyle = "#1f2937";
    for (const wy of [-12, 12]) {
      ctx.save();
      ctx.translate(14, wy);
      ctx.rotate(steerAngle * 0.45);
      ctx.fillRect(-5, -2.5, 10, 5);
      ctx.restore();
      ctx.fillRect(-18, wy - 2.5, 10, 5);
    }

    // Main vintage rounded body
    const bodyGrad = ctx.createLinearGradient(-22, -12, 22, 12);
    bodyGrad.addColorStop(0, "#1d4ed8");
    bodyGrad.addColorStop(0.5, "#3b82f6");
    bodyGrad.addColorStop(1, "#2563eb");

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-23, -11.5, 46, 23, 7);
    ctx.fill();

    // Classic cream-white single rally stripe
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(-22, -2.6, 44, 5.2);

    // Vintage hood bulge
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    ctx.roundRect(7, -5, 11, 10, 3);
    ctx.fill();

    // Classic cabin & windshield (more upright/boxy retro look)
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect(-12, -8.8, 19, 17.6, 4);
    ctx.fill();

    // Retro cream roof
    ctx.fillStyle = "#eff6ff";
    ctx.beginPath();
    ctx.roundRect(-9, -7, 11, 14, 3);
    ctx.fill();

    // Chrome front & rear bumpers
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.roundRect(22, -11.5, 3.2, 23, 1.5);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-25.2, -11.5, 3.2, 23, 1.5);
    ctx.fill();

    // Chrome side mirrors
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(5, -13.5, 3, 2);
    ctx.fillRect(5, 11.5, 3, 2);

    // Classic twin round halogen headlights
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(21.5, -7.2, 2.5, 0, Math.PI * 2);
    ctx.arc(21.5, 7.2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Classic round taillights
    ctx.fillStyle = isBraking ? "#ff8a8a" : "#dc2626";
    ctx.beginPath();
    ctx.arc(-22.2, -7.4, 2.3, 0, Math.PI * 2);
    ctx.arc(-22.2, 7.4, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCarSprite(ctx, type, isBraking = false, steerAngle = 0) {
    if (type === "red") {
      drawRedSupercar(ctx, isBraking, steerAngle);
    } else {
      drawBlueNostalgic(ctx, isBraking, steerAngle);
    }
  }

  class Car {
    constructor({ id, type, isAI, x, y, angle }) {
      this.id = id;
      this.type = type; // "red" or "blue"
      this.isAI = isAI;
      this.x = x;
      this.y = y;
      this.angle = angle;
      this.vx = 0;
      this.vy = 0;
      this.speed = 0;
      this.steerInput = 0;
      this.isBraking = false;
      this.nearestIndex = 0;
      this.progressDist = 0;
      this.surfaceProps = global.SURFACE_PROPS.dirt;
      this.finished = false;
      this.finishTime = null;
      this.topSpeedKmh = 0;
    }

    updatePhysics(dt, input, track, particles) {
      // Sample current surface
      const surf = track.getSurfaceInfo(this.x, this.y, this.nearestIndex);
      this.nearestIndex = surf.nearestIndex;
      this.surfaceProps = surf.props;
      this.progressDist = surf.point.dist;

      const fx = Math.cos(this.angle);
      const fy = Math.sin(this.angle);
      const rx = -fy;
      const ry = fx;

      // Decompose velocity into forward and lateral components
      let forwardVel = this.vx * fx + this.vy * fy;
      let lateralVel = this.vx * rx + this.vy * ry;

      // Throttle & Braking (identical for both cars)
      this.isBraking = false;
      const maxSpd = CAR_SPECS.maxSpeed * surf.props.topSpeedMult;

      if (input.throttle > 0) {
        forwardVel += CAR_SPECS.accel * input.throttle * dt;
      }
      if (input.brake > 0) {
        if (forwardVel > 15) {
          forwardVel -= CAR_SPECS.brakeForce * input.brake * dt;
          this.isBraking = true;
        } else {
          forwardVel -= CAR_SPECS.accel * 0.55 * input.brake * dt;
        }
      }

      // Natural rolling + surface drag
      const dragFactor = Math.max(0, 1 - surf.props.drag * (dt * 60));
      forwardVel *= dragFactor;

      // Clamp forward & reverse speeds
      if (forwardVel > maxSpd) {
        forwardVel += (maxSpd - forwardVel) * Math.min(1, dt * 6);
      }
      if (forwardVel < -CAR_SPECS.reverseMax) {
        forwardVel = -CAR_SPECS.reverseMax;
      }

      // Steering scales smoothly with speed
      const speedFactor = Math.min(1, Math.abs(forwardVel) / 140);
      const dirSign = forwardVel >= -5 ? 1 : -1;
      const steerGrip = input.handbrake ? 1.25 : 1.0;
      this.steerInput = input.steer;
      this.angle += input.steer * CAR_SPECS.turnRate * speedFactor * dirSign * steerGrip * dt;

      // Lateral grip (drift control)
      const grip = input.handbrake ? surf.props.grip * 0.45 : surf.props.grip;
      const lateralDamp = Math.exp(-grip * 11 * dt);
      lateralVel *= lateralDamp;

      // Reconstruct world velocity using updated heading
      const nfx = Math.cos(this.angle);
      const nfy = Math.sin(this.angle);
      const nrx = -nfy;
      const nry = nfx;

      this.vx = nfx * forwardVel + nrx * lateralVel;
      this.vy = nfy * forwardVel + nry * lateralVel;

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.speed = Math.hypot(this.vx, this.vy);

      const kmh = Math.round((this.speed / CAR_SPECS.maxSpeed) * 240);
      if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;

      // Emit surface dust / sand / skid particles
      if (particles && this.speed > 95 && Math.random() < (surf.props.id === "asphalt" ? 0.25 : 0.65)) {
        const backX = this.x - nfx * 22 + (Math.random() - 0.5) * 14;
        const backY = this.y - nfy * 22 + (Math.random() - 0.5) * 14;
        particles.push({
          x: backX,
          y: backY,
          vx: -this.vx * 0.15 + (Math.random() - 0.5) * 26,
          vy: -this.vy * 0.15 + (Math.random() - 0.5) * 26,
          r: 4 + Math.random() * 6,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          color: surf.props.particleColor
        });
      }

      // Soft tree collision check (nearby trees)
      for (let i = 0; i < track.trees.length; i++) {
        const t = track.trees[i];
        const dx = this.x - t.x;
        const dy = this.y - t.y;
        const minDist = CAR_SPECS.radius + t.radius * 0.48;
        const d2 = dx * dx + dy * dy;
        if (d2 < minDist * minDist && d2 > 0.001) {
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          this.x = t.x + nx * minDist;
          this.y = t.y + ny * minDist;
          this.vx *= 0.45;
          this.vy *= 0.45;
        }
      }
    }

    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle);
      drawCarSprite(ctx, this.type, this.isBraking, this.steerInput);
      ctx.restore();
    }
  }

  global.CAR_SPECS = CAR_SPECS;
  global.drawCarSprite = drawCarSprite;
  global.Car = Car;
})(window);
