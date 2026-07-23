/* =========================================================================
   app.js — Rendu dynamique du CV à partir de data.json
   Vanilla JS, sans dépendance. Compatible GitHub Pages.
   ========================================================================= */

(function () {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const root = $("#cv-root");

  /* ---------- Utilitaires ---------- */
  // Échappe le HTML pour éviter toute injection depuis data.json
  function esc(str) {
    if (str === undefined || str === null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  // URL sûre (http/https/mailto uniquement)
  function safeUrl(url) {
    if (!url) return "";
    const u = String(url).trim();
    if (/^(https?:|mailto:)/i.test(u)) return esc(u);
    return "";
  }

  /* ---------- Thème ---------- */
  function initTheme() {
    const stored = localStorage.getItem("cv-theme");
    const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
    const theme = stored || (prefersLight ? "light" : "dark");
    document.documentElement.setAttribute("data-theme", theme);
    updateThemeIcon(theme);

    const btn = $("#theme-toggle");
    if (btn) {
      btn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("cv-theme", next);
        updateThemeIcon(next);
      });
    }
  }
  function updateThemeIcon(theme) {
    const icon = $(".theme-icon-dark");
    if (icon) icon.textContent = theme === "dark" ? "◐" : "◑";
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
      ? `<div class="hero-status"><span class="dot"></span>${esc(p.availableLabel || "Disponible")}</div>`
      : "";

    return `
    <section class="hero">
      <div class="hero-intro">
        ${status}
        <h1>${esc(p.firstName)} <span class="accent">${esc(p.lastName)}</span></h1>
        <p class="hero-headline">${esc(p.headline)}</p>
        <p class="hero-sub">${esc(p.subheadline || "")}${p.location ? ` · ${esc(p.location)}` : ""}</p>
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
    const paras = (a.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join("");
    const interests = (d.interests || [])
      .map((it) => `<span class="interest">${esc(it.icon)} ${esc(it.label)}</span>`)
      .join("");
    return `
    <section class="section reveal" id="about">
      ${sectionHead(i, a.title || "À propos")}
      <div class="about-grid">
        <div class="about-text">${paras}</div>
        ${interests ? `<div class="interests">${interests}</div>` : ""}
      </div>
    </section>`;
  }

  function achievementsSection(d) {
    const items = d.achievements || [];
    if (!items.length) return "";
    const cards = items
      .map(
        (a) => `
      <div class="achv">
        <div class="achv-icon">${esc(a.icon)}</div>
        <h3 class="achv-title">${esc(a.title)}</h3>
        <p class="achv-detail">${esc(a.detail)}</p>
      </div>`
      )
      .join("");
    return `
    <section class="section reveal" id="achievements">
      <div class="achv-grid">${cards}</div>
    </section>`;
  }

  function experienceSection(d, i) {
    const exps = d.experiences || [];
    const items = exps
      .map((e, idx) => {
        const roles = (e.roles || [])
          .map(
            (r) => `
        <div class="role">
          <span class="role-title">${esc(r.title)}</span><span class="role-period mono">${esc(r.period)}</span>
          ${r.bullets && r.bullets.length ? `<ul>${r.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
        </div>`
          )
          .join("");
        return `
      <details class="exp ${e.current ? "is-current" : ""}" ${idx === 0 ? "open" : ""}>
        <summary class="exp-head">
          <span class="exp-company">${esc(e.company)}</span>
          <span class="exp-meta mono">${esc(e.period)}${e.location ? `<span class="sep">·</span>${esc(e.location)}` : ""}</span>
          ${e.duration ? `<span class="exp-duration mono">${esc(e.duration)}</span>` : ""}
          <span class="exp-toggle">▸</span>
        </summary>
        <div class="exp-body">${roles}</div>
      </details>`;
      })
      .join("");
    return `
    <section class="section reveal" id="experience">
      ${sectionHead(i, "Parcours professionnel")}
      <div class="timeline">${items}</div>
    </section>`;
  }

  function skillsSection(d, i) {
    const groups = (d.skillGroups || [])
      .map((g) => {
        const skills = (g.skills || [])
          .map(
            (s) => `
        <div class="skill">
          <div class="skill-label"><span>${esc(s.name)}</span><span class="lvl">${esc(s.level)}%</span></div>
          <div class="skill-bar"><div class="skill-fill" data-level="${Number(s.level) || 0}"></div></div>
        </div>`
          )
          .join("");
        return `<div class="skill-group"><h3>${esc(g.category)}</h3>${skills}</div>`;
      })
      .join("");
    const langs = (d.languages || [])
      .map((l) => `<span class="lang-chip"><b>${esc(l.name)}</b> <span>${esc(l.level)}</span></span>`)
      .join("");
    return `
    <section class="section reveal" id="skills">
      ${sectionHead(i, "Compétences")}
      <div class="skills-grid">${groups}</div>
      ${langs ? `<div class="langs">${langs}</div>` : ""}
    </section>`;
  }

  function projectsSection(d, i) {
    const cards = (d.projects || [])
      .map((p) => {
        const tags = (p.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("");
        const statusLabel = p.status === "wip" ? "En cours" : "Terminé";
        const link = safeUrl(p.link)
          ? `<a class="project-link mono" href="${safeUrl(p.link)}" target="_blank" rel="noopener">Voir le projet</a>`
          : "";
        return `
      <article class="project">
        <div class="project-top">
          <span class="project-name">${esc(p.name)}</span>
          <span class="project-status ${p.status === "wip" ? "wip" : "done"}">${statusLabel}</span>
        </div>
        <div class="project-tagline mono">${esc(p.tagline || "")}</div>
        <p class="project-desc">${esc(p.description)}</p>
        <div class="project-tags">${tags}</div>
        ${link}
      </article>`;
      })
      .join("");
    return `
    <section class="section reveal" id="projects">
      ${sectionHead(i, "Projets")}
      <div class="projects-grid">${cards}</div>
    </section>`;
  }

  function educationSection(d, i) {
    const items = (d.education || [])
      .map((e) => {
        const badge = (e.school || "?")
          .replace(/[^A-Za-zÀ-ÿ ]/g, "")
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase();
        const link = safeUrl(e.link)
          ? ` <a href="${safeUrl(e.link)}" target="_blank" rel="noopener">En savoir plus ↗</a>`
          : "";
        return `
      <article class="edu ${e.highlight ? "is-highlight" : ""}">
        <div class="edu-badge mono">${esc(badge)}</div>
        <div>
          <div class="edu-school">${esc(e.school)}</div>
          <div class="edu-degree">${esc(e.degree)}</div>
          <div class="edu-period mono">${esc(e.period)}</div>
          ${e.description ? `<p class="edu-desc">${esc(e.description)}${link}</p>` : (link ? `<p class="edu-desc">${link}</p>` : "")}
        </div>
      </article>`;
      })
      .join("");
    return `
    <section class="section reveal" id="education">
      ${sectionHead(i, "Formation")}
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
  function runTerminal(lines) {
    const body = $("#terminal-body");
    if (!body) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const script = [
      { type: "cmd", text: "whoami" },
      ...lines.map((l) => ({ type: "out", text: l })),
    ];

    if (reduce) {
      body.innerHTML =
        `<p class="terminal-line"><span class="prompt">$</span> <span class="cmd">whoami</span></p>` +
        lines.map((l) => `<p class="terminal-out">${esc(l)}</p>`).join("");
      return;
    }

    let li = 0;
    function nextLine() {
      if (li >= script.length) {
        const caret = document.createElement("span");
        caret.className = "term-caret";
        const prompt = document.createElement("p");
        prompt.className = "terminal-line";
        prompt.innerHTML = `<span class="prompt">$</span> `;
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
        if (ci <= full.length) {
          setTimeout(typeChar, item.type === "cmd" ? 55 : 12);
        } else {
          setTimeout(nextLine, item.type === "cmd" ? 260 : 130);
        }
      }
      typeChar();
    }
    nextLine();
  }

  /* ---------- Animations (reveal + stat bars) ---------- */
  function observeReveal() {
    const els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach((e) => e.classList.add("in"));
      fillSkills();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            if (en.target.id === "skills") fillSkills();
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((e) => io.observe(e));
  }
  function fillSkills() {
    document.querySelectorAll(".skill-fill").forEach((f) => {
      f.style.width = (f.dataset.level || 0) + "%";
    });
  }

  /* ---------- Interface (scroll, retour haut) ---------- */
  function initUI() {
    const toTop = $("#to-top");
    const onScroll = () => {
      if (toTop) toTop.classList.toggle("show", window.scrollY > 500);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    if (toTop) toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

    const printBtn = $("#print-btn");
    if (printBtn) printBtn.addEventListener("click", () => window.print());
  }

  /* ---------- Rendu global ---------- */
  function render(d) {
    let i = 1;
    // L'en-tête (hero) reste hors du conteneur à colonnes : à l'impression,
    // #cv-body porte la mise en page 2 colonnes, l'en-tête est un bloc au-dessus.
    const html =
      heroSection(d) +
      '<div id="cv-body">' +
      achievementsSection(d) +
      aboutSection(d, i++) +
      experienceSection(d, i++) +
      skillsSection(d, i++) +
      projectsSection(d, i++) +
      educationSection(d, i++) +
      "</div>";
    root.innerHTML = html;

    const meta = $("#footer-meta");
    if (meta && d.meta) {
      meta.textContent = `data.json v${d.meta.version} · maj ${d.meta.lastUpdated}`;
    }

    runTerminal((d.profile && d.profile.terminalLines) || []);
    observeReveal();
    initUI();
  }

  function renderError(msg) {
    root.innerHTML = `
      <div class="loading" style="color:var(--warn)">
        <span class="loading-prompt">✕</span> Impossible de charger le CV.<br>
        <span class="mono" style="font-size:12px">${esc(msg)}</span>
      </div>`;
  }

  /* ---------- Bootstrap ---------- */
  initTheme();
  fetch("data.json", { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(render)
    .catch((e) => renderError(e.message));
})();
