/* ==========================================================================
   離散数学アトラス (Discrete Math Atlas) — High-DPI Canvas Visualizers
   ========================================================================== */

window.DISCRETE_MATH_VISUALS = (function () {
  "use strict";

  function getPalette() {
    const cs = getComputedStyle(document.documentElement);
    const val = (name, fallback) => (cs.getPropertyValue(name) || "").trim() || fallback;
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    return {
      isDark,
      bg: val("--canvas-bg", isDark ? "#182029" : "#fcfaf6"),
      surface: val("--surface", isDark ? "#1f2933" : "#ffffff"),
      text: val("--text", isDark ? "#ece7dd" : "#1a232e"),
      muted: val("--text-muted", isDark ? "#8795a5" : "#667180"),
      border: val("--border", isDark ? "#34414f" : "#dad2c6"),
      edge: val("--canvas-edge", isDark ? "#5d6f82" : "#9aa5b1"),
      accent: val("--accent", isDark ? "#4bb8de" : "#165073"),
      accentSoft: val("--accent-soft", isDark ? "rgba(75,184,222,0.18)" : "rgba(22,80,115,0.11)"),
      warm: val("--warm", isDark ? "#e77c4e" : "#bd4924"),
      warmSoft: val("--warm-soft", isDark ? "rgba(231,124,78,0.22)" : "rgba(189,73,36,0.14)"),
      jade: val("--jade", isDark ? "#3dc28d" : "#237153"),
      jadeSoft: val("--jade-soft", isDark ? "rgba(61,194,141,0.2)" : "rgba(35,113,83,0.14)"),
      amber: val("--amber", isDark ? "#eba93b" : "#b57415"),
      danger: val("--danger", isDark ? "#e5635a" : "#bf3326"),
      // Distinct, non-purple graph coloring palette
      coloring: isDark
        ? ["#4bb8de", "#e77c4e", "#3dc28d", "#eba93b", "#e36b88", "#8fb84c"]
        : ["#165073", "#bd4924", "#237153", "#b57415", "#a8385d", "#4f7a28"]
    };
  }

  function setupCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(240, Math.round(rect.width || canvas.clientWidth || 480));
    const height = Math.max(180, Math.round(rect.height || canvas.clientHeight || 300));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width, height };
  }

  function drawArrowHead(ctx, tipX, tipY, angle, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - size * Math.cos(angle - 0.42), tipY - size * Math.sin(angle - 0.42));
    ctx.lineTo(tipX - size * Math.cos(angle + 0.42), tipY - size * Math.sin(angle + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     1. Hero Interactive Graph Canvas
     ------------------------------------------------------------------------ */
  function drawHeroGraph(canvas, nodes, edges, activeIdx) {
    const { ctx, width, height } = setupCanvas(canvas);
    const P = getPalette();

    ctx.fillStyle = P.bg;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map((n) => ({
      id: n.id,
      x: n.x * width,
      y: n.y * height
    }));

    // Adjacency for hover highlight
    const neighbors = new Set();
    if (activeIdx >= 0) {
      for (const [u, v] of edges) {
        if (u === activeIdx) neighbors.add(v);
        if (v === activeIdx) neighbors.add(u);
      }
    }

    // Draw edges
    for (const [u, v] of edges) {
      const a = pts[u];
      const b = pts[v];
      const isHighlight = activeIdx >= 0 && (u === activeIdx || v === activeIdx);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = isHighlight ? P.warm : P.edge;
      ctx.lineWidth = isHighlight ? 2.6 : 1.55;
      ctx.globalAlpha = activeIdx >= 0 && !isHighlight ? 0.35 : 0.92;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Draw nodes
    const radius = pts.length > 8 ? 15 : 17;
    pts.forEach((p, idx) => {
      const isSelected = idx === activeIdx;
      const isNeighbor = neighbors.has(idx);

      ctx.beginPath();
      ctx.arc(p.x, p.y, isSelected ? radius + 2 : radius, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? P.warm : isNeighbor ? P.accent : P.surface;
      ctx.fill();
      ctx.lineWidth = isSelected ? 2.4 : 2;
      ctx.strokeStyle = isSelected ? P.warm : P.accent;
      ctx.stroke();

      ctx.font = `600 ${pts.length > 8 ? 11 : 12}px "JetBrains Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isSelected || isNeighbor ? (P.isDark ? "#121820" : "#ffffff") : P.text;
      ctx.fillText(p.id, p.x, p.y + 0.5);
    });

    // Degree tooltip on active vertex
    if (activeIdx >= 0 && pts[activeIdx]) {
      const p = pts[activeIdx];
      const deg = neighbors.size;
      const badge = `deg(${p.id}) = ${deg}`;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      const tw = ctx.measureText(badge).width + 14;
      const bx = Math.min(Math.max(p.x - tw / 2, 10), width - tw - 10);
      const by = p.y - radius - 26 > 8 ? p.y - radius - 26 : p.y + radius + 8;

      ctx.fillStyle = P.surface;
      ctx.strokeStyle = P.warm;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 21, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = P.warm;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badge, bx + tw / 2, by + 11);
    }
  }

  /* ------------------------------------------------------------------------
     2. Chapter 2: Interactive 3-Set Venn Diagram (Exact Pixel Bitmask)
     ------------------------------------------------------------------------ */
  function getVennGeometry(width, height) {
    const cx = width * 0.5;
    const cy = height * 0.52;
    const r = Math.min(width, height) * 0.27;
    const d = r * 0.62;
    return {
      A: { x: cx - d * 0.86, y: cy - d * 0.45, r },
      B: { x: cx + d * 0.86, y: cy - d * 0.45, r },
      C: { x: cx, y: cy + d * 0.72, r }
    };
  }

  function pointToVennBit(x, y, geo) {
    const inA = (x - geo.A.x) ** 2 + (y - geo.A.y) ** 2 <= geo.A.r ** 2;
    const inB = (x - geo.B.x) ** 2 + (y - geo.B.y) ** 2 <= geo.B.r ** 2;
    const inC = (x - geo.C.x) ** 2 + (y - geo.C.y) ** 2 <= geo.C.r ** 2;
    return (inA ? 4 : 0) + (inB ? 2 : 0) + (inC ? 1 : 0);
  }

  function drawVennDiagram(canvas, activeBitSet, hoverBit) {
    const { ctx, width, height } = setupCanvas(canvas);
    const P = getPalette();
    const geo = getVennGeometry(width, height);

    ctx.fillStyle = P.bg;
    ctx.fillRect(0, 0, width, height);

    // Paint exact 8 regions onto an offscreen canvas at logical size for crisp speed
    const off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    const octx = off.getContext("2d");
    const img = octx.createImageData(width, height);
    const data = img.data;

    // Accent fill RGBA
    const activeRgb = P.isDark ? [75, 184, 222, 128] : [22, 80, 115, 96];
    const hoverRgb = P.isDark ? [231, 124, 78, 120] : [189, 73, 36, 86];
    const activeHoverRgb = P.isDark ? [231, 124, 78, 165] : [189, 73, 36, 130];

    const pad = 10;
    for (let py = pad; py < height - pad; py++) {
      for (let px = pad; px < width - pad; px++) {
        const bit = pointToVennBit(px, py, geo);
        const isActive = activeBitSet.has(bit);
        const isHover = bit === hoverBit;
        if (!isActive && !isHover) continue;
        const rgba = isActive && isHover ? activeHoverRgb : isActive ? activeRgb : hoverRgb;
        const idx = (py * width + px) * 4;
        data[idx] = rgba[0];
        data[idx + 1] = rgba[1];
        data[idx + 2] = rgba[2];
        data[idx + 3] = rgba[3];
      }
    }
    octx.putImageData(img, 0, 0);
    ctx.drawImage(off, 0, 0, width, height);

    // Universe frame U
    ctx.strokeStyle = P.border;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(10, 10, width - 20, height - 20);
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillStyle = P.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("U (全体集合)", 18, 16);

    // Circle outlines
    const circles = [
      { key: "A", c: geo.A, color: P.accent, lx: geo.A.x - geo.A.r * 0.72, ly: geo.A.y - geo.A.r * 0.78 },
      { key: "B", c: geo.B, color: P.warm, lx: geo.B.x + geo.B.r * 0.72, ly: geo.B.y - geo.B.r * 0.78 },
      { key: "C", c: geo.C, color: P.jade, lx: geo.C.x, ly: geo.C.y + geo.C.r + 13 }
    ];

    circles.forEach((item) => {
      ctx.beginPath();
      ctx.arc(item.c.x, item.c.y, item.c.r, 0, Math.PI * 2);
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.font = '700 15px "Shippori Mincho", serif';
      ctx.fillStyle = item.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(item.key, item.lx, item.ly);
    });

    // Representative sample elements 1..8 inside each region
    const cx = width * 0.5;
    const cy = height * 0.52;
    const r = geo.A.r;
    const markers = [
      { bit: 4, label: "1", x: geo.A.x - r * 0.42, y: geo.A.y - r * 0.12 },
      { bit: 2, label: "2", x: geo.B.x + r * 0.42, y: geo.B.y - r * 0.12 },
      { bit: 1, label: "3", x: geo.C.x, y: geo.C.y + r * 0.46 },
      { bit: 6, label: "4", x: cx, y: geo.A.y - r * 0.28 },
      { bit: 5, label: "5", x: cx - r * 0.42, y: cy + r * 0.25 },
      { bit: 3, label: "6", x: cx + r * 0.42, y: cy + r * 0.25 },
      { bit: 7, label: "7", x: cx, y: cy + r * 0.02 },
      { bit: 0, label: "8", x: width - 28, y: height - 26 }
    ];

    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    markers.forEach((m) => {
      const on = activeBitSet.has(m.bit);
      ctx.fillStyle = on ? P.text : P.muted;
      ctx.fillText(m.label, m.x, m.y);
    });
  }

  function hitTestVenn(canvas, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 10 || y < 10 || x > rect.width - 10 || y > rect.height - 10) return -1;
    const geo = getVennGeometry(rect.width, rect.height);
    return pointToVennBit(x, y, geo);
  }

  /* ------------------------------------------------------------------------
     3. Chapter 2: Binary Relation Directed Graph (4 elements: 1..4)
     ------------------------------------------------------------------------ */
  function drawRelationDigraph(canvas, matrix) {
    const { ctx, width, height } = setupCanvas(canvas);
    const P = getPalette();

    ctx.fillStyle = P.bg;
    ctx.fillRect(0, 0, width, height);

    const padX = Math.max(58, width * 0.22);
    const padY = Math.max(46, height * 0.24);
    const nodes = [
      { label: "1", x: padX, y: padY, lx: -1, ly: -1 },
      { label: "2", x: width - padX, y: padY, lx: 1, ly: -1 },
      { label: "3", x: width - padX, y: height - padY, lx: 1, ly: 1 },
      { label: "4", x: padX, y: height - padY, lx: -1, ly: 1 }
    ];
    const nodeR = 19;

    // Draw edges
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        if (!matrix[i][j]) continue;
        const a = nodes[i];
        const b = nodes[j];

        if (i === j) {
          // Self loop outward along corner diagonal
          const dirAngle = Math.atan2(a.ly, a.lx);
          const loopDist = nodeR + 14;
          const lcx = a.x + Math.cos(dirAngle) * loopDist;
          const lcy = a.y + Math.sin(dirAngle) * loopDist;
          ctx.beginPath();
          ctx.arc(lcx, lcy, 13, 0, Math.PI * 2);
          ctx.strokeStyle = P.jade;
          ctx.lineWidth = 1.8;
          ctx.stroke();

          // Small arrowhead on loop
          const tipAngle = dirAngle + 1.08;
          const tx = lcx + Math.cos(tipAngle) * 13;
          const ty = lcy + Math.sin(tipAngle) * 13;
          drawArrowHead(ctx, tx, ty, tipAngle + Math.PI / 2, 6.5, P.jade);
          continue;
        }

        const hasReverse = Boolean(matrix[j][i]);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const ux = dx / dist;
        const uy = dy / dist;

        if (!hasReverse) {
          const sx = a.x + ux * (nodeR + 2);
          const sy = a.y + uy * (nodeR + 2);
          const ex = b.x - ux * (nodeR + 4);
          const ey = b.y - uy * (nodeR + 4);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.strokeStyle = P.accent;
          ctx.lineWidth = 1.9;
          ctx.stroke();
          drawArrowHead(ctx, ex, ey, Math.atan2(dy, dx), 8, P.accent);
        } else {
          // Curve gently to right of travel direction to separate mutual arrows
          const nx = -uy;
          const ny = ux;
          const curve = 18;
          const mx = (a.x + b.x) / 2 + nx * curve;
          const my = (a.y + b.y) / 2 + ny * curve;

          const startAngle = Math.atan2(my - a.y, mx - a.x);
          const endAngle = Math.atan2(b.y - my, b.x - mx);
          const sx = a.x + Math.cos(startAngle) * (nodeR + 2);
          const sy = a.y + Math.sin(startAngle) * (nodeR + 2);
          const ex = b.x - Math.cos(endAngle) * (nodeR + 4);
          const ey = b.y - Math.sin(endAngle) * (nodeR + 4);

          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(mx, my, ex, ey);
          ctx.strokeStyle = P.warm;
          ctx.lineWidth = 1.8;
          ctx.stroke();
          drawArrowHead(ctx, ex, ey, endAngle, 7.5, P.warm);
        }
      }
    }

    // Draw nodes
    nodes.forEach((n) => {
      ctx.beginPath();
      ctx.arc(n.x, n.y, nodeR, 0, Math.PI * 2);
      ctx.fillStyle = P.surface;
      ctx.fill();
      ctx.lineWidth = 2.1;
      ctx.strokeStyle = P.accent;
      ctx.stroke();

      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.fillStyle = P.text;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n.label, n.x, n.y + 0.5);
    });
  }

  /* ------------------------------------------------------------------------
     4. Chapter 3: Birthday Paradox Probability Curve
     ------------------------------------------------------------------------ */
  function birthdayProb(k) {
    if (k <= 1) return 0;
    if (k >= 366) return 1;
    let pUnique = 1;
    for (let i = 0; i < k; i++) {
      pUnique *= (365 - i) / 365;
    }
    return 1 - pUnique;
  }

  function drawBirthdayChart(canvas, currentK) {
    const { ctx, width, height } = setupCanvas(canvas);
    const P = getPalette();

    ctx.fillStyle = P.bg;
    ctx.fillRect(0, 0, width, height);

    const padL = 44;
    const padR = 18;
    const padT = 18;
    const padB = 30;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const maxK = 65;

    const toX = (k) => padL + ((k - 1) / (maxK - 1)) * plotW;
    const toY = (p) => padT + (1 - p) * plotH;

    // Horizontal reference lines (0%, 50%, 100%)
    [0, 0.5, 1].forEach((val) => {
      const y = toY(val);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(width - padR, y);
      ctx.strokeStyle = val === 0.5 ? P.warm : P.border;
      ctx.setLineDash(val === 0.5 ? [4, 4] : []);
      ctx.lineWidth = val === 0.5 ? 1.2 : 1;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = val === 0.5 ? P.warm : P.muted;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(`${Math.round(val * 100)}%`, padL - 6, y);
    });

    // X ticks
    [1, 10, 23, 35, 50, 65].forEach((k) => {
      const x = toX(k);
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = k === 23 ? P.warm : P.muted;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(`${k}人`, x, height - padB + 7);
    });

    // Shaded area under curve
    ctx.beginPath();
    ctx.moveTo(toX(1), toY(0));
    for (let k = 1; k <= maxK; k++) {
      ctx.lineTo(toX(k), toY(birthdayProb(k)));
    }
    ctx.lineTo(toX(maxK), toY(0));
    ctx.closePath();
    ctx.fillStyle = P.accentSoft;
    ctx.fill();

    // Curve line
    ctx.beginPath();
    for (let k = 1; k <= maxK; k++) {
      const x = toX(k);
      const y = toY(birthdayProb(k));
      if (k === 1) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = P.accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Marker for k = 23
    const x23 = toX(23);
    const y23 = toY(birthdayProb(23));
    ctx.beginPath();
    ctx.moveTo(x23, toY(0));
    ctx.lineTo(x23, y23);
    ctx.strokeStyle = P.warm;
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.setLineDash([]);

    // Marker for currentK
    const clampedK = Math.min(maxK, Math.max(1, currentK));
    const curP = birthdayProb(currentK);
    const cx = toX(clampedK);
    const cy = toY(curP);

    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = P.warm;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = P.surface;
    ctx.stroke();

    const tag = `k=${currentK}: ${(curP * 100).toFixed(1)}%`;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    const tw = ctx.measureText(tag).width + 12;
    const tx = cx + 10 + tw < width - padR ? cx + 10 : cx - tw - 10;
    const ty = Math.max(padT + 4, Math.min(cy - 12, height - padB - 24));
    ctx.fillStyle = P.surface;
    ctx.strokeStyle = P.warm;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, 21, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = P.warm;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, tx + tw / 2, ty + 11);
  }

  /* ------------------------------------------------------------------------
     5. Chapter 4: Interactive Graph Algorithm Lab Canvas
     ------------------------------------------------------------------------ */
  function edgeKey(u, v) {
    return u < v ? `${u}-${v}` : `${v}-${u}`;
  }

  function drawGraphLab(canvas, graph, stepState, algoId) {
    const { ctx, width, height } = setupCanvas(canvas);
    const P = getPalette();

    ctx.fillStyle = P.bg;
    ctx.fillRect(0, 0, width, height);

    const pts = graph.nodes.map((n) => ({
      ...n,
      px: n.x * width,
      py: n.y * height
    }));

    const activeEdges = stepState.activeEdges || new Set();
    const pathEdges = stepState.pathEdges || new Set();
    const rejectedEdges = stepState.rejectedEdges || new Set();
    const currentEdge = stepState.currentEdge || null;

    // Draw edges
    graph.edges.forEach((e) => {
      const a = pts[e.u];
      const b = pts[e.v];
      const ek = edgeKey(e.u, e.v);

      let color = P.edge;
      let lw = 1.8;
      let dash = [];
      let alpha = 0.72;

      if (rejectedEdges.has(ek)) {
        color = P.danger;
        lw = 1.6;
        dash = [4, 4];
        alpha = 0.55;
      }
      if (activeEdges.has(ek)) {
        color = P.jade;
        lw = 3.2;
        alpha = 0.95;
      }
      if (pathEdges.has(ek)) {
        color = P.warm;
        lw = 4;
        alpha = 1;
      }
      if (currentEdge === ek) {
        color = P.amber;
        lw = 3.8;
        alpha = 1;
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.restore();

      // Weight badge at midpoint
      if (algoId === "dijkstra" || algoId === "kruskal" || true) {
        const mx = (a.px + b.px) / 2;
        const my = (a.py + b.py) / 2;
        ctx.fillStyle = P.surface;
        ctx.strokeStyle = pathEdges.has(ek) ? P.warm : activeEdges.has(ek) ? P.jade : P.border;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(mx - 11, my - 9, 22, 18, 4);
        ctx.fill();
        ctx.stroke();

        ctx.font = '600 10.5px "JetBrains Mono", monospace';
        ctx.fillStyle = pathEdges.has(ek) ? P.warm : P.text;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(e.w), mx, my + 0.5);
      }
    });

    // Draw nodes
    const visited = stepState.visited || new Set();
    const frontier = stepState.frontier || new Set();
    const pathNodes = stepState.pathNodes || new Set();
    const currentNode = stepState.currentNode !== undefined ? stepState.currentNode : -1;
    const colors = stepState.colors || {};
    const dists = stepState.dists || {};

    const nodeR = 19;
    pts.forEach((n) => {
      let fill = P.surface;
      let stroke = P.accent;
      let textColor = P.text;
      let lw = 2.2;

      if (algoId === "coloring" && colors[n.id] !== undefined) {
        const c = P.coloring[colors[n.id] % P.coloring.length];
        fill = c;
        stroke = c;
        textColor = P.isDark ? "#121820" : "#ffffff";
      } else {
        if (frontier.has(n.id)) {
          fill = P.amber;
          stroke = P.amber;
          textColor = "#ffffff";
        }
        if (visited.has(n.id)) {
          fill = P.jade;
          stroke = P.jade;
          textColor = P.isDark ? "#121820" : "#ffffff";
        }
        if (pathNodes.has(n.id)) {
          fill = P.warm;
          stroke = P.warm;
          textColor = "#ffffff";
        }
        if (n.id === currentNode) {
          stroke = P.warm;
          lw = 3.5;
        }
      }

      // Outer ring for start / target
      if (n.id === graph.startNode || (algoId === "dijkstra" && n.id === graph.targetNode)) {
        ctx.beginPath();
        ctx.arc(n.px, n.py, nodeR + 5, 0, Math.PI * 2);
        ctx.strokeStyle = n.id === graph.startNode ? P.accent : P.warm;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.beginPath();
      ctx.arc(n.px, n.py, nodeR, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillStyle = textColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n.label, n.px, n.py + 0.5);

      // Distance / color caption underneath
      let sub = "";
      if (algoId === "dijkstra" && dists[n.id] !== undefined) {
        sub = dists[n.id] === Infinity ? "∞" : `d=${dists[n.id]}`;
      } else if (algoId === "bfs" && dists[n.id] !== undefined) {
        sub = `hop=${dists[n.id]}`;
      } else if (algoId === "coloring" && colors[n.id] !== undefined) {
        sub = `色${colors[n.id] + 1}`;
      }

      if (sub) {
        ctx.font = '600 10px "JetBrains Mono", monospace';
        const sw = ctx.measureText(sub).width + 10;
        const sx = n.px - sw / 2;
        const sy = n.py + nodeR + 5;
        ctx.fillStyle = P.surface;
        ctx.strokeStyle = P.border;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(sx, sy, sw, 16, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = P.text;
        ctx.fillText(sub, n.px, sy + 8.5);
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. Chapter 6: DFA State Diagram Canvas
     ------------------------------------------------------------------------ */
  function drawDFA(canvas, machine, currentStateId, lastTransition) {
    const { ctx, width, height } = setupCanvas(canvas);
    const P = getPalette();

    ctx.fillStyle = P.bg;
    ctx.fillRect(0, 0, width, height);

    const posMap = {};
    machine.states.forEach((s) => {
      posMap[s.id] = {
        ...s,
        px: s.x * width,
        py: s.y * height
      };
    });

    const nodeR = machine.states.length >= 4 ? 24 : 27;

    // Group transitions by (from, to) so "0, 1" combine cleanly
    const grouped = new Map();
    Object.entries(machine.transitions).forEach(([from, map]) => {
      Object.entries(map).forEach(([sym, to]) => {
        const key = `${from}->${to}`;
        if (!grouped.has(key)) grouped.set(key, { from, to, syms: [] });
        grouped.get(key).syms.push(sym);
      });
    });

    // Draw start indicator arrow
    const startNode = posMap[machine.start];
    if (startNode) {
      const sx = Math.max(12, startNode.px - nodeR - 36);
      const ex = startNode.px - nodeR - 4;
      ctx.beginPath();
      ctx.moveTo(sx, startNode.py);
      ctx.lineTo(ex, startNode.py);
      ctx.strokeStyle = P.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
      drawArrowHead(ctx, ex, startNode.py, 0, 8, P.accent);
    }

    // Draw transitions
    grouped.forEach(({ from, to, syms }) => {
      const a = posMap[from];
      const b = posMap[to];
      const isLast =
        lastTransition &&
        lastTransition.from === from &&
        lastTransition.to === to &&
        syms.includes(lastTransition.sym);
      const label = syms.join(", ");
      const strokeColor = isLast ? P.warm : P.edge;
      const lw = isLast ? 2.8 : 1.7;

      if (from === to) {
        // Self-loop above node
        const lcx = a.px;
        const lcy = a.py - nodeR - 17;
        ctx.beginPath();
        ctx.arc(lcx, lcy, 16, 0.25 * Math.PI, 0.75 * Math.PI, true);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lw;
        ctx.stroke();
        drawArrowHead(ctx, lcx + 12, lcy + 11, 2.25, 7, strokeColor);

        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillStyle = isLast ? P.warm : P.text;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(label, lcx, lcy - 18);
        return;
      }

      const reverseExists = grouped.has(`${to}->${from}`);
      const dx = b.px - a.px;
      const dy = b.py - a.py;
      const dist = Math.hypot(dx, dy);
      const ux = dx / dist;
      const uy = dy / dist;

      // Also gently curve long backward jumps (e.g. q2 -> q0 in sub101)
      const isLongBackJump = machine.states.length >= 4 && a.px - b.px > width * 0.35;

      if (!reverseExists && !isLongBackJump) {
        const sx = a.px + ux * (nodeR + 2);
        const sy = a.py + uy * (nodeR + 2);
        const ex = b.px - ux * (nodeR + 5);
        const ey = b.py - uy * (nodeR + 5);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lw;
        ctx.stroke();
        drawArrowHead(ctx, ex, ey, Math.atan2(dy, dx), 8, strokeColor);

        const lx = (sx + ex) / 2 - uy * 13;
        const ly = (sy + ey) / 2 + ux * 13;
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillStyle = isLast ? P.warm : P.text;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, lx, ly);
      } else {
        const nx = -uy;
        const ny = ux;
        const bend = isLongBackJump ? -56 : 26;
        const mx = (a.px + b.px) / 2 + nx * bend;
        const my = (a.py + b.py) / 2 + ny * bend;

        const sa = Math.atan2(my - a.py, mx - a.px);
        const ea = Math.atan2(b.py - my, b.px - mx);
        const sx = a.px + Math.cos(sa) * (nodeR + 2);
        const sy = a.py + Math.sin(sa) * (nodeR + 2);
        const ex = b.px - Math.cos(ea) * (nodeR + 5);
        const ey = b.py - Math.sin(ea) * (nodeR + 5);

        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lw;
        ctx.stroke();
        drawArrowHead(ctx, ex, ey, ea, 8, strokeColor);

        // Label near curve apex
        const lx = 0.25 * sx + 0.5 * mx + 0.25 * ex;
        const ly = 0.25 * sy + 0.5 * my + 0.25 * ey + (bend < 0 ? 12 : -10);
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillStyle = isLast ? P.warm : P.text;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, lx, ly);
      }
    });

    // Draw state circles
    machine.states.forEach((s) => {
      const p = posMap[s.id];
      const isCurrent = s.id === currentStateId;
      const isAccept = machine.accept.includes(s.id);

      ctx.beginPath();
      ctx.arc(p.px, p.py, nodeR, 0, Math.PI * 2);
      ctx.fillStyle = isCurrent ? (isAccept ? P.jade : P.warm) : P.surface;
      ctx.fill();
      ctx.lineWidth = isCurrent ? 2.8 : 2;
      ctx.strokeStyle = isAccept ? P.jade : P.accent;
      ctx.stroke();

      // Double circle for accepting states
      if (isAccept) {
        ctx.beginPath();
        ctx.arc(p.px, p.py, nodeR - 5, 0, Math.PI * 2);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = isCurrent ? (P.isDark ? "#121820" : "#ffffff") : P.jade;
        ctx.stroke();
      }

      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillStyle = isCurrent ? (P.isDark ? "#121820" : "#ffffff") : P.text;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.label, p.px, p.py + 0.5);

      // Subcaption underneath
      ctx.font = '500 10.5px "Zen Kaku Gothic New", sans-serif';
      ctx.fillStyle = P.muted;
      ctx.fillText(s.sub, p.px, p.py + nodeR + 14);
    });
  }

  /* ------------------------------------------------------------------------
     7. Chapter 6: Complexity Growth Comparison Chart (Log-Scaled Y)
     ------------------------------------------------------------------------ */
  function drawComplexityChart(canvas, currentN, classes) {
    const { ctx, width, height } = setupCanvas(canvas);
    const P = getPalette();

    ctx.fillStyle = P.bg;
    ctx.fillRect(0, 0, width, height);

    const padL = 56;
    const padR = 76;
    const padT = 18;
    const padB = 30;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const maxN = Math.max(10, currentN);
    const maxLogVal = Math.max(4, Math.log10(Math.pow(2, maxN)));

    const toX = (n) => padL + ((n - 1) / (maxN - 1)) * plotW;
    const toY = (ops) => {
      const lv = Math.log10(Math.max(1, ops));
      const frac = Math.min(1, lv / maxLogVal);
      return padT + (1 - frac) * plotH;
    };

    // Gridlines by powers of 10
    const stepExp = Math.max(1, Math.ceil(maxLogVal / 5));
    for (let exp = 0; exp <= maxLogVal; exp += stepExp) {
      const y = padT + (1 - exp / maxLogVal) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(width - padR, y);
      ctx.strokeStyle = P.border;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = P.muted;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(exp === 0 ? "1" : `10^${exp}`, padL - 6, y);
    }

    // X ticks
    const xTicks = [1, Math.round(maxN * 0.25), Math.round(maxN * 0.5), Math.round(maxN * 0.75), maxN];
    [...new Set(xTicks)].forEach((t) => {
      const x = toX(t);
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = P.muted;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(`n=${t}`, x, height - padB + 7);
    });

    // Plot curves (skip O(1) from cluttering bottom or include subtly)
    const seriesColors = [P.muted, P.jade, P.accent, P.amber, P.warm, P.danger];
    const labelPositions = [];

    classes.forEach((cls, idx) => {
      const color = seriesColors[idx % seriesColors.length];
      ctx.beginPath();
      const steps = 60;
      for (let i = 0; i <= steps; i++) {
        const n = 1 + ((maxN - 1) * i) / steps;
        const val = cls.fn(n);
        const x = toX(n);
        const y = toY(val);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = idx === 5 ? 2.6 : 2;
      ctx.stroke();

      const endY = toY(cls.fn(maxN));
      labelPositions.push({ order: cls.order, color, y: endY });
    });

    // De-overlap right-hand labels
    labelPositions.sort((a, b) => a.y - b.y);
    for (let i = 1; i < labelPositions.length; i++) {
      if (labelPositions[i].y - labelPositions[i - 1].y < 14) {
        labelPositions[i].y = labelPositions[i - 1].y + 14;
      }
    }

    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    labelPositions.forEach((lp) => {
      ctx.fillStyle = lp.color;
      ctx.fillText(lp.order, width - padR + 7, Math.min(height - padB, Math.max(padT + 6, lp.y)));
    });
  }

  return {
    drawHeroGraph,
    drawVennDiagram,
    hitTestVenn,
    drawRelationDigraph,
    birthdayProb,
    drawBirthdayChart,
    drawGraphLab,
    drawDFA,
    drawComplexityChart
  };
})();
