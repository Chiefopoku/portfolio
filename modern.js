// =========================================================
// MODERN LAYER (Oct 2026): microbe hero, tilt cards,
// scroll progress, timeline draw, magnetic buttons.
// Loaded after script.js. Safe to remove with its <script> tag.
// =========================================================
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  // ---------- Scroll progress + timeline line ----------
  const bar = document.getElementById("scrollProgress");
  const timeline = document.querySelector(".visual-timeline");
  const onScroll = () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    if (bar) bar.style.transform = `scaleX(${max > 0 ? h.scrollTop / max : 0})`;
    if (timeline && !reduceMotion) {
      const r = timeline.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / r.height));
      timeline.style.setProperty("--line", p.toFixed(3));
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ---------- Velocity tilt + spotlight cards ----------
  // Position decides the resting tilt; pointer velocity adds a lean in the
  // direction of travel, so a card swept past reacts differently from one
  // approached slowly. Velocity is smoothed and decays back to zero.
  const vel = { x: 0, y: 0, px: 0, py: 0, seeded: false };
  if (finePointer && !reduceMotion) {
    window.addEventListener(
      "pointermove",
      (e) => {
        if (vel.seeded) {
          vel.x = vel.x * 0.82 + (e.clientX - vel.px) * 0.18;
          vel.y = vel.y * 0.82 + (e.clientY - vel.py) * 0.18;
        }
        vel.px = e.clientX;
        vel.py = e.clientY;
        vel.seeded = true;
      },
      { passive: true }
    );
    // Decay so a parked cursor settles rather than holding a stale lean.
    setInterval(() => {
      vel.x *= 0.9;
      vel.y *= 0.9;
    }, 90);
  }
  const clampDeg = (n, max) => Math.max(-max, Math.min(max, n));

  const tiltEls = document.querySelectorAll(".card, .project-card");
  tiltEls.forEach((el) => {
    el.classList.add("tilt");
    if (!finePointer || reduceMotion) return;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--mx", `${x * 100}%`);
      el.style.setProperty("--my", `${y * 100}%`);
      const rx = (0.5 - y) * 7 + clampDeg(-vel.y * 0.35, 4);
      const ry = (x - 0.5) * 7 + clampDeg(vel.x * 0.35, 4);
      el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.transform = "";
    });
  });

  // ---------- Magnetic buttons ----------
  if (finePointer && !reduceMotion) {
    document.querySelectorAll(".btn").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        b.style.transform = `translate(${dx * 0.18}px, ${dy * 0.25}px)`;
      });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });
  }

  // ---------- Microscope lens (hero) ----------
  // A mixed community acts out adhesion inside a round field. Rods, curved
  // vibrios and spirilla swim by run-and-tumble; cocci, chains, yeast and
  // pseudohyphae drift. The cursor is a surface: nearby cells are drawn in,
  // attach, stop swimming and fluoresce green like a GFP reporter. Attached
  // cells knit together with a faint matrix and rods divide now and then.
  // Click or tap to lay down a conditioning film that draws cells in.
  const cv = document.getElementById("lensCanvas");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const countEl = document.getElementById("lensCount");
  const tip = document.getElementById("lensTip");
  const S = 460, R = S / 2;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = S * dpr;
  cv.height = S * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const SWIM = [[181, 201, 184], [134, 173, 154], [214, 163, 124]];
  const YEAST = [[217, 176, 140], [217, 228, 218]];
  const COCCI = [[214, 163, 124], [181, 201, 184], [232, 195, 164]];
  const GFP = [74, 222, 128], WHITE = [255, 255, 255];
  const KINDS = ["rod", "rod", "rod", "vibrio", "spiro", "cocci", "strep", "yeast", "yeast", "hypha"];
  const MOTILE = { rod: 1, vibrio: 1, spiro: 1 };
  const MAX = 46, TARGET = 22;
  let cells = [], films = [], last = 0, running = true;
  const pointer = { x: 0, y: 0, active: false };

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
  const ease = (k) => k * k * (3 - 2 * k);
  const TAU = Math.PI * 2;

  const makeCell = (x, y, kind, z) => {
    kind = kind || pick(KINDS);
    z = z || pick([0.7, 0.85, 1, 1, 1]);
    if (x == null) {
      const t = rand(0, TAU), r = Math.sqrt(Math.random()) * (R - 34);
      x = R + Math.cos(t) * r;
      y = R + Math.sin(t) * r;
    }
    const c = {
      kind, z, x, y, vx: 0, vy: 0, a: rand(0, TAU), phase: rand(0, TAU),
      stuck: 0, age: 0, alpha: 0.35 + 0.55 * z, run: rand(40, 160), tumble: 0,
      speed: 0, col: pick(SWIM),
    };
    if (kind === "rod") Object.assign(c, { len: rand(16, 26) * z, r: rand(4.2, 5.6) * z, speed: rand(0.55, 1.1) * z });
    if (kind === "vibrio") Object.assign(c, { len: rand(14, 20) * z, r: 3.6 * z, bend: rand(0.45, 0.75), speed: rand(0.8, 1.3) * z });
    if (kind === "spiro") Object.assign(c, { len: rand(26, 38) * z, r: 1.5 * z, amp: 3.4 * z, waves: rand(2.5, 3.5), speed: rand(0.6, 1) * z });
    if (kind === "cocci") {
      // grape-like cluster
      const cr = rand(3.6, 4.6) * z, n = 4 + ((Math.random() * 4) | 0), pts = [[0, 0]];
      let tries = 0;
      while (pts.length < n && tries++ < 200) {
        const p = pick(pts), t = rand(0, TAU);
        const q = [p[0] + Math.cos(t) * cr * 1.8, p[1] + Math.sin(t) * cr * 1.8];
        if (pts.every((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) > cr * 1.6)) pts.push(q);
      }
      Object.assign(c, { cr, pts, col: pick(COCCI), ext: Math.max(...pts.map((p) => Math.hypot(p[0], p[1]))) + cr });
    }
    if (kind === "strep") {
      // short chain
      const cr = rand(3.4, 4.2) * z, n = 3 + ((Math.random() * 4) | 0), pts = [];
      for (let i = 0; i < n; i++) pts.push([(i - (n - 1) / 2) * cr * 1.9, Math.sin(i * 1.3) * cr * 0.5]);
      Object.assign(c, { cr, pts, col: pick(COCCI), ext: n * cr });
    }
    if (kind === "yeast") Object.assign(c, { rx: rand(8, 11.5) * z, ry: rand(6.5, 8.5) * z, bud: Math.random() < 0.5 ? rand(0.35, 0.6) : 0, col: pick(YEAST) });
    if (kind === "hypha") {
      // pseudohypha: elongated cells joined end to end
      const n = 2 + ((Math.random() * 2) | 0), segs = [];
      let sx = 0, ang = 0;
      for (let i = 0; i < n; i++) {
        const rx = rand(9, 12) * z;
        sx += rx;
        segs.push({ x: sx, rx, ry: rand(3.8, 4.6) * z, ang });
        sx += rx * 0.92;
        ang += rand(-0.25, 0.25);
      }
      segs.forEach((s) => (s.x -= sx / 2));
      Object.assign(c, { segs, col: pick(YEAST), ext: sx / 2 });
    }
    return c;
  };
  const size = (c) =>
    c.kind === "rod" || c.kind === "vibrio" ? c.len / 2 + c.r
    : c.kind === "spiro" ? c.len / 2
    : c.kind === "yeast" ? c.rx * (1 + c.bud)
    : c.ext;

  // ---- behaviour ----
  const update = (c, f) => {
    let contact = 0;
    const attract = (sx, sy, range, strength) => {
      const dx = sx - c.x, dy = sy - c.y, d = Math.hypot(dx, dy) || 1;
      if (d > range) return;
      const k = d > 18 ? (1 - d / range) * strength : -0.04;
      c.vx += (dx / d) * k * f;
      c.vy += (dy / d) * k * f;
      if (d < range * 0.34) contact = Math.max(contact, 1 - d / (range * 0.34));
    };
    if (c.z >= 0.8) {
      if (pointer.active) attract(pointer.x, pointer.y, 130, 0.05);
      for (const fl of films) attract(fl.x, fl.y, 125, 0.06 * fl.life);
    }
    if (contact > 0) c.stuck = Math.min(1, c.stuck + 0.012 * f * (0.5 + contact));
    else c.stuck = Math.max(0, c.stuck - (c.stuck > 0.85 ? 0.00028 : 0.01) * f);
    const hold = c.stuck, mot = MOTILE[c.kind];

    if (mot && hold < 0.5) {
      if (c.tumble > 0) {
        c.tumble -= f;
        c.a += rand(-0.35, 0.35) * f;
      } else if ((c.run -= f) <= 0) {
        c.tumble = rand(8, 18);
        c.run = rand(60, 200);
      }
      const th = (c.tumble > 0 ? 0.15 : 1) * (1 - hold * 2) * c.speed * 0.06 * f;
      c.vx += Math.cos(c.a) * th;
      c.vy += Math.sin(c.a) * th;
    }
    const jig = (mot ? 0.03 : 0.022) * (1 - hold) * f;
    c.vx += rand(-jig, jig);
    c.vy += rand(-jig, jig);
    if (!mot) c.a += rand(-0.004, 0.004) * f * (1 - hold);
    const damp = Math.pow(0.94 - hold * 0.25, f);
    c.vx *= damp;
    c.vy *= damp;
    if (mot && hold < 0.5 && c.tumble <= 0 && Math.hypot(c.vx, c.vy) > 0.15) {
      let d = Math.atan2(c.vy, c.vx) - c.a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      c.a += d * 0.08 * f;
    }
    c.x += c.vx * f;
    c.y += c.vy * f;
    c.phase += (c.kind === "spiro" ? 0.45 : 0.28) * (1 - hold) * f;

    // the lens is a closed field: cells bounce off the rim and swim back in
    const dx = c.x - R, dy = c.y - R, d = Math.hypot(dx, dy) || 1, lim = R - 10 - size(c) * 0.6;
    if (d > lim) {
      const nx = dx / d, ny = dy / d;
      c.x = R + nx * lim;
      c.y = R + ny * lim;
      const vn = c.vx * nx + c.vy * ny;
      if (vn > 0) { c.vx -= 2 * vn * nx; c.vy -= 2 * vn * ny; }
      if (mot) c.a = Math.atan2(-ny, -nx) + rand(-0.8, 0.8);
    }

    // firmly attached rods occasionally divide, growing the microcolony
    if (c.stuck > 0.97) {
      c.age += f;
      if (c.kind === "rod" && c.age > 240 && cells.length < MAX && Math.random() < 0.004 * f) {
        c.age = 0;
        const k = makeCell(c.x + Math.cos(c.a) * c.len, c.y + Math.sin(c.a) * c.len, "rod", c.z);
        Object.assign(k, { a: c.a + rand(-0.3, 0.3), col: c.col, len: c.len, r: c.r, stuck: 0.9 });
        cells.push(k);
      }
    } else c.age = 0;
  };

  const separate = (st) => {
    for (let i = 0; i < st.length; i++) {
      for (let j = i + 1; j < st.length; j++) {
        const a = st[i], b = st[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const min = (size(a) + size(b)) * 0.62;
        if (d < min) {
          const p = (min - d) * 0.08;
          a.x -= (dx / d) * p; a.y -= (dy / d) * p;
          b.x += (dx / d) * p; b.y += (dy / d) * p;
        }
      }
    }
  };

  // ---- drawing ----
  const capsule = (l, r) => {
    ctx.beginPath();
    ctx.moveTo(-l, -r);
    ctx.lineTo(l, -r);
    ctx.arc(l, 0, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-l, r);
    ctx.arc(-l, 0, r, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
  };
  const flagellum = (x0, y0, z, phase, col, a, side, n = 10) => {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = Math.max(0.6, 0.9 * z);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (let s = 1; s <= n; s++) {
      ctx.lineTo(x0 - s * 2.5 * z, y0 + Math.sin(phase - s * 0.85 + side) * 2.3 * z * (0.35 + s / 10));
    }
    ctx.stroke();
  };
  const sphere = (x, y, r, col, rim, alpha) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = rgba(col, alpha * 0.5);
    ctx.fill();
    ctx.strokeStyle = rgba(rim, alpha * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, TAU);
    ctx.fillStyle = rgba(mix(col, WHITE, 0.6), alpha * 0.35);
    ctx.fill();
  };

  const drawCell = (c) => {
    const g = ease(Math.max(0, (c.stuck - 0.35) / 0.65));
    const col = mix(c.col, GFP, g);
    const alpha = Math.min(1, c.alpha + g * 0.25);
    const rim = mix(col, WHITE, 0.4);
    if (g > 0.02) {
      const Rg = size(c) * 2.4, gr = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, Rg);
      gr.addColorStop(0, rgba(GFP, 0.32 * g));
      gr.addColorStop(1, rgba(GFP, 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(c.x, c.y, Rg, 0, TAU);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.a);
    ctx.lineWidth = Math.max(0.7, 1.1 * c.z);
    const beat = 1 - c.stuck;

    if (c.kind === "rod") {
      const l = c.len / 2, r = c.r;
      if (beat > 0.05) for (const s of [-1, 1]) flagellum(-l - r * 0.7, s * r * 0.3, c.z, c.phase, col, 0.38 * alpha * beat, s);
      capsule(l, r);
      ctx.fillStyle = rgba(col, alpha * 0.5);
      ctx.fill();
      ctx.strokeStyle = rgba(rim, alpha * 0.9);
      ctx.lineWidth = Math.max(0.7, 1.1 * c.z);
      ctx.stroke();
      ctx.fillStyle = rgba(mix(col, WHITE, 0.55), alpha * 0.4);
      ctx.beginPath();
      ctx.ellipse(0, 0, l * 0.75, r * 0.36, 0, 0, TAU);
      ctx.fill();
    } else if (c.kind === "vibrio") {
      const l = c.len / 2, b = c.bend * l;
      if (beat > 0.05) flagellum(-l - c.r * 0.6, b * 0.25, c.z, c.phase, col, 0.45 * alpha * beat, 0, 12);
      ctx.lineCap = "round";
      const curve = () => { ctx.beginPath(); ctx.moveTo(-l, 0); ctx.quadraticCurveTo(0, -b, l, 0); };
      curve(); ctx.strokeStyle = rgba(rim, alpha * 0.9); ctx.lineWidth = c.r * 2 + 2; ctx.stroke();
      curve(); ctx.strokeStyle = rgba(mix(col, [20, 26, 23], 0.25), alpha * 0.95); ctx.lineWidth = c.r * 2 - 0.6; ctx.stroke();
      curve(); ctx.strokeStyle = rgba(mix(col, WHITE, 0.55), alpha * 0.4); ctx.lineWidth = c.r * 0.7; ctx.stroke();
    } else if (c.kind === "spiro") {
      const l = c.len / 2;
      const path = () => {
        ctx.beginPath();
        for (let x = -l; x <= l; x += 1) {
          const y = Math.sin(((x + l) / c.len) * c.waves * TAU - c.phase) * c.amp;
          if (x === -l) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
      };
      ctx.lineCap = "round";
      path(); ctx.strokeStyle = rgba(rim, alpha * 0.9); ctx.lineWidth = c.r * 2 + 1.6; ctx.stroke();
      path(); ctx.strokeStyle = rgba(col, alpha * 0.9); ctx.lineWidth = c.r * 2 - 0.4; ctx.stroke();
      if (beat > 0.05) {
        ctx.strokeStyle = rgba(col, 0.4 * alpha * beat);
        ctx.lineWidth = 0.8;
        for (const s of [-1, 1]) {
          const y0 = Math.sin(s > 0 ? c.waves * TAU - c.phase : -c.phase) * c.amp;
          for (const t of [-0.5, 0, 0.5]) {
            ctx.beginPath();
            ctx.moveTo(s * l, y0);
            ctx.lineTo(s * (l + 6 * c.z), t * 4 * c.z + Math.sin(c.phase * 1.3 + t) * 1.5);
            ctx.stroke();
          }
        }
      }
    } else if (c.kind === "cocci" || c.kind === "strep") {
      for (const p of c.pts) sphere(p[0], p[1], c.cr, col, rim, alpha);
    } else if (c.kind === "yeast") {
      const { rx, ry } = c;
      if (c.bud) {
        const br = rx * c.bud;
        ctx.beginPath();
        ctx.ellipse(rx * 0.95 + br * 0.6, 0, br, br * 0.85, 0, 0, TAU);
        ctx.fillStyle = rgba(col, alpha * 0.45);
        ctx.fill();
        ctx.strokeStyle = rgba(rim, alpha * 0.8);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
      ctx.fillStyle = rgba(col, alpha * 0.45);
      ctx.fill();
      ctx.strokeStyle = rgba(rim, alpha * 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-rx * 0.25, -ry * 0.15, ry * 0.42, 0, TAU);
      ctx.fillStyle = rgba(mix(col, WHITE, 0.6), alpha * 0.3);
      ctx.fill();
    } else if (c.kind === "hypha") {
      for (const s of c.segs) {
        ctx.save();
        ctx.translate(s.x, 0);
        ctx.rotate(s.ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, s.rx, s.ry, 0, 0, TAU);
        ctx.fillStyle = rgba(col, alpha * 0.45);
        ctx.fill();
        ctx.strokeStyle = rgba(rim, alpha * 0.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, -s.ry * 0.2, s.rx * 0.6, s.ry * 0.3, 0, 0, TAU);
        ctx.fillStyle = rgba(mix(col, WHITE, 0.6), alpha * 0.3);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  };

  // extracellular matrix: soft strands binding neighbouring attached cells
  const drawMatrix = (st) => {
    ctx.lineCap = "round";
    for (let i = 0; i < st.length; i++) {
      for (let j = i + 1; j < st.length; j++) {
        const a = st[i], b = st[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        const reach = 48 * Math.max(a.z, b.z);
        if (d2 > reach * reach) continue;
        const k = Math.min(a.stuck, b.stuck) * (1 - Math.sqrt(d2) / reach);
        ctx.strokeStyle = rgba(GFP, 0.12 * k);
        ctx.lineWidth = 9 * k + 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  };
  const drawFilms = (f) => {
    films = films.filter((fl) => (fl.life -= 0.0028 * f) > 0);
    for (const fl of films) {
      fl.grow = Math.min(1, fl.grow + 0.05 * f);
      const Rf = 56 * ease(fl.grow), g = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, Rf);
      g.addColorStop(0, rgba([214, 163, 124], 0.16 * fl.life));
      g.addColorStop(1, rgba([214, 163, 124], 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, Rf, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba([214, 163, 124], 0.45 * fl.life * (1 - fl.grow * 0.5));
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, Rf, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };
  const drawSurface = () => {
    if (!pointer.active) return;
    const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 46);
    g.addColorStop(0, "rgba(255,255,255,0.08)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 46, 0, TAU);
    ctx.fill();
  };

  const render = (f = 0) => {
    const st = cells.filter((c) => c.stuck > 0.3);
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    ctx.beginPath();
    ctx.arc(R, R, R, 0, TAU);
    ctx.clip();
    cells.sort((a, b) => a.z - b.z);
    drawFilms(f);
    drawSurface();
    drawMatrix(st);
    for (const c of cells) drawCell(c);
    ctx.restore();
    if (countEl) countEl.textContent = cells.filter((c) => c.stuck > 0.85).length;
  };
  const step = (now) => {
    const f = last ? Math.min(3, (now - last) / 16.67) : 1;
    last = now;
    for (const c of cells) update(c, f);
    separate(cells.filter((c) => c.stuck > 0.3));
    render(f);
    if (running) requestAnimationFrame(step);
  };

  // ---- input: the canvas is scaled by CSS, so map to its 460px field ----
  const local = (e) => {
    const r = cv.getBoundingClientRect(), k = S / r.width;
    return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
  };
  const inLens = (p) => Math.hypot(p.x - R, p.y - R) < R;
  cv.addEventListener("pointermove", (e) => {
    const p = local(e);
    Object.assign(pointer, p, { active: inLens(p) });
  });
  cv.addEventListener("pointerleave", () => (pointer.active = false));
  cv.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse") pointer.active = false;
  });
  // lay down a conditioning film at p; a few swimmers arrive with it
  const condition = (p) => {
    films.push({ x: p.x, y: p.y, life: 1, grow: 0 });
    if (films.length > 4) films.shift();
    for (let i = 0; i < 3 && cells.length < MAX; i++) {
      const t = rand(0, TAU), dist = Math.min(110, R - 30 - Math.hypot(p.x - R, p.y - R) * 0.2);
      let x = p.x + Math.cos(t) * dist, y = p.y + Math.sin(t) * dist;
      const dd = Math.hypot(x - R, y - R);
      if (dd > R - 30) { x = R + ((x - R) * (R - 30)) / dd; y = R + ((y - R) * (R - 30)) / dd; }
      const c = makeCell(x, y, pick(["rod", "rod", "vibrio", "spiro"]), 1);
      c.a = Math.atan2(p.y - y, p.x - x);
      cells.push(c);
    }
    if (tip) tip.classList.add("is-done");
  };
  cv.addEventListener("click", (e) => {
    const p = local(e);
    if (inLens(p)) condition(p);
  });
  // keyboard (and screen reader) route: the hint is a real button that
  // conditions a patch near the centre, then reports the attached count
  const live = document.getElementById("lensLive");
  let liveTimer = 0;
  if (tip) {
    let holdTimer = 0;
    tip.addEventListener("click", () => {
      const t = rand(0, TAU), r = rand(0, 80);
      const p = { x: R + Math.cos(t) * r, y: R + Math.sin(t) * r };
      condition(p);
      // without a mouse there is no cursor to act as the surface, so hold
      // a virtual one on the conditioned patch for a few seconds
      Object.assign(pointer, p, { active: true });
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => (pointer.active = false), 7000);
      if (live) {
        live.textContent = "Surface conditioned. Cells are swimming in.";
        clearTimeout(liveTimer);
        liveTimer = setTimeout(() => {
          const n = cells.filter((c) => c.stuck > 0.85).length;
          live.textContent = n
            ? n + (n === 1 ? " cell has" : " cells have") + " attached and are glowing green."
            : "Cells are gathering at the surface but have not attached yet.";
        }, 7000);
      }
    });
  }
  if (tip && window.matchMedia("(hover: none), (pointer: coarse)").matches) {
    const tt = tip.querySelector(".hq-tip-text");
    if (tt) tt.textContent = "Tap the lens to condition the surface";
  }

  for (let i = 0; i < TARGET; i++) cells.push(makeCell());

  if (reduceMotion) {
    // a still frame: one settled microcolony among free cells
    running = false;
    for (let i = 0; i < 7; i++) {
      const c = cells[i];
      Object.assign(c, { x: R * 0.7 + rand(-30, 30), y: R * 1.1 + rand(-24, 24), z: 1, stuck: 1 });
    }
    separate(cells.filter((c) => c.stuck > 0.3));
    render();
    if (tip) tip.hidden = true;
    return;
  }
  // pause when the lens is off screen
  new IntersectionObserver(([en]) => {
    const was = running;
    running = en.isIntersecting;
    if (running && !was) {
      last = 0;
      requestAnimationFrame(step);
    }
  }).observe(cv);
  requestAnimationFrame(step);
})();

// ---------- Gallery filters + lightbox ----------
(() => {
  const items = Array.from(document.querySelectorAll(".gallery-item"));
  if (!items.length) return;
  const chips = document.querySelectorAll(".gallery-filters .chip");
  chips.forEach((chip) =>
    chip.addEventListener("click", () => {
      chips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      const f = chip.dataset.filter;
      items.forEach((it) => it.classList.toggle("is-hidden", f !== "all" && it.dataset.cat !== f));
    })
  );

  const lb = document.getElementById("lightbox");
  const img = document.getElementById("lbImg");
  const cap = document.getElementById("lbCap");
  let idx = 0, lastFocus = null;
  const visible = () => items.filter((it) => !it.classList.contains("is-hidden"));
  const show = (i) => {
    const list = visible();
    idx = (i + list.length) % list.length;
    const it = list[idx];
    img.src = it.dataset.full;
    img.alt = it.dataset.caption;
    cap.textContent = it.dataset.caption;
  };
  // While the viewer is open, everything behind it is made inert so the
  // keyboard and screen readers stay inside the dialog.
  const behind = () =>
    Array.from(document.body.children).filter((el) => el !== lb && el.tagName !== "SCRIPT");
  const setInert = (on) =>
    behind().forEach((el) => {
      if (on) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    });
  const open = (it) => {
    lastFocus = document.activeElement;
    lb.hidden = false;
    setInert(true);
    document.body.style.overflow = "hidden";
    show(visible().indexOf(it));
    lb.querySelector(".lb-close").focus();
  };
  const close = () => {
    lb.hidden = true;
    setInert(false);
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  };
  items.forEach((it) => it.addEventListener("click", () => open(it)));
  lb.querySelector(".lb-close").addEventListener("click", close);
  lb.querySelector(".lb-prev").addEventListener("click", () => show(idx - 1));
  lb.querySelector(".lb-next").addEventListener("click", () => show(idx + 1));
  lb.addEventListener("click", (e) => { if (e.target === lb) close(); });
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    // Fallback trap for browsers without inert: Tab cycles the viewer's buttons.
    if (e.key === "Tab") {
      const f = Array.from(lb.querySelectorAll("button"));
      const i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      return;
    }
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") show(idx - 1);
    if (e.key === "ArrowRight") show(idx + 1);
  });
  // swipe on touch screens
  let sx = null;
  lb.addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
    sx = null;
  });
})();

// ---------- Experience: reveal, progress rail, filters ----------
(() => {
  const xp = document.querySelector(".xp");
  if (!xp) return;
  const items = Array.from(xp.querySelectorAll(".xp-item"));
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
    { threshold: 0.15 }
  );
  items.forEach((it, i) => { it.style.transitionDelay = `${Math.min(i, 4) * 70}ms`; io.observe(it); });

  const fill = () => {
    const r = xp.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (window.innerHeight * 0.7 - r.top) / r.height));
    xp.style.setProperty("--fill", p.toFixed(3));
  };
  window.addEventListener("scroll", fill, { passive: true });
  window.addEventListener("resize", fill);
  fill();

  const chips = document.querySelectorAll(".xp-filters .chip");
  chips.forEach((chip) =>
    chip.addEventListener("click", () => {
      chips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      const f = chip.dataset.xp;
      items.forEach((it) => {
        it.classList.toggle("is-hidden", f !== "all" && it.dataset.cat !== f);
        it.classList.add("in");
      });
      fill();
    })
  );
})();

