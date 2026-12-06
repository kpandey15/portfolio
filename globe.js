/*
 * Interactive 3D "service mesh" globe.
 * Pure canvas 2D, no libraries. Points on a sphere, glowing arcs between them,
 * data pulses travelling along the arcs, and tech labels that float on the front side.
 * Drag to spin, move the mouse to tilt, and it keeps spinning with inertia.
 */
(function () {
  const canvas = document.getElementById("globe");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const POINTS = 650;
  const ARCS = 16;
  const ARC_STEPS = 48;
  const CAMERA = 3.2;
  const LABELS = ["Kafka", "Redis", "Airflow", "Spring Boot", "GraphQL", "Neo4j", "Java", "Python", "Docker", "MCP"];

  let size = 0, dpr = 1, R = 0;
  let rotY = 0.6, rotX = -0.35;
  let velY = 0.0022, velX = 0;
  let targetTiltX = -0.35;
  let dragging = false, lastX = 0, lastY = 0;
  let visible = true, running = true;
  let colors = {};

  // --- geometry ---
  const pts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < POINTS; i++) {
    const y = 1 - (i / (POINTS - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const t = golden * i;
    pts.push([Math.cos(t) * r, y, Math.sin(t) * r]);
  }

  const labelAnchors = LABELS.map((text, i) => ({
    text,
    p: pts[Math.floor(((i + 0.5) / LABELS.length) * POINTS * 0.9 + POINTS * 0.05)],
  }));

  function slerp(a, b, t) {
    const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
    const om = Math.acos(dot);
    if (om < 1e-4) return a.slice();
    const s = Math.sin(om);
    const k1 = Math.sin((1 - t) * om) / s, k2 = Math.sin(t * om) / s;
    return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
  }

  function makeArc() {
    let a, b, d;
    do {
      a = pts[(Math.random() * POINTS) | 0];
      b = pts[(Math.random() * POINTS) | 0];
      d = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
    } while (d < 0.5 || d > 2.2);
    const lift = 0.12 + d * 0.12;
    const path = [];
    for (let i = 0; i <= ARC_STEPS; i++) {
      const t = i / ARC_STEPS;
      const p = slerp(a, b, t);
      const h = 1 + Math.sin(Math.PI * t) * lift;
      path.push([p[0] * h, p[1] * h, p[2] * h]);
    }
    return {
      path,
      t: Math.random(),
      speed: 0.004 + Math.random() * 0.006,
      hot: Math.random() < 0.35, // some arcs use the second accent colour
      flash: 0,
      life: 2 + ((Math.random() * 4) | 0),
    };
  }
  let arcs = Array.from({ length: ARCS }, makeArc);

  // --- theme ---
  function readTheme() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue(n).trim().replace(/\s+/g, "");
    colors = {
      accent: v("--accent-rgb"),
      accent2: v("--accent-2-rgb"),
      text: cs.getPropertyValue("--text-main").trim(),
      panel: v("--panel-rgb"),
      light: document.documentElement.getAttribute("data-theme") === "light",
    };
  }

  // --- projection ---
  function rotate(p) {
    const cy = Math.cos(rotY), sy = Math.sin(rotY);
    const cx = Math.cos(rotX), sx = Math.sin(rotX);
    const x = p[0] * cy + p[2] * sy;
    const z0 = -p[0] * sy + p[2] * cy;
    const y = p[1] * cx - z0 * sx;
    const z = p[1] * sx + z0 * cx;
    return [x, y, z];
  }
  function project(r) {
    const s = CAMERA / (CAMERA - r[2]);
    return [size / 2 + r[0] * R * s, size / 2 + r[1] * R * s, s];
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = Math.max(10, Math.min(rect.width, rect.height));
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = size * 0.36;
    if (reduceMotion || !running) draw();
  }

  // --- drawing ---
  function draw() {
    ctx.clearRect(0, 0, size, size);
    const c = size / 2;
    const A = colors.accent, A2 = colors.accent2;

    // atmosphere glow
    const halo = ctx.createRadialGradient(c, c, R * 0.85, c, c, R * 1.45);
    halo.addColorStop(0, `rgba(${A},${colors.light ? 0.10 : 0.16})`);
    halo.addColorStop(1, `rgba(${A},0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(c, c, R * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // sphere body (subtle, gives the front points something to sit on)
    const body = ctx.createRadialGradient(c - R * 0.35, c - R * 0.4, R * 0.1, c, c, R * 1.05);
    body.addColorStop(0, `rgba(${A},${colors.light ? 0.07 : 0.10})`);
    body.addColorStop(1, `rgba(${colors.panel},${colors.light ? 0.0 : 0.15})`);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(c, c, R * 1.05, 0, Math.PI * 2);
    ctx.fill();

    // points, batched into a few alpha buckets (much cheaper than one fill per point)
    const BUCKETS = 6;
    const paths = Array.from({ length: BUCKETS }, () => new Path2D());
    for (let i = 0; i < POINTS; i++) {
      const r = rotate(pts[i]);
      const [x, y, s] = project(r);
      const b = r[2] > 0 ? Math.min(BUCKETS - 1, 2 + Math.floor(r[2] * (BUCKETS - 2))) : (r[2] > -0.5 ? 1 : 0);
      const d = (r[2] > 0 ? 1.6 : 1.0) * s;
      paths[b].rect(x - d / 2, y - d / 2, d, d);
    }
    const bucketAlpha = [0.06, 0.13, 0.3, 0.45, 0.65, 0.9];
    for (let b = 0; b < BUCKETS; b++) {
      ctx.fillStyle = `rgba(${A},${bucketAlpha[b]})`;
      ctx.fill(paths[b]);
    }

    // arcs + pulses
    ctx.lineCap = "round";
    for (const arc of arcs) {
      const col = arc.hot ? A2 : A;
      const proj = arc.path.map((p) => {
        const r = rotate(p);
        const [x, y] = project(r);
        return [x, y, r[2]];
      });

      // faint full arc: one path for the front part, one for the back
      const front = new Path2D(), back = new Path2D();
      for (let i = 1; i < proj.length; i++) {
        const z = (proj[i][2] + proj[i - 1][2]) / 2;
        const path = z > 0 ? front : back;
        path.moveTo(proj[i - 1][0], proj[i - 1][1]);
        path.lineTo(proj[i][0], proj[i][1]);
      }
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(${col},0.05)`;
      ctx.stroke(back);
      ctx.strokeStyle = `rgba(${col},0.24)`;
      ctx.stroke(front);

      // pulse with a bright tail
      const head = arc.t * ARC_STEPS;
      const tail = 10;
      for (let k = 0; k < tail; k++) {
        const i = Math.floor(head) - k;
        if (i < 1 || i >= proj.length) continue;
        const z = proj[i][2];
        const depth = z > 0 ? 1 : 0.3;
        ctx.strokeStyle = `rgba(${col},${(1 - k / tail) * 0.95 * depth})`;
        ctx.lineWidth = 2.2 - (k / tail) * 1.4;
        ctx.beginPath();
        ctx.moveTo(proj[i - 1][0], proj[i - 1][1]);
        ctx.lineTo(proj[i][0], proj[i][1]);
        ctx.stroke();
      }
      const hi = Math.min(proj.length - 1, Math.max(0, Math.floor(head)));
      const hp = proj[hi];
      if (hp[2] > -0.2 && arc.t < 1) {
        const g = ctx.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 9);
        g.addColorStop(0, `rgba(${col},0.95)`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(hp[0], hp[1], 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // landing ripple
      if (arc.flash > 0) {
        const end = proj[proj.length - 1];
        if (end[2] > 0) {
          const rr = (1 - arc.flash) * 18 + 2;
          ctx.strokeStyle = `rgba(${col},${arc.flash * 0.9})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(end[0], end[1], rr, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // floating tech labels on the front hemisphere
    ctx.font = "500 11px 'Fira Code', monospace";
    ctx.textBaseline = "middle";
    for (const l of labelAnchors) {
      const r = rotate(l.p);
      if (r[2] < 0.25) continue;
      const [x, y] = project(r);
      const a = Math.min(1, (r[2] - 0.25) / 0.4);
      const w = ctx.measureText(l.text).width + 14;
      const lx = x + 8, ly = y - 14;
      ctx.fillStyle = `rgba(${colors.panel},${0.85 * a})`;
      ctx.strokeStyle = `rgba(${A},${0.55 * a})`;
      ctx.lineWidth = 1;
      roundRect(lx, ly - 9, w, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = `rgba(${A},${a})`;
      ctx.fillText(l.text, lx + 7, ly + 0.5);
      ctx.fillStyle = `rgba(${A},${a})`;
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // --- animation ---
  function tick() {
    if (!running) return;
    if (visible) {
      if (!dragging) {
        velY += (0.0022 - velY) * 0.02; // ease back to idle spin
        rotX += (targetTiltX - rotX) * 0.05;
      }
      rotY += velY;
      rotX += velX;
      velX *= 0.9;
      rotX = Math.max(-1.1, Math.min(1.1, rotX));

      for (let i = 0; i < arcs.length; i++) {
        const arc = arcs[i];
        arc.t += arc.speed;
        if (arc.flash > 0) arc.flash = Math.max(0, arc.flash - 0.03);
        if (arc.t >= 1) {
          arc.t = 0;
          arc.flash = 1;
          arc.life--;
          if (arc.life <= 0) arcs[i] = Object.assign(makeArc(), { t: 0 });
        }
      }
      draw();
    }
    requestAnimationFrame(tick);
  }

  // --- interaction ---
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add("grabbing");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    velY = dx * 0.006;
    velX = dy * 0.004;
  });
  const endDrag = () => {
    dragging = false;
    targetTiltX = rotX;
    canvas.classList.remove("grabbing");
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // gentle tilt toward the mouse anywhere in the hero
  const hero = canvas.closest("section") || document.body;
  hero.addEventListener("mousemove", (e) => {
    if (dragging) return;
    const ny = e.clientY / window.innerHeight - 0.5;
    targetTiltX = -0.35 + ny * 0.5;
  });

  // a scroll nudge spins it a little
  let lastScroll = window.scrollY;
  window.addEventListener("scroll", () => {
    const d = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    if (!dragging) velY += d * 0.00015;
  }, { passive: true });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
    }).observe(canvas);
  }
  document.addEventListener("visibilitychange", () => {
    const was = running;
    running = !document.hidden && !reduceMotion;
    if (running && !was) requestAnimationFrame(tick);
  });
  document.addEventListener("themechange", () => {
    readTheme();
    if (reduceMotion) draw();
  });

  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener("resize", resize);

  readTheme();
  resize();
  if (reduceMotion) {
    running = false;
    draw();
  } else {
    requestAnimationFrame(tick);
  }
})();
