"""Référentiel scolaire de la plateforme (Oskar V2, lot A) : classes par pays,
matières proposées (priorité + programme disponible), chapitres, classement
des documents du corpus. Réservé à l'Admin Plateforme. Voir migration 017
et docs/SPEC_OSKAR_V2.md (sections 5 et 6)."""
import re

from fastapi import APIRouter, Depends, HTTPException, status

from ..db import get_cursor
from ..deps import get_admin_plateforme_connecte
from ..schemas import (AdminPlateformeConnecte, Referentiel, ClasseReferentiel, MatiereRef,
                        ConfigMatierePays, ModificationConfigMatiere, MatiereOfferte,
                        Chapitre, ImportChapitres, ModificationDocument, ClassesDocument, RapportClassementAuto)

router = APIRouter(prefix="/plateforme", tags=["referentiel"])

# Reconnaissance de la classe dans le titre d'un document ("Programme Maths 3ème CI").
# Ordre : du plus spécifique au plus général. Les chiffres isolés (lookbehind) évitent
# de lire « 13e » comme « 3e ».
_MOTIFS_CLASSE = [
    ("tle", re.compile(r"\b(terminale|tle|term\.?)\b", re.IGNORECASE)),
    ("1ere", re.compile(r"(?<!\d)(1\s*(ère|ere|re|e)\b|premi[eè]re)", re.IGNORECASE)),
    ("2nde", re.compile(r"(?<!\d)(2\s*nde|2\s*de\b|seconde)", re.IGNORECASE)),
    ("3e", re.compile(r"(?<![\d])3\s*(ème|eme|e)\b", re.IGNORECASE)),
    ("4e", re.compile(r"(?<![\d])4\s*(ème|eme|e)\b", re.IGNORECASE)),
    ("5e", re.compile(r"(?<![\d])5\s*(ème|eme|e)\b", re.IGNORECASE)),
    ("6e", re.compile(r"(?<![\d])6\s*(ème|eme|e)\b", re.IGNORECASE)),
]


def deviner_code_classe(titre: str) -> str | None:
    """Retourne le code de classe reconnu dans le titre, ou None si absent ou
    ambigu (plusieurs classes différentes citées : on préfère ne rien deviner)."""
    trouves = {code for code, motif in _MOTIFS_CLASSE if motif.search(titre)}
    return trouves.pop() if len(trouves) == 1 else None


@router.get("/referentiel", response_model=Referentiel)
def lire_referentiel(pays: str | None = None,
                      admin: AdminPlateformeConnecte = Depends(get_admin_plateforme_connecte)):
    with get_cursor() as cur:
        cur.execute(
            "SELECT id, pays, code, nom, cycle, ordre FROM classes_referentiel "
            "WHERE (%s::text IS NULL OR pays = %s::text) ORDER BY pays, ordre",
            (pays, pays),
        )
        classes = [ClasseReferentiel(id=str(i), pays=p, code=c, nom=n, cycle=cy, ordre=o)
                   for i, p, c, n, cy, o in cur.fetchall()]
        cur.execute("SELECT id, nom FROM matieres ORDER BY nom")
        matieres = [MatiereRef(id=str(i), nom=n) for i, n in cur.fetchall()]
        cur.execute(
            """
            SELECT c.pays, c.classe_ref_id, cr.nom, c.matiere_id, m.nom, c.rang_priorite, c.actif,
                   EXISTS (
                       SELECT 1 FROM documents_pedagogiques d
                       JOIN documents_classes dc ON dc.document_id = d.id
                       WHERE d.type_document = 'programme_officiel' AND d.statut = 'indexe'
                         AND d.pays = c.pays AND dc.classe_ref_id = c.classe_ref_id AND d.matiere_id = c.matiere_id
                   )
            FROM config_matieres_pays c
            JOIN classes_referentiel cr ON cr.id = c.classe_ref_id
            JOIN matieres m ON m.id = c.matiere_id
            WHERE (%s::text IS NULL OR c.pays = %s::text)
            ORDER BY c.pays, cr.ordre, c.rang_priorite
            """,
            (pays, pays),
        )
        config = [ConfigMatierePays(pays=p, classe_ref_id=str(ci), classe_nom=cn, matiere_id=str(mi),
                                      matiere_nom=mn, rang_priorite=r, actif=a, programme_disponible=d)
                  for p, ci, cn, mi, mn, r, a, d in cur.fetchall()]
    return Referentiel(classes=classes, matieres=matieres, config=config)


