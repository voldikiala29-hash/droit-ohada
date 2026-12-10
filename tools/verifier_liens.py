#!/usr/bin/env python3
"""Contrôle technique des liens de bibliotheque/ressources.json.

À lancer depuis un poste ayant accès à Internet :
    python3 tools/verifier_liens.py                 # rapport seul
    python3 tools/verifier_liens.py --ecrire        # met à jour verifie_le et statut

Le script ne vérifie que l'accessibilité technique (code HTTP) et la
redirection finale. Il ne vérifie ni le titre exact, ni la langue, ni la
licence : ces points restent une relecture humaine.
"""
import argparse
import datetime
import json
import pathlib
import sys
import urllib.error
import urllib.request

CHEMIN = pathlib.Path(__file__).resolve().parent.parent / "bibliotheque" / "ressources.json"
ENTETES = {"User-Agent": "Mozilla/5.0 (compatible; SalleDeGardeLinkCheck/1.0)"}


def tester(url, delai=20):
    for methode in ("HEAD", "GET"):
        req = urllib.request.Request(url, method=methode, headers=ENTETES)
        try:
            with urllib.request.urlopen(req, timeout=delai) as rep:
                return rep.status, rep.geturl()
        except urllib.error.HTTPError as e:
            if methode == "HEAD" and e.code in (403, 405, 501):
                continue
            return e.code, url
        except Exception as e:  # réseau, TLS, délai
            if methode == "HEAD":
                continue
            return None, f"{type(e).__name__}: {e}"
    return None, "aucune réponse"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ecrire", action="store_true", help="écrire verifie_le et statut dans le JSON")
    args = parser.parse_args()

    donnees = json.loads(CHEMIN.read_text(encoding="utf-8"))
    aujourd_hui = datetime.date.today().isoformat()
    problemes = 0

    for r in donnees["ressources"]:
        code, detail = tester(r["lien"])
        ok = code is not None and 200 <= code < 400
        if not ok:
            problemes += 1
        print(f"{'OK ' if ok else 'KO '} {code or '---':>4}  {r['id']}  {r['lien']}")
        if not ok:
            print(f"          -> {detail}")
        if args.ecrire:
            r["verifie_le"] = aujourd_hui
            r["statut"] = "ok_technique" if ok else "lien_a_verifier"

    if args.ecrire:
        CHEMIN.write_text(json.dumps(donnees, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"\nFichier mis à jour : {CHEMIN}")

    print(f"\n{problemes} lien(s) à vérifier sur {len(donnees['ressources'])}.")
    return 1 if problemes else 0


if __name__ == "__main__":
    sys.exit(main())
