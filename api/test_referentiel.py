"""Test du référentiel scolaire (Oskar V2, lot A) — contre une vraie base
PostgreSQL ; seul Mistral est simulé. Prérequis : migrations 001 à 017 et
les matières de base (Mathématiques, Physique-Chimie, SVT, Français...)."""
import io
import random
import sys
import types

sys.path.insert(0, ".")

import psycopg2
from fastapi.testclient import TestClient
from reportlab.pdfgen import canvas

from app.main import app
from app import rag
from app.security import hacher_mot_de_passe
from app.routers.referentiel import deviner_code_classe

conn = psycopg2.connect(dbname="eduai_test", user="postgres", host="/var/run/postgresql")
conn.autocommit = True
cur = conn.cursor()


class FauxClient:
    def __init__(self):
        self.embeddings = types.SimpleNamespace(create=self._create)

    def _create(self, model, inputs):
        random.seed(7)
        return types.SimpleNamespace(data=[types.SimpleNamespace(embedding=[random.uniform(-1, 1) for _ in range(1024)])
                                            for _ in inputs])


rag.obtenir_client_mistral = lambda: FauxClient()


def pdf_minimal(texte: str) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf)
    y = 800
    for ligne in texte.split("\n"):
        c.drawString(50, y, ligne)
        y -= 18
    c.save()
    return buf.getvalue()


# --- Compte admin plateforme jetable
EMAIL = "admin.referentiel.test@oskar.test"
def _nettoyer_admin():
    cur.execute("DELETE FROM documents_pedagogiques WHERE depose_par_id IN (SELECT id FROM utilisateurs WHERE email = %s)", (EMAIL,))
    cur.execute("DELETE FROM utilisateurs WHERE email = %s", (EMAIL,))


cur.execute("DELETE FROM documents_pedagogiques WHERE titre LIKE 'TEST %'")
_nettoyer_admin()
cur.execute("INSERT INTO utilisateurs (role, email, mot_de_passe_hash, nom, prenom) VALUES ('admin_plateforme', %s, %s, 'Test', 'Ref')",
            (EMAIL, hacher_mot_de_passe("test1234")))

# Instantané de la grille de la 3ème, restauré à la fin (le test la modifie).
cur.execute("SELECT pays, classe_ref_id, matiere_id, rang_priorite, actif FROM config_matieres_pays "
            "WHERE classe_ref_id IN (SELECT id FROM classes_referentiel WHERE code = '3e')")
GRILLE_3E = cur.fetchall()

client = TestClient(app)
r = client.post("/auth/login", json={"email": EMAIL, "mot_de_passe": "test1234"})
assert r.status_code == 200, r.text
H = {"Authorization": f"Bearer {r.json()['access_token']}"}

print("=== Reconnaissance de la classe dans un titre ===")
cas = {
    "Programme Mathématiques 3ème": "3e", "Programme de maths 6eme CI": "6e", "SVT 5e": "5e",
    "Physique-Chimie Seconde C": "2nde", "Philosophie Terminale A": "tle", "Anglais Première D": "1ere",
    "Français 1ère": "1ere", "Programme général": None, "Maths 6e et 5e": None, "Arrêté du 13e jour": None,
}
for titre, attendu in cas.items():
    obtenu = deviner_code_classe(titre)
    assert obtenu == attendu, (titre, obtenu, attendu)
print("✅ OK\n")

print("=== Référentiel Côte d'Ivoire ===")
r = client.get("/plateforme/referentiel", params={"pays": "Côte d'Ivoire"}, headers=H)
assert r.status_code == 200, r.text
ref = r.json()
assert [c["code"] for c in ref["classes"]] == ["6e", "5e", "4e", "3e", "2nde", "1ere", "tle"]
assert len(ref["config"]) == 35 and all(c["rang_priorite"] in range(1, 6) for c in ref["config"])
assert not any(c["programme_disponible"] for c in ref["config"]), "aucun programme n'est encore classé"
classe = {c["code"]: c["id"] for c in ref["classes"]}
matiere = {m["nom"]: m["id"] for m in ref["matieres"]}
assert "Technologie" in matiere
cameroun_classe = {c["code"]: c["id"] for c in client.get("/plateforme/referentiel", params={"pays": "Cameroun"}, headers=H).json()["classes"]}
print("✅ 7 classes, 35 lignes de grille, Technologie présente\n")

