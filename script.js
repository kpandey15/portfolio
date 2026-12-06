document.addEventListener("DOMContentLoaded", () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const RESUME_URL = "https://drive.google.com/file/d/1vB4bHTF0yao6W4Pb7IQMsoJ3BMEOUZHr/view?usp=sharing";

  // --- Toast ---
  const toastEl = document.getElementById("toast");
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1800);
  }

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

  function toggleTheme() {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next, true);
    toast(next === "dark" ? "🌙 Dark mode" : "☀️ Light mode");
  }

  applyTheme(root.getAttribute("data-theme") || "dark", false);
  themeBtn.addEventListener("click", toggleTheme);
  const lightQuery = window.matchMedia("(prefers-color-scheme: light)");
  lightQuery.addEventListener?.("change", (e) => {
    let saved = null;
    try { saved = localStorage.getItem("theme"); } catch (err) {}
    if (!saved) applyTheme(e.matches ? "light" : "dark", false);
  });

  // --- 1. Typing animation ---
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
    if (reduceMotion) typingElement.textContent = textArray[0];
    else type();
  }

  // --- 2. Mobile navigation ---
  const navToggle = document.querySelector(".nav-toggle");
  const navLinks = document.getElementById("nav-links");

  function setMenu(open) {
    navLinks.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    navToggle.querySelector("i").className = open ? "fas fa-xmark" : "fas fa-bars";
  }

  navToggle.addEventListener("click", () => setMenu(!navLinks.classList.contains("open")));
  navLinks.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setMenu(false)));

  // --- 3. Active nav link, reveal, scramble titles, counters ---
  const sections = document.querySelectorAll("main section[id]");
  const sectionLinks = navLinks.querySelectorAll('a[href^="#"]');

  // stagger tiles and cards that sit in the same group
  document.querySelectorAll(".bento, .projects-grid, .timeline").forEach((group) => {
    group.querySelectorAll(".reveal").forEach((el, i) => el.style.setProperty("--delay", `${Math.min(i, 8) * 70}ms`));
  });

  const GLYPHS = "!<>-_\\/[]{}—=+*^?#01";
  function scramble(el) {
    const finalText = el.dataset.text || el.textContent;
    el.dataset.text = finalText;
    if (reduceMotion) return;
    const len = finalText.length;
    let frame = 0;
    const total = 28;
    (function step() {
      let out = "";
      for (let i = 0; i < len; i++) {
        const revealAt = (i / len) * total * 0.8;
        if (finalText[i] === " " || frame >= revealAt + 6) out += finalText[i];
        else if (frame >= revealAt) out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
        else out += finalText[i] === " " ? " " : " ";
      }
      el.textContent = out;
      frame++;
      if (frame <= total + 8) requestAnimationFrame(step);
      else el.textContent = finalText;
    })();
  }

  function countUp(el) {
    const target = parseFloat(el.dataset.count);
    const prefix = el.dataset.prefix || "";
    const suffix = el.dataset.suffix || "";
    if (reduceMotion || isNaN(target)) return;
    const start = performance.now();
    const dur = 1400;
    (function step(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${prefix}${Math.round(target * eased)}${suffix}`;
      if (t < 1) requestAnimationFrame(step);
    })(start);
  }

  // years of experience since Nov 2023
  const yearsEl = document.getElementById("years-exp");
  if (yearsEl) {
    const years = Math.max(1, Math.floor((Date.now() - new Date(2023, 10, 1)) / (365.25 * 24 * 3600 * 1000)));
    yearsEl.dataset.count = years;
    yearsEl.textContent = `${years}+ yrs`;
  }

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
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add("visible");
        if (el.hasAttribute("data-scramble")) scramble(el);
        el.querySelectorAll("[data-scramble]").forEach(scramble);
        el.querySelectorAll("[data-count]").forEach(countUp);
        obs.unobserve(el);
      });
    }, { threshold: 0.15 });
    document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));
  } else {
    document.querySelectorAll(".reveal").forEach((el) => el.classList.add("visible"));
  }

  // --- 4. Scroll progress + timeline fill ---
  const progressBar = document.querySelector(".scroll-progress span");
  const timeline = document.querySelector(".timeline");
  const timelineFill = document.querySelector(".timeline-line span");
  let ticking = false;
  function onScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progressBar.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    if (timeline && timelineFill) {
      const r = timeline.getBoundingClientRect();
      const start = window.innerHeight * 0.75;
      const p = Math.min(1, Math.max(0, (start - r.top) / r.height));
      timelineFill.style.transform = `scaleY(${p})`;
    }
    ticking = false;
  }
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  // --- 5. Cursor spotlight, card tilt, magnetic buttons ---
  if (finePointer && !reduceMotion) {
    document.querySelectorAll(".spot").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
      });
    });

    document.querySelectorAll(".tilt").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg) translateY(-4px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });

    document.querySelectorAll(".magnetic").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${x * 0.25}px, ${y * 0.35}px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  // --- 6. Bengaluru clock ---
  const clockEl = document.getElementById("clock");
  const dayIcon = document.getElementById("day-icon");
  function tickClock() {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    }).formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t)?.value || "00";
    const h = parseInt(get("hour"), 10);
    clockEl.innerHTML = `${get("hour")}:${get("minute")}<span class="sec">:${get("second")}</span>`;
    const day = h >= 6 && h < 18;
    dayIcon.innerHTML = day ? '· <i class="fas fa-sun"></i>' : '· <i class="fas fa-moon"></i>';
  }
  if (clockEl) {
    tickClock();
    setInterval(tickClock, 1000);
  }

  // --- 7. Footer year ---
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // --- 8. Command palette (⌘K / Ctrl+K) ---
  const cmdk = document.getElementById("cmdk");
  const cmdkInput = document.getElementById("cmdk-input");
  const cmdkList = document.getElementById("cmdk-list");
  const openUrl = (u) => window.open(u, "_blank", "noopener");
  const goTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });

  const COMMANDS = [
    { group: "Navigate", label: "Home", icon: "fas fa-house", run: () => goTo("home") },
    { group: "Navigate", label: "About me", icon: "fas fa-user", run: () => goTo("about") },
    { group: "Navigate", label: "Experience", icon: "fas fa-briefcase", run: () => goTo("experience") },
    { group: "Navigate", label: "Projects", icon: "fas fa-folder-open", run: () => goTo("projects") },
    { group: "Navigate", label: "Contact", icon: "fas fa-paper-plane", run: () => goTo("contact") },
    { group: "Links", label: "Open resume", icon: "fas fa-file-lines", hint: "Drive", run: () => openUrl(RESUME_URL) },
    { group: "Links", label: "GitHub", icon: "fab fa-github", hint: "kpandey15", run: () => openUrl("https://github.com/kpandey15") },
    { group: "Links", label: "LinkedIn", icon: "fab fa-linkedin", run: () => openUrl("https://www.linkedin.com/in/kohina-pandey15/") },
    { group: "Links", label: "LeetCode", icon: "fas fa-code", run: () => openUrl("https://leetcode.com/u/pandeykohina/") },
    { group: "Links", label: "Instagram", icon: "fab fa-instagram", run: () => openUrl("https://www.instagram.com/kohina.pandey") },
    { group: "Projects", label: "DronaOS", icon: "fas fa-cube", hint: "GitHub", run: () => openUrl("https://github.com/kpandey15/DronaOS") },
    { group: "Projects", label: "Chat Application", icon: "fas fa-comments", hint: "GitHub", run: () => openUrl("https://github.com/kpandey15/ChatApplication") },
    { group: "Projects", label: "Taskly", icon: "fas fa-list-check", hint: "GitHub", run: () => openUrl("https://github.com/kpandey15/Taskly") },
    { group: "Projects", label: "Football Analysis", icon: "fas fa-futbol", hint: "GitHub", run: () => openUrl("https://github.com/kpandey15/Football-Analysis") },
    { group: "Actions", label: "Toggle light / dark theme", icon: "fas fa-circle-half-stroke", run: toggleTheme },
    { group: "Actions", label: "Copy site link", icon: "fas fa-link", run: () => {
      navigator.clipboard?.writeText(location.href.split("#")[0]).then(() => toast("🔗 Link copied"), () => toast("Couldn't copy the link"));
    } },
  ];

  let filtered = COMMANDS;
  let selected = 0;
  let lastFocus = null;

  function renderCmdk() {
    const q = cmdkInput.value.trim().toLowerCase();
    filtered = COMMANDS.filter((c) => !q || `${c.label} ${c.group} ${c.hint || ""}`.toLowerCase().includes(q));
    selected = Math.min(selected, Math.max(0, filtered.length - 1));
    cmdkList.innerHTML = "";
    if (!filtered.length) {
      cmdkList.innerHTML = '<li class="cmdk-empty">No results. Try "resume" or "projects".</li>';
      return;
    }
    let group = "";
    filtered.forEach((c, i) => {
      if (c.group !== group) {
        group = c.group;
        const g = document.createElement("li");
        g.className = "cmdk-group";
        g.textContent = group;
        g.setAttribute("role", "presentation");
        cmdkList.appendChild(g);
      }
      const li = document.createElement("li");
      li.className = "cmdk-item" + (i === selected ? " selected" : "");
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(i === selected));
      li.innerHTML = `<i class="${c.icon}"></i><span></span>${c.hint ? `<span class="cmdk-hint"></span>` : ""}`;
      li.querySelector("span").textContent = c.label;
      if (c.hint) li.querySelector(".cmdk-hint").textContent = c.hint;
      li.addEventListener("mousemove", () => { if (selected !== i) { selected = i; renderCmdk(); } });
      li.addEventListener("click", () => runCmd(i));
      cmdkList.appendChild(li);
    });
    cmdkList.querySelector(".selected")?.scrollIntoView({ block: "nearest" });
  }

  function openCmdk() {
    lastFocus = document.activeElement;
    cmdk.hidden = false;
    cmdkInput.value = "";
    selected = 0;
    renderCmdk();
    cmdkInput.focus();
    setMenu(false);
  }
  function closeCmdk() {
    cmdk.hidden = true;
    lastFocus?.focus?.();
  }
  function runCmd(i) {
    const c = filtered[i];
    if (!c) return;
    closeCmdk();
    c.run();
  }

  document.getElementById("cmdk-open").addEventListener("click", openCmdk);
  cmdk.querySelector("[data-close]").addEventListener("click", closeCmdk);
  cmdkInput.addEventListener("input", () => { selected = 0; renderCmdk(); });
  cmdkInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); selected = (selected + 1) % filtered.length; renderCmdk(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); selected = (selected - 1 + filtered.length) % filtered.length; renderCmdk(); }
    else if (e.key === "Enter") { e.preventDefault(); runCmd(selected); }
  });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      cmdk.hidden ? openCmdk() : closeCmdk();
    } else if (e.key === "Escape") {
      if (!cmdk.hidden) closeCmdk();
      else setMenu(false);
    } else if (e.key === "/" && cmdk.hidden && !/input|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault();
      openCmdk();
    }
  });
  // show the right shortcut on Windows/Linux
  if (!/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) {
    document.querySelectorAll(".cmdk-key, .hint kbd").forEach((k) => { k.textContent = "Ctrl K"; });
  }

  // --- 9. "Data pipeline" background ---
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
      const base = new Path2D();
      const lit = [];
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const x = c * GAP, y = r * GAP;
          let extra = glow.get(c + "," + r) || 0;
          extra *= 0.8;
          const md = Math.abs(mouse.x - x) < 140 && Math.abs(mouse.y - y) < 140 ? Math.hypot(mouse.x - x, mouse.y - y) : 999;
          if (md < 140) extra += (1 - md / 140) * 0.35;
          if (extra > 0.01) lit.push(x, y, extra);
          else base.rect(x - 1, y - 1, 2, 2);
        }
      }
      ctx.fillStyle = `rgba(${ACCENT},${DOT_ALPHA})`;
      ctx.fill(base);
      for (let i = 0; i < lit.length; i += 3) {
        ctx.fillStyle = `rgba(${ACCENT},${Math.min(DOT_ALPHA + lit[i + 2], 1)})`;
        ctx.fillRect(lit[i] - 1, lit[i + 1] - 1, 2, 2);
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
        // drawn in 6 chunks of rising opacity instead of one stroke per segment
        const CHUNKS = 6;
        const lifeFadeT = Math.min(1, p.life / 60);
        for (let c = 0; c < CHUNKS; c++) {
          const from = Math.floor((c * (n - 1)) / CHUNKS);
          const to = Math.floor(((c + 1) * (n - 1)) / CHUNKS);
          if (to <= from) continue;
          ctx.strokeStyle = `rgba(${p.color},${((c + 1) / CHUNKS) * 0.55 * lifeFadeT})`;
          ctx.beginPath();
          ctx.moveTo(t[from * 2], t[from * 2 + 1]);
          for (let j = from + 1; j <= to; j++) ctx.lineTo(t[j * 2], t[j * 2 + 1]);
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

  // --- 10. GitHub calendar ---
  if (typeof GitHubCalendar === "function") {
    GitHubCalendar(".calendar", "kpandey15", { responsive: true, tooltips: true });
  } else {
    document.querySelector(".calendar").textContent = "GitHub activity couldn't load right now.";
  }
});
