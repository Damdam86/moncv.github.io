# CV en ligne — Damien Cohen

CV interactif, moderne et responsive, avec **panneau d'administration** (édition sans toucher au code) et **export PDF sur une seule page**.

**Design « Data Terminal »** : bleu nuit / blanc / cyan, esprit terminal & rétro-gaming discret, dark mode par défaut avec bascule clair/sombre. Pensé pour un profil data analyst orienté IA.

👉 Site : https://damdam86.github.io/moncv.github.io/
🔐 Admin : https://damdam86.github.io/moncv.github.io/admin.html

---

## ✨ Fonctionnalités

- **Bilingue FR / EN** — sélecteur de langue dans l'en-tête ; les textes traduisibles sont stockés en `{ "fr": …, "en": … }` dans `data.json`.
- **Contenu piloté par `data.json`** — une seule source de vérité, aucun HTML à éditer à la main.
- **Rendu dynamique** en JavaScript pur (aucun framework, aucune étape de build).
- **Dark / light mode** mémorisé, animations discrètes (terminal, stat bars, reveal au scroll).
- **Panneau admin** (`admin.html`) : connexion par jeton GitHub, édition **FR + EN côte à côte** pour chaque section, sauvegarde directe dans le dépôt via l'API GitHub.
- **Export PDF 1 page A4** via le bouton _PDF_ (feuille `@media print` dédiée, 2 colonnes, ATS-friendly) — avec **auto-ajustement** : si le contenu grossit, un léger zoom garantit qu'il tient toujours sur une seule page.
- **100 % responsive**, mobile-first.

---

## 🗂 Structure

```
index.html            Page du CV (coquille + montage JS)
admin.html            Panneau d'administration
data.json             Toutes les données du CV (source unique)
assets/
  css/
    style.css         Design principal (écran, dark/light)
    print.css         Mise en page PDF 1 page (A4, @media print)
    admin.css         Styles du panneau admin
  js/
    app.js            Rendu du CV depuis data.json
    admin.js          Logique de l'admin (GitHub API + éditeur)
  img/                Photo de profil (voir assets/img/README.md)
```

---

## 🔐 Modifier le CV (panneau admin)

Le site est hébergé sur **GitHub Pages** (statique, sans serveur). L'admin écrit
directement dans `data.json` via l'**API GitHub** — les modifications sont donc
permanentes et visibles par tous, depuis n'importe quel appareil.

1. Ouvre **`/admin.html`**.
2. Colle un **jeton d'accès GitHub** :
   - [Créer un fine-grained token](https://github.com/settings/personal-access-tokens/new)
   - accès limité au dépôt `Damdam86/moncv.github.io`,
   - permission **Repository → Contents → Read and write**.
3. Connecte-toi, modifie les sections (ajout/suppression/réordonnancement), puis **Enregistrer**.
4. GitHub Pages redéploie le site en ~1 minute.

> Le jeton reste **dans ton navigateur** (localStorage, optionnel) et n'est envoyé
> qu'à l'API GitHub. Ne le partage jamais.

Un onglet **JSON brut** permet aussi l'édition directe et sûre (validation de syntaxe).

---

## 📄 Export PDF (1 page)

Bouton **PDF** en haut à droite → boîte d'impression du navigateur →
_Enregistrer au format PDF_. La feuille `print.css` produit une mise en page
A4 condensée sur **une seule page** (couleurs claires, 2 colonnes). Pour une
fidélité maximale, coche « Graphiques d'arrière-plan » dans les options d'impression.

La version **en ligne** est plus riche ; la version **PDF** est volontairement
condensée (profil resserré, projets/puces principaux) pour tenir sur une page.

---

## 🛠 Développement local

Aucune dépendance. Servir les fichiers statiques suffit (le `fetch` de `data.json`
nécessite un serveur, pas un `file://`) :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

---

_Conçu et codé avec [Claude Code](https://claude.com/claude-code)._
