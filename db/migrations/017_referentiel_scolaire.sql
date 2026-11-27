-- Migration 017 : référentiel scolaire de la plateforme (Oskar V2, lot A).
-- Voir docs/SPEC_OSKAR_V2.md, sections 5 et 6.
--
-- Pourquoi : la table `niveaux` existante est propre à chaque établissement
-- (cycle -> établissement). Un programme officiel (etablissement_id NULL)
-- ne peut donc pas s'y rattacher proprement : c'est pourquoi les documents
-- importés n'avaient aucun niveau. On crée un référentiel de classes
-- indépendant des établissements, par pays.
--
-- Les anciennes colonnes (niveau_id, etc.) ne sont PAS touchées : le module
-- Enseignant continue de fonctionner à l'identique.

-- 1. Classes du référentiel (par pays). Codes génériques uniquement : les
--    séries du lycée (A, C, D, E, TI...) varient selon le pays et sont à
--    confirmer pays par pays avant d'être ajoutées.
CREATE TABLE IF NOT EXISTS classes_referentiel (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pays        TEXT NOT NULL,
    code        TEXT NOT NULL,                       -- '6e', '3e', '2nde', '1ere', 'tle'
    nom         TEXT NOT NULL,                       -- libellé affiché
    cycle       TEXT NOT NULL CHECK (cycle IN ('college', 'lycee')),
    ordre       INTEGER NOT NULL,
    UNIQUE (pays, code)
);

INSERT INTO classes_referentiel (pays, code, nom, cycle, ordre)
SELECT p.pays, c.code, c.nom, c.cycle, c.ordre
FROM (VALUES ('Côte d''Ivoire'), ('Cameroun')) AS p(pays)
CROSS JOIN (VALUES
    ('6e',   '6ème',      'college', 1),
    ('5e',   '5ème',      'college', 2),
    ('4e',   '4ème',      'college', 3),
    ('3e',   '3ème',      'college', 4),
    ('2nde', 'Seconde',   'lycee',   5),
    ('1ere', 'Première',  'lycee',   6),
    ('tle',  'Terminale', 'lycee',   7)
) AS c(code, nom, cycle, ordre)
ON CONFLICT (pays, code) DO NOTHING;

-- 2. Matière manquante identifiée le 27/11 (absente de la base de production).
INSERT INTO matieres (nom, code) VALUES ('Technologie', 'TECH')
ON CONFLICT (nom) DO NOTHING;

-- 3. Les documents peuvent être rattachés à une classe du référentiel.
--    Nullable : les documents existants seront classés ensuite (endpoint de
--    classement automatique par titre, ou correction manuelle).
ALTER TABLE documents_pedagogiques
    ADD COLUMN IF NOT EXISTS classe_ref_id UUID REFERENCES classes_referentiel(id);
CREATE INDEX IF NOT EXISTS idx_documents_classe_ref ON documents_pedagogiques(classe_ref_id);