print("=== Dépôt manuel : matière et classe obligatoires ===")
pdf = pdf_minimal("Programme de mathematiques\nChapitre 1 : Les equations du premier degre\nResoudre une equation.")
fichier = {"fichier": ("p.pdf", pdf, "application/pdf")}
r = client.post("/plateforme/documents", params={"titre": "Test sans classe", "pays": "Côte d'Ivoire",
                "matiere_id": matiere["Mathématiques"]}, files=fichier, headers=H)
assert r.status_code == 422, r.text
r = client.post("/plateforme/documents", params={"titre": "Test mauvaise classe", "pays": "Côte d'Ivoire",
                "matiere_id": matiere["Mathématiques"], "classe_ref_id": cameroun_classe["3e"]}, files=fichier, headers=H)
assert r.status_code == 422 and "Cameroun" in r.json()["detail"], r.text
r = client.post("/plateforme/documents", params={"titre": "TEST Programme Maths 3ème CI", "pays": "Côte d'Ivoire",
                "matiere_id": matiere["Mathématiques"], "classe_ref_id": classe["3e"]}, files=fichier, headers=H)
assert r.status_code == 201, r.text
doc = r.json()
assert doc["statut"] == "indexe" and doc["classe"] == "3ème" and doc["matiere"] == "Mathématiques", doc
print("✅ refus sans classe, refus classe d'un autre pays, dépôt OK\n")

print("=== Matières offertes (active + programme indexé) ===")
r = client.get("/plateforme/matieres-offertes", params={"pays": "Côte d'Ivoire"}, headers=H)
offertes = [(m["classe_nom"], m["matiere_nom"]) for m in r.json()]
assert offertes == [("3ème", "Mathématiques")], offertes
print("✅ seule Maths 3ème est offerte\n")

print("=== Filtre RAG par classe ===")
emb = FauxClient()._create("m", ["x"]).data[0].embedding
with conn.cursor() as c2:
    pour_3e = rag.rechercher_passages_pertinents(c2, emb, classe_ref_id=classe["3e"], pays="Côte d'Ivoire", seuil_similarite=0.0)
    pour_4e = rag.rechercher_passages_pertinents(c2, emb, classe_ref_id=classe["4e"], pays="Côte d'Ivoire", seuil_similarite=0.0)
    sans_filtre = rag.rechercher_passages_pertinents(c2, emb, pays="Côte d'Ivoire", seuil_similarite=0.0)
assert pour_3e and not pour_4e and sans_filtre, (len(pour_3e), len(pour_4e), len(sans_filtre))
print("✅ la 3ème retrouve son programme, la 4ème non, sans filtre = comportement d'avant\n")

print("=== Classement (PATCH) d'un document ===")
r = client.patch(f"/plateforme/documents/{doc['id']}", json={}, headers=H)
assert r.status_code == 422
r = client.patch(f"/plateforme/documents/{doc['id']}", json={"classe_ref_id": cameroun_classe["3e"]}, headers=H)
assert r.status_code == 422
r = client.patch(f"/plateforme/documents/{doc['id']}", json={"classe_ref_id": classe["4e"], "matiere_id": matiere["SVT"]}, headers=H)
assert r.status_code == 204
r = client.patch("/plateforme/documents/00000000-0000-0000-0000-000000000000", json={"matiere_id": matiere["SVT"]}, headers=H)
assert r.status_code == 404
print("✅ OK\n")

