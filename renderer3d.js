/**
 * Renderer 3D/Isometrik Kanvas HTML5 untuk Simulator Pematerian SMT
 * Menyokong orbit (yaw/pitch), sorot (pan), zum, hit-test 3D tepat, dan Mod VR stereoskopik.
 */

class PcbRenderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.camera = {
      yaw: -0.28,
      pitch: 0.62,
      zoom: 1.15,
      panX: 0,
      panY: 10
    };

    this.vrMode = false;
    this.pointerWorld = null;
    this.pointerScreen = null;
    this.hoveredPadId = null;
    this.hoveredComponent = false;
    this.particles = [];
    this.time = 0;
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(300, Math.floor(rect.width));
    this.height = Math.max(260, Math.floor(rect.height));
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
  }

  setCameraPreset(preset) {
    const deskOffset = (this.width || 800) >= 720 ? 72 : 0;
    if (preset === 'top') {
      this.camera.yaw = 0;
      this.camera.pitch = 0.04;
      this.camera.panX = deskOffset;
      this.camera.panY = 14;
    } else if (preset === 'iso') {
      this.camera.yaw = -0.32;
      this.camera.pitch = 0.68;
      this.camera.panX = deskOffset;
      this.camera.panY = 18;
    } else {
      this.camera.yaw = -0.28;
      this.camera.pitch = 0.62;
      this.camera.zoom = 1.08;
      this.camera.panX = deskOffset;
      this.camera.panY = 16;
    }
  }

  getBaseScale(viewW, viewH, pcbSize) {
    const minDim = Math.min(viewW, viewH);
    const boardSpan = Math.max(pcbSize.w, pcbSize.h);
    return (minDim * 0.56) / boardSpan;
  }

  project(wx, wy, wz, viewport, eyeYawOffset = 0, eyeXShift = 0) {
    const yaw = this.camera.yaw + eyeYawOffset;
    const pitch = this.camera.pitch;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const rx = wx * cosY - wy * sinY;
    const ry = wx * sinY + wy * cosY;

    const cy = ry * cosP - wz * sinP;
    const cz = ry * sinP + wz * cosP;

    const persp = 1150 / Math.max(280, 1150 - cz * 1.1);
    const scale = viewport.baseScale * this.camera.zoom;

    return {
      x: viewport.cx + this.camera.panX + eyeXShift + rx * scale * persp,
      y: viewport.cy + this.camera.panY + cy * scale * persp,
      depth: cz,
      scale: scale * persp
    };
  }

  screenToBoard(sx, sy, pcbSize) {
    let viewW = this.width;
    let cx = this.width / 2;
    let eyeYawOffset = 0;
    let eyeXShift = 0;

    if (this.vrMode) {
      viewW = this.width / 2;
      if (sx < viewW) {
        cx = viewW / 2;
        eyeYawOffset = -0.036;
        eyeXShift = 6;
      } else {
        cx = viewW + viewW / 2;
        eyeYawOffset = 0.036;
        eyeXShift = -6;
      }
    }

    const baseScale = this.getBaseScale(viewW, this.height, pcbSize);
    const scale = baseScale * this.camera.zoom;
    const yaw = this.camera.yaw + eyeYawOffset;
    const pitch = this.camera.pitch;
    const cosP = Math.max(0.18, Math.cos(pitch));
    const sinP = Math.sin(pitch);

    const dx = sx - cx - this.camera.panX - eyeXShift;
    const dy = sy - this.height / 2 - this.camera.panY;

    let persp = 1;
    let rx = 0;
    let ry = 0;
    for (let i = 0; i < 4; i++) {
      rx = dx / (scale * persp);
      ry = dy / (scale * cosP * persp);
      const cz = ry * sinP;
      persp = 1150 / Math.max(280, 1150 - cz * 1.1);
    }

    const cosY = Math.cos(-yaw);
    const sinY = Math.sin(-yaw);
    return {
      x: rx * cosY - ry * sinY,
      y: rx * sinY + ry * cosY
    };
  }

  spawnParticles(wx, wy, wz, type, count = 1) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: wx + (Math.random() - 0.5) * 8,
        y: wy + (Math.random() - 0.5) * 8,
        z: wz,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.5) * 14,
        vz: 18 + Math.random() * 24,
        life: 1,
        decay: type === 'spark' ? 2.4 : 1.0 + Math.random() * 0.5,
        size: type === 'spark' ? 2.5 : 4 + Math.random() * 5,
        type
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  render(state, dt) {
    this.time += dt;
    this.updateParticles(dt);

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Latar belakang studio pastel lembut (lavender-krim-blush)
    const bgGrad = ctx.createRadialGradient(
      this.width * 0.52, this.height * 0.44, 30,
      this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.78
    );
    bgGrad.addColorStop(0, '#ffffff');
    bgGrad.addColorStop(0.55, '#f5f0ff');
    bgGrad.addColorStop(1, '#fdf2f8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    if (this.vrMode) {
      const halfW = this.width / 2;
      // Mata Kiri
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, halfW - 1, this.height);
      ctx.clip();
      this.renderViewport(state, { x: 0, y: 0, w: halfW, h: this.height, cx: halfW / 2, cy: this.height / 2, baseScale: this.getBaseScale(halfW, this.height, state.exercise.pcbSize) }, -0.036, 6);
      this.drawVrOverlay(ctx, 0, 0, halfW, this.height, 'KANTA KIRI (L)');
      ctx.restore();

      // Mata Kanan
      ctx.save();
      ctx.beginPath();
      ctx.rect(halfW + 1, 0, halfW - 1, this.height);
      ctx.clip();
      this.renderViewport(state, { x: halfW, y: 0, w: halfW, h: this.height, cx: halfW + halfW / 2, cy: this.height / 2, baseScale: this.getBaseScale(halfW, this.height, state.exercise.pcbSize) }, 0.036, -6);
      this.drawVrOverlay(ctx, halfW, 0, halfW, this.height, 'KANTA KANAN (R)');
      ctx.restore();

      // Pemisah tengah VR
      ctx.fillStyle = '#020617';
      ctx.fillRect(halfW - 2, 0, 4, this.height);
    } else {
      this.renderViewport(state, {
        x: 0,
        y: 0,
        w: this.width,
        h: this.height,
        cx: this.width / 2,
        cy: this.height / 2,
        baseScale: this.getBaseScale(this.width, this.height, state.exercise.pcbSize)
      }, 0, 0);
    }

    ctx.restore();
  }

  drawVrOverlay(ctx, x, y, w, h, label) {
    // Vignette kanta VR
    const grad = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.34, x + w / 2, y + h / 2, Math.max(w, h) * 0.62);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.85, 'rgba(2,6,23,0.45)');
    grad.addColorStop(1, 'rgba(2,6,23,0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Retikel tengah
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.moveTo(cx - 18, cy); ctx.lineTo(cx - 6, cy);
    ctx.moveTo(cx + 6, cy); ctx.lineTo(cx + 18, cy);
    ctx.moveTo(cx, cy - 18); ctx.lineTo(cx, cy - 6);
    ctx.moveTo(cx, cy + 6); ctx.lineTo(cx, cy + 18);
    ctx.stroke();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.font = '600 10px Inter, system-ui, sans-serif';
    ctx.fillText(label, x + 14, y + h - 14);
  }

  renderViewport(state, vp, eyeYawOffset, eyeXShift) {
    const ctx = this.ctx;
    const ex = state.exercise;
    const proj = (wx, wy, wz = 0) => this.project(wx, wy, wz, vp, eyeYawOffset, eyeXShift);

    // Grid tikar anti-statik (ESD Mat)
    this.drawWorkbenchGrid(ctx, proj, ex.pcbSize);

    // Papan PCB 3D (substrat FR-4 + topeng pateri hijau)
    this.drawPcbBoard(ctx, proj, ex);

    // Laluan tembaga (traces) & Silkscreen
    this.drawTracesAndSilkscreen(ctx, proj, ex);

    // Pad tembaga / ENIG emas + status fluks & haba
    this.drawPads(ctx, proj, state);

    // Susun fillet pateri 3D mengikut kedalaman berbanding badan komponen
    const compDepth = state.componentPlaced
      ? proj(state.componentPos.x, state.componentPos.y, 4).depth
      : -Infinity;

    // Fillet di belakang komponen (depth < compDepth)
    this.drawSolderJoints(ctx, proj, state, 'back', compDepth);

    // Komponen SMD (jika sudah diletak atau dalam mod rework)
    if (state.componentPlaced) {
      this.drawSmdComponent(ctx, proj, state);
    } else if (state.activeTool === 'tweezers' && this.pointerWorld && !ex.isRework) {
      // Bayangan hantu komponen pada kursor pinset
      this.drawGhostComponent(ctx, proj, state, this.pointerWorld);
    }

    // Fillet di hadapan komponen (depth >= compDepth), jambatan pateri & solder balls 3D
    this.drawSolderJoints(ctx, proj, state, 'front', compDepth);
    this.drawSolderBridges(ctx, proj, state);
    this.drawSolderBalls(ctx, proj, state);

    // Zarah asap fluks / haba
    this.drawParticles(ctx, proj);

    // Alat aktif mengikuti kursor
    if (this.pointerWorld) {
      this.drawActiveTool(ctx, proj, state, this.pointerWorld);
    }
  }

  drawWorkbenchGrid(ctx, proj, pcbSize) {
    const span = Math.max(pcbSize.w, pcbSize.h) * 1.15;
    const step = 35;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -span; x <= span; x += step) {
      const a = proj(x, -span, -12);
      const b = proj(x, span, -12);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    for (let y = -span; y <= span; y += step) {
      const a = proj(-span, y, -12);
      const b = proj(span, y, -12);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    // Gelang pedestal studio berwarna lembut di bawah PCB
    const baseR = Math.max(pcbSize.w, pcbSize.h) * 0.62;
    this.drawWorldDisc(ctx, proj, 0, 0, -12.5, baseR * 1.12, 'rgba(255, 255, 255, 0.55)', 'rgba(139, 92, 246, 0.25)', 36);
    this.drawWorldDisc(ctx, proj, 0, 0, -12.3, baseR * 0.96, null, 'rgba(249, 115, 22, 0.35)', 36);
    this.drawWorldDisc(ctx, proj, 0, 0, -12.1, baseR * 0.80, null, 'rgba(20, 184, 166, 0.25)', 36);
  }

  drawPolygon(ctx, pts, fill, stroke = null, lineWidth = 1) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  drawBox3D(ctx, proj, cx, cy, z0, w, h, dz, colors) {
    const hw = w / 2;
    const hh = h / 2;
    const corners = [
      { x: cx - hw, y: cy - hh },
      { x: cx + hw, y: cy - hh },
      { x: cx + hw, y: cy + hh },
      { x: cx - hw, y: cy + hh }
    ];
    const b = corners.map(c => proj(c.x, c.y, z0));
    const t = corners.map(c => proj(c.x, c.y, z0 + dz));

    // Lukis 4 sisi mengikut kedalaman purata
    const faces = [];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const avgD = (b[i].depth + b[j].depth + t[i].depth + t[j].depth) / 4;
      faces.push({
        depth: avgD,
        pts: [b[i], b[j], t[j], t[i]],
        color: i % 2 === 0 ? colors.sideA : colors.sideB
      });
    }
    faces.sort((a, b2) => a.depth - b2.depth);
    for (const f of faces) {
      this.drawPolygon(ctx, f.pts, f.color, colors.edge || null, 0.8);
    }
    this.drawPolygon(ctx, t, colors.top, colors.edge || null, 0.9);
  }

  drawPcbBoard(ctx, proj, ex) {
    const hw = ex.pcbSize.w / 2;
    const hh = ex.pcbSize.h / 2;
    const thickness = 11;

    // Bayang lembut bawah PCB
    const sh = [
      proj(-hw + 8, -hh + 10, -thickness - 2),
      proj(hw + 8, -hh + 10, -thickness - 2),
      proj(hw + 8, hh + 10, -thickness - 2),
      proj(-hw + 8, hh + 10, -thickness - 2)
    ];
    this.drawPolygon(ctx, sh, 'rgba(15, 23, 42, 0.16)');

    this.drawBox3D(ctx, proj, 0, 0, -thickness, ex.pcbSize.w, ex.pcbSize.h, thickness, {
      top: '#0c5c39',
      sideA: '#8b7e54', // tepi gentian FR-4
      sideB: '#706542',
      edge: 'rgba(16, 185, 129, 0.35)'
    });

    // Lubang pelekap penjuru PCB (mounting holes)
    const holes = [
      [-hw + 14, -hh + 14],
      [hw - 14, -hh + 14],
      [hw - 14, hh - 14],
      [-hw + 14, hh - 14]
    ];
    for (const [hx, hy] of holes) {
      this.drawWorldDisc(ctx, proj, hx, hy, 0.25, 6.5, '#d4af37', null, 14);
      this.drawWorldDisc(ctx, proj, hx, hy, 0.35, 3.5, '#e2e8f0', null, 12);
    }
  }

  drawWorldDisc(ctx, proj, cx, cy, z, radius, fill, stroke = null, segments = 14) {
    const pts = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(proj(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, z));
    }
    this.drawPolygon(ctx, pts, fill, stroke, 0.8);
  }

  /**
   * Melukis teks terus di atas satah 3D (PCB atau permukaan atas komponen)
   * menggunakan transformasi afin supaya tidak terapung atau bergerak semasa orbit.
   */
  drawSurfaceText(ctx, projFn, wx, wy, wz, text, opts = {}) {
    const p0 = projFn(wx, wy, wz);
    const px = projFn(wx + 1, wy, wz);
    const py = projFn(wx, wy + 1, wz);

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.transform(
      px.x - p0.x,
      px.y - p0.y,
      py.x - p0.x,
      py.y - p0.y,
      p0.x,
      p0.y
    );
    ctx.fillStyle = opts.color || 'rgba(248, 250, 252, 0.92)';
    ctx.font = opts.font || '700 11px Inter, system-ui, sans-serif';
    ctx.textAlign = opts.align || 'left';
    ctx.textBaseline = opts.baseline || 'alphabetic';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  drawTracesAndSilkscreen(ctx, proj, ex) {
    // Laluan tembaga di bawah topeng pateri
    ctx.strokeStyle = '#157d4f';
    ctx.lineWidth = Math.max(1.5, 2.5 * this.camera.zoom);
    for (const pad of ex.pads) {
      const p1 = proj(pad.x, pad.y, 0.2);
      let tx = pad.x;
      let ty = pad.y;
      if (pad.side === 'left') tx -= 36;
      else if (pad.side === 'right') tx += 36;
      else if (pad.side === 'top') ty -= 32;
      else if (pad.side === 'bottom') ty += 32;
      const p2 = proj(tx, ty, 0.2);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Via hujung trace dalam ruang dunia 3D
      this.drawWorldDisc(ctx, proj, tx, ty, 0.25, 2.6, '#c5a039', null, 10);
    }

    // Garis sutera (Silkscreen) kotak rujukan komponen
    const dw = ex.componentDims.w * 0.56;
    const dh = ex.componentDims.h * 0.56;
    const box = [
      proj(-dw, -dh, 0.4),
      proj(dw, -dh, 0.4),
      proj(dw, dh, 0.4),
      proj(-dw, dh, 0.4)
    ];
    this.drawPolygon(ctx, box, null, 'rgba(248, 250, 252, 0.65)', 1.2);

    // Label rujukan silkscreen dilukis terus pada permukaan atas PCB (kawasan bebas pad)
    const lp = ex.silkscreen.labelPos || { x: 0, y: -dh - 16, align: 'center' };
    this.drawSurfaceText(ctx, proj, lp.x, lp.y, 0.45, `${ex.silkscreen.ref} (${ex.silkscreen.value})`, {
      color: 'rgba(248, 250, 252, 0.92)',
      font: '700 10px Inter, system-ui, sans-serif',
      align: lp.align || 'left'
    });

    // Penanda polariti pada PCB (tertanam di satah PCB)
    if (ex.silkscreen.polarityMark === 'cathode_left') {
      const k1 = proj(-dw - 4, -dh, 0.5);
      const k2 = proj(-dw - 4, dh, 0.5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, 2.8 * k1.scale);
      ctx.beginPath();
      ctx.moveTo(k1.x, k1.y);
      ctx.lineTo(k2.x, k2.y);
      ctx.stroke();
      this.drawSurfaceText(ctx, proj, -dw - 14, -dh - 5, 0.5, 'K', {
        color: '#fde047',
        font: '800 10px Inter, sans-serif'
      });
    } else if (ex.silkscreen.polarityMark === 'pin1_top_left') {
      this.drawWorldDisc(ctx, proj, -dw - 12, -dh - 6, 0.5, 3.6, '#fde047', null, 12);
      this.drawSurfaceText(ctx, proj, -dw - 44, -dh - 3, 0.5, 'PIN 1', {
        color: '#fde047',
        font: '700 8.5px Inter, sans-serif'
      });
    } else if (ex.silkscreen.polarityMark === 'sot23') {
      this.drawSurfaceText(ctx, proj, 0, -dh - 26, 0.5, 'P3', {
        color: '#fde047',
        font: '700 9px Inter, sans-serif',
        align: 'center'
      });
    } else if (ex.silkscreen.polarityMark === 'usb_front') {
      this.drawSurfaceText(ctx, proj, 0, 90, 0.5, 'PORT DEPAN ▼', {
        color: '#fde047',
        font: '700 8.5px Inter, sans-serif',
        align: 'center'
      });
    }
  }

  drawPads(ctx, proj, state) {
    const ex = state.exercise;
    for (const pad of ex.pads) {
      const ps = state.padStates[pad.id];
      const hw = pad.w / 2;
      const hh = pad.h / 2;
      const pts = [
        proj(pad.x - hw, pad.y - hh, 0.6),
        proj(pad.x + hw, pad.y - hh, 0.6),
        proj(pad.x + hw, pad.y + hh, 0.6),
        proj(pad.x - hw, pad.y + hh, 0.6)
      ];

      let fill = '#eab308'; // ENIG gold
      let stroke = '#fef08a';
      if (ps.lifted) {
        fill = '#3f2318'; // Pad hangus / terangkat menampakkan gentian FR-4 gelap
        stroke = '#ef4444';
      } else if (ps.overheated) {
        fill = '#6b3b1f'; // Pad teroksida akibat overheat (boleh dibaiki dengan Solder Wick & pateri semula)
        stroke = '#f97316';
      } else if (ps.tinned || ps.solderState === 'good' || ps.solderState === 'cleaned') {
        fill = '#cbd5e1'; // Tinned silver
        stroke = '#f8fafc';
      } else if (ps.solderState === 'oxidized') {
        fill = '#94a3b8';
        stroke = '#64748b';
      }

      if (this.hoveredPadId === pad.id) {
        stroke = '#38bdf8';
      }

      this.drawPolygon(ctx, pts, fill, stroke, this.hoveredPadId === pad.id ? 2.2 : 0.9);

      // Kilauan fluks lutsinar apabila disapu
      if (ps.flux > 0.08 && !ps.lifted) {
        this.drawPolygon(ctx, pts, `rgba(56, 189, 248, ${Math.min(0.42, ps.flux * 0.38)})`);
      }

      // Cahaya haba merah-oren apabila dipanaskan
      if (ps.heat > 0.15) {
        this.drawPolygon(ctx, pts, `rgba(249, 115, 22, ${Math.min(0.6, ps.heat * 0.55)})`);
      }

      // Pad terangkat 3D: kerajang tembaga mengelupas dari substrat hangus
      if (ps.lifted) {
        const uDir = pad.side === 'left' ? -1 : pad.side === 'right' ? 1 : 0;
        const vDir = pad.side === 'top' ? -1 : pad.side === 'bottom' ? 1 : 0;
        const curlPts = pad.side === 'left' || pad.side === 'right'
          ? [
              proj(pad.x + uDir * hw * 0.8, pad.y - hh * 0.75, 0.7),
              proj(pad.x + uDir * hw * 0.8, pad.y + hh * 0.75, 0.7),
              proj(pad.x - uDir * hw * 0.55, pad.y + hh * 0.65, 6.5),
              proj(pad.x - uDir * hw * 0.55, pad.y - hh * 0.65, 6.5)
            ]
          : [
              proj(pad.x - hw * 0.75, pad.y + vDir * hh * 0.8, 0.7),
              proj(pad.x + hw * 0.75, pad.y + vDir * hh * 0.8, 0.7),
              proj(pad.x + hw * 0.65, pad.y - vDir * hh * 0.55, 6.5),
              proj(pad.x - hw * 0.65, pad.y - vDir * hh * 0.55, 6.5)
            ];
        this.drawPolygon(ctx, curlPts, '#b45309', '#ef4444', 1.1);
      }
    }
  }

  drawSolderBridges(ctx, proj, state) {
    for (const bridge of state.bridges) {
      if (!bridge.active) continue;
      const padA = state.exercise.pads.find(p => p.id === bridge.a);
      const padB = state.exercise.pads.find(p => p.id === bridge.b);
      if (!padA || !padB) continue;

      // Jejambat pateri 3D dalam ruang dunia PCB
      const dx = padB.x - padA.x;
      const dy = padB.y - padA.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const halfW = 4.2;

      const b0 = proj(padA.x - nx * halfW, padA.y - ny * halfW, 0.8);
      const b1 = proj(padA.x + nx * halfW, padA.y + ny * halfW, 0.8);
      const b2 = proj(padB.x + nx * halfW, padB.y + ny * halfW, 0.8);
      const b3 = proj(padB.x - nx * halfW, padB.y - ny * halfW, 0.8);

      const t0 = proj(padA.x - nx * halfW * 0.72, padA.y - ny * halfW * 0.72, 4.6);
      const t1 = proj(padA.x + nx * halfW * 0.72, padA.y + ny * halfW * 0.72, 4.6);
      const t2 = proj(padB.x + nx * halfW * 0.72, padB.y + ny * halfW * 0.72, 4.6);
      const t3 = proj(padB.x - nx * halfW * 0.72, padB.y - ny * halfW * 0.72, 4.6);

      const faces = [
        { depth: (b0.depth + b1.depth + t1.depth + t0.depth) / 4, pts: [b0, b1, t1, t0], color: '#94a3b8' },
        { depth: (b1.depth + b2.depth + t2.depth + t1.depth) / 4, pts: [b1, b2, t2, t1], color: '#cbd5e1' },
        { depth: (b2.depth + b3.depth + t3.depth + t2.depth) / 4, pts: [b2, b3, t3, t2], color: '#64748b' },
        { depth: (b3.depth + b0.depth + t0.depth + t3.depth) / 4, pts: [b3, b0, t0, t3], color: '#94a3b8' },
        { depth: (t0.depth + t1.depth + t2.depth + t3.depth) / 4 + 0.5, pts: [t0, t1, t2, t3], color: '#f1f5f9' }
      ];
      faces.sort((a, b) => a.depth - b.depth);
      for (const f of faces) {
        this.drawPolygon(ctx, f.pts, f.color, '#64748b', 0.6);
      }

      // Gelang amaran merah terunjur di atas satah PCB (bukan 2D skrin)
      const pulse = 0.55 + 0.35 * Math.sin(this.time * 6);
      const mx = (padA.x + padB.x) / 2;
      const my = (padA.y + padB.y) / 2;
      ctx.save();
      ctx.setLineDash([4, 3]);
      const ringPts = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        ringPts.push(proj(mx + Math.cos(a) * 14, my + Math.sin(a) * 14, 1.1));
      }
      this.drawPolygon(ctx, ringPts, null, `rgba(239, 68, 68, ${pulse})`, 1.7);
      ctx.restore();
    }
  }

  /**
   * Melukis fillet pateri 3D yang tertambat tepat pada pad tembaga & kaki komponen
   * dalam koordinat dunia 3D (tiada billboarding 2D atau anjakan semasa orbit/zum).
   */
  drawSolderJoints(ctx, proj, state, pass = 'all', compDepth = 0) {
    const ex = state.exercise;
    const joints = [];

    for (const pad of ex.pads) {
      const ps = state.padStates[pad.id];
      if (ps.lifted) continue;
      if (!ps.solderState || ps.solderState === 'none' || ps.solderState === 'cleaned') continue;

      const padDepth = proj(pad.x, pad.y, 2.2).depth;
      if (pass === 'back' && padDepth >= compDepth) continue;
      if (pass === 'front' && padDepth < compDepth) continue;

      joints.push({ pad, ps, depth: padDepth });
    }

    // Susun dari jauh ke dekat mengikut kedalaman 3D
    joints.sort((a, b) => a.depth - b.depth);

    for (const { pad, ps } of joints) {
      this.drawSingle3DSolderFillet(ctx, proj, state, pad, ps);
    }
  }

  drawSingle3DSolderFillet(ctx, proj, state, pad, ps) {
    const ex = state.exercise;
    // Paksi tempatan pad: u menghala keluar dari badan komponen, v merentasi lebar pad
    let ux = 0, uy = 0, vx = 0, vy = 0, padOuter = 0, padWidth = 0;
    if (pad.side === 'left') {
      ux = -1; uy = 0; vx = 0; vy = 1; padOuter = pad.w / 2; padWidth = pad.h;
    } else if (pad.side === 'right') {
      ux = 1; uy = 0; vx = 0; vy = 1; padOuter = pad.w / 2; padWidth = pad.h;
    } else if (pad.side === 'top') {
      ux = 0; uy = -1; vx = 1; vy = 0; padOuter = pad.h / 2; padWidth = pad.w;
    } else {
      ux = 0; uy = 1; vx = 1; vy = 0; padOuter = pad.h / 2; padWidth = pad.w;
    }

    const padProj = (u, v, z) => proj(pad.x + u * ux + v * vx, pad.y + u * uy + v * vy, z);

    const zBase = 0.65;
    // Saiz kaki komponen sebenar mengikut jenis komponen & pad supaya fillet pateri nampak semula jadi
    let leadW = padWidth * 0.72;
    let leadH = 5.0;
    if (pad.isSignal) {
      leadW = 7.0; leadH = 4.5;
    } else if (pad.isAnchor) {
      leadW = 18.0; leadH = 6.0;
    } else if (ex.componentType === 'ic_tqfp32') {
      leadW = 7.0; leadH = 4.5;
    } else if (ex.componentType === 'ic_soic8' || ex.componentType === 'rework_soic8') {
      leadW = 10.0; leadH = 5.0;
    } else if (ex.componentType === 'transistor_sot23') {
      leadW = 14.0; leadH = 5.0;
    } else if (ex.componentType === 'diode_sod123') {
      leadW = 16.0; leadH = 6.0;
    } else {
      leadW = ex.componentDims.h * 0.88;
      leadH = Math.min(ex.componentDims.hZ * 0.75, padOuter * 0.55);
    }
    const solderAmt = Math.max(0.25, Math.min(1.35, ps.solderAmount || 0.75));
    const maxHeight = Math.max(2.4, leadH * 0.86);

    const faces = [];

    if (!state.componentPlaced || ps.solderState === 'tacked') {
      // Kusyen timah 3D di lokasi (u, v) sebenar yang dipateri, saiz mengikut tackAmount (sedikit -> berlebihan)
      const amt = ps.solderState === 'tacked' ? Math.max(0.25, Math.min(1.35, ps.tackAmount || 0.7)) : 0.75;
      const uCenter = ps.tackOffset ? ps.tackOffset.u : 0;
      const vCenter = ps.tackOffset ? ps.tackOffset.v : 0;
      const uSpan = padOuter * 0.42 * (0.45 + amt * 0.58);
      const vSpan = padWidth * 0.30 * (0.45 + amt * 0.58);
      const zTop = ps.solderState === 'oxidized' ? 3.8 : 1.1 + amt * 2.8;
      const cTop = ps.solderState === 'oxidized' ? '#94a3b8' : amt > 1.05 ? '#f8fafc' : '#e2e8f0';
      const cSide = ps.solderState === 'oxidized' ? '#64748b' : '#94a3b8';

      const b = [
        padProj(uCenter - uSpan, vCenter - vSpan, zBase),
        padProj(uCenter + uSpan, vCenter - vSpan, zBase),
        padProj(uCenter + uSpan, vCenter + vSpan, zBase),
        padProj(uCenter - uSpan, vCenter + vSpan, zBase)
      ];
      const t = [
        padProj(uCenter - uSpan * 0.65, vCenter - vSpan * 0.65, zTop),
        padProj(uCenter + uSpan * 0.65, vCenter - vSpan * 0.65, zTop),
        padProj(uCenter + uSpan * 0.65, vCenter + vSpan * 0.65, zTop),
        padProj(uCenter - uSpan * 0.65, vCenter + vSpan * 0.65, zTop)
      ];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        faces.push({
          depth: (b[i].depth + b[j].depth + t[j].depth + t[i].depth) / 4,
          pts: [b[i], b[j], t[j], t[i]],
          fill: cSide,
          stroke: '#64748b'
        });
      }
      faces.push({
        depth: (t[0].depth + t[1].depth + t[2].depth + t[3].depth) / 4 + 0.4,
        pts: t,
        fill: cTop,
        stroke: '#cbd5e1'
      });
    } else if (ps.solderState === 'good') {
      // Fillet meniskus cekung 3D yang mengikut saiz kaki komponen & jumlah pateri pengguna
      const amtScale = 0.62 + solderAmt * 0.48;
      const uInner = -padOuter * 0.36;
      const uToe = padOuter * (0.28 + Math.min(0.42, solderAmt * 0.34));
      const vHalf = Math.min(padWidth * 0.42, leadW * 0.54 * (0.85 + solderAmt * 0.18));
      const zPeak = Math.max(2.6, maxHeight * amtScale);
      const steps = 5;
      const slopeColors = ['#f8fafc', '#eef2f6', '#e2e8f0', '#cbd5e1', '#b0bec5'];

      const rings = [];
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const u = uInner + (uToe - uInner) * t;
        const z = zBase + (zPeak - zBase) * Math.pow(1 - t, 2.35);
        const vT = vHalf * (0.84 + 0.16 * Math.sin(t * Math.PI * 0.5));
        rings.push({
          lB: padProj(u, -vT, zBase),
          rB: padProj(u, vT, zBase),
          lT: padProj(u, -vT * 0.86, z),
          rT: padProj(u, vT * 0.86, z)
        });
      }

      // Cerun atas cekung + pipi sisi kiri/kanan
      for (let s = 0; s < steps; s++) {
        const r0 = rings[s];
        const r1 = rings[s + 1];
        faces.push({
          depth: (r0.lT.depth + r0.rT.depth + r1.rT.depth + r1.lT.depth) / 4 + 0.3,
          pts: [r0.lT, r0.rT, r1.rT, r1.lT],
          fill: slopeColors[s],
          stroke: 'rgba(148, 163, 184, 0.14)'
        });
        faces.push({
          depth: (r0.lB.depth + r0.lT.depth + r1.lT.depth + r1.lB.depth) / 4,
          pts: [r0.lB, r0.lT, r1.lT, r1.lB],
          fill: '#94a3b8',
          stroke: 'rgba(100, 116, 139, 0.18)'
        });
        faces.push({
          depth: (r0.rB.depth + r0.rT.depth + r1.rT.depth + r1.rB.depth) / 4,
          pts: [r0.rB, r0.rT, r1.rT, r1.rB],
          fill: '#cbd5e1',
          stroke: 'rgba(100, 116, 139, 0.18)'
        });
      }
      const rFirst = rings[0];
      faces.push({
        depth: (rFirst.lB.depth + rFirst.rB.depth + rFirst.rT.depth + rFirst.lT.depth) / 4,
        pts: [rFirst.lB, rFirst.rB, rFirst.rT, rFirst.lT],
        fill: '#cbd5e1',
        stroke: 'rgba(148, 163, 184, 0.25)'
      });
    } else if (ps.solderState === 'cold') {
      // Sambungan sejuk 3D: gumpalan kusam mengecut tidak membasahi pad
      const uSpan = padOuter * 0.34;
      const vSpan = padWidth * 0.31;
      const zMid = Math.max(4.5, maxHeight * 1.15);
      const b = [
        padProj(-uSpan, -vSpan, zBase),
        padProj(uSpan * 0.7, -vSpan * 0.8, zBase),
        padProj(uSpan, vSpan * 0.9, zBase),
        padProj(-uSpan * 0.85, vSpan, zBase)
      ];
      const m = [
        padProj(-uSpan * 0.8, -vSpan * 0.75, zMid * 0.72),
        padProj(uSpan * 0.65, -vSpan * 0.65, zMid * 0.68),
        padProj(uSpan * 0.72, vSpan * 0.75, zMid * 0.75),
        padProj(-uSpan * 0.75, vSpan * 0.8, zMid * 0.7)
      ];
      const apex = padProj(-uSpan * 0.1, 0, zMid);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        faces.push({
          depth: (b[i].depth + b[j].depth + m[j].depth + m[i].depth) / 4,
          pts: [b[i], b[j], m[j], m[i]],
          fill: '#475569',
          stroke: '#334155'
        });
        faces.push({
          depth: (m[i].depth + m[j].depth + apex.depth) / 3 + 0.3,
          pts: [m[i], m[j], apex],
          fill: i % 2 === 0 ? '#64748b' : '#526071',
          stroke: '#334155'
        });
      }
    } else if (ps.solderState === 'excess' || ps.solderState === 'oxidized') {
      // Kubah cembung lebihan pateri 3D
      const uInner = -padOuter * 0.52;
      const uToe = padOuter * 0.72;
      const vHalf = padWidth * 0.44;
      const zPeak = Math.max(5.2, maxHeight * 1.32);
      const steps = 4;
      const isOx = ps.solderState === 'oxidized';
      const colors = isOx ? ['#cbd5e1', '#94a3b8', '#78869a', '#64748b'] : ['#ffffff', '#e2e8f0', '#cbd5e1', '#94a3b8'];

      const rings = [];
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const u = uInner + (uToe - uInner) * t;
        const z = zBase + (zPeak - zBase) * Math.sqrt(Math.max(0, 1 - t * t));
        const vT = vHalf * (0.95 - 0.15 * t * t);
        rings.push({
          lB: padProj(u, -vT, zBase),
          rB: padProj(u, vT, zBase),
          lT: padProj(u, -vT * 0.75, z),
          rT: padProj(u, vT * 0.75, z)
        });
      }
      for (let s = 0; s < steps; s++) {
        const r0 = rings[s];
        const r1 = rings[s + 1];
        faces.push({
          depth: (r0.lT.depth + r0.rT.depth + r1.rT.depth + r1.lT.depth) / 4 + 0.3,
          pts: [r0.lT, r0.rT, r1.rT, r1.lT],
          fill: colors[s],
          stroke: '#64748b'
        });
        faces.push({
          depth: (r0.lB.depth + r0.lT.depth + r1.lT.depth + r1.lB.depth) / 4,
          pts: [r0.lB, r0.lT, r1.lT, r1.lB],
          fill: isOx ? '#64748b' : '#94a3b8',
          stroke: '#475569'
        });
        faces.push({
          depth: (r0.rB.depth + r0.rT.depth + r1.rT.depth + r1.rB.depth) / 4,
          pts: [r0.rB, r0.rT, r1.rT, r1.rB],
          fill: isOx ? '#94a3b8' : '#cbd5e1',
          stroke: '#475569'
        });
      }
    } else if (ps.solderState === 'open') {
      // Litar terbuka (Open Joint): pateri pada pad tidak menyentuh kaki komponen
      const uSpan = padOuter * 0.36;
      const vSpan = padWidth * 0.32;
      const b = [
        padProj(0, -vSpan, zBase),
        padProj(uSpan * 1.1, -vSpan, zBase),
        padProj(uSpan * 1.1, vSpan, zBase),
        padProj(0, vSpan, zBase)
      ];
      const t = [
        padProj(uSpan * 0.2, -vSpan * 0.7, 2.2),
        padProj(uSpan * 0.9, -vSpan * 0.7, 2.2),
        padProj(uSpan * 0.9, vSpan * 0.7, 2.2),
        padProj(uSpan * 0.2, vSpan * 0.7, 2.2)
      ];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        faces.push({
          depth: (b[i].depth + b[j].depth + t[j].depth + t[i].depth) / 4,
          pts: [b[i], b[j], t[j], t[i]],
          fill: '#94a3b8',
          stroke: '#ef4444'
        });
      }
      faces.push({
        depth: (t[0].depth + t[1].depth + t[2].depth + t[3].depth) / 4 + 0.3,
        pts: t,
        fill: '#cbd5e1',
        stroke: '#ef4444'
      });
    }

    faces.sort((a, b) => a.depth - b.depth);
    for (const f of faces) {
      this.drawPolygon(ctx, f.pts, f.fill, f.stroke, 0.7);
    }
  }

  /**
   * Melukis bebola pateri kecil (Solder Balling & Beading) pada topeng pateri PCB
   */
  drawSolderBalls(ctx, proj, state) {
    if (!state.solderBalls || state.solderBalls.length === 0) return;
    for (const ball of state.solderBalls) {
      this.drawWorldDisc(ctx, proj, ball.x, ball.y, 1.1, ball.r, '#cbd5e1', '#475569', 10);
      this.drawWorldDisc(ctx, proj, ball.x - ball.r * 0.25, ball.y - ball.r * 0.25, 1.3, ball.r * 0.42, '#f8fafc', null, 8);
    }
  }

  drawSmdComponent(ctx, proj, state, overrideCenter = null, ghostAlpha = 1) {
    const ex = state.exercise;
    const cx = overrideCenter ? overrideCenter.x : state.componentPos.x;
    const cy = overrideCenter ? overrideCenter.y : state.componentPos.y;
    const rotRad = (state.componentRotation * Math.PI) / 180;
    const cosR = Math.cos(rotRad);
    const sinR = Math.sin(rotRad);
    const isTomb = state.tombstoned && !overrideCenter;
    const pivotSign = state.tombstonePivotSide === 'right' ? 1 : -1;
    const lxPivot = pivotSign * ex.componentDims.w * 0.42;
    const lzPivot = 1.0;
    const tiltAngle = isTomb ? (pivotSign < 0 ? -1.16 : 1.16) : 0;
    const cosT = Math.cos(tiltAngle);
    const sinT = Math.sin(tiltAngle);

    // Transformasi setempat komponen (termasuk putaran paksi tombstoning 3D di atas satu kaki)
    const compProj = (lx, ly, lz) => {
      let tx = lx;
      let tz = lz;
      if (isTomb) {
        const dx = lx - lxPivot;
        const dz = lz - lzPivot;
        tx = lxPivot + dx * cosT - dz * sinT;
        tz = lzPivot + dx * sinT + dz * cosT;
      }
      const wx = cx + tx * cosR - ly * sinR;
      const wy = cy + tx * sinR + ly * cosR;
      return proj(wx, wy, tz);
    };

    ctx.save();
    if (ghostAlpha < 1) ctx.globalAlpha = ghostAlpha;

    const type = ex.componentType;
    const { w, h, hZ } = ex.componentDims;
    const boxFaces = [];
    const addBox = (lx, ly, z0, bw, bh, dz, colors) => {
      this.collectLocalBox(compProj, boxFaces, lx, ly, z0, bw, bh, dz, colors);
    };
    const flushBoxes = () => {
      boxFaces.sort((a, b) => a.depth - b.depth);
      for (const f of boxFaces) {
        this.drawPolygon(ctx, f.pts, f.fill, f.stroke, f.lineWidth || 0.75);
      }
    };

    if (type.startsWith('resistor_')) {
      addBox(-w * 0.39, 0, 0.8, w * 0.22, h, hZ, {
        top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b'
      });
      addBox(w * 0.39, 0, 0.8, w * 0.22, h, hZ, {
        top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b'
      });
      addBox(0, 0, 0.8, w * 0.58, h, hZ, {
        top: '#1e293b', sideA: '#0f172a', sideB: '#334155', edge: '#020617'
      });
      flushBoxes();
      if (w >= 40) {
        this.drawSurfaceText(ctx, compProj, 0, 0, hZ + 1.0, ex.silkscreen.value, {
          color: '#f8fafc',
          font: '700 9px monospace',
          align: 'center',
          baseline: 'middle'
        });
      }
    } else if (type.startsWith('capacitor_')) {
      addBox(-w * 0.39, 0, 0.8, w * 0.22, h, hZ, {
        top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b'
      });
      addBox(w * 0.39, 0, 0.8, w * 0.22, h, hZ, {
        top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b'
      });
      addBox(0, 0, 0.8, w * 0.58, h, hZ, {
        top: '#c28b4e', sideA: '#9a6b36', sideB: '#7c5326', edge: '#5c3c19'
      });
      flushBoxes();
    } else if (type === 'diode_sod123') {
      addBox(-w * 0.44, 0, 0.8, 16, 16, 6, {
        top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b'
      });
      addBox(w * 0.44, 0, 0.8, 16, 16, 6, {
        top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b'
      });
      addBox(0, 0, 2, w * 0.68, h, hZ, {
        top: '#18181b', sideA: '#09090b', sideB: '#27272a', edge: '#3f3f46'
      });
      flushBoxes();
      const band = [
        compProj(-w * 0.26, -h * 0.48, hZ + 2.2),
        compProj(-w * 0.14, -h * 0.48, hZ + 2.2),
        compProj(-w * 0.14, h * 0.48, hZ + 2.2),
        compProj(-w * 0.26, h * 0.48, hZ + 2.2)
      ];
      this.drawPolygon(ctx, band, '#f8fafc');
    } else if (type === 'transistor_sot23') {
      addBox(-30, 26, 0.8, 14, 18, 5, { top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b' });
      addBox(30, 26, 0.8, 14, 18, 5, { top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b' });
      addBox(0, -26, 0.8, 14, 18, 5, { top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b' });
      addBox(0, 0, 2, w, h, hZ, {
        top: '#18181b', sideA: '#09090b', sideB: '#27272a', edge: '#3f3f46'
      });
      flushBoxes();
      this.drawSurfaceText(ctx, compProj, 0, 0, hZ + 2.3, '2N3904', {
        color: '#cbd5e1',
        font: '700 9px monospace',
        align: 'center',
        baseline: 'middle'
      });
    } else if (type === 'ic_soic8' || type === 'rework_soic8') {
      for (let i = 0; i < 4; i++) {
        const py = -42 + i * 28;
        addBox(-54, py, 0.8, 22, 10, 5, { top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b' });
        addBox(54, py, 0.8, 22, 10, 5, { top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b' });
      }
      const isDamaged = type === 'rework_soic8';
      addBox(0, 0, 3, 86, 112, hZ, {
        top: isDamaged ? '#27201e' : '#1e293b',
        sideA: '#0f172a',
        sideB: '#334155',
        edge: isDamaged ? '#ef4444' : '#475569'
      });
      flushBoxes();
      this.drawWorldDisc(ctx, compProj, -28, -40, hZ + 3.4, 4.2, isDamaged ? '#f87171' : '#e2e8f0', null, 12);

      if (isDamaged) {
        const c1 = compProj(-22, -18, hZ + 3.6);
        const c2 = compProj(4, 6, hZ + 3.6);
        const c3 = compProj(26, 28, hZ + 3.6);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(c2.x, c2.y);
        ctx.lineTo(c3.x, c3.y);
        ctx.stroke();
      }
      this.drawSurfaceText(ctx, compProj, 0, 2, hZ + 3.5, isDamaged ? 'ROSAK!' : ex.silkscreen.value, {
        color: isDamaged ? '#fca5a5' : '#cbd5e1',
        font: '700 10px monospace',
        align: 'center',
        baseline: 'middle'
      });
    } else if (type === 'ic_tqfp32') {
      const pitch = 17.5;
      const start = -3.5 * pitch;
      for (let i = 0; i < 8; i++) {
        const pos = start + i * pitch;
        addBox(-86, pos, 0.8, 20, 7, 4.5, { top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b' });
        addBox(86, pos, 0.8, 20, 7, 4.5, { top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b' });
        addBox(pos, -86, 0.8, 7, 20, 4.5, { top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b' });
        addBox(pos, 86, 0.8, 7, 20, 4.5, { top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b' });
      }
      addBox(0, 0, 3, 152, 152, hZ, {
        top: '#1e293b', sideA: '#0f172a', sideB: '#334155', edge: '#475569'
      });
      flushBoxes();
      this.drawWorldDisc(ctx, compProj, -56, -56, hZ + 3.5, 4.8, '#f8fafc', null, 12);
      this.drawSurfaceText(ctx, compProj, 0, 0, hZ + 3.5, 'ATmega328', {
        color: '#cbd5e1',
        font: '700 11px monospace',
        align: 'center',
        baseline: 'middle'
      });
    } else if (type === 'micro_usb_smd') {
      for (let i = -2; i <= 2; i++) {
        addBox(i * 17, -49, 0.8, 7, 16, 4.5, {
          top: '#facc15', sideA: '#eab308', sideB: '#ca8a04', edge: '#854d0e'
        });
      }
      for (const [ax, ay] of [[-65, -26], [65, -26], [-65, 28], [65, 28]]) {
        addBox(ax, ay, 0.8, 16, 18, 6, {
          top: '#e2e8f0', sideA: '#cbd5e1', sideB: '#94a3b8', edge: '#64748b'
        });
      }
      addBox(0, 2, 2, 114, 78, hZ, {
        top: '#cbd5e1', sideA: '#94a3b8', sideB: '#64748b', edge: '#475569'
      });
      // Bukaan port USB disusun dalam boxFaces mengikut kedalaman 3D supaya tidak tembus dari belakang!
      const portSlot = [
        compProj(-42, 41.2, 6),
        compProj(42, 41.2, 6),
        compProj(42, 41.2, 26),
        compProj(-42, 41.2, 26)
      ];
      boxFaces.push({
        depth: (portSlot[0].depth + portSlot[1].depth + portSlot[2].depth + portSlot[3].depth) / 4 + 0.35,
        pts: portSlot,
        fill: '#0f172a',
        stroke: '#475569',
        lineWidth: 1.2
      });
      flushBoxes();
      this.drawSurfaceText(ctx, compProj, 0, 2, hZ + 2.3, 'MICRO USB', {
        color: '#1e293b',
        font: '800 9px Inter, sans-serif',
        align: 'center',
        baseline: 'middle'
      });
    }

    ctx.restore();
  }

  drawGhostComponent(ctx, proj, state, pt) {
    this.drawSmdComponent(ctx, proj, state, { x: pt.x, y: pt.y }, 0.45);
  }

  collectLocalBox(compProj, faceQueue, lx, ly, z0, w, h, dz, colors) {
    const hw = w / 2;
    const hh = h / 2;
    const corners = [
      { x: lx - hw, y: ly - hh },
      { x: lx + hw, y: ly - hh },
      { x: lx + hw, y: ly + hh },
      { x: lx - hw, y: ly + hh }
    ];
    const b = corners.map(c => compProj(c.x, c.y, z0));
    const t = corners.map(c => compProj(c.x, c.y, z0 + dz));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      faceQueue.push({
        depth: (b[i].depth + b[j].depth + t[i].depth + t[j].depth) / 4,
        pts: [b[i], b[j], t[j], t[i]],
        fill: i % 2 === 0 ? colors.sideA : colors.sideB,
        stroke: colors.edge || '#475569',
        lineWidth: 0.7
      });
    }
    faceQueue.push({
      depth: (t[0].depth + t[1].depth + t[2].depth + t[3].depth) / 4 + 0.15,
      pts: t,
      fill: colors.top,
      stroke: colors.edge || '#475569',
      lineWidth: 0.8
    });
  }

  drawParticles(ctx, proj) {
    for (const p of this.particles) {
      const sp = proj(p.x, p.y, p.z);
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life * 0.65);
      if (p.type === 'spark') {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, p.size * sp.scale, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, p.size * sp.scale * (1.8 - p.life * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawActiveTool(ctx, proj, state, pt) {
    const tool = state.activeTool;
    if (tool === 'inspect') return;

    const tip = proj(pt.x, pt.y, 4);
    const body = proj(pt.x + 28, pt.y - 34, 48);

    ctx.save();
    if (tool === 'flux') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(body.x, body.y);
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool === 'tweezers') {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tip.x - 4, tip.y);
      ctx.lineTo(body.x - 3, body.y);
      ctx.moveTo(tip.x + 4, tip.y);
      ctx.lineTo(body.x + 6, body.y);
      ctx.stroke();
    } else if (tool === 'iron') {
      // Batang pemateri & hujung menyala mengikut suhu
      const hotRatio = Math.max(0, Math.min(1, (state.ironTemp - 260) / 170));
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(body.x, body.y);
      ctx.stroke();

      ctx.strokeStyle = `rgb(${Math.round(180 + 75 * hotRatio)}, ${Math.round(170 - 60 * hotRatio)}, ${Math.round(160 - 120 * hotRatio)})`;
      ctx.lineWidth = state.ironTip === 'chisel' ? 5.5 : state.ironTip === 'bevel' ? 5 : state.ironTip === 'conical' ? 3.2 : 2;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo((tip.x + body.x) * 0.5, (tip.y + body.y) * 0.5);
      ctx.stroke();

      if (state.isApplyingTool) {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 10 + Math.sin(this.time * 18) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (tool === 'hotair') {
      // Muncung udara panas + gegelang gelombang haba
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y - 16);
      ctx.lineTo(body.x, body.y - 10);
      ctx.stroke();

      const wave = (this.time * 2.5) % 1;
      ctx.strokeStyle = `rgba(249, 115, 22, ${0.75 - wave * 0.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(tip.x, tip.y, 12 + wave * 18, (12 + wave * 18) * Math.max(0.3, Math.cos(this.camera.pitch)), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === 'wick') {
      // Jalur anyaman tembaga Solder Wick
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 6;
      ctx.setLineDash([4, 2]);
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(body.x, body.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}
