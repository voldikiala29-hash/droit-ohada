/* Salle de Garde — gestion centralisée des séquences publicitaires (module unique).

   Par défaut, aucun fournisseur vidéo n'est configuré : aucune publicité n'est affichée,
   aucune navigation n'est interceptée, et chaque action s'exécute immédiatement.

   Configuration facultative, à définir avant ce script :
     window.SDG_ADS_CONFIG = { provider: "custom", sequenceLength: 2, maxPerSession: 3, minGapMs: 180000 }
   Fournisseur, à fournir par l'intégrateur :
     window.SDG_ADS_PROVIDER = { play(slot), stop()? }
     slot = { container, onStart(), onDone(), onError(err) }
     Le fournisseur appelle onStart quand la publicité s'affiche, puis onDone ou onError (une seule fois).
     stop() est appelé si l'utilisateur passe la publicité.

   Garanties : une publicité ne bloque jamais l'accès au contenu (délai de démarrage, erreur,
   absence de fournisseur : l'action reprend), pas de double déclenchement, fréquence limitée,
   fermeture au clavier (Échap, Tab piégé dans la fenêtre), aucun faux compte à rebours. */
(function () {
  "use strict";

  var CFG = window.SDG_ADS_CONFIG || {};
  var KEY = "sdg_ads_session";
  var MAX = typeof CFG.maxPerSession === "number" ? CFG.maxPerSession : 3;
  var GAP = typeof CFG.minGapMs === "number" ? CFG.minGapMs : 180000;
  var SEQ = Math.max(1, Math.min(3, CFG.sequenceLength || 2));
  var START_TIMEOUT = typeof CFG.startTimeoutMs === "number" ? CFG.startTimeoutMs : 8000;
  var active = null;

  function readState() {
    try { return JSON.parse(window.sessionStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function writeState(s) {
    try { window.sessionStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* stockage indisponible */ }
  }
  function provider() {
    var p = window.SDG_ADS_PROVIDER;
    return CFG.provider === "custom" && p && typeof p.play === "function" ? p : null;
  }
  function canRun() {
    if (active || !provider()) return false;
    var s = readState(), now = Date.now();
    if ((s.count || 0) >= MAX) return false;
    if (s.last && now - s.last < GAP) return false;
    return true;
  }
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) { for (var k in attrs) { if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]); } }
    if (text != null) n.textContent = text;
    return n;
  }
  function ensureStyle() {
    if (document.getElementById("sdg-ad-style")) return;
    var st = el("style", { id: "sdg-ad-style" });
    st.textContent =
      ".sdg-ad{position:fixed;inset:0;z-index:2000;background:rgba(18,48,71,.72);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif}" +
      ".sdg-ad-card{background:#fff;color:#0e1e22;border-radius:16px;max-width:480px;width:100%;padding:16px;box-shadow:0 12px 32px rgba(0,0,0,.25)}" +
      ".sdg-ad-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}" +
      ".sdg-ad-title{margin:0;font-weight:700;color:#123047;font-size:1rem}" +
      ".sdg-ad-media{min-height:180px;background:#eef4f5;border-radius:12px;display:flex;align-items:center;justify-content:center;overflow:hidden}" +
      ".sdg-ad-media video,.sdg-ad-media iframe{max-width:100%;width:100%}" +
      ".sdg-ad-status{margin:10px 0 0;font-size:.92rem;color:#4b6669;min-height:1.2em}" +
      ".sdg-ad button{font:inherit;cursor:pointer;min-height:44px;padding:8px 14px;border-radius:10px}" +
      ".sdg-ad-skip{background:#fff;color:#0f766e;border:1px solid #0f766e}" +
      ".sdg-ad-continue{display:block;width:100%;margin-top:12px;background:#0f766e;color:#fff;border:1px solid #0f766e;font-weight:600}" +
      ".sdg-ad-continue:hover{background:#115e59}" +
      ".sdg-ad button:focus-visible{outline:3px solid #0d9488;outline-offset:2px}" +
      ".sdg-ad [hidden]{display:none !important}";
    document.head.appendChild(st);
  }
  function buildOverlay() {
    var root = el("div", { id: "sdg-ad", class: "sdg-ad", role: "dialog", "aria-modal": "true", "aria-labelledby": "sdg-ad-title" });
    var card = el("div", { class: "sdg-ad-card" });
    var head = el("div", { class: "sdg-ad-head" });
    var title = el("p", { id: "sdg-ad-title", class: "sdg-ad-title" }, "Publicité : la page s'ouvrira ensuite");
    var skip = el("button", { type: "button", class: "sdg-ad-skip" }, "Passer la publicité");
    head.appendChild(title);
    head.appendChild(skip);
    var media = el("div", { class: "sdg-ad-media" });
    var status = el("p", { class: "sdg-ad-status", "aria-live": "polite" }, "");
    var cont = el("button", { type: "button", class: "sdg-ad-continue", hidden: "" }, "Continuer");
    card.appendChild(head);
    card.appendChild(media);
    card.appendChild(status);
    card.appendChild(cont);
    root.appendChild(card);
    return { root: root, media: media, skip: skip, status: status, cont: cont };
  }
  function once(fn) {
    var called = false;
    return function () { if (!called) { called = true; fn.apply(null, arguments); } };
  }

  /* Exécute action après la séquence publicitaire. Retourne true si une publicité a été lancée.
     opts.requireGesture : l'action (par ex. ouverture d'un nouvel onglet) est confirmée par un clic. */
  function run(action, opts) {
    opts = opts || {};
    if (active) return false;             // pas de double déclenchement
    if (!canRun()) { action(); return false; }
    ensureStyle();

    var ui = buildOverlay();
    var lastFocus = document.activeElement;
    var seq = { index: 0, finished: false, timer: null };
    var s = readState();
    s.count = (s.count || 0) + 1;
    s.last = Date.now();
    writeState(s);
    active = seq;

    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); finish(); return; }
      if (e.key === "Tab") {
        var items = Array.prototype.slice.call(ui.root.querySelectorAll("button:not([hidden])"));
        if (!items.length) return;
        var first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    function close() {
      clearTimeout(seq.timer);
      document.removeEventListener("keydown", onKey, true);
      if (ui.root.parentNode) ui.root.parentNode.removeChild(ui.root);
      document.body.style.overflow = seq.prevOverflow || "";
      active = null;
      try { if (provider() && provider().stop) provider().stop(); } catch (e) { /* ignoré */ }
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* ignoré */ } }
    }
    function finish() {
      if (seq.finished) return;
      seq.finished = true;
      if (opts.requireGesture) {
        clearTimeout(seq.timer);
        try { if (provider() && provider().stop) provider().stop(); } catch (e) { /* ignoré */ }
        ui.media.textContent = "";
        ui.status.textContent = "La ressource va s'ouvrir dans un nouvel onglet.";
        ui.skip.hidden = true;
        ui.cont.hidden = false;
        ui.cont.focus();
        ui.cont.onclick = function () { close(); action(); };
        return;
      }
      close();
      action();
    }
    function fail(msg) {
      if (seq.finished) return;
      ui.status.textContent = msg;
      finish();
    }
    function next() {
      if (seq.finished) return;
      if (seq.index >= SEQ) { finish(); return; }
      seq.index++;
      ui.media.textContent = "";
      var started = false;
      var onStart = once(function () { started = true; clearTimeout(seq.timer); });
      var onDone = once(function () { clearTimeout(seq.timer); next(); });
      var onError = once(function () { fail("Publicité indisponible : reprise immédiate."); });
      clearTimeout(seq.timer);
      seq.timer = setTimeout(function () {
        if (!started) fail("Publicité indisponible : reprise immédiate.");
      }, START_TIMEOUT);
      try {
        provider().play({ container: ui.media, onStart: onStart, onDone: onDone, onError: onError });
      } catch (err) {
        onError();
      }
    }

    seq.prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.appendChild(ui.root);
    document.addEventListener("keydown", onKey, true);
    ui.skip.addEventListener("click", finish);
    ui.skip.focus();
    next();
    return true;
  }

  /* Liens : pages de la bibliothèque (même onglet) et ressources (nouvel onglet, après confirmation). */
  function libraryTarget(a) {
    var u;
    try { u = new URL(a.getAttribute("href"), window.location.href); } catch (e) { return null; }
    if (u.origin !== window.location.origin) return null;
    if (a.target && a.target !== "_self") return null;
    if (u.pathname.indexOf("/bibliotheque/") !== 0 && u.pathname !== "/bibliotheque") return null;
    if (u.hash && u.pathname === window.location.pathname) return null;
    return u.href;
  }
  function resourceTarget(a) {
    if (a.target !== "_blank" || !a.closest || !a.closest(".fiche")) return null;
    var href = a.getAttribute("href");
    return href && /^https?:\/\//.test(href) ? href : null;
  }
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    if (active) { e.preventDefault(); return; }
    var lib = libraryTarget(a);
    if (lib && canRun()) {
      e.preventDefault();
      run(function () { window.location.assign(lib); });
      return;
    }
    var res = resourceTarget(a);
    if (res && canRun()) {
      e.preventDefault();
      run(function () { window.open(res, "_blank", "noopener"); }, { requireGesture: true });
    }
  }, true);

  window.SDGAds = { canRun: canRun, run: run };
})();