// =========================================================
// INTERACTION LAYER (Dec 2026): tap pill glide on filters,
// origin aware mobile menu, progress sweep on copy email.
// Velocity tilt is in the tilt block above.
// =========================================================
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Tap pill glide / toggle squad ----------
  // One pill slides to the active chip. The existing handlers still
  // toggle .active and filter items; this only draws the indicator.
  if (!reduceMotion) {
    document.querySelectorAll(".gallery-filters").forEach((group) => {
      const chips = Array.from(group.querySelectorAll(".chip"));
      if (!chips.length) return;
      const glide = document.createElement("span");
      glide.className = "chip-glide";
      glide.setAttribute("aria-hidden", "true");
      group.prepend(glide);
      group.classList.add("has-glide");

      const move = () => {
        const a = group.querySelector(".chip.active") || chips[0];
        glide.style.left = `${a.offsetLeft}px`;
        glide.style.top = `${a.offsetTop}px`;
        glide.style.width = `${a.offsetWidth}px`;
        glide.style.height = `${a.offsetHeight}px`;
        glide.classList.add("ready");
      };
      chips.forEach((c) => c.addEventListener("click", () => requestAnimationFrame(move)));
      move();
      window.addEventListener("resize", move);
      window.addEventListener("load", move);
      document.fonts?.ready.then(move);
    });
  }

  // ---------- Origin aware menu ----------
  const header = document.querySelector("header");
  const toggle = document.getElementById("navToggle");
  const nav = document.getElementById("primaryNav");
  if (header && toggle && nav && !reduceMotion) {
    header.classList.add("nav-anim");
    nav.querySelectorAll(".nav-link").forEach((l, i) => {
      l.style.transitionDelay = `${0.05 + i * 0.035}s`;
    });
    const setOrigin = () => {
      const t = toggle.getBoundingClientRect();
      const n = nav.getBoundingClientRect();
      nav.style.setProperty("--ox", `${t.left + t.width / 2 - n.left}px`);
    };
    // Capture phase so the origin is set before script.js opens the menu.
    toggle.addEventListener("click", setOrigin, true);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && header.classList.contains("nav-open")) {
        header.classList.remove("nav-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  // ---------- Button to progress (copy email) ----------
  // Sweeps on click, then confirms only when script.js reports success.
  const copyBtn = document.getElementById("copyEmailBtn");
  const status = document.getElementById("contactStatus");
  if (copyBtn && status) {
    const label = copyBtn.textContent.trim();
    copyBtn.textContent = "";
    copyBtn.insertAdjacentHTML(
      "beforeend",
      `<span class="copy-fill" aria-hidden="true"></span><span class="copy-tick" aria-hidden="true">&#10003;</span><span class="copy-label">${label}</span>`
    );
    const text = copyBtn.querySelector(".copy-label");
    let timer;

    copyBtn.addEventListener("click", () => {
      clearTimeout(timer);
      copyBtn.classList.remove("is-done");
      if (!reduceMotion) copyBtn.classList.add("is-working");
    });

    new MutationObserver(() => {
      const msg = status.textContent.toLowerCase();
      if (!copyBtn.classList.contains("is-working") && !reduceMotion) return;
      if (msg.includes("copied")) {
        timer = setTimeout(() => {
          copyBtn.classList.remove("is-working");
          copyBtn.classList.add("is-done");
          text.textContent = "Copied";
          timer = setTimeout(() => {
            copyBtn.classList.remove("is-done");
            text.textContent = label;
          }, 2600);
        }, reduceMotion ? 0 : 450);
      } else if (msg.includes("failed")) {
        copyBtn.classList.remove("is-working");
      }
    }).observe(status, { childList: true, characterData: true, subtree: true });
  }
})();

