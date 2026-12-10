# Salle de Garde

Simulateur de patient virtuel pour étudiants en médecine francophones.

- Site statique publié sur salledegarde.online (fichier CNAME).
- Authentification et progression : Firebase (règles dans `firestore.rules`).
- Patient virtuel : worker Cloudflare (`worker/patient-worker.js`).
- Cas cliniques : `cases_202.js` (302 cas).
- Bibliothèque médicale publique : `bibliotheque/`, feuille de style partagée `assets/site.css`.

Branche de production : `main`. Les modifications passent par une branche dédiée et une revue avant fusion.
