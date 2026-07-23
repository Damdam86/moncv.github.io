/* =========================================================================
   admin.js — Panneau d'administration du CV
   Connexion par jeton GitHub, édition structurée de data.json, et
   sauvegarde directe dans le dépôt via l'API GitHub (Contents API).
   Vanilla JS, sans dépendance.
   ========================================================================= */

(function () {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const API = "https://api.github.com";
  const LS_KEY = "cv-admin-config";

  const state = {
    token: "",
    owner: "",
    repo: "",
    branch: "main",
    path: "data.json",
    sha: null,
    user: null,
    data: null,
  };

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  // localStorage sécurisé (n'interrompt jamais le flux si quota/accès bloqué)
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { console.warn("localStorage:", e && e.message); } }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsRemove(k) { try { localStorage.removeItem(k); } catch (e) {} }

  // Normalise une valeur en objet bilingue {fr,en}
  function toI18n(v) {
    if (v && typeof v === "object" && !Array.isArray(v)) return { fr: v.fr || "", en: v.en || "" };
    const s = v == null ? "" : String(v);
    return { fr: s, en: "" };
  }
  // Affichage court d'une valeur (bilingue ou non) pour les titres de cartes
  function disp(v) {
    if (v && typeof v === "object" && !Array.isArray(v)) return v.fr || v.en || "";
    return v == null ? "" : String(v);
  }

  /* ---------- Thème ---------- */
  (function initTheme() {
    const stored = lsGet("cv-theme");
    const theme = stored || (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    document.documentElement.setAttribute("data-theme", theme);
    const icon = $(".theme-icon-dark");
    if (icon) icon.textContent = theme === "dark" ? "◐" : "◑";
    $("#theme-toggle").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      lsSet("cv-theme", next);
      if (icon) icon.textContent = next === "dark" ? "◐" : "◑";
    });
  })();

  /* ---------- Détection du dépôt ---------- */
  function detectRepo() {
    let owner = "Damdam86";
    let repo = "moncv.github.io";
    try {
      const host = location.hostname; // ex: damdam86.github.io
      if (host.endsWith(".github.io")) {
        owner = host.replace(".github.io", "");
        const seg = location.pathname.split("/").filter(Boolean);
        repo = seg.length ? seg[0] : host; // projet vs user-site
      }
    } catch (e) {}
    return { owner, repo };
  }

  /* ---------- Base64 UTF-8 ---------- */
  function b64encode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function b64decode(b64) {
    const clean = b64.replace(/\s/g, "");
    const bin = atob(clean);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  /* ---------- Appels API GitHub ---------- */
  async function gh(path, opts = {}) {
    const res = await fetch(API + path, {
      ...opts,
      headers: {
        Authorization: "Bearer " + state.token,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(opts.headers || {}),
      },
    });
    if (!res.ok) {
      let msg = "Erreur GitHub " + res.status;
      try {
        const j = await res.json();
        if (j.message) msg = j.message;
      } catch (e) {}
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return res.status === 204 ? null : res.json();
  }

  function contentsPath() {
    return `/repos/${state.owner}/${state.repo}/contents/${encodeURIComponent(state.path).replace(/%2F/g, "/")}`;
  }

  async function loadData() {
    const j = await gh(contentsPath() + "?ref=" + encodeURIComponent(state.branch));
    state.sha = j.sha;
    state.data = JSON.parse(b64decode(j.content));
  }

  async function saveData(message) {
    const content = JSON.stringify(state.data, null, 2) + "\n";
    const body = {
      message: message || "Mise à jour du CV via l'admin",
      content: b64encode(content),
      branch: state.branch,
    };
    if (state.sha) body.sha = state.sha;
    const j = await gh(contentsPath(), { method: "PUT", body: JSON.stringify(body) });
    state.sha = j.content.sha;
    return j;
  }

  /* =======================================================================
     CONNEXION
     ======================================================================= */
  function prefillLogin() {
    const saved = JSON.parse(lsGet(LS_KEY) || "null");
    const det = detectRepo();
    $("#owner-input").value = (saved && saved.owner) || det.owner;
    $("#repo-input").value = (saved && saved.repo) || det.repo;
    $("#branch-input").value = (saved && saved.branch) || "main";
    $("#path-input").value = (saved && saved.path) || "data.json";
    if (saved && saved.token) $("#token-input").value = saved.token;
    $("#help-repo").textContent = `${$("#owner-input").value}/${$("#repo-input").value}`;

    // Connexion auto si jeton mémorisé
    if (saved && saved.token) {
      doLogin(true).catch(() => {});
    }
  }

  async function doLogin(silent) {
    const errEl = $("#login-error");
    errEl.hidden = true;
    state.token = $("#token-input").value.trim();
    state.owner = $("#owner-input").value.trim();
    state.repo = $("#repo-input").value.trim();
    state.branch = $("#branch-input").value.trim() || "main";
    state.path = $("#path-input").value.trim() || "data.json";

    if (!state.token) {
      if (!silent) showLoginError("Merci de saisir un jeton d'accès.");
      return;
    }

    const submitBtn = $("#login-submit");
    submitBtn.disabled = true;
    submitBtn.textContent = "Connexion…";
    try {
      state.user = await gh("/user");
      await loadData();

      if ($("#remember-input").checked) {
        lsSet(LS_KEY, JSON.stringify({
          token: state.token, owner: state.owner, repo: state.repo,
          branch: state.branch, path: state.path,
        }));
      } else {
        lsRemove(LS_KEY);
      }

      showEditor();
    } catch (e) {
      let m = e.message;
      if (e.status === 401) m = "Jeton invalide ou expiré.";
      else if (e.status === 404) m = "Dépôt ou fichier introuvable — vérifie le propriétaire/dépôt/branche et les permissions du jeton.";
      if (!silent) showLoginError(m);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Se connecter";
    }
  }

  function showLoginError(msg) {
    const el = $("#login-error");
    el.textContent = msg;
    el.hidden = false;
  }

  function logout() {
    lsRemove(LS_KEY);
    state.token = "";
    state.data = null;
    $("#editor-view").hidden = true;
    $("#login-view").hidden = false;
    $("#logout-btn").hidden = true;
    $("#token-input").value = "";
  }

  function showEditor() {
    $("#login-view").hidden = true;
    $("#editor-view").hidden = false;
    $("#logout-btn").hidden = false;
    $("#conn-user").textContent = state.user ? "@" + state.user.login : "connecté";
    updateMeta();
    renderEditor();
  }

  function updateMeta() {
    const m = state.data && state.data.meta ? state.data.meta : {};
    $("#editor-meta").textContent = `${state.owner}/${state.repo}@${state.branch} · v${m.version || "?"}`;
  }

  /* =======================================================================
     HELPERS DE FORMULAIRE (liés au modèle en mémoire)
     ======================================================================= */
  function el(tag, props, kids) {
    const n = document.createElement(tag);
    if (props) for (const k in props) {
      if (k === "class") n.className = props[k];
      else if (k === "html") n.innerHTML = props[k];
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), props[k]);
      else if (props[k] != null) n.setAttribute(k, props[k]);
    }
    if (kids) (Array.isArray(kids) ? kids : [kids]).forEach((c) => {
      if (c != null) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return n;
  }

  // Champ texte / textarea lié à obj[key]
  function textField(label, obj, key, opt = {}) {
    const input = opt.textarea
      ? el("textarea", { rows: opt.rows || 3, placeholder: opt.placeholder || "", spellcheck: "false" })
      : el("input", { type: opt.type || "text", placeholder: opt.placeholder || "" });
    input.value = obj[key] != null ? obj[key] : "";
    input.addEventListener("input", () => { obj[key] = input.value; onModelChange(); });
    const wrap = el("label", { class: "field" }, [
      label ? el("span", { class: "field-label" }, label) : null,
      input,
      opt.hint ? el("span", { class: "field-hint", html: opt.hint }) : null,
    ]);
    return wrap;
  }

  // Champ nombre (0-100) lié
  function numberField(label, obj, key) {
    const input = el("input", { type: "number", min: "0", max: "100" });
    input.value = obj[key] != null ? obj[key] : 0;
    input.addEventListener("input", () => { obj[key] = Math.max(0, Math.min(100, Number(input.value) || 0)); onModelChange(); });
    return el("label", { class: "field" }, [el("span", { class: "field-label" }, label), input]);
  }

  function checkboxField(label, obj, key) {
    const input = el("input", { type: "checkbox" });
    input.checked = !!obj[key];
    input.addEventListener("change", () => { obj[key] = input.checked; onModelChange(); });
    return el("label", { class: "checkbox-field" }, [input, el("span", null, label)]);
  }

  function selectField(label, obj, key, options) {
    const sel = el("select");
    options.forEach((o) => {
      const opt = el("option", { value: o.value }, o.label);
      if (obj[key] === o.value) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener("change", () => { obj[key] = sel.value; onModelChange(); });
    return el("label", { class: "field" }, [el("span", { class: "field-label" }, label), sel]);
  }

  // Éditeur d'un tableau de chaînes (obj[key] = [str, ...])
  function stringArray(obj, key, opt = {}) {
    if (!Array.isArray(obj[key])) obj[key] = [];
    const arr = obj[key];
    const list = el("div", { class: "sub-list" });
    function draw() {
      list.innerHTML = "";
      arr.forEach((val, i) => {
        const input = opt.textarea
          ? el("textarea", { rows: 2, spellcheck: "false" })
          : el("input", { type: "text", placeholder: opt.placeholder || "" });
        input.value = val;
        input.addEventListener("input", () => { arr[i] = input.value; onModelChange(); });
        const del = el("button", { class: "mini-btn danger", type: "button", title: "Supprimer",
          onclick: () => { arr.splice(i, 1); draw(); onModelChange(); } }, "✕");
        list.appendChild(el("div", { class: "inline-row" }, [input, del]));
      });
      const add = el("button", { class: "add-btn", type: "button",
        onclick: () => { arr.push(""); draw(); onModelChange(); } }, "+ " + (opt.addLabel || "Ajouter"));
      list.appendChild(add);
    }
    draw();
    return el("div", { class: "field" }, [
      opt.label ? el("span", { class: "field-label" }, opt.label) : null,
      list,
    ]);
  }

  // Champ bilingue {fr,en} — deux entrées FR / EN liées à obj[key]
  function i18nField(label, obj, key, opt = {}) {
    const cur = toI18n(obj[key]);
    obj[key] = cur;
    const makeInput = (lk) => {
      const input = opt.textarea
        ? el("textarea", { rows: opt.rows || 2, spellcheck: "false", placeholder: opt.placeholder || "" })
        : el("input", { type: "text", placeholder: opt.placeholder || "" });
      input.value = cur[lk] || "";
      input.addEventListener("input", () => { cur[lk] = input.value; onModelChange(); });
      return el("div", { class: "i18n-input" }, [el("span", { class: "lang-tag " + lk }, lk.toUpperCase()), input]);
    };
    return el("div", { class: "field" }, [
      label ? el("span", { class: "field-label" }, label) : null,
      el("div", { class: opt.textarea ? "i18n-stack" : "i18n-grid" }, [makeInput("fr"), makeInput("en")]),
      opt.hint ? el("span", { class: "field-hint", html: opt.hint }) : null,
    ]);
  }

  // Tableau de valeurs bilingues (obj[key] = [{fr,en}, ...])
  function i18nArray(obj, key, opt = {}) {
    if (!Array.isArray(obj[key])) obj[key] = [];
    const arr = obj[key];
    arr.forEach((v, i) => { arr[i] = toI18n(v); });
    const list = el("div", { class: "sub-list" });
    function draw() {
      list.innerHTML = "";
      arr.forEach((item, i) => {
        const mk = (lk) => {
          const input = opt.textarea
            ? el("textarea", { rows: 2, spellcheck: "false" })
            : el("input", { type: "text", placeholder: opt.placeholder || "" });
          input.value = item[lk] || "";
          input.addEventListener("input", () => { item[lk] = input.value; onModelChange(); });
          return el("div", { class: "i18n-input" }, [el("span", { class: "lang-tag " + lk }, lk.toUpperCase()), input]);
        };
        const del = el("button", { class: "mini-btn danger", type: "button", title: "Supprimer",
          onclick: () => { arr.splice(i, 1); draw(); onModelChange(); } }, "✕");
        list.appendChild(el("div", { class: "i18n-row" }, [
          el("div", { class: opt.textarea ? "i18n-stack" : "i18n-grid", style: "flex:1" }, [mk("fr"), mk("en")]),
          del,
        ]));
      });
      list.appendChild(el("button", { class: "add-btn", type: "button",
        onclick: () => { arr.push({ fr: "", en: "" }); draw(); onModelChange(); } }, "+ " + (opt.addLabel || "Ajouter")));
    }
    draw();
    return el("div", { class: "field" }, [opt.label ? el("span", { class: "field-label" }, opt.label) : null, list]);
  }

  // Liste d'objets répétables avec add / remove / déplacement
  function objectList(arr, opt) {
    const wrap = el("div");
    const listEl = el("div");
    function draw() {
      listEl.innerHTML = "";
      arr.forEach((item, i) => {
        const card = el("div", { class: "item-card" });
        const actions = el("div", { class: "item-actions" }, [
          el("button", { class: "mini-btn", type: "button", title: "Monter",
            onclick: () => { if (i > 0) { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; draw(); onModelChange(); } } }, "↑"),
          el("button", { class: "mini-btn", type: "button", title: "Descendre",
            onclick: () => { if (i < arr.length - 1) { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; draw(); onModelChange(); } } }, "↓"),
          el("button", { class: "mini-btn danger", type: "button", title: "Supprimer",
            onclick: () => { arr.splice(i, 1); draw(); onModelChange(); } }, "✕"),
        ]);
        card.appendChild(el("div", { class: "item-head" }, [
          el("span", { class: "item-title" }, opt.title(item, i)),
          actions,
        ]));
        card.appendChild(opt.body(item, i, draw));
        listEl.appendChild(card);
      });
    }
    draw();
    wrap.appendChild(listEl);
    wrap.appendChild(el("button", { class: "add-btn", type: "button",
      onclick: () => { arr.push(opt.newItem()); draw(); onModelChange(); } }, "+ " + opt.addLabel));
    return wrap;
  }

  function section(id, title, desc, body) {
    return el("section", { class: "edit-section", id: "sec-" + id }, [
      el("h2", null, title),
      desc ? el("p", { class: "sec-desc" }, desc) : null,
      body,
    ]);
  }

  /* =======================================================================
     RENDU DE L'ÉDITEUR
     ======================================================================= */
  function renderEditor() {
    const d = state.data;
    const root = $("#form-sections");
    root.innerHTML = "";

    // Sécurise la présence des clés
    d.profile = d.profile || {};
    d.contact = d.contact || {};
    d.about = d.about || {};
    d.experiences = d.experiences || [];
    d.education = d.education || [];
    d.projects = d.projects || [];
    d.skillGroups = d.skillGroups || [];
    d.achievements = d.achievements || [];
    d.interests = d.interests || [];
    d.languages = d.languages || [];

    // 1. Profil
    const p = d.profile;
    root.appendChild(section("profile", "👤 Profil", "L'en-tête du CV.", el("div", { class: "grid-1" }, [
      el("div", { class: "grid-2" }, [
        textField("Prénom", p, "firstName"),
        textField("Nom", p, "lastName"),
      ]),
      i18nField("Titre principal", p, "headline", { placeholder: "Data Analyst · …" }),
      i18nField("Sous-titre", p, "subheadline"),
      el("div", { class: "grid-2" }, [
        textField("Localisation", p, "location"),
        textField("Photo (chemin ou URL)", p, "photo", { hint: "Ex&nbsp;: assets/img/profile.jpg" }),
      ]),
      textField("Texte alternatif photo", p, "photoAlt"),
      el("div", { class: "grid-2" }, [
        checkboxField("Afficher le badge « disponible »", p, "available"),
        i18nField("Libellé de disponibilité", p, "availableLabel"),
      ]),
      i18nArray(p, "terminalLines", { label: "Lignes du terminal (animation d'accueil)", addLabel: "une ligne" }),
    ])));

    // 2. Contact
    const c = d.contact;
    root.appendChild(section("contact", "✉ Contact", "Liens affichés dans l'en-tête.", el("div", { class: "grid-2" }, [
      textField("Email", c, "email", { type: "text" }),
      textField("LinkedIn (URL)", c, "linkedin"),
      textField("GitHub (URL)", c, "github"),
      textField("Site web (URL)", c, "website"),
    ])));

    // 3. À propos
    const a = d.about;
    root.appendChild(section("about", "📝 À propos", "Section « whoami ».", el("div", { class: "grid-1" }, [
      textField("Titre de section", a, "title", { placeholder: "whoami" }),
      i18nArray(a, "paragraphs", { label: "Paragraphes", textarea: true, addLabel: "un paragraphe" }),
    ])));

    // 4. Expériences
    root.appendChild(section("experiences", "💼 Parcours professionnel",
      "Chaque expérience peut contenir plusieurs postes, avec des puces.",
      objectList(d.experiences, {
        addLabel: "une expérience",
        title: (it) => disp(it.company) || "Nouvelle expérience",
        newItem: () => ({ company: "", period: { fr: "", en: "" }, duration: { fr: "", en: "" }, location: "", current: false, roles: [] }),
        body: (it) => el("div", { class: "grid-1" }, [
          el("div", { class: "grid-2" }, [
            textField("Entreprise", it, "company"),
            textField("Lieu", it, "location"),
          ]),
          i18nField("Période", it, "period", { placeholder: "2014 – 2024" }),
          i18nField("Durée", it, "duration", { placeholder: "10 ans / 10 yrs" }),
          checkboxField("Poste actuel (mise en avant)", it, "current"),
          rolesEditor(it),
        ]),
      })
    ));

    // 5. Formation
    root.appendChild(section("education", "🎓 Formation", "Diplômes et formations.",
      objectList(d.education, {
        addLabel: "une formation",
        title: (it) => disp(it.school) || "Nouvelle formation",
        newItem: () => ({ school: "", degree: { fr: "", en: "" }, period: { fr: "", en: "" }, description: { fr: "", en: "" }, link: "", highlight: false }),
        body: (it) => el("div", { class: "grid-1" }, [
          el("div", { class: "grid-2" }, [
            textField("École / Établissement", it, "school"),
            textField("Lien (URL)", it, "link"),
          ]),
          i18nField("Diplôme", it, "degree"),
          i18nField("Période", it, "period"),
          i18nField("Description", it, "description", { textarea: true }),
          checkboxField("Mettre en avant", it, "highlight"),
        ]),
      })
    ));

    // 6. Projets
    root.appendChild(section("projects", "🚀 Projets", "Projets mis en avant.",
      objectList(d.projects, {
        addLabel: "un projet",
        title: (it) => disp(it.name) || "Nouveau projet",
        newItem: () => ({ name: "", tagline: { fr: "", en: "" }, description: { fr: "", en: "" }, tags: [], link: "", status: "done" }),
        body: (it) => el("div", { class: "grid-1" }, [
          el("div", { class: "grid-2" }, [
            textField("Nom", it, "name"),
            selectField("Statut", it, "status", [
              { value: "done", label: "Terminé" },
              { value: "wip", label: "En cours" },
            ]),
          ]),
          i18nField("Accroche", it, "tagline"),
          i18nField("Description", it, "description", { textarea: true }),
          textField("Lien (URL)", it, "link"),
          stringArray(it, "tags", { label: "Technologies / tags", addLabel: "un tag", placeholder: "Python" }),
        ]),
      })
    ));

    // 7. Compétences
    root.appendChild(section("skills", "📊 Compétences", "Groupes de compétences avec niveaux (0-100).",
      objectList(d.skillGroups, {
        addLabel: "un groupe",
        title: (it) => disp(it.category) || "Nouveau groupe",
        newItem: () => ({ category: { fr: "", en: "" }, skills: [] }),
        body: (it) => {
          if (!Array.isArray(it.skills)) it.skills = [];
          return el("div", { class: "grid-1" }, [
            i18nField("Nom du groupe", it, "category"),
            el("div", { class: "roles-block" }, [
              el("div", { class: "roles-label" }, "Compétences"),
              objectList(it.skills, {
                addLabel: "une compétence",
                title: (s) => disp(s.name) || "Compétence",
                newItem: () => ({ name: "", level: 70 }),
                body: (s) => el("div", { class: "grid-1" }, [
                  i18nField("Nom", s, "name", { hint: "Laisse EN vide si identique (ex. Python)." }),
                  numberField("Niveau (%)", s, "level"),
                ]),
              }),
            ]),
          ]);
        },
      })
    ));

    // 8. Achievements
    root.appendChild(section("achievements", "🏆 Faits marquants", "Badges « achievements ».",
      objectList(d.achievements, {
        addLabel: "un fait marquant",
        title: (it) => disp(it.title) || "Nouveau",
        newItem: () => ({ icon: "⭐", title: { fr: "", en: "" }, detail: { fr: "", en: "" } }),
        body: (it) => el("div", { class: "grid-1" }, [
          textField("Icône (emoji)", it, "icon"),
          i18nField("Titre", it, "title"),
          i18nField("Détail", it, "detail"),
        ]),
      })
    ));

    // 9. Centres d'intérêt
    root.appendChild(section("interests", "🎮 Centres d'intérêt", "Affichés en ligne (masqués sur le PDF).",
      objectList(d.interests, {
        addLabel: "un centre d'intérêt",
        title: (it) => disp(it.label) || "Nouveau",
        newItem: () => ({ icon: "✨", label: { fr: "", en: "" } }),
        body: (it) => el("div", { class: "grid-1" }, [
          textField("Icône (emoji)", it, "icon"),
          i18nField("Libellé", it, "label"),
        ]),
      })
    ));

    // 10. Langues
    root.appendChild(section("languages", "🌍 Langues", "",
      objectList(d.languages, {
        addLabel: "une langue",
        title: (it) => disp(it.name) || "Langue",
        newItem: () => ({ name: { fr: "", en: "" }, level: { fr: "", en: "" } }),
        body: (it) => el("div", { class: "grid-2" }, [
          i18nField("Langue", it, "name"),
          i18nField("Niveau", it, "level", { placeholder: "Professionnel" }),
        ]),
      })
    ));

    buildNav();
  }

  function rolesEditor(exp) {
    if (!Array.isArray(exp.roles)) exp.roles = [];
    return el("div", { class: "roles-block" }, [
      el("div", { class: "roles-label" }, "Postes"),
      objectList(exp.roles, {
        addLabel: "un poste",
        title: (r) => disp(r.title) || "Poste",
        newItem: () => ({ title: { fr: "", en: "" }, period: { fr: "", en: "" }, bullets: [] }),
        body: (r) => el("div", { class: "grid-1" }, [
          i18nField("Intitulé", r, "title"),
          i18nField("Période", r, "period"),
          i18nArray(r, "bullets", { label: "Missions / réalisations", addLabel: "une puce" }),
        ]),
      }),
    ]);
  }

  function buildNav() {
    const nav = $("#section-nav");
    const secs = [
      ["profile", "Profil"], ["contact", "Contact"], ["about", "À propos"],
      ["experiences", "Parcours"], ["education", "Formation"], ["projects", "Projets"],
      ["skills", "Compétences"], ["achievements", "Faits marquants"],
      ["interests", "Intérêts"], ["languages", "Langues"],
    ];
    nav.innerHTML = "";
    secs.forEach(([id, label]) => {
      nav.appendChild(el("a", { href: "#sec-" + id }, label));
    });
    // Surlignage actif au scroll
    const links = [...nav.querySelectorAll("a")];
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          links.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === "#" + en.target.id));
        }
      });
    }, { rootMargin: "-140px 0px -70% 0px" });
    secs.forEach(([id]) => { const s = $("#sec-" + id); if (s) io.observe(s); });
  }

  let dirty = false;
  function onModelChange() {
    dirty = true;
    syncJsonFromModel();
  }

  /* ---------- Onglet JSON ---------- */
  function syncJsonFromModel() {
    const ta = $("#json-editor");
    if (ta && !$("#json-panel").hidden) ta.value = JSON.stringify(state.data, null, 2);
  }
  function showTab(which) {
    const isJson = which === "json";
    $("#json-panel").hidden = !isJson;
    $("#form-panel").hidden = isJson;
    $("#tab-json").classList.toggle("btn-primary", isJson);
    $("#tab-form").classList.toggle("btn-primary", !isJson);
    if (isJson) $("#json-editor").value = JSON.stringify(state.data, null, 2);
  }

  /* ---------- Sauvegarde ---------- */
  async function save() {
    const btn = $("#save-btn");
    const status = $("#save-status");
    btn.disabled = true;
    btn.textContent = "Enregistrement…";
    status.hidden = false;
    status.className = "save-status info";
    status.textContent = "Envoi vers GitHub…";
    try {
      // maj des métadonnées
      state.data.meta = state.data.meta || {};
      state.data.meta.version = (Number(state.data.meta.version) || 0) + 1;
      state.data.meta.lastUpdated = new Date().toISOString().slice(0, 10);

      const res = await saveData("Mise à jour du CV via l'admin");
      dirty = false;
      updateMeta();
      const url = res.commit && res.commit.html_url;
      status.className = "save-status ok";
      status.innerHTML = "✅ Enregistré ! Le site se mettra à jour dans une minute."
        + (url ? ` <a href="${url}" target="_blank" rel="noopener">Voir le commit ↗</a>` : "");
    } catch (e) {
      // La sauvegarde a échoué : on annule le bump de version en mémoire
      if (state.data && state.data.meta) state.data.meta.version = (Number(state.data.meta.version) || 1) - 1;
      status.className = "save-status err";
      if (e.status === 403) {
        status.innerHTML =
          "🚫 <strong>Écriture refusée (403).</strong> Ton jeton peut <em>lire</em> mais pas <em>écrire</em> ce dépôt.<br>"
          + "Il lui manque la permission <strong>Contents → Read and write</strong> (elle est probablement sur « Read-only »).<br>"
          + "→ <a href=\"https://github.com/settings/personal-access-tokens\" target=\"_blank\" rel=\"noopener\">Édite ton jeton</a>, "
          + "mets <strong>Repository permissions → Contents → Read and write</strong>, enregistre, puis reconnecte-toi."
          + "<br><span style=\"opacity:.7\">Message GitHub : " + escapeHtml(e.message) + "</span>";
      } else if (e.status === 409) {
        status.textContent = "⚠️ Conflit : le fichier a changé entre-temps. Recharge la page pour repartir de la dernière version.";
      } else {
        status.textContent = "❌ Échec : " + e.message;
      }
    } finally {
      btn.disabled = false;
      btn.textContent = "💾 Enregistrer";
    }
  }

  /* ---------- Câblage ---------- */
  $("#login-form").addEventListener("submit", (e) => { e.preventDefault(); doLogin(false); });
  ["owner-input", "repo-input"].forEach((id) =>
    $("#" + id).addEventListener("input", () => {
      $("#help-repo").textContent = `${$("#owner-input").value}/${$("#repo-input").value}`;
    })
  );
  $("#logout-btn").addEventListener("click", logout);
  $("#save-btn").addEventListener("click", save);
  $("#tab-form").addEventListener("click", () => showTab("form"));
  $("#tab-json").addEventListener("click", () => showTab("json"));
  $("#json-apply").addEventListener("click", () => {
    const errEl = $("#json-error");
    try {
      const parsed = JSON.parse($("#json-editor").value);
      state.data = parsed;
      errEl.textContent = "";
      onModelChange();
      renderEditor();
      showTab("form");
    } catch (e) {
      errEl.textContent = "JSON invalide : " + e.message;
    }
  });

  window.addEventListener("beforeunload", (e) => {
    if (dirty) { e.preventDefault(); e.returnValue = ""; }
  });

  prefillLogin();
})();