// =========================================================
// GALLERY FILTER ANIMATION (Dec 2026)
// When a filter changes, photos that stay slide to their new
// places and photos that arrive fade and scale in, rather than
// the grid jumping. Positions are read in the capture phase,
// before the existing filter handler hides or shows anything.
// =========================================================
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const group = document.querySelector("#gallery .gallery-filters");
  const items = Array.from(document.querySelectorAll("#gallery .gallery-item"));
  if (!group || !items.length || !Element.prototype.animate) return;

  group.addEventListener(
    "click",
    (e) => {
      if (!e.target.closest(".chip")) return;
      const before = new Map();
      items.forEach((it) => {
        if (!it.classList.contains("is-hidden")) before.set(it, it.getBoundingClientRect());
      });
      requestAnimationFrame(() => {
        items.forEach((it, i) => {
          if (it.classList.contains("is-hidden")) return;
          const was = before.get(it);
          const now = it.getBoundingClientRect();
          if (was) {
            const dx = was.left - now.left, dy = was.top - now.top;
            if (dx || dy) {
              it.animate(
                [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
                { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
              );
            }
          } else {
            it.animate(
              [{ opacity: 0, transform: "scale(0.92)" }, { opacity: 1, transform: "none" }],
              { duration: 420, delay: 40 * (i % 6), easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" }
            );
          }
        });
      });
    },
    true
  );
})();

// ---------- Footer (Dec 2026) ----------
// The email address stays out of the page source; the footer button
// reuses the contact section's protected mail link.
(() => {
  const year = document.getElementById("footerYear");
  if (year) year.textContent = new Date().getFullYear();
  const btn = document.getElementById("footerEmail");
  const trigger = document.getElementById("contactTrigger");
  if (btn && trigger) btn.addEventListener("click", () => trigger.click());
})();

// ---------- Filter state for assistive technology (Dec 2026) ----------
// The Experience and Gallery filters toggle .active visually; this keeps
// aria-pressed in step so screen readers announce which filter is on.
(() => {
  document.querySelectorAll(".gallery-filters").forEach((group) => {
    const chips = Array.from(group.querySelectorAll(".chip"));
    const sync = () =>
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c.classList.contains("active"))));
    chips.forEach((c) => c.addEventListener("click", () => requestAnimationFrame(sync)));
    sync();
  });
})();