print("=== Un programme sur plusieurs classes ===")
r = client.put(f"/plateforme/documents/{doc['id']}/classes", json={"classes_ref_ids": []}, headers=H)
assert r.status_code == 422
r = client.put(f"/plateforme/documents/{doc['id']}/classes", json={"classes_ref_ids": [classe["3e"], cameroun_classe["3e"]]}, headers=H)
assert r.status_code == 422 and "Côte d'Ivoire" in r.json()["detail"], r.text
r = client.put(f"/plateforme/documents/{doc['id']}/classes", json={"classes_ref_ids": ["00000000-0000-0000-0000-000000000000"]}, headers=H)
assert r.status_code == 404
r = client.put(f"/plateforme/documents/{doc['id']}/classes", json={"classes_ref_ids": [classe["3e"], classe["4e"], classe["5e"]]}, headers=H)
assert r.status_code == 204, r.text
liste_docs = {d["id"]: d for d in client.get("/plateforme/documents", headers=H).json()}
assert liste_docs[doc["id"]]["classe"] == "5ème, 4ème, 3ème" and len(liste_docs[doc["id"]]["classes_ref_ids"]) == 3, liste_docs[doc["id"]]
assert liste_docs[doc["id"]]["matiere_id"] == matiere["SVT"]
offertes = {(m["classe_nom"], m["matiere_nom"]) for m in client.get("/plateforme/matieres-offertes", params={"pays": "Côte d'Ivoire"}, headers=H).json()}
assert {("3ème", "SVT"), ("4ème", "SVT"), ("5ème", "SVT")} <= offertes and ("6ème", "SVT") not in offertes, offertes
with conn.cursor() as c2:
    pour_5e = rag.rechercher_passages_pertinents(c2, emb, classe_ref_id=classe["5e"], pays="Côte d'Ivoire", seuil_similarite=0.0)
    pour_6e = rag.rechercher_passages_pertinents(c2, emb, classe_ref_id=classe["6e"], pays="Côte d'Ivoire", seuil_similarite=0.0)
assert pour_5e and not pour_6e
# un PATCH à classe unique remplace l'ensemble
r = client.patch(f"/plateforme/documents/{doc['id']}", json={"classe_ref_id": classe["4e"]}, headers=H)
assert r.status_code == 204
assert len(client.get("/plateforme/documents", headers=H).json()[0]["classes_ref_ids"]) >= 1
cur.execute("SELECT count(*) FROM documents_classes WHERE document_id = %s", (doc["id"],))
assert cur.fetchone()[0] == 1
print("✅ OK\n")

print("=== Classement automatique par titre ===")
for titre in ("TEST Programme Physique 4ème CI", "TEST Programme Philosophie Terminale A", "TEST Programme général sans classe"):
    cur.execute("INSERT INTO documents_pedagogiques (type_document, pays, titre, statut) VALUES ('programme_officiel', %s, %s, 'indexe')",
                ("Côte d'Ivoire", titre))
r = client.post("/plateforme/documents/classer-automatiquement", headers=H)
assert r.status_code == 200
rapport = r.json()
assert rapport["nombre_classes"] >= 2 and "Côte d'Ivoire — TEST Programme général sans classe" in rapport["sans_correspondance"], rapport
cur.execute("SELECT cr.code FROM documents_pedagogiques d JOIN classes_referentiel cr ON cr.id = d.classe_ref_id "
            "WHERE d.titre = 'TEST Programme Philosophie Terminale A'")
assert cur.fetchone()[0] == "tle"
print("✅ OK\n")

print("=== Import en masse : classe inconnue refusée avant tout téléchargement ===")
r = client.post("/plateforme/documents/import", headers=H, json={"documents": [
    {"titre": "x", "url": "http://invalide.invalid/x.pdf", "matiere": "Mathématiques", "pays": "Côte d'Ivoire", "classe": "9e"}]})
res = r.json()["resultats"][0]
assert res["statut"] == "erreur" and "Classe inconnue" in res["erreur"], res
print("✅ OK\n")

print("=== Grille des matières ===")
maths_3e = [c for c in client.get("/plateforme/referentiel", params={"pays": "Côte d'Ivoire"}, headers=H).json()["config"]
            if c["classe_ref_id"] == classe["3e"]]
