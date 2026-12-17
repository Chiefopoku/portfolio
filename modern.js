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

  // ---------- Microbe hero ----------
  // A live field that acts out adhesion. Rod-shaped bacteria swim by
  // run-and-tumble with beating flagella; yeast cells, some budding, drift.
  // The cursor is a surface: cells nearby are drawn in, attach reversibly,
  // then irreversibly, stop swimming and fluoresce green like a GFP
  // reporter. Attached cells knit together with a faint matrix, divide now
  // and then, and later disperse. Click or tap to lay down a conditioning
  // film that draws cells in for a few seconds.
  const canvas = document.getElementById("microbeCanvas");
  const hero = document.getElementById("hero");
  if (!canvas || !hero) return;
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, dpr = 1, cells = [], films = [], running = true, last = 0;
  const pointer = { x: -9999, y: -9999, active: false };
  const SWIM = [[181, 201, 184], [134, 173, 154], [214, 163, 124]];
  const YEAST = [[217, 176, 140], [217, 228, 218]];
  const GFP = [74, 222, 128];
  const WHITE = [255, 255, 255];
  const MAX = 80;

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
  const ease = (k) => k * k * (3 - 2 * k);
  const size = (c) => (c.kind === "rod" ? c.len / 2 + c.r : c.rx);

  const makeCell = (x, y, kind, z) => {
    kind = kind || (Math.random() < 0.72 ? "rod" : "yeast");
    z = z || pick([0.55, 0.75, 1, 1, 1]);
    const rod = kind === "rod";
    return {
      kind, z,
      x: x ?? rand(0, W), y: y ?? rand(0, H),
      vx: 0, vy: 0, a: rand(0, Math.PI * 2),
      len: rod ? rand(16, 26) * z : 0,
      r: rod ? rand(4.2, 5.6) * z : 0,
      rx: rod ? 0 : rand(8, 11.5) * z,
      ry: rod ? 0 : rand(6.5, 8.5) * z,
      bud: !rod && Math.random() < 0.45 ? rand(0.35, 0.6) : 0,
      col: rod ? pick(SWIM) : pick(YEAST),
      speed: rod ? rand(0.55, 1.1) * z : 0,
      run: rand(40, 160), tumble: 0,
      phase: rand(0, Math.PI * 2),
      stuck: 0, age: 0,
      alpha: 0.3 + 0.55 * z,
    };
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = hero.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // sparse enough that the text stays readable: ~20 cells on a phone,
    // ~40 on a laptop
    const target = Math.round(Math.max(14, Math.min(40, (W * H) / 30000)));
    while (cells.length < target) cells.push(makeCell());
    if (cells.length > target * 1.6) cells.length = target;
  };

  // ---- behaviour ----
  const update = (c, f) => {
    let contact = 0;
    const attract = (sx, sy, range, strength) => {
      const dx = sx - c.x, dy = sy - c.y, d = Math.hypot(dx, dy) || 1;
      if (d > range) return;
      // drawn in from afar, but held off the exact point so cells spread out
      const k = d > 22 ? (1 - d / range) * strength : -0.04;
      c.vx += (dx / d) * k * f;
      c.vy += (dy / d) * k * f;
      if (d < range * 0.34) contact = Math.max(contact, 1 - d / (range * 0.34));
    };
    if (c.z >= 0.72) {
      if (pointer.active) attract(pointer.x, pointer.y, 170, 0.05);
      for (const fl of films) attract(fl.x, fl.y, 150, 0.06 * fl.life);
    }

    // reversible attachment builds with contact; once near-irreversible
    // the cell lingers for several seconds, then lets go and disperses
    if (contact > 0) c.stuck = Math.min(1, c.stuck + 0.012 * f * (0.5 + contact));
    else c.stuck = Math.max(0, c.stuck - (c.stuck > 0.85 ? 0.00028 : 0.01) * f);
    const hold = c.stuck;

    if (c.kind === "rod" && hold < 0.5) {
      if (c.tumble > 0) {
        c.tumble -= f;
        c.a += rand(-0.35, 0.35) * f;
      } else if ((c.run -= f) <= 0) {
        c.tumble = rand(8, 18);
        c.run = rand(60, 200);
      }
      const thrust = (c.tumble > 0 ? 0.15 : 1) * (1 - hold * 2) * c.speed * 0.06 * f;
      c.vx += Math.cos(c.a) * thrust;
      c.vy += Math.sin(c.a) * thrust;
    }
    const jig = (c.kind === "rod" ? 0.03 : 0.02) * (1 - hold) * f;
    c.vx += rand(-jig, jig);
    c.vy += rand(-jig, jig);
    const damp = Math.pow(0.94 - hold * 0.25, f);
    c.vx *= damp; c.vy *= damp;

    // swimmers turn toward the way they are moving
    if (c.kind === "rod" && hold < 0.5 && c.tumble <= 0 && Math.hypot(c.vx, c.vy) > 0.15) {
      let d = Math.atan2(c.vy, c.vx) - c.a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      c.a += d * 0.08 * f;
    }
    c.x += c.vx * f;
    c.y += c.vy * f;
    c.phase += 0.28 * (1 - hold) * f;

    const m = 40;
    if (c.x < -m) c.x = W + m; else if (c.x > W + m) c.x = -m;
    if (c.y < -m) c.y = H + m; else if (c.y > H + m) c.y = -m;

    // firmly attached rods occasionally divide, growing the microcolony
    if (c.stuck > 0.97) {
      c.age += f;
      if (c.kind === "rod" && c.age > 240 && cells.length < MAX && Math.random() < 0.004 * f) {
        c.age = 0;
        const d = makeCell(c.x + Math.cos(c.a) * c.len, c.y + Math.sin(c.a) * c.len, "rod", c.z);
        Object.assign(d, { a: c.a + rand(-0.3, 0.3), col: c.col, len: c.len, r: c.r, stuck: 0.9 });
        cells.push(d);
      }
    } else c.age = 0;
  };

  // attached cells keep a little space between them
  const separate = (stuckCells) => {
    for (let i = 0; i < stuckCells.length; i++) {
      for (let j = i + 1; j < stuckCells.length; j++) {
        const a = stuckCells[i], b = stuckCells[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const min = (size(a) + size(b)) * 0.62;
        if (d < min) {
          const push = (min - d) * 0.08;
          a.x -= (dx / d) * push; a.y -= (dy / d) * push;
          b.x += (dx / d) * push; b.y += (dy / d) * push;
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

  const drawCell = (c) => {
    const g = ease(Math.max(0, (c.stuck - 0.35) / 0.65));
    const col = mix(c.col, GFP, g);
    const alpha = Math.min(1, c.alpha + g * 0.25);
    const rim = mix(col, WHITE, 0.4);

    if (g > 0.02) {
      const R = size(c) * 2.6;
      const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, R);
      glow.addColorStop(0, rgba(GFP, 0.32 * g));
      glow.addColorStop(1, rgba(GFP, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.a);
    ctx.lineWidth = Math.max(0.7, 1.1 * c.z);

    if (c.kind === "rod") {
      const l = c.len / 2, r = c.r;
      const beat = 1 - c.stuck;
      if (beat > 0.05) {
        ctx.strokeStyle = rgba(col, 0.38 * alpha * beat);
        ctx.lineWidth = Math.max(0.6, 0.9 * c.z);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          const x0 = -l - r * 0.7, y0 = side * r * 0.3;
          ctx.moveTo(x0, y0);
          for (let s = 1; s <= 10; s++) {
            const amp = 2.3 * c.z * (0.35 + s / 10);
            ctx.lineTo(x0 - s * 2.5 * c.z, y0 + Math.sin(c.phase - s * 0.85 + side) * amp);
          }
          ctx.stroke();
        }
      }
      capsule(l, r);
      ctx.fillStyle = rgba(col, alpha * 0.5);
      ctx.fill();
      ctx.strokeStyle = rgba(rim, alpha * 0.9);
      ctx.lineWidth = Math.max(0.7, 1.1 * c.z);
      ctx.stroke();
      ctx.fillStyle = rgba(mix(col, WHITE, 0.55), alpha * 0.4);
      ctx.beginPath();
      ctx.ellipse(0, 0, l * 0.75, r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const { rx, ry } = c;
      if (c.bud) {
        const bx = rx * 0.95, br = rx * c.bud;
        ctx.beginPath();
        ctx.ellipse(bx + br * 0.6, 0, br, br * 0.85, 0, 0, Math.PI * 2);
        ctx.fillStyle = rgba(col, alpha * 0.45);
        ctx.fill();
        ctx.strokeStyle = rgba(rim, alpha * 0.8);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col, alpha * 0.45);
      ctx.fill();
      ctx.strokeStyle = rgba(rim, alpha * 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-rx * 0.25, -ry * 0.15, ry * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = rgba(mix(col, WHITE, 0.6), alpha * 0.3);
      ctx.fill();
    }
    ctx.restore();
  };

  // extracellular matrix: soft strands binding neighbouring attached cells
  const drawMatrix = (stuckCells) => {
    ctx.lineCap = "round";
    for (let i = 0; i < stuckCells.length; i++) {
      for (let j = i + 1; j < stuckCells.length; j++) {
        const a = stuckCells[i], b = stuckCells[j];
        const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        const reach = 52 * Math.max(a.z, b.z);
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
      const R = 70 * ease(fl.grow);
      const fill = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, R);
      fill.addColorStop(0, rgba([167, 196, 181], 0.12 * fl.life));
      fill.addColorStop(1, rgba([167, 196, 181], 0));
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba([167, 196, 181], 0.35 * fl.life * (1 - fl.grow * 0.5));
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };

  const drawSurface = () => {
    if (!pointer.active) return;
    const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 60);
    g.addColorStop(0, "rgba(255,255,255,0.07)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 60, 0, Math.PI * 2);
    ctx.fill();
  };

  const render = (f = 0) => {
    ctx.clearRect(0, 0, W, H);
    cells.sort((a, b) => a.z - b.z);
    drawFilms(f);
    drawSurface();
    drawMatrix(cells.filter((c) => c.stuck > 0.3));
    for (const c of cells) drawCell(c);
  };

  const step = (now) => {
    const f = last ? Math.min(3, (now - last) / 16.67) : 1;
    last = now;
    for (const c of cells) update(c, f);
    separate(cells.filter((c) => c.stuck > 0.3));
    render(f);
    if (running) requestAnimationFrame(step);
  };

  const local = (e) => {
    const r = hero.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  hero.addEventListener("pointermove", (e) => {
    Object.assign(pointer, local(e), { active: true });
  });
  hero.addEventListener("pointerleave", () => (pointer.active = false));
  hero.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse") pointer.active = false;
  });
  hero.addEventListener("click", (e) => {
    if (e.target.closest("a, button")) return;
    const p = local(e);
    films.push({ x: p.x, y: p.y, life: 1, grow: 0 });
    if (films.length > 4) films.shift();
    // a few swimmers arrive with the film
    for (let i = 0; i < 4 && cells.length < MAX; i++) {
      const ang = rand(0, Math.PI * 2);
      const c = makeCell(p.x + Math.cos(ang) * 140, p.y + Math.sin(ang) * 140, "rod", 1);
      c.a = ang + Math.PI;
      cells.push(c);
    }
  });

  const hint = document.getElementById("heroHint");
  if (hint) {
    const touch = window.matchMedia("(hover: none), (pointer: coarse)").matches;
    if (touch) {
      hint.querySelector(".hint-text").textContent =
        "Tap the field to condition the surface: cells swim in, stick and glow.";
    }
    let explored = 0, lastMove = 0, done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setTimeout(() => hint.classList.add("is-done"), 1800);
    };
    hero.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const now = performance.now();
      if (lastMove && now - lastMove < 100) explored += now - lastMove;
      lastMove = now;
      if (explored > 3000) finish();
    });
    hero.addEventListener("click", (e) => {
      if (!e.target.closest("a, button")) finish();
    });
  }

  window.addEventListener("resize", () => {
    resize();
    if (!running) render();
  });
  resize();

  if (reduceMotion) {
    if (hint) hint.hidden = true;
    // a still frame: two settled microcolonies among free cells
    running = false;
    [[0.22, 0.3], [0.8, 0.68]].forEach(([fx, fy]) => {
      for (let i = 0; i < 7; i++) {
        const c = cells[(Math.random() * cells.length) | 0];
        Object.assign(c, { x: W * fx + rand(-34, 34), y: H * fy + rand(-26, 26), z: 1, stuck: 1 });
      }
    });
    separate(cells.filter((c) => c.stuck > 0.3));
    render();
    return;
  }
  // pause when the hero is off screen
  new IntersectionObserver(([en]) => {
    const was = running;
    running = en.isIntersecting;
    if (running && !was) {
      last = 0;
      requestAnimationFrame(step);
    }
  }).observe(hero);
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
