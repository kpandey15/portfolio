document.addEventListener("DOMContentLoaded", () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- 0. Theme toggle ---
  const root = document.documentElement;
  const themeBtn = document.getElementById("theme-toggle");
  const leetcodeCard = document.getElementById("leetcode-card");

  function applyTheme(theme, save) {
    root.setAttribute("data-theme", theme);
    if (save) {
      try { localStorage.setItem("theme", theme); } catch (e) {}
    }
    const next = theme === "dark" ? "light" : "dark";
    themeBtn.querySelector("i").className = theme === "dark" ? "fas fa-sun" : "fas fa-moon";
    themeBtn.setAttribute("aria-label", `Switch to ${next} theme`);
    if (leetcodeCard) {
      leetcodeCard.src = leetcodeCard.src.replace(/theme=(dark|light)/, `theme=${theme}`);
    }
    document.dispatchEvent(new CustomEvent("themechange"));
  }

  applyTheme(root.getAttribute("data-theme") || "dark", false);
  themeBtn.addEventListener("click", () => {
    applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark", true);
  });
  // Follow the device setting live, unless the visitor picked a theme
  const lightQuery = window.matchMedia("(prefers-color-scheme: light)");
  lightQuery.addEventListener?.("change", (e) => {
    let saved = null;
    try { saved = localStorage.getItem("theme"); } catch (err) {}
    if (!saved) applyTheme(e.matches ? "light" : "dark", false);
  });

  // --- 1. Typing Animation ---
  const textArray = ["Backend Developer.", "Software Engineer.", "Problem Solver."];
  const typingElement = document.getElementById("typing-text");
  let textIndex = 0;
  let charIndex = 0;

  function type() {
    if (charIndex < textArray[textIndex].length) {
      typingElement.textContent += textArray[textIndex].charAt(charIndex);
      charIndex++;
      setTimeout(type, 100);
    } else {
      setTimeout(erase, 2000);
    }
  }

  function erase() {
    if (charIndex > 0) {
      typingElement.textContent = textArray[textIndex].substring(0, charIndex - 1);
      charIndex--;
      setTimeout(erase, 50);
    } else {
      textIndex = (textIndex + 1) % textArray.length;
      setTimeout(type, 500);
    }
  }

  if (typingElement) {
    if (reduceMotion) {
      typingElement.textContent = textArray[0];
    } else {
      type();
    }
  }

  // --- 2. Mobile Navigation ---
  const navToggle = document.querySelector(".nav-toggle");
  const navLinks = document.getElementById("nav-links");

  function setMenu(open) {
    navLinks.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    navToggle.querySelector("i").className = open ? "fas fa-xmark" : "fas fa-bars";
  }

  navToggle.addEventListener("click", () => {
    setMenu(!navLinks.classList.contains("open"));
  });
  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setMenu(false));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setMenu(false);
  });

  // --- 3. Active nav link + scroll reveal ---
  const sections = document.querySelectorAll("main section[id]");
  const sectionLinks = navLinks.querySelectorAll('a[href^="#"]');

  if ("IntersectionObserver" in window) {
    const activeObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        sectionLinks.forEach((link) => {
          link.classList.toggle("active", link.getAttribute("href") === `#${entry.target.id}`);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach((s) => activeObserver.observe(s));

    const revealObserver = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));
  } else {
    document.querySelectorAll(".reveal").forEach((el) => el.classList.add("visible"));
  }

  // --- 4. Footer year ---
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // --- 5. "Data pipeline" background ---
  // Packets of light travel along a circuit-style grid, turning at junctions,
  // leaving fading trails and lighting up the nodes they pass.
  (function pipelineBackground() {
    const canvas = document.getElementById("bg-canvas");
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext("2d");

    const GAP = 44;                 // grid spacing (px)
    const TRAIL = 70;               // trail length (frames)
    let COLORS = [];
    let ACCENT = "";
    let DOT_ALPHA = 0.07;
    function readTheme() {
      const cs = getComputedStyle(document.documentElement);
      const v = (name) => cs.getPropertyValue(name).trim().replace(/\s+/g, "");
      ACCENT = v("--accent-rgb");
      COLORS = [ACCENT, ACCENT, v("--accent-2-rgb"), v("--muted-rgb")];
      DOT_ALPHA = parseFloat(v("--dot-alpha")) || 0.07;
      packets.forEach((p) => { p.color = COLORS[Math.floor(Math.random() * COLORS.length)]; });
    }
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    let w = 0, h = 0, cols = 0, rows = 0, dpr = 1;
    let packets = [];
    let glow = new Map();           // "col,row" -> brightness 0..1
    const mouse = { x: -9999, y: -9999, lastSpawn: 0 };
    let running = true;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / GAP) + 1;
      rows = Math.ceil(h / GAP) + 1;
      if (reduceMotion) drawStatic();
    }

    function maxPackets() {
      return Math.max(12, Math.min(40, Math.round((w * h) / 32000)));
    }

    function spawn(col, row) {
      if (col === undefined) {
        col = Math.floor(Math.random() * cols);
        row = Math.floor(Math.random() * rows);
      }
      const [dx, dy] = DIRS[Math.floor(Math.random() * 4)];
      packets.push({
        x: col * GAP, y: row * GAP, dx, dy,
        speed: 1.2 + Math.random() * 1.4,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        life: 400 + Math.random() * 500,
        trail: [],
      });
    }

    function drawGrid() {
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const x = c * GAP, y = r * GAP;
          const key = c + "," + r;
          let a = DOT_ALPHA + (glow.get(key) || 0) * 0.8;
          const md = Math.hypot(mouse.x - x, mouse.y - y);
          if (md < 140) a += (1 - md / 140) * 0.35;
          ctx.fillStyle = `rgba(${ACCENT},${Math.min(a, 1)})`;
          ctx.fillRect(x - 1, y - 1, 2, 2);
        }
      }
    }

    function drawStatic() {
      ctx.clearRect(0, 0, w, h);
      drawGrid();
    }

    function step() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);

      // fade node glows
      glow.forEach((v, k) => {
        const nv = v - 0.012;
        if (nv <= 0) glow.delete(k); else glow.set(k, nv);
      });

      drawGrid();

      for (let i = packets.length - 1; i >= 0; i--) {
        const p = packets[i];
        const prevX = p.x, prevY = p.y;
        p.x += p.dx * p.speed;
        p.y += p.dy * p.speed;
        p.life--;

        // crossed a junction? snap, light it up, maybe turn
        const cx = Math.round(p.x / GAP), cy = Math.round(p.y / GAP);
        const jx = cx * GAP, jy = cy * GAP;
        const crossed = (p.dx && (prevX - jx) * (p.x - jx) <= 0 && prevX !== jx) ||
                        (p.dy && (prevY - jy) * (p.y - jy) <= 0 && prevY !== jy);
        if (crossed) {
          p.x = jx; p.y = jy;
          glow.set(cx + "," + cy, 1);
          if (Math.random() < 0.3) {
            const turns = p.dx ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
            [p.dx, p.dy] = turns[Math.floor(Math.random() * 2)];
          }
        }

        p.trail.push(p.x, p.y);
        if (p.trail.length > TRAIL * 2) p.trail.splice(0, 2);

        // trail: fading segments
        const t = p.trail;
        const n = t.length / 2;
        ctx.lineWidth = 1.5;
        ctx.lineCap = "round";
        for (let j = 1; j < n; j++) {
          const fade = j / n;
          const lifeFade = Math.min(1, p.life / 60);
          ctx.strokeStyle = `rgba(${p.color},${fade * 0.55 * lifeFade})`;
          ctx.beginPath();
          ctx.moveTo(t[(j - 1) * 2], t[(j - 1) * 2 + 1]);
          ctx.lineTo(t[j * 2], t[j * 2 + 1]);
          ctx.stroke();
        }

        // glowing head
        const lifeFade = Math.min(1, p.life / 60);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10);
        g.addColorStop(0, `rgba(${p.color},${0.9 * lifeFade})`);
        g.addColorStop(1, `rgba(${p.color},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
        ctx.fill();

        const out = p.x < -GAP || p.y < -GAP || p.x > w + GAP || p.y > h + GAP;
        if (p.life <= 0 || out) packets.splice(i, 1);
      }

      while (packets.length < maxPackets()) spawn();
      requestAnimationFrame(step);
    }

    readTheme();
    document.addEventListener("themechange", () => {
      readTheme();
      if (reduceMotion) drawStatic();
    });
    window.addEventListener("resize", resize);

    if (reduceMotion) {
      resize();
      return;
    }

    window.addEventListener("mousemove", (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      const now = performance.now();
      if (now - mouse.lastSpawn > 350 && packets.length < maxPackets() + 10) {
        mouse.lastSpawn = now;
        spawn(Math.round(e.clientX / GAP), Math.round(e.clientY / GAP));
      }
    });
    window.addEventListener("mouseleave", () => { mouse.x = mouse.y = -9999; });

    document.addEventListener("visibilitychange", () => {
      const wasRunning = running;
      running = !document.hidden;
      if (running && !wasRunning) requestAnimationFrame(step);
    });

    resize();
    for (let i = 0; i < maxPackets(); i++) spawn();
    // pre-run so trails already exist on first paint
    for (let k = 0; k < 40; k++) packets.forEach((p) => {
      p.x += p.dx * p.speed; p.y += p.dy * p.speed; p.trail.push(p.x, p.y);
    });
    requestAnimationFrame(step);
  })();

  // --- 6. GitHub Calendar ---
  if (typeof GitHubCalendar === "function") {
    GitHubCalendar(".calendar", "kpandey15", { responsive: true, tooltips: true });
  } else {
    document.querySelector(".calendar").textContent = "GitHub activity couldn't load right now.";
  }
});