rangs = {c["matiere_nom"]: c["rang_priorite"] for c in maths_3e}
assert rangs["Mathématiques"] == 1 and rangs["Français"] == 2
# échange de rangs : Français prend le rang 1 -> Maths passe au 2
r = client.put("/plateforme/config-matieres", headers=H, json={"classe_ref_id": classe["3e"], "matiere_id": matiere["Français"], "rang_priorite": 1})
assert r.status_code == 200 and r.json()["rang_priorite"] == 1, r.text
rangs = {c["matiere_nom"]: c["rang_priorite"] for c in client.get("/plateforme/referentiel", params={"pays": "Côte d'Ivoire"}, headers=H).json()["config"]
         if c["classe_ref_id"] == classe["3e"]}
assert rangs["Mathématiques"] == 2 and rangs["Français"] == 1, rangs
# nouvelle matière sur un rang occupé -> 409 ; sur un rang libre après retrait -> OK
r = client.put("/plateforme/config-matieres", headers=H, json={"classe_ref_id": classe["3e"], "matiere_id": matiere["Technologie"], "rang_priorite": 1})
assert r.status_code == 409, r.text
r = client.delete(f"/plateforme/config-matieres/{classe['3e']}/{matiere['SVT']}", headers=H)
assert r.status_code == 204
r = client.put("/plateforme/config-matieres", headers=H, json={"classe_ref_id": classe["3e"], "matiere_id": matiere["Technologie"], "rang_priorite": 5})
assert r.status_code == 200 and r.json()["matiere_nom"] == "Technologie"
r = client.put("/plateforme/config-matieres", headers=H, json={"classe_ref_id": classe["3e"], "matiere_id": matiere["Technologie"], "rang_priorite": 6})
assert r.status_code == 422, r.status_code
print("✅ OK\n")

print("=== Chapitres ===")
corps = {"classe_ref_id": classe["3e"], "matiere_id": matiere["Mathématiques"],
         "chapitres": [{"titre": "TEST Équations du premier degré"}, {"titre": "TEST Théorème de Thalès"}, {"titre": "  "}]}
r = client.post("/plateforme/chapitres/import", json=corps, headers=H)
assert r.status_code == 201 and [c["titre"] for c in r.json() if c["titre"].startswith("TEST")] == ["TEST Équations du premier degré", "TEST Théorème de Thalès"], r.text
r = client.post("/plateforme/chapitres/import", json=corps, headers=H)  # doublons ignorés
assert len([c for c in r.json() if c["titre"].startswith("TEST")]) == 2
r = client.post("/plateforme/chapitres/import", json={**corps, "chapitres": [{"titre": " "}]}, headers=H)
assert r.status_code == 422
liste = client.get("/plateforme/chapitres", params={"classe_ref_id": classe["3e"], "matiere_id": matiere["Mathématiques"]}, headers=H).json()
assert client.delete(f"/plateforme/chapitres/{liste[0]['id']}", headers=H).status_code == 204
assert client.delete(f"/plateforme/chapitres/{liste[0]['id']}", headers=H).status_code == 404
print("✅ OK\n")

print("=== Accès réservé à l'Admin Plateforme ===")
assert client.get("/plateforme/referentiel").status_code == 401
print("✅ OK\n")

# --- Nettoyage : on restaure la grille de la 3ème et on supprime tout ce que le test a créé
cur.execute("DELETE FROM chapitres WHERE titre LIKE 'TEST %'")
cur.execute("DELETE FROM documents_pedagogiques WHERE titre LIKE 'TEST %'")
_nettoyer_admin()
cur.execute("DELETE FROM config_matieres_pays WHERE classe_ref_id IN (SELECT id FROM classes_referentiel WHERE code = '3e')")
for ligne in GRILLE_3E:
    cur.execute("INSERT INTO config_matieres_pays (pays, classe_ref_id, matiere_id, rang_priorite, actif) VALUES (%s, %s, %s, %s, %s)", ligne)
print("Test référentiel terminé — tout est vert.")
