# Oskar V2 — Spécification fonctionnelle et technique

*Version 0.3 du 27/11/2026 — les trois choix du §2 sont confirmés ; à valider avant tout code.*
*Note de méthode : le dépôt n'était pas présent dans l'environnement de rédaction ; les éléments d'« existant » ci-dessous viennent de l'historique des travaux et des requêtes de production du 27/11. À recouper avec le dépôt avant chaque lot.*

---

## 1. Vision

Oskar passe d'un **outil pour enseignants** à un **service de soutien scolaire (« le répétiteur ») pour parents et élèves**, dont **WhatsApp est la porte d'entrée** et l'**espace web le lieu de travail**.

- Positionnement public : « soutien scolaire Oskar », jamais « agent IA » ni « chatbot » (clause Meta « AI Providers »).
- Promesse : comprendre, mémoriser, s'entraîner, s'évaluer, progresser, sur le programme officiel du pays.
- Le module Enseignant est **masqué** (réactivable ; futur « Oskar Studio » pour la validation/audit interne).
- On réutilise l'existant : RAG, Mistral, génération, export PDF, crédits, administration plateforme, monitoring. **Pas de reconstruction.**

## 2. Périmètre

| Élément | Décision |
|---|---|
| Pays phase 1 | Côte d'Ivoire, Cameroun (Sénégal ensuite) |
| Cycles | Collège et lycée |
| Matières | 3 à 5 par classe, grille configurable (§5) |
| Choix du chapitre | Liste WhatsApp ou saisie libre rapprochée du corpus (RAG) |
| Livraison | Liens (dossier web), PDF imprimable ; l'élève peut déposer son travail |
| Validation initiale | IA + garde-fous (§8), validation enseignante par échantillonnage ensuite |