@router.put("/config-matieres", response_model=ConfigMatierePays)
def definir_matiere_prioritaire(payload: ModificationConfigMatiere,
                                  admin: AdminPlateformeConnecte = Depends(get_admin_plateforme_connecte)):
    """Ajoute ou modifie une matière dans la grille d'une classe. Si le rang
    demandé est déjà pris par une autre matière de la même classe, les deux
    échangent leur rang (aucune matière n'est perdue silencieusement)."""
    with get_cursor(commit=True) as cur:
        cur.execute("SELECT pays FROM classes_referentiel WHERE id = %s", (payload.classe_ref_id,))
        row = cur.fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Classe inconnue")
        pays = row[0]
        cur.execute("SELECT 1 FROM matieres WHERE id = %s", (payload.matiere_id,))
        if cur.fetchone() is None:
            raise HTTPException(status_code=404, detail="Matière inconnue")

        cur.execute(
            "SELECT id, rang_priorite FROM config_matieres_pays WHERE classe_ref_id = %s AND matiere_id = %s",
            (payload.classe_ref_id, payload.matiere_id),
        )
        existante = cur.fetchone()
        cur.execute(
            "SELECT id FROM config_matieres_pays WHERE classe_ref_id = %s AND rang_priorite = %s",
            (payload.classe_ref_id, payload.rang_priorite),
        )
        occupant = cur.fetchone()

        if occupant is not None and (existante is None or occupant[0] != existante[0]):
            if existante is not None:
                # Échange de rangs : la contrainte d'unicité est différée (migration 017),
                # elle n'est vérifiée qu'au commit, donc les deux mises à jour passent.
                cur.execute("UPDATE config_matieres_pays SET rang_priorite = %s, actif = %s, updated_at = now() WHERE id = %s",
                            (payload.rang_priorite, payload.actif, existante[0]))
                cur.execute("UPDATE config_matieres_pays SET rang_priorite = %s, updated_at = now() WHERE id = %s",
                            (existante[1], occupant[0]))
            else:
                raise HTTPException(status_code=409, detail="Ce rang est déjà occupé par une autre matière : "
                                                              "choisissez un rang libre ou modifiez d'abord cette matière")
        elif existante is not None:
            cur.execute("UPDATE config_matieres_pays SET rang_priorite = %s, actif = %s, updated_at = now() WHERE id = %s",
                        (payload.rang_priorite, payload.actif, existante[0]))
        else:
            cur.execute(
                "INSERT INTO config_matieres_pays (pays, classe_ref_id, matiere_id, rang_priorite, actif) VALUES (%s, %s, %s, %s, %s)",
                (pays, payload.classe_ref_id, payload.matiere_id, payload.rang_priorite, payload.actif),
            )

    ref = lire_referentiel(pays=pays, admin=admin)
    for c in ref.config:
        if c.classe_ref_id == payload.classe_ref_id and c.matiere_id == payload.matiere_id:
            return c
    raise HTTPException(status_code=500, detail="Configuration introuvable après enregistrement")


@router.delete("/config-matieres/{classe_ref_id}/{matiere_id}", status_code=status.HTTP_204_NO_CONTENT)
def retirer_matiere_de_la_grille(classe_ref_id: str, matiere_id: str,
                                   admin: AdminPlateformeConnecte = Depends(get_admin_plateforme_connecte)):
    with get_cursor(commit=True) as cur:
        cur.execute("DELETE FROM config_matieres_pays WHERE classe_ref_id = %s AND matiere_id = %s RETURNING id",
                    (classe_ref_id, matiere_id))
        if cur.fetchone() is None:
            raise HTTPException(status_code=404, detail="Matière absente de la grille de cette classe")


@router.get("/matieres-offertes", response_model=list[MatiereOfferte])
def matieres_offertes(pays: str, classe_ref_id: str | None = None,
                        admin: AdminPlateformeConnecte = Depends(get_admin_plateforme_connecte)):
    """Ce que verrait réellement un parent : matières actives ET dont le
    programme officiel est indexé pour cette classe."""
    with get_cursor() as cur:
        cur.execute(
            "SELECT classe_ref_id, classe_nom, matiere_id, matiere_nom, rang_priorite FROM v_matieres_offertes "
            "WHERE pays = %s AND (%s::uuid IS NULL OR classe_ref_id = %s::uuid) ORDER BY classe_nom, rang_priorite",
            (pays, classe_ref_id, classe_ref_id),
        )
        return [MatiereOfferte(classe_ref_id=str(ci), classe_nom=cn, matiere_id=str(mi), matiere_nom=mn, rang_priorite=r)
                for ci, cn, mi, mn, r in cur.fetchall()]


