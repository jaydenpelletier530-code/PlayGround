const LOGICAL = 208;
const CX = 104, CY = 104, MAP_R = 82;

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.resize();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = LOGICAL * this.dpr;
    this.canvas.height = LOGICAL * this.dpr;
  }

  draw(state) {
    const { player, cameraYaw, world, blips = [], time = 0, health = 100, armor = 0, inVehicle = false, vehicles = [] } = state;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, LOGICAL, LOGICAL);
    const px = player.x, pz = player.z;
    const yaw = cameraYaw;
    const scale = inVehicle ? 1.02 : 1.32;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const tx = (x, z) => {
      const dx = x - px, dz = z - pz;
      return [CX + (dx * cos + dz * sin) * scale, CY - (dx * sin - dz * cos) * scale];
    };

    // clip to map circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, MAP_R, 0, Math.PI * 2);
    ctx.clip();
    // water
    ctx.fillStyle = '#39657a';
    ctx.fillRect(0, 0, LOGICAL, LOGICAL);
    // subtle water stripes
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let i = -4; i < 12; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 24 + ((time * 3) % 24));
      ctx.lineTo(LOGICAL, i * 24 + ((time * 3) % 24) - 8);
      ctx.stroke();
    }

    // land mass
    const land = [[-66, -55], [260, -55], [260, 260], [-66, 260]].map(([x, z]) => tx(x, z));
    ctx.beginPath();
    land.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = '#c9c1ac';
    ctx.fill();
    ctx.strokeStyle = 'rgba(50,44,36,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // promenade
    const prom = [[-64, -54], [8, -54], [8, 84], [-64, 84]].map(([x, z]) => tx(x, z));
    ctx.beginPath();
    prom.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = '#b7a98f';
    ctx.fill();
    // green
    const green = [[-60, 38], [-40, 38], [-40, 62], [-60, 62]].map(([x, z]) => tx(x, z));
    ctx.beginPath();
    green.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = '#8b9866';
    ctx.fill();

    // city streets
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#77756f';
    ctx.lineWidth = 10 * scale;
    const streets = [
      [38, 25, 246, 25], [38, 80, 246, 80], [38, 135, 246, 135],
      [70, -32, 70, 222], [125, -32, 125, 222], [180, -32, 180, 222],
    ];
    for (const [x0, z0, x1, z1] of streets) {
      const a = tx(x0, z0), b = tx(x1, z1);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }

    // buildings
    if (world.colliders) {
      for (const b of world.colliders) {
        if (b.label !== 'building') continue;
        const p1 = tx(b.minX, b.minZ), p2 = tx(b.maxX, b.minZ), p3 = tx(b.maxX, b.maxZ), p4 = tx(b.minX, b.maxZ);
        // quick reject
        if (Math.max(p1[0], p2[0], p3[0], p4[0]) < 0 || Math.min(p1[0], p2[0], p3[0], p4[0]) > LOGICAL) continue;
        if (Math.max(p1[1], p2[1], p3[1], p4[1]) < 0 || Math.min(p1[1], p2[1], p3[1], p4[1]) > LOGICAL) continue;
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.lineTo(p4[0], p4[1]); ctx.closePath();
        ctx.fillStyle = '#8c8780';
        ctx.fill();
        ctx.strokeStyle = 'rgba(52,48,44,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // far shore district (Northwood) across the bridge
    const farRect = [[-132, -270], [44, -270], [44, -412], [-132, -412]].map(([x, z]) => tx(x, z));
    ctx.beginPath();
    farRect.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = '#c9c1ac';
    ctx.fill();
    ctx.strokeStyle = 'rgba(50,44,36,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // bridge (stone band + road)
    const drawPoly = (samples, width, color, centerLine) => {
      if (!samples || samples.length < 2) return;
      ctx.beginPath();
      samples.forEach((s, i) => {
        const [x, y] = tx(s.x, s.z);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = width * scale;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      if (centerLine) {
        ctx.strokeStyle = centerLine;
        ctx.lineWidth = Math.max(1, 0.45 * scale);
        ctx.stroke();
      }
    };
    drawPoly(world.bridgeSamples, 15.6, '#a79a82', null);
    drawPoly(world.bridgeSamples, 11.2, '#706e6a', '#d8b858');
    // far shore road continuing inland
    if (world.bridgeSamples && world.bridgeSamples.length > 2) {
      const endB = world.bridgeSamples[world.bridgeSamples.length - 1];
      const [x0, y0] = tx(endB.x, endB.z);
      const [x1, y1] = tx(endB.x + endB.tx * 96, endB.z + endB.tz * 96);
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#706e6a';
      ctx.lineWidth = 11.2 * scale;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = '#d8b858';
      ctx.lineWidth = Math.max(1, 0.45 * scale);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    // road
    drawPoly(world.roadSamples, 12.6, '#a0947f', null);
    drawPoly(world.roadSamples, 10.2, '#706e6a', '#d8b858');

    // minor vehicle dots
    if (vehicles && vehicles.length) {
      for (const v of vehicles) {
        if (!v || v.isPlayer) continue;
        const dx = v.pos.x - px, dz = v.pos.z - pz;
        if (dx * dx + dz * dz > 75 * 75) continue;
        const [x, y] = tx(v.pos.x, v.pos.z);
        ctx.fillStyle = v.isPolice ? '#f2efe8' : 'rgba(240,236,226,0.75)';
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
    }

    // blips
    for (const b of blips) {
      const [x, y] = tx(b.x, b.z);
      if (x < -10 || x > LOGICAL + 10 || y < -10 || y > LOGICAL + 10) continue;
      if (b.type === 'mission' || b.type === 'destination') {
        const pulse = 1 + Math.sin(time * 5) * 0.12;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = b.type === 'mission' ? '#f2c230' : '#6fd36a';
        ctx.strokeStyle = '#1c1a16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -7); ctx.lineTo(6, 0); ctx.lineTo(0, 7); ctx.lineTo(-6, 0); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (b.type === 'police') {
        const flash = Math.sin(time * 10 + (b.phase || 0)) > 0;
        ctx.fillStyle = flash ? '#ff3b30' : '#3b7dff';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (b.type === 'enemy') {
        ctx.fillStyle = '#e23c32';
        ctx.strokeStyle = '#2a0d0b';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (b.type === 'vehicle') {
        ctx.fillStyle = '#f5d36a';
        ctx.strokeStyle = '#2b2415';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    // north marker
    const nx = CX - Math.sin(yaw) * (MAP_R - 11), ny = CY - Math.cos(yaw) * (MAP_R - 11);
    ctx.fillStyle = 'rgba(18,18,18,0.72)';
    ctx.beginPath(); ctx.arc(nx, ny, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2eee3';
    ctx.font = 'bold 10px "Barlow Condensed", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);

    // player arrow at center
    const rel = (player.heading || 0) - yaw;
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(rel);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#161616';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -8.5); ctx.lineTo(5.8, 5.5); ctx.lineTo(0, 2.8); ctx.lineTo(-5.8, 5.5); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.restore(); // clip

    // outer rings
    ctx.beginPath(); ctx.arc(CX, CY, MAP_R + 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(12,12,12,0.72)'; ctx.lineWidth = 5.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(CX, CY, MAP_R + 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#eee9dc'; ctx.lineWidth = 2.4; ctx.stroke();

    // health arc
    const rH = MAP_R + 9.5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(CX, CY, rH, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(10,12,10,0.55)'; ctx.lineWidth = 5.5; ctx.stroke();
    if (health > 0) {
      const a0 = -Math.PI / 2;
      const a1 = a0 + Math.max(0.02, health / 100) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(CX, CY, rH, a0, a1);
      ctx.strokeStyle = health > 30 ? '#7fd66b' : '#e2503c';
      ctx.lineWidth = 4.4; ctx.stroke();
    }
    // armor arc
    if (armor > 0) {
      const rA = MAP_R + 14.5;
      const a0 = -Math.PI / 2;
      const a1 = a0 + (armor / 100) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(CX, CY, rA, a0, a1);
      ctx.strokeStyle = '#69b6ea'; ctx.lineWidth = 3.2; ctx.stroke();
    }
    // health/armor inner tick dots at start of arc
    ctx.beginPath(); ctx.arc(CX, CY - rH, 2.1, 0, Math.PI * 2); ctx.fillStyle = '#f2efe4'; ctx.fill();
  }
}