-- 4. Configuration des matières proposées, par pays et par classe.
--    rang_priorite : 1 (la plus importante) à 5. Une matière n'est OFFERTE
--    que si elle est active ET qu'un programme officiel indexé existe pour
--    (pays, classe, matière) -- voir la vue v_matieres_offertes.
CREATE TABLE IF NOT EXISTS config_matieres_pays (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pays            TEXT NOT NULL,
    classe_ref_id   UUID NOT NULL REFERENCES classes_referentiel(id) ON DELETE CASCADE,
    matiere_id      UUID NOT NULL REFERENCES matieres(id) ON DELETE CASCADE,
    rang_priorite   INTEGER NOT NULL CHECK (rang_priorite BETWEEN 1 AND 5),
    actif           BOOLEAN NOT NULL DEFAULT true,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (classe_ref_id, matiere_id),
    -- différée : permet d'échanger deux rangs dans une même transaction
    UNIQUE (classe_ref_id, rang_priorite) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX IF NOT EXISTS idx_config_matieres_pays ON config_matieres_pays(pays);

-- Grille de départ : PROPOSITION commerciale et pédagogique, pas une
-- transcription vérifiée des programmes (spec §5). Sans effet tant qu'aucun
-- programme correspondant n'est indexé. Modifiable via l'API plateforme.
INSERT INTO config_matieres_pays (pays, classe_ref_id, matiere_id, rang_priorite)
SELECT cr.pays, cr.id, m.id, g.rang
FROM classes_referentiel cr
JOIN (VALUES
    ('6e',   'Mathématiques', 1), ('6e',   'Français', 2), ('6e',   'Anglais', 3), ('6e',   'SVT', 4), ('6e',   'Technologie', 5),
    ('5e',   'Mathématiques', 1), ('5e',   'Français', 2), ('5e',   'Anglais', 3), ('5e',   'SVT', 4), ('5e',   'Technologie', 5),
    ('4e',   'Mathématiques', 1), ('4e',   'Français', 2), ('4e',   'Anglais', 3), ('4e',   'Physique-Chimie', 4), ('4e',   'SVT', 5),
    ('3e',   'Mathématiques', 1), ('3e',   'Français', 2), ('3e',   'Anglais', 3), ('3e',   'Physique-Chimie', 4), ('3e',   'SVT', 5),
    ('2nde', 'Mathématiques', 1), ('2nde', 'Physique-Chimie', 2), ('2nde', 'SVT', 3), ('2nde', 'Français', 4), ('2nde', 'Anglais', 5),
    ('1ere', 'Mathématiques', 1), ('1ere', 'Physique-Chimie', 2), ('1ere', 'SVT', 3), ('1ere', 'Français', 4), ('1ere', 'Anglais', 5),
    ('tle',  'Mathématiques', 1), ('tle',  'Physique-Chimie', 2), ('tle',  'SVT', 3), ('tle',  'Philosophie', 4), ('tle',  'Anglais', 5)
) AS g(code, matiere_nom, rang) ON g.code = cr.code
JOIN matieres m ON m.nom = g.matiere_nom
-- (pas d'ON CONFLICT : la contrainte de rang est différée, voir plus haut)
WHERE NOT EXISTS (SELECT 1 FROM config_matieres_pays x WHERE x.classe_ref_id = cr.id)
;

-- 5. Chapitres (catalogue proposé aux parents/élèves).
CREATE TABLE IF NOT EXISTS chapitres (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pays                TEXT NOT NULL,
    classe_ref_id       UUID NOT NULL REFERENCES classes_referentiel(id) ON DELETE CASCADE,
    matiere_id          UUID NOT NULL REFERENCES matieres(id) ON DELETE CASCADE,
    ordre               INTEGER NOT NULL DEFAULT 0,
    titre               TEXT NOT NULL,
    document_source_id  UUID REFERENCES documents_pedagogiques(id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (classe_ref_id, matiere_id, titre)
);
CREATE INDEX IF NOT EXISTS idx_chapitres_lookup ON chapitres(classe_ref_id, matiere_id, ordre);

-- 6. Vue : matières réellement offertes (active + programme indexé).
CREATE OR REPLACE VIEW v_matieres_offertes AS
SELECT c.pays, c.classe_ref_id, cr.code AS classe_code, cr.nom AS classe_nom,
       c.matiere_id, m.nom AS matiere_nom, c.rang_priorite
FROM config_matieres_pays c
JOIN classes_referentiel cr ON cr.id = c.classe_ref_id
JOIN matieres m ON m.id = c.matiere_id
WHERE c.actif = true
  AND EXISTS (
      SELECT 1 FROM documents_pedagogiques d
      WHERE d.type_document = 'programme_officiel'
        AND d.statut = 'indexe'
        AND d.pays = c.pays
        AND d.classe_ref_id = c.classe_ref_id
        AND d.matiere_id = c.matiere_id
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON classes_referentiel, config_matieres_pays, chapitres TO eduai_app;
GRANT SELECT ON v_matieres_offertes TO eduai_app;