# ---------------------------------------------------------------------------
# Chapitres
# ---------------------------------------------------------------------------

@router.get("/chapitres", response_model=list[Chapitre])
def lister_chapitres(classe_ref_id: str, matiere_id: str,
                       admin: AdminPlateformeConnecte = Depends(get_admin_plateforme_connecte)):
    with get_cursor() as cur:
        cur.execute(
            "SELECT id, pays, classe_ref_id, matiere_id, ordre, titre FROM chapitres "
            "WHERE classe_ref_id = %s AND matiere_id = %s ORDER BY ordre, titre",
            (classe_ref_id, matiere_id),
        )
        return [Chapitre(id=str(i), pays=p, classe_ref_id=str(c), matiere_id=str(m), ordre=o, titre=t)
                for i, p, c, m, o, t in cur.fetchall()]


@router.post("/chapitres/import", response_model=list[Chapitre], status_code=status.HTTP_201_CREATED)
def importer_chapitres(payload: ImportChapitres,
                         admin: AdminPlateformeConnecte = Depends(get_admin_plateforme_connecte)):
    """Ajoute une liste de chapitres (relue par un humain) pour une classe et
    une matière. Un titre déjà présent est ignoré (pas de doublon). L'ordre
    est celui de la liste, à la suite des chapitres existants."""
    titres = [c.titre.strip() for c in payload.chapitres if c.titre.strip()]
    if not titres:
        raise HTTPException(status_code=422, detail="Aucun titre de chapitre fourni")

    with get_cursor(commit=True) as cur:
        cur.execute("SELECT pays FROM classes_referentiel WHERE id = %s", (payload.classe_ref_id,))
        row = cur.fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Classe inconnue")
        pays = row[0]
        cur.execute("SELECT 1 FROM matieres WHERE id = %s", (payload.matiere_id,))
        if cur.fetchone() is None:
            raise HTTPException(status_code=404, detail="Matière inconnue")

        cur.execute("SELECT COALESCE(MAX(ordre), 0) FROM chapitres WHERE classe_ref_id = %s AND matiere_id = %s",
                    (payload.classe_ref_id, payload.matiere_id))
        ordre = cur.fetchone()[0]
        for titre in titres:
            ordre += 1
            cur.execute(
                "INSERT INTO chapitres (pays, classe_ref_id, matiere_id, ordre, titre) VALUES (%s, %s, %s, %s, %s) "
                "ON CONFLICT (classe_ref_id, matiere_id, titre) DO NOTHING",
                (pays, payload.classe_ref_id, payload.matiere_id, ordre, titre),
            )

    return lister_chapitres(payload.classe_ref_id, payload.matiere_id, admin)