**Confirmés par le porteur le 27/11/2026 :**
1. ✅ Périmètre MVP : dossier noyau par chapitre (et non 20 livrables d'emblée).
2. ✅ Correction par photo dès le pilote, avec confirmation de la transcription par l'élève et note « indicative ».
3. ✅ Accès de l'enfant par appareil autorisé (max 2 par profil).

## 3. Utilisateurs et identité

- **Parent** : seul titulaire du canal WhatsApp ; consentement enregistré (date, version des CGU, numéro). Acheteur.
- **Élève** : profil enfant rattaché au parent. Données minimales : prénom, classe, pays (+ matières choisies, progression). Pas de photo, pas de position, pas d'école nominative.
- **Principe** : l'enfant n'utilise jamais le WhatsApp du parent.
  - L'enfant travaille sur le **lien web** (téléphone du parent un instant, impression, ou appareil autorisé).
  - **Appareil autorisé** : code court affiché sur le téléphone du parent, limité dans le temps, révocable, max 2 appareils par profil. L'appareil n'accède qu'au profil de l'enfant.
  - **À partir de 13 ans** : numéro WhatsApp propre possible, avec consentement parental.
- Résultats visibles d'abord dans l'espace web parent ; notification WhatsApp facultative (hors fenêtre 24 h = modèle payant).

## 4. Parcours cible

1. Le parent écrit à Oskar (lien `wa.me`, QR, publicité « clic vers WhatsApp »). **Jamais de message sortant non sollicité.**
2. Création du profil (pays, classe, élève) : formulaire WhatsApp ou questions à listes/boutons (repli).
3. Menu : Réviser une leçon · M'entraîner · Corriger ma copie.
4. Matière (liste) → chapitre (liste, ou titre saisi) → **dossier**.
5. Réponse : bouton-lien « Ouvrir mon dossier », « Télécharger le PDF ».
6. L'élève travaille en ligne ou sur papier ; il saisit ses réponses ou dépose une photo.
7. Correction, note indicative, conseils, remédiation proposée ; bilan visible du parent.

Règles de messagerie : une réponse = un message ; pas d'accusé « je réfléchis » séparé ; plafond de messages par élève/jour ; repli cartes → liste → boutons → texte.

## 5. Référentiel pédagogique

Nouvelle configuration par **pays × classe × matière** :
- `rang_priorite` (1 à 5) ;
- `programme_disponible` (booléen, issu du corpus) ;
- une matière n'est **proposée que si** elle est prioritaire **et** disponible.

Grille de départ (proposition, à confirmer pays par pays, noms de séries/matières à vérifier) : 6e–5e (maths, français, anglais, sciences, technologie) ; 4e–3e (maths, français, anglais, physique-chimie, SVT) ; lycée scientifique (maths, PC, SVT, français, anglais) ; littéraire (français/philosophie, langues, histoire-géo, maths). Pilote : 3 à 5 matières par classe. Matière manquante en base : **Technologie** (à créer).

**Chapitres** : table `chapitres` (pays, niveau, matière, ordre, titre, compétences, passages RAG sources), extraite à l'indexation puis relue.

## 6. Corpus

- Le **niveau** n'était pas stocké sur `documents_pedagogiques` à l'import. La table `niveaux` étant propre à chaque établissement, on utilise un référentiel `classes_referentiel` par pays (migration 017) et `documents_pedagogiques.classe_ref_id`.
- Formulaire manuel de dépôt : ajouter **matière + niveau obligatoires**.
- Les programmes déjà indexés sont **classés en place** (classement automatique par titre + correction manuelle), sans ré-import ni nouvel appel Mistral. Corriger le document ivoirien sans matière.
- Cameroun : aucun document aujourd'hui ; téléchargement manuel (liens MINESEC à jeton unique), hors TODO.
- Sénégal : hors phase 1.

## 7. Dossier pédagogique et « usine de contenus »

**Dossier par chapitre** (MVP noyau) : objectifs, résumé/cours, notions, exemples corrigés, fiche de mémorisation, exercices en 4 niveaux (découverte, application, approfondissement, évaluation), évaluation, corrigé détaillé **séparé**, barème, conseils aux parents, programme de révision.

**Mutualisation** : demande → le dossier existe ? livrer ; sinon générer, contrôler, stocker, servir. Contenus **structurés** (indépendants du PDF), versionnés (programme, modèle, date).

| Contenu | Production |
|---|---|
| Cours, fiches, flashcards | Préconstruits |
| QCM, exercices standards | Banque de questions |
| Calculs maths/physique | Générateurs déterministes existants (`pipeline/`) |
| Correction, remédiation, explication d'erreur | IA à la demande |

Montée en charge progressive : produire d'abord les chapitres des classes/matières prioritaires, mesurer l'usage avant de multiplier. Enrichissements (cartes mentales, révision espacée, packs examen, audio) = V1.1/V2.

## 8. Qualité et confiance

Contrôles cumulés : conformité aux passages RAG ; seconde passe IA indépendante ; **calculs vérifiés par Python/SymPy** ; résolution indépendante des corrigés ; contrôle des QCM (réponse unique, ambiguïté) ; traçabilité (sources, version, modèle) ; bouton **« Signaler une erreur »** avec retrait temporaire du contenu signalé ; audit par échantillonnage (enseignants partenaires, via le module masqué).

Statuts affichés : *généré par IA* → *contrôlé automatiquement* → *validé par un enseignant*. La seconde passe IA seule n'est pas considérée comme une validation.

## 9. Correction et suivi

- Automatique : QCM, vrai/faux, réponses numériques (MVP).
- Réponses saisies : texte et calculs (MVP).
- **Photo** (confirmé) : OCR, **transcription montrée à l'élève pour confirmation**, note affichée comme « **indicative** » ; copie illisible → demande de nouvelle photo. Figures/géométrie complexes : phase suivante. Photos supprimées après traitement (durée écrite).
- La correction déclenche une **remédiation** (nouvelles explications et exercices ciblés).
- Parent : bilan hebdomadaire (temps, exercices, réussite, progression, conseil), d'abord web/e-mail.

## 10. WhatsApp et prérequis techniques

- Cloud API officielle uniquement ; **numéro dédié Oskar**, WABA séparé dans le portefeuille AgenC'AI (analyse Bob du 27/11, à revérifier chez Meta).
- Webhook : **HTTPS valide obligatoire** (domaine non acheté : **bloquant**, point 10 du TODO), signature `X-Hub-Signature-256`, réponse 200 rapide, tâches en arrière-plan, idempotence par `wamid`, lecture des statuts `failed`.
- Liens à jeton : usage unique, échangés **au clic sur un bouton** (pas au chargement, à cause des aperçus), jamais journalisés ; les dossiers ne sont pas accessibles par liens publics permanents.
- Fenêtre 24 h ; messages de service facturés au-delà de 1 000 gratuits/numéro/mois (depuis 01/10/2026) ; budget à chiffrer.
- **Statut Meta (27/11/2026)** : réponse reçue du support, **non contraignante** (probablement automatisée ; texte encore daté « à venir au 15/01/2026 »). Elle juge la description cohérente avec une IA *secondaire* au service d'éducation, mais rappelle que Meta décide seule. Conservée comme preuve ; confirmation écrite ferme demandée par relance.
- **Engagements pris auprès de Meta, à tenir** : relais humain visible (contact support réel dès le pilote) ; refus des sujets hors scolarité ; l'utilisateur écrit toujours en premier, aucun message sortant non sollicité ni modèle marketing vers un mineur ; mention sobre de l'usage de l'IA (« contenus préparés avec l'aide de l'IA et contrôlés ») dans le profil WhatsApp et les CGU.
- **Question écrite à Meta** sur la conformité du cas d'usage avant investissement lourd. Le web reste pleinement fonctionnel (canal de secours).
- Journaux sans contenu de message, numéros masqués.

## 11. Conformité

CGU et politique de confidentialité à rédiger (mineurs, parents, IA, durées, sous-traitants dont Mistral) ; déclaration ARTCI (loi CI 2013-450) ; Cameroun loi 2024/017 (transferts hors Cameroun à encadrer) ; procédure détresse (réponse fixe + alerte humaine) ; effacement (« oublie-moi », compte famille). À faire valider par un juriste **avant ouverture**.

## 12. Modèle de données (ajouts)

`familles`/`parents` (téléphone, consentement), `profils_eleves` (parent, prénom, classe, pays), `appareils_autorises`, `config_matieres_pays`, `chapitres`, `dossiers` (+ `elements_dossier` structurés, version, statut de confiance, sources), `banque_questions`, `soumissions` (saisie/photo, transcription confirmée), `corrections`, `signalements`, `journal_messages` (compteurs/coûts, sans contenu), `liens_acces` (jetons à usage unique). Migration prévue : 017+ ; ajout du niveau aux documents.

## 13. Découpage de livraison

1. **Lot A — Référentiel et corpus** *(fait et déployé le 27/11, migrations 017 et 018, voir TODO 26)* : référentiel de classes par pays (la table `niveaux` étant propre à chaque établissement), classe sur les documents, formulaire avec matière/classe obligatoires, config pays×classe×matière, chapitres, classement des documents en place (sans ré-import).
2. **Lot B — Moteur de dossier** : génération, contrôles, stockage mutualisé, page web de dossier, export PDF. *Sans WhatsApp.*
3. **Lot C — Espace élève/parent web** : profils, appareils autorisés, saisie des réponses, correction auto, signalement.
4. **Lot D — WhatsApp** (après HTTPS + réponse Meta) : webhook, parcours, liens à jeton, plafonds.
5. **Lot E — Correction photo, remédiation, bilan parent, Mobile Money**, pilote 20 à 50 familles.

## 14. Risques ouverts

Éligibilité Meta (zone grise) ; domaine/HTTPS ; corpus Cameroun absent ; coût WhatsApp (~1–2 $/élève actif/mois estimé par Bob) et coût IA (estimation ~18,9 FCFA/dossier = hypothèse, hors OCR et régénérations) ; fiabilité OCR manuscrit ; textes juridiques ; prix du pilote ; règle de parrainage encore en discussion.

## 15. Estimation du coût IA (hypothèses, à confirmer avec le contrat Mistral)

Élève actif type : 8 dossiers, 20 corrections saisies, 8 copies photo (3 pages), 6 remédiations, 5 séries, 4 bilans parent par mois.
- Régime mutualisé (~100 élèves par dossier) : **~60 FCFA/mois, ~80 FCFA avec +30 % de régénérations et contrôles**.
- Pilote (20–50 familles, peu de mutualisation) : **~230–260 FCFA/mois**.
- Le coût WhatsApp (~600–1 200 FCFA/élève actif/mois selon l'analyse Bob) domine le coût IA.
