/* =========================================================================
   app.js — Rendu dynamique et bilingue (FR/EN) du CV à partir de data.json
   Vanilla JS, sans dépendance. Compatible GitHub Pages.
   ========================================================================= */

(function () {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const root = $("#cv-root");

  let lang = "fr";        // langue courante
  let currentData = null; // données chargées

  /* ---------- Dictionnaire des libellés statiques ---------- */
  const UI = {
    fr: {
      nav: { about: "Profil", experience: "Parcours", skills: "Compétences", projects: "Projets", education: "Formation" },
      sec: { experience: "Parcours professionnel", skills: "Compétences", projects: "Projets", education: "Formation" },
      statusDone: "Terminé", statusWip: "En cours",
      viewProject: "Voir le projet", learnMore: "En savoir plus",
      availableFallback: "Disponible",
      footerMade: "Conçu et codé avec", footerAdmin: "Espace admin",
      loadError: "Impossible de charger le CV.",
      pdfTitle: "Exporter en PDF (1 page)",
    },
    en: {
      nav: { about: "Profile", experience: "Experience", skills: "Skills", projects: "Projects", education: "Education" },
      sec: { experience: "Professional experience", skills: "Skills", projects: "Projects", education: "Education" },
      statusDone: "Done", statusWip: "In progress",
      viewProject: "View project", learnMore: "Learn more",
      availableFallback: "Available",
      footerMade: "Designed & coded with", footerAdmin: "Admin",
      loadError: "Unable to load the CV.",
      pdfTitle: "Export as PDF (1 page)",
    },
  };
  const ui = () => UI[lang] || UI.fr;

  /* ---------- Utilitaires ---------- */
  function esc(str) {
    if (str === undefined || str === null) return "";
    return String(str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function safeUrl(url) {
    if (!url) return "";
    const u = String(url).trim();
    if (/^(https?:|mailto:)/i.test(u)) return esc(u);
    return "";
  }
  // Résout une valeur potentiellement bilingue ({fr,en}) selon la langue courante
  function t(v) {
    if (v == null) return "";
    if (typeof v === "object" && !Array.isArray(v)) {
      if (v[lang] != null && v[lang] !== "") return v[lang];
      if (v.fr != null && v.fr !== "") return v.fr;
      if (v.en != null) return v.en;
      return "";
    }
    return v;
  }

  /* ---------- Thème ---------- */
  function initTheme() {
    const stored = localStorage.getItem("cv-theme");
    const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
    const theme = stored || (prefersLight ? "light" : "dark");
    document.documentElement.setAttribute("data-theme", theme);
    updateThemeIcon(theme);
    const btn = $("#theme-toggle");
    if (btn) btn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("cv-theme", next);
      updateThemeIcon(next);
    });
  }
  function updateThemeIcon(theme) {
    const icon = $(".theme-icon-dark");
    if (icon) icon.textContent = theme === "dark" ? "◐" : "◑";
  }

  /* ---------- Langue ---------- */
  function initLang() {
    const stored = localStorage.getItem("cv-lang");
    const available = (currentData && currentData.meta && currentData.meta.langs) || ["fr", "en"];
    const dflt = (currentData && currentData.meta && currentData.meta.lang) || "fr";
    lang = stored && available.includes(stored) ? stored : dflt;

    $$("#lang-switch .lang-btn").forEach((b) => {
      b.addEventListener("click", () => setLang(b.dataset.lang));
    });
  }
  function setLang(next) {
    if (next === lang) return;
    lang = next;
    localStorage.setItem("cv-lang", next);
    render(currentData);
  }
  function applyStaticI18n() {
    document.documentElement.setAttribute("lang", lang);
    // Libellés balisés par data-i18n (nav, footer…)
    $$("[data-i18n]").forEach((el) => {
      const path = el.getAttribute("data-i18n").split(".");
      let v = ui();
      path.forEach((k) => { v = v && v[k]; });
      if (typeof v === "string") el.textContent = v;
    });
    // Boutons de langue actifs
    $$("#lang-switch .lang-btn").forEach((b) => b.classList.toggle("active", b.dataset.lang === lang));
    // Titre du bouton PDF
    const pdf = $("#print-btn");
    if (pdf) pdf.title = ui().pdfTitle;
  }

  /* ---------- Sections ---------- */
  function heroSection(d) {
    const p = d.profile || {};
    const c = d.contact || {};
    const links = [];
    if (c.email) links.push(`<a class="chip-link" href="mailto:${esc(c.email)}">✉ ${esc(c.email)}</a>`);
    if (c.linkedin) links.push(`<a class="chip-link" href="${safeUrl(c.linkedin)}" target="_blank" rel="noopener">in LinkedIn</a>`);
    if (c.github) links.push(`<a class="chip-link" href="${safeUrl(c.github)}" target="_blank" rel="noopener">⌘ GitHub</a>`);

    const photo = p.photo
      ? `<img src="${esc(p.photo)}" alt="${esc(p.photoAlt || p.firstName)}" onerror="this.parentNode.innerHTML='&lt;div class=&quot;photo-fallback&quot;&gt;${esc((p.firstName||'D')[0])}${esc((p.lastName||'C')[0])}&lt;/div&gt;'">`
      : `<div class="photo-fallback">${esc((p.firstName || "D")[0])}${esc((p.lastName || "C")[0])}</div>`;

    const status = p.available
      ? `<div class="hero-status"><span class="dot"></span>${esc(t(p.availableLabel) || ui().availableFallback)}</div>`
      : "";

    return `
    <section class="hero">
      <div class="hero-intro">
        ${status}
        <h1>${esc(p.firstName)} <span class="accent">${esc(p.lastName)}</span></h1>
        <p class="hero-headline">${esc(t(p.headline))}</p>
        <p class="hero-sub">${esc(t(p.subheadline))}${p.location ? ` · ${esc(t(p.location))}` : ""}</p>
        <div class="hero-cta">${links.join("")}</div>
      </div>
      <div class="hero-photo-wrap">
        <div class="photo-card">${photo}</div>
      </div>
    </section>

    <section class="hero-terminal-wrap">
      <div class="terminal" id="terminal">
        <div class="terminal-bar">
          <span class="tb-dot r"></span><span class="tb-dot y"></span><span class="tb-dot g"></span>
          <span class="tb-title mono">damien@cv:~$ whoami</span>
        </div>
        <div class="terminal-body" id="terminal-body"></div>
      </div>
    </section>`;
  }

  function aboutSection(d, i) {
    const a = d.about || {};
    const paras = (a.paragraphs || []).map((p) => `<p>${esc(t(p))}</p>`).join("");
    const interests = (d.interests || [])
      .map((it) => `<span class="interest">${esc(it.icon)} ${esc(t(it.label))}</span>`)
      .join("");
    return `
    <section class="section reveal" id="about">
      ${sectionHead(i, t(a.title) || ui().nav.about)}
      <div class="about-grid">
        <div class="about-text">${paras}</div>
        ${interests ? `<div class="interests">${interests}</div>` : ""}
      </div>
    </section>`;
  }

  function achievementsSection(d) {
    const items = d.achievements || [];
    if (!items.length) return "";
    const cards = items.map((a) => `
      <div class="achv">
        <div class="achv-icon">${esc(a.icon)}</div>
        <h3 class="achv-title">${esc(t(a.title))}</h3>
        <p class="achv-detail">${esc(t(a.detail))}</p>
      </div>`).join("");
    return `
    <section class="section reveal" id="achievements">
      <div class="achv-grid">${cards}</div>
    </section>`;
  }

  function experienceSection(d, i) {
    const items = (d.experiences || []).map((e, idx) => {
      const roles = (e.roles || []).map((r) => `
        <div class="role">
          <span class="role-title">${esc(t(r.title))}</span><span class="role-period mono">${esc(t(r.period))}</span>
          ${r.bullets && r.bullets.length ? `<ul>${r.bullets.map((b) => `<li>${esc(t(b))}</li>`).join("")}</ul>` : ""}
        </div>`).join("");
      return `
      <details class="exp ${e.current ? "is-current" : ""}" ${idx === 0 ? "open" : ""}>
        <summary class="exp-head">
          <span class="exp-company">${esc(t(e.company))}</span>
          <span class="exp-meta mono">${esc(t(e.period))}${e.location ? `<span class="sep">·</span>${esc(t(e.location))}` : ""}</span>
          ${e.duration ? `<span class="exp-duration mono">${esc(t(e.duration))}</span>` : ""}
          <span class="exp-toggle">▸</span>
        </summary>
        <div class="exp-body">${roles}</div>
      </details>`;
    }).join("");
    return `
    <section class="section reveal" id="experience">
      ${sectionHead(i, ui().sec.experience)}
      <div class="timeline">${items}</div>
    </section>`;
  }

  function skillsSection(d, i) {
    const groups = (d.skillGroups || []).map((g) => {
      const skills = (g.skills || []).map((s) => `
        <div class="skill">
          <div class="skill-label"><span>${esc(t(s.name))}</span><span class="lvl">${esc(s.level)}%</span></div>
          <div class="skill-bar"><div class="skill-fill" data-level="${Number(s.level) || 0}"></div></div>
        </div>`).join("");
      return `<div class="skill-group"><h3>${esc(t(g.category))}</h3>${skills}</div>`;
    }).join("");
    const langs = (d.languages || [])
      .map((l) => `<span class="lang-chip"><b>${esc(t(l.name))}</b> <span>${esc(t(l.level))}</span></span>`)
      .join("");
    return `
    <section class="section reveal" id="skills">
      ${sectionHead(i, ui().sec.skills)}
      <div class="skills-grid">${groups}</div>
      ${langs ? `<div class="langs">${langs}</div>` : ""}
    </section>`;
  }

  function projectsSection(d, i) {
    const cards = (d.projects || []).map((p) => {
      const tags = (p.tags || []).map((tg) => `<span class="tag">${esc(t(tg))}</span>`).join("");
      const statusLabel = p.status === "wip" ? ui().statusWip : ui().statusDone;
      const link = safeUrl(p.link)
        ? `<a class="project-link mono" href="${safeUrl(p.link)}" target="_blank" rel="noopener">${esc(ui().viewProject)}</a>`
        : "";
      return `
      <article class="project">
        <div class="project-top">
          <span class="project-name">${esc(t(p.name))}</span>
          <span class="project-status ${p.status === "wip" ? "wip" : "done"}">${esc(statusLabel)}</span>
        </div>
        <div class="project-tagline mono">${esc(t(p.tagline))}</div>
        <p class="project-desc">${esc(t(p.description))}</p>
        <div class="project-tags">${tags}</div>
        ${link}
      </article>`;
    }).join("");
    return `
    <section class="section reveal" id="projects">
      ${sectionHead(i, ui().sec.projects)}
      <div class="projects-grid">${cards}</div>
    </section>`;
  }

  function educationSection(d, i) {
    const items = (d.education || []).map((e) => {
      const badge = (e.school || "?")
        .replace(/[^A-Za-zÀ-ÿ ]/g, "").split(/\s+/).slice(0, 2)
        .map((w) => w[0]).join("").toUpperCase();
      const link = safeUrl(e.link)
        ? ` <a href="${safeUrl(e.link)}" target="_blank" rel="noopener">${esc(ui().learnMore)} ↗</a>`
        : "";
      const desc = esc(t(e.description));
      return `
      <article class="edu ${e.highlight ? "is-highlight" : ""}">
        <div class="edu-badge mono">${esc(badge)}</div>
        <div>
          <div class="edu-school">${esc(t(e.school))}</div>
          <div class="edu-degree">${esc(t(e.degree))}</div>
          <div class="edu-period mono">${esc(t(e.period))}</div>
          ${desc ? `<p class="edu-desc">${desc}${link}</p>` : (link ? `<p class="edu-desc">${link}</p>` : "")}
        </div>
      </article>`;
    }).join("");
    return `
    <section class="section reveal" id="education">
      ${sectionHead(i, ui().sec.education)}
      <div class="edu-grid">${items}</div>
    </section>`;
  }

  function sectionHead(idx, title) {
    const n = String(idx).padStart(2, "0");
    return `
    <div class="section-head">
      <span class="idx mono">${n}.</span>
      <h2 class="section-title">${esc(title)}</h2>
      <span class="section-rule"></span>
    </div>`;
  }

  /* ---------- Effet terminal (typing) ---------- */
  let termTimers = [];
  function runTerminal(rawLines) {
    const body = $("#terminal-body");
    if (!body) return;
    termTimers.forEach(clearTimeout);
    termTimers = [];
    const lines = rawLines.map((l) => t(l));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const script = [{ type: "cmd", text: "whoami" }, ...lines.map((l) => ({ type: "out", text: l }))];

    if (reduce) {
      body.innerHTML =
        `<p class="terminal-line"><span class="prompt">$</span> <span class="cmd">whoami</span></p>` +
        lines.map((l) => `<p class="terminal-out">${esc(l)}</p>`).join("");
      return;
    }

    body.innerHTML = "";
    let li = 0;
    function nextLine() {
      if (li >= script.length) {
        const prompt = document.createElement("p");
        prompt.className = "terminal-line";
        prompt.innerHTML = `<span class="prompt">$</span> `;
        const caret = document.createElement("span");
        caret.className = "term-caret";
        prompt.appendChild(caret);
        body.appendChild(prompt);
        return;
      }
      const item = script[li++];
      const el = document.createElement("p");
      el.className = item.type === "cmd" ? "terminal-line" : "terminal-out";
      body.appendChild(el);
      const full = item.text;
      let ci = 0;
      const prefix = item.type === "cmd" ? `<span class="prompt">$</span> <span class="cmd">` : "";
      const suffix = item.type === "cmd" ? "</span>" : "";
      function typeChar() {
        el.innerHTML = prefix + esc(full.slice(0, ci)) + suffix;
        ci++;
        if (ci <= full.length) termTimers.push(setTimeout(typeChar, item.type === "cmd" ? 55 : 12));
        else termTimers.push(setTimeout(nextLine, item.type === "cmd" ? 260 : 130));
      }
      typeChar();
    }
    nextLine();
  }

  /* ---------- Animations ---------- */
  function observeReveal() {
    const els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach((e) => e.classList.add("in"));
      fillSkills();
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add("in");
          if (en.target.id === "skills") fillSkills();
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });
    els.forEach((e) => io.observe(e));
  }
  function fillSkills() {
    document.querySelectorAll(".skill-fill").forEach((f) => { f.style.width = (f.dataset.level || 0) + "%"; });
  }

  /* ---------- Interface (une seule fois) ---------- */
  function initUIOnce() {
    const toTop = $("#to-top");
    window.addEventListener("scroll", () => {
      if (toTop) toTop.classList.toggle("show", window.scrollY > 500);
    }, { passive: true });
    if (toTop) toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    const printBtn = $("#print-btn");
    if (printBtn) printBtn.addEventListener("click", () => window.print());

    // Filet « toujours 1 page » : avant impression, on mesure la hauteur réelle
    // avec les règles print (largeur A4) et, si ça déborde, on applique un léger
    // zoom. Ne réduit jamais quand le contenu tient déjà (zoom = 1).
    loadPrintCss();
    window.addEventListener("beforeprint", fitToOnePage);
    window.addEventListener("afterprint", () => {
      const r = $("#cv-root");
      if (r) r.style.removeProperty("--print-zoom");
    });
  }

  let flatPrintCss = null;
  function loadPrintCss() {
    fetch("assets/css/print.css").then((r) => r.text()).then((txt) => {
      // Retire le wrapper @media print { … } pour pouvoir appliquer les
      // règles sur écran (le temps d'une mesure), puis les retirer.
      const i = txt.indexOf("@media print");
      if (i < 0) { flatPrintCss = txt; return; }
      const open = txt.indexOf("{", i);
      let depth = 0, end = -1;
      for (let j = open; j < txt.length; j++) {
        if (txt[j] === "{") depth++;
        else if (txt[j] === "}") { depth--; if (depth === 0) { end = j; break; } }
      }
      flatPrintCss = txt.slice(0, i) + txt.slice(open + 1, end);
    }).catch(() => {});
  }

  function fitToOnePage() {
    const rootEl = $("#cv-root");
    if (!rootEl || !flatPrintCss) return;
    rootEl.style.removeProperty("--print-zoom");

    const style = document.createElement("style");
    style.id = "print-measure";
    style.textContent = flatPrintCss + "\n#cv-root{zoom:1 !important;}";
    document.head.appendChild(style);

    const prevW = rootEl.style.width, prevM = rootEl.style.margin;
    rootEl.style.width = "190mm";  // largeur imprimable A4
    rootEl.style.margin = "0";

    const pxPerMm = rootEl.getBoundingClientRect().width / 190;
    const pageContentHeight = 283 * pxPerMm; // A4 297mm - 2×7mm de marge
    const contentHeight = rootEl.scrollHeight;

    let zoom = 1;
    if (contentHeight > pageContentHeight) {
      zoom = Math.max(0.7, pageContentHeight / contentHeight);
    }

    rootEl.style.width = prevW;
    rootEl.style.margin = prevM;
    document.head.removeChild(style);
    rootEl.style.setProperty("--print-zoom", zoom.toFixed(4));
  }

  /* ---------- Rendu global ---------- */
  function render(d) {
    currentData = d;
    applyStaticI18n();

    let i = 1;
    root.innerHTML =
      heroSection(d) +
      '<div id="cv-body">' +
      achievementsSection(d) +
      aboutSection(d, i++) +
      experienceSection(d, i++) +
      skillsSection(d, i++) +
      projectsSection(d, i++) +
      educationSection(d, i++) +
      "</div>";

    const meta = $("#footer-meta");
    if (meta && d.meta) meta.textContent = `data.json v${d.meta.version} · ${d.meta.lastUpdated}`;

    runTerminal((d.profile && d.profile.terminalLines) || []);
    observeReveal();
  }

  function renderError(msg) {
    root.innerHTML = `
      <div class="loading" style="color:var(--warn)">
        <span class="loading-prompt">✕</span> ${esc(ui().loadError)}<br>
        <span class="mono" style="font-size:12px">${esc(msg)}</span>
      </div>`;
  }

  /* ---------- Bootstrap ---------- */
  initTheme();
  initUIOnce();
  fetch("data.json", { cache: "no-cache" })
    .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then((d) => {
      currentData = d;
      initLang();
      render(d);
    })
    .catch((e) => renderError(e.message));
})();