@router.delete("/chapitres/{chapitre_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer_chapitre(chapitre_id: str, admin: AdminPlateformeConnecte = Depends(get_admin_plateforme_connecte)):
    with get_cursor(commit=True) as cur:
        cur.execute("DELETE FROM chapitres WHERE id = %s RETURNING id", (chapitre_id,))
        if cur.fetchone() is None:
            raise HTTPException(status_code=404, detail="Chapitre introuvable")


# ---------------------------------------------------------------------------
# Classement des documents du corpus (sans les ré-indexer)
# ---------------------------------------------------------------------------

@router.patch("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def classer_document(document_id: str, payload: ModificationDocument,
                       admin: AdminPlateformeConnecte = Depends(get_admin_plateforme_connecte)):
    """Renseigne la matière et/ou la classe d'un programme officiel déjà
    indexé, sans toucher à ses passages ni à ses embeddings (pas de nouvel
    appel Mistral). Sert à classer les documents importés avant la
    migration 017 et à corriger le document sans matière."""
    if payload.matiere_id is None and payload.classe_ref_id is None:
        raise HTTPException(status_code=422, detail="Rien à modifier")
    with get_cursor(commit=True) as cur:
        cur.execute("SELECT pays FROM documents_pedagogiques WHERE id = %s AND type_document = 'programme_officiel'",
                    (document_id,))
        row = cur.fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Document introuvable")
        pays_doc = row[0]
        if payload.classe_ref_id is not None:
            cur.execute("SELECT pays FROM classes_referentiel WHERE id = %s", (payload.classe_ref_id,))
            c = cur.fetchone()
            if c is None:
                raise HTTPException(status_code=404, detail="Classe inconnue")
            if c[0] != pays_doc:
                raise HTTPException(status_code=422, detail=f"Cette classe appartient à {c[0]}, le document à {pays_doc}")
            cur.execute("UPDATE documents_pedagogiques SET classe_ref_id = %s WHERE id = %s", (payload.classe_ref_id, document_id))
            # Une seule classe demandée : elle remplace l'ensemble des classes du document.
            cur.execute("DELETE FROM documents_classes WHERE document_id = %s", (document_id,))
            cur.execute("INSERT INTO documents_classes (document_id, classe_ref_id) VALUES (%s, %s)", (document_id, payload.classe_ref_id))
        if payload.matiere_id is not None:
            cur.execute("SELECT 1 FROM matieres WHERE id = %s", (payload.matiere_id,))
            if cur.fetchone() is None:
                raise HTTPException(status_code=404, detail="Matière inconnue")
            cur.execute("UPDATE documents_pedagogiques SET matiere_id = %s WHERE id = %s", (payload.matiere_id, document_id))


@router.put("/documents/{document_id}/classes", status_code=status.HTTP_204_NO_CONTENT)
def definir_classes_document(document_id: str, payload: ClassesDocument,
                               admin: AdminPlateformeConnecte = Depends(get_admin_plateforme_connecte)):
    """Rattache un programme à une ou plusieurs classes du même pays (ex : un
    PDF couvrant la 6ème, 5ème, 4ème et 3ème). Remplace l'ensemble précédent ;
    la première classe de la liste devient la classe principale. Ne ré-indexe rien."""
    ids = list(dict.fromkeys(payload.classes_ref_ids))
    with get_cursor(commit=True) as cur:
        cur.execute("SELECT pays FROM documents_pedagogiques WHERE id = %s AND type_document = 'programme_officiel'", (document_id,))
        row = cur.fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Document introuvable")
        cur.execute("SELECT id, pays FROM classes_referentiel WHERE id = ANY(%s::uuid[])", (ids,))
        trouvees = {str(i): p for i, p in cur.fetchall()}
        if len(trouvees) != len(ids):
            raise HTTPException(status_code=404, detail="Une des classes est inconnue")
        autres = {p for p in trouvees.values() if p != row[0]}
        if autres:
            raise HTTPException(status_code=422, detail=f"Les classes doivent appartenir à {row[0]} (reçu : {', '.join(sorted(autres))})")
        cur.execute("DELETE FROM documents_classes WHERE document_id = %s", (document_id,))
        for cid in ids:
            cur.execute("INSERT INTO documents_classes (document_id, classe_ref_id) VALUES (%s, %s)", (document_id, cid))
        cur.execute("UPDATE documents_pedagogiques SET classe_ref_id = %s WHERE id = %s", (ids[0], document_id))


@router.post("/documents/classer-automatiquement", response_model=RapportClassementAuto)
def classer_automatiquement(admin: AdminPlateformeConnecte = Depends(get_admin_plateforme_connecte)):
    """Pour chaque programme officiel sans classe, cherche la classe dans le
    titre. Ne devine jamais en cas de doute (titre sans classe, ou citant
    plusieurs classes) : ces documents sont listés pour un classement manuel."""
    sans_correspondance = []
    nombre = 0
    with get_cursor(commit=True) as cur:
        cur.execute("SELECT id, titre, pays FROM documents_pedagogiques "
                    "WHERE type_document = 'programme_officiel' AND NOT EXISTS "
                    "(SELECT 1 FROM documents_classes dc WHERE dc.document_id = documents_pedagogiques.id) ORDER BY created_at")
        for doc_id, titre, pays in cur.fetchall():
            code = deviner_code_classe(titre)
            cible = None
            if code is not None:
                cur.execute("SELECT id FROM classes_referentiel WHERE pays = %s AND code = %s", (pays, code))
                cible = cur.fetchone()
            if cible is None:
                sans_correspondance.append(f"{pays} — {titre}")
                continue
            cur.execute("UPDATE documents_pedagogiques SET classe_ref_id = %s WHERE id = %s", (cible[0], doc_id))
            cur.execute("INSERT INTO documents_classes (document_id, classe_ref_id) VALUES (%s, %s) ON CONFLICT DO NOTHING", (doc_id, cible[0]))
            nombre += 1
    return RapportClassementAuto(nombre_classes=nombre, sans_correspondance=sans_correspondance)
