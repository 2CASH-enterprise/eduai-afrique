-- Migration 018 : un programme officiel peut couvrir plusieurs classes
-- (ex : « Programme de Mathématiques Cameroun 6, 5, 4, 3 », un seul PDF de
-- 384 pages), et classes du Sénégal pour classer le corpus déjà importé.
-- À lancer avec le compte propriétaire des tables (postgres), comme 017.
--
-- documents_pedagogiques.classe_ref_id reste la classe « principale »
-- (affichage) ; documents_classes est la source de vérité pour savoir à
-- quelles classes un document s'applique (vue des matières offertes, RAG).

-- 1. Classes du Sénégal (mêmes codes génériques ; séries du lycée à confirmer).
INSERT INTO classes_referentiel (pays, code, nom, cycle, ordre)
SELECT 'Sénégal', code, nom, cycle, ordre FROM classes_referentiel WHERE pays = 'Côte d''Ivoire'
ON CONFLICT (pays, code) DO NOTHING;

-- 2. Rattachement document <-> classes.
CREATE TABLE IF NOT EXISTS documents_classes (
    document_id     UUID NOT NULL REFERENCES documents_pedagogiques(id) ON DELETE CASCADE,
    classe_ref_id   UUID NOT NULL REFERENCES classes_referentiel(id) ON DELETE CASCADE,
    PRIMARY KEY (document_id, classe_ref_id)
);
CREATE INDEX IF NOT EXISTS idx_documents_classes_classe ON documents_classes(classe_ref_id);

INSERT INTO documents_classes (document_id, classe_ref_id)
SELECT id, classe_ref_id FROM documents_pedagogiques WHERE classe_ref_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- 3. Vue des matières offertes : s'appuie maintenant sur documents_classes.
CREATE OR REPLACE VIEW v_matieres_offertes AS
SELECT c.pays, c.classe_ref_id, cr.code AS classe_code, cr.nom AS classe_nom,
       c.matiere_id, m.nom AS matiere_nom, c.rang_priorite
FROM config_matieres_pays c
JOIN classes_referentiel cr ON cr.id = c.classe_ref_id
JOIN matieres m ON m.id = c.matiere_id
WHERE c.actif = true
  AND EXISTS (
      SELECT 1
      FROM documents_pedagogiques d
      JOIN documents_classes dc ON dc.document_id = d.id
      WHERE d.type_document = 'programme_officiel'
        AND d.statut = 'indexe'
        AND d.pays = c.pays
        AND d.matiere_id = c.matiere_id
        AND dc.classe_ref_id = c.classe_ref_id
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON documents_classes TO eduai_app;
GRANT SELECT ON v_matieres_offertes TO eduai_app;
