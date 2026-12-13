# Business Operations Hub

**Une application web pour les équipes support, après-vente et administration qui gèrent les demandes de clients professionnels.** Elle centralise les demandes, leur affectation et leurs échéances. Les agents peuvent aussi contrôler les factures et dossiers de garantie associés.

[Lancer la démo](#lancer-le-projet) · [Voir les écrans](#aperçu) · [Consulter la documentation](#documentation)

## Un cas concret

Un client signale une panne sur un produit sous garantie. Un agent enregistre la demande. L’application propose une catégorie, une priorité et une équipe. L’agent vérifie le tri, puis importe le dossier de garantie. L’application lit le PDF, extrait les champs et signale les incohérences. L’agent corrige ou valide les informations et rattache le document à la demande. Le responsable peut suivre les demandes ouvertes, les retards et la charge des équipes.

![File de demandes avec priorités, échéances et charge par équipe](docs/screenshots/demandes-liste.jpg)

C’est un projet personnel de portfolio inspiré de situations rencontrées en support B2B. La démo utilise des données fictives et se décline dans la distribution B2B, l’automobile et l’industrie.

## Ce que couvre le projet

| Module | Ce qu’on peut faire | État |
|---|---|---|
| Demandes | Enregistrer, trier et affecter les demandes, suivre les délais et consulter l’historique. | Disponible |
| Documents | Importer des factures et des dossiers de garantie, contrôler les champs extraits et rattacher les PDF aux demandes. | Disponible |
| Assistant | Rechercher dans les procédures internes et obtenir des réponses avec leurs sources. | Prévu |
| Pilotage | Réunir les indicateurs des modules dans un tableau de bord commun et un rapport Power BI. | Prévu |

L’accès est géré par compte et par rôle. Les décisions et les actions sensibles sont tracées.

## Aperçu

| Proposition de tri à valider | Extraction d’une facture |
| --- | --- |
| ![Catégorie, priorité et équipe proposées avec les choix d’acceptation, de correction et de rejet](docs/screenshots/demandes-proposition-tri.jpg) | ![Aperçu du PDF et champs extraits à vérifier avant validation](docs/screenshots/documents-extraction.jpg) |

| Suivi des documents | Qualité du tri |
| --- | --- |
| ![Liste des factures et garanties avec statuts et anomalies](docs/screenshots/documents-liste.jpg) | ![Résultats de l’évaluation du tri sur 30 demandes de test](docs/screenshots/demandes-qualite-tri.jpg) |

Autres écrans disponibles dans le dépôt. [Vue d’ensemble](docs/screenshots/vue-ensemble.jpg) · [Administration](docs/screenshots/administration.png)

## Origine du projet

J'ai conçu ce cas, puis je l'ai amélioré à partir de mon expérience professionnelle en data et BI dans des entreprises B2B : traitement des demandes, garanties, pilotage de la performance. Les problèmes traités, les règles de gestion et les indicateurs viennent de situations que j'ai rencontrées sur le terrain. Aucune donnée ni aucun élément confidentiel d'un employeur n'est réutilisé.

Je l'ai lancé parce que j'aime ce travail : partir d'un processus qui fait perdre du temps aux équipes, le comprendre, puis construire l'outil qui le simplifie et mesurer s'il tient ses promesses. Ce projet me permet d'aller au bout de cette démarche, du besoin métier jusqu'au code et aux indicateurs.

## Module 1 : gestion des demandes

- **Parcours complet** : saisie, proposition de tri, classement, affectation à un membre de l'équipe, traitement, attente d'informations, résolution, clôture, réouverture. Transitions contrôlées par 12 [règles de gestion](docs/03-processes/request-handling.md) appliquées côté API.
- **Délais (SLA)** : échéances de prise en charge et de résolution calculées selon la priorité, demandes en retard signalées, charge et retards par équipe pour le responsable.
- **Traçabilité** : historique de chaque modification avec auteur, valeur avant et après ; commentaires internes ; pièces jointes PDF vérifiées.
- **IA qui propose, humain qui décide** : catégorie, priorité et équipe proposées avec explication et confiance par champ ; l'agent accepte, corrige ou rejette, et sa décision est tracée. Sans clé API, un mode démonstration à base de règles prend le relais ; il sert aussi de repli si le modèle échoue.
- **Qualité mesurée, pas affirmée** : sur 30 demandes de test jamais utilisées pour régler les règles, le mode démonstration trie entièrement bien **47 %** des demandes, contre 90 % sur les exemples qui ont servi à l'écrire. Le modèle de langage sera mesuré sur le même jeu avant d'annoncer un chiffre. Détails : [évaluation du tri](docs/07-ai-governance/triage-evaluation.md).

## Module 2 : traitement documentaire

- **Import et lecture** : PDF de factures et de demandes de garantie, type et taille vérifiés, texte tiré de la couche PDF ou **lu par OCR** (Tesseract) pour les scans.
- **Extraction structurée** : numéros, dates, montants, émetteur, client, etc., avec un niveau de confiance par champ et une validation de format.
- **Contrôles automatiques** : champs manquants, total incohérent, taux de TVA inhabituel, échéance douteuse, doublon, panne avant achat, hors garantie. Les anomalies bloquantes interdisent la validation tant qu'elles ne sont pas levées.
- **IA qui propose, humain qui décide** : chaque champ est vérifiable ; une correction crée une nouvelle version et passe à 100 % de confiance ; le document est validé, rejeté avec motif, et rattaché à une demande. Tout est tracé.
- **Qualité mesurée** : sur 20 documents de test, le mode démonstration lit entièrement bien **50 %** des documents. Il réussit à 100 % les mises en page qu'il connaît (même scannées) et s'effondre à 22 % sur une mise en page jamais vue — l'écart que le jeu de test est fait pour révéler. Détails : [évaluation de l'extraction](docs/07-ai-governance/document-extraction-evaluation.md).

