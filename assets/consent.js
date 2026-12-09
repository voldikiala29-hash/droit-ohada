/* Salle de Garde — bandeau d'information sur les cookies et la publicité.
 *
 * Ce script enregistre le choix du visiteur (accepter / refuser les publicités personnalisées)
 * dans localStorage et l'expose dans window.SDG_CONSENT pour un usage ultérieur.
 *
 * NOTE : il ne remplace pas un CMP certifié. Pour les visiteurs de l'Espace économique européen,
 * du Royaume-Uni et de la Suisse, le consentement doit être géré par le CMP Google (Funding Choices /
 * « Messages de consentement ») configuré dans le compte AdSense. Ce bandeau ne doit pas être retiré
 * après configuration du CMP sans vérifier le comportement obtenu.
 */
(function () {
  var KEY = "sdg_consent_v1";

  function read() {
    try { return window.localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function write(value) {
    try { window.localStorage.setItem(KEY, value); } catch (e) { /* stockage indisponible : on continue */ }
  }

  var stored = read();
  window.SDG_CONSENT = { ads: stored === "accepte" ? "accepte" : (stored === "refuse" ? "refuse" : "inconnu") };

  function render() {
    var box = document.createElement("div");
    box.className = "consent";
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", "Information sur les cookies");
    box.innerHTML =
      '<div class="wrap">' +
      '<p>Ce site utilise des cookies pour son fonctionnement et affiche des publicités Google AdSense. ' +
      'Vous pouvez accepter les publicités personnalisées ou les refuser. ' +
      '<a href="/politique-confidentialite.html">En savoir plus</a>.</p>' +
      '<div>' +
      '<button type="button" class="secondary" data-choix="refuse">Refuser</button> ' +
      '<button type="button" data-choix="accepte">Accepter</button>' +
      '</div></div>';
    box.addEventListener("click", function (ev) {
      var btn = ev.target.closest && ev.target.closest("button[data-choix]");
      if (!btn) return;
      var choix = btn.getAttribute("data-choix");
      write(choix);
      window.SDG_CONSENT = { ads: choix };
      box.hidden = true;
    });
    document.body.appendChild(box);
  }

  if (stored === null) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", render);
    } else {
      render();
    }
  }
})();
