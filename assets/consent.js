/* Salle de Garde — information sur la publicité.
 *
 * Le site ne sert que des publicités Google AdSense NON personnalisées : les pages
 * activent requestNonPersonalizedAds=1 (voir la balise inline placée après le chargement
 * d'adsbygoogle.js). Ce script n'enregistre aucun choix et ne gère aucun consentement.
 *
 * Ce site n'utilise pas de CMP certifié par Google (TCF). Ce bandeau est une information,
 * pas un mécanisme de consentement. Pour les visiteurs de l'EEE, du Royaume-Uni et de la
 * Suisse, la publicité personnalisée exige un CMP certifié : elle n'est donc pas servie.
 * La fermeture du bandeau est conservée pour la session seulement (sessionStorage).
 */
(function () {
  var KEY = "sdg_notice_session";

  function dismissed() {
    try { return window.sessionStorage.getItem(KEY) === "1"; } catch (e) { return false; }
  }
  function remember() {
    try { window.sessionStorage.setItem(KEY, "1"); } catch (e) { /* stockage indisponible */ }
  }

  function render() {
    var box = document.createElement("div");
    box.className = "consent";
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", "Information sur la publicité");
    box.innerHTML =
      '<div class="wrap">' +
      '<p>Ce site affiche des publicités Google AdSense non personnalisées. ' +
      'Google peut utiliser des cookies pour diffuser ces annonces, mesurer leur affichage et lutter contre la fraude. ' +
      '<a href="/politique-confidentialite.html">En savoir plus</a>.</p>' +
      '<div><button type="button" data-action="fermer">J\'ai compris</button></div>' +
      '</div>';
    box.addEventListener("click", function (ev) {
      var btn = ev.target.closest && ev.target.closest("button[data-action]");
      if (!btn) return;
      remember();
      box.hidden = true;
    });
    document.body.appendChild(box);
  }

  if (!dismissed()) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", render);
    } else {
      render();
    }
  }
})();