## Architecture

Monolithe modulaire : une API FastAPI découpée en modules, un frontend Next.js, une base PostgreSQL avec pgvector. Détails et justifications : [architecture cible](docs/04-architecture/target-architecture.md) et [ADR](docs/04-architecture/adr/README.md).

| Couche | Technologies |
|---|---|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS 4, Lucide |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy 2, Alembic |
| Données | PostgreSQL 16, pgvector |
| Qualité | Pytest, Ruff, mypy (strict), ESLint, GitHub Actions |
| Infra | Docker Compose |

## Lancer le projet

Installez Docker Desktop, puis exécutez ces commandes à la racine du dépôt.

```sh
cp .env.example .env
docker compose up --build
```

Sous PowerShell, utilisez `Copy-Item .env.example .env` pour la première commande.

Ouvrez [l’application](http://localhost:3000) et connectez-vous avec `admin@example.com` et la valeur de `DEMO_PASSWORD` dans le fichier `.env`. Au premier démarrage, l’application crée 60 demandes, 10 documents, 7 utilisateurs fictifs, 4 équipes et 10 clients ou partenaires. Laissez `AI_PROVIDER=mock` pour utiliser la démo sans clé d’API.

[Comptes et profils de démo](backend/app/demo_profiles.py) · [Documentation de l’API](http://localhost:8000/api/docs)

### Développement sans conteneur pour l'API et le frontend

```sh
docker compose up -d db
cd backend && pip install -e ".[dev]" && alembic upgrade head && python -m app.seed
uvicorn app.main:app --reload            # http://localhost:8000
cd ../frontend && npm install && npm run dev   # http://localhost:3000
```

### Tests et qualité

```sh
cd backend && ruff check . && mypy app && pytest     # base de test boh_test, migrée à chaque run
cd frontend && npm run lint && npx tsc --noEmit
```

## Documentation

| Document | Contenu |
|---|---|
| [Diagnostic](docs/08-project-management/phase-0-diagnostic.md) | Existant, points de vigilance |
| [Scénario de démonstration](docs/01-business-context/demo-scenario.md) | Profils sectoriels, flux traités, situation de départ |
| [Vision produit](docs/01-business-context/product-vision.md) | Contexte, problématique, objectifs, indicateurs |
| [Project Charter](docs/01-business-context/project-charter.md) | Périmètre MVP, hors périmètre, hypothèses, contraintes, risques |
| [Parties prenantes](docs/01-business-context/stakeholders.md) | Cartographie, rôles, personas |
| [Exigences](docs/02-requirements/business-requirements.md) | Exigences métier et non fonctionnelles |
| [Rôles et permissions](docs/02-requirements/roles-permissions.md) | Matrice des droits, reliée aux tests |
| [Architecture cible](docs/04-architecture/target-architecture.md) | Monolithe modulaire, stack, interactions entre modules |
| [ADR](docs/04-architecture/adr/README.md) | Décisions d'architecture |
| [Modèle de données v0](docs/05-data-model/data-model-v0.md) | Entités et schéma analytique |
| [Backlog](docs/08-project-management/backlog.md) | Épics et user stories priorisées |
| [Roadmap](docs/08-project-management/roadmap.md) | Phases, durées, ordre de réalisation |
| [Definition of Done](docs/08-project-management/definition-of-done.md) | Critères de fin d'une story |
| [Traitement des demandes](docs/03-processes/request-handling.md) | Processus AS-IS / TO-BE, cycle de vie, règles de gestion, SLA |
| [Évaluation du tri assisté](docs/07-ai-governance/triage-evaluation.md) | Jeu de test, résultats, garde-fous, limites |
| [Traitement documentaire](docs/03-processes/document-processing.md) | Processus, cycle de vie, règles de traitement et contrôles |
| [Évaluation de l'extraction](docs/07-ai-governance/document-extraction-evaluation.md) | Jeu de documents, résultats par champ et mise en page, garde-fous |
| [Bilan phase 1](docs/08-project-management/phase-1-report.md) | Réalisé, tests, décisions, suite |
| [Bilan phase 2](docs/08-project-management/phase-2-report.md) | Module Demandes : réalisé, tests, décisions, suite |
| [Bilan phase 3](docs/08-project-management/phase-3-report.md) | Module Documents : réalisé, tests, décisions, suite |

## Limites connues

- Pas encore de limitation des tentatives de connexion.
- L'IA par modèle de langage (`AI_PROVIDER=claude`), pour le tri comme pour l'extraction, est branchée mais pas encore évaluée : seul le mode démonstration a des résultats mesurés.
- Délais SLA en temps calendaire, sans calendrier ouvré ; période de garantie fixée à 24 mois.
- Deux types de documents au MVP (facture, garantie). Au premier démarrage, la page « Qualité de l'extraction » n'est prête qu'après le pré-calcul OCR (~1 min) ; un rafraîchissement suffit.
- Les demandes sont saisies par un collaborateur : pas encore de réception automatique des e-mails.
- Types TypeScript de l'API écrits à la main et pas encore de tests end-to-end (Playwright) : le parcours a été vérifié manuellement dans le navigateur. Voir le [bilan de phase 2](docs/08-project-management/phase-2-report.md).
