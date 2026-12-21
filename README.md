# Business Operations Hub

**Une application web pour les équipes support, après-vente et administration qui gèrent les demandes de clients professionnels.** Elle centralise les demandes, leur affectation et leurs échéances. Les agents peuvent aussi contrôler les factures et dossiers de garantie associés.

[Étude de cas Business Analyst](docs/08-project-management/case-study-customer-request.md) · [Lancer la démo](#lancer-le-projet) · [Voir les écrans](#aperçu) · [Documentation](#documentation)

## Présenter le projet en entretien

Le cas **« Colis non reçu »** suit une réclamation B2B du signalement à la clôture. Il montre comment formaliser un besoin, définir les règles de prise en charge et vérifier leur application.

| Compétence | Preuve dans le projet |
|---|---|
| Analyser un processus | BPMN 2.0 du processus actuel et du processus cible, rôles et décisions, questions d’atelier. [Dossier « Colis non reçu »](docs/08-project-management/case-study-customer-request.md#1-comprendre-et-modéliser-le-processus) |
| Traduire le besoin en solution | Exigences, règles SLA, backlog priorisé et matrice d’écarts avec Dynamics 365 Customer Service. L’analyse Dynamics est documentée et les scénarios sont à rejouer dans un environnement cible. [Exigences](docs/02-requirements/business-requirements.md) · [Backlog](docs/08-project-management/backlog.md) · [Matrice d’écarts](docs/08-project-management/case-study-customer-request.md#2-matrice-décarts-avec-dynamics-365-customer-service) |
| Vérifier le résultat | Scénarios de recette reliés aux tests, dont le rejet du tri, le classement manuel et la reprise après attente client. [Cahier de recette](docs/08-project-management/recette.md) |
| Expliquer un indicateur | Pilotage des retards avec deux lectures. Le nombre indique où se concentrent les dossiers. Le taux indique la part des demandes ouvertes en retard dans chaque équipe. [Exemple d’analyse](docs/08-project-management/case-study-customer-request.md#exemple-dinterprétation-du-cockpit) |

[Démo bilingue du cas en cinq minutes](docs/08-project-management/case-study-customer-request.md#4-guide-de-démonstration--five-minute-walkthrough) · [Démo complète en dix minutes](docs/08-project-management/demo-10-minutes.md)

## Un cas concret

Un client signale une panne sur un produit sous garantie. Un agent enregistre la demande. L’application propose une catégorie, une priorité et une équipe. L’agent vérifie le tri, puis importe le dossier de garantie. L’application lit le PDF, extrait les champs et signale les incohérences. L’agent corrige ou valide les informations et rattache le document à la demande. Le responsable peut suivre les demandes ouvertes, les retards et la charge des équipes.

![File de demandes avec priorités, échéances et charge par équipe](docs/screenshots/demandes-liste.jpg)

C’est un projet personnel de portfolio inspiré de situations rencontrées en support B2B. La démo utilise des données fictives et se décline dans la distribution B2B, l’automobile et l’industrie.

## Ce que couvre le projet

| Module | Ce qu’on peut faire | État |
|---|---|---|
| Demandes | Enregistrer, trier et affecter les demandes, suivre les délais et consulter l’historique. | Disponible |
| Documents | Importer des factures et des dossiers de garantie, contrôler les champs extraits et rattacher les PDF aux demandes. | Disponible |
| Assistant | Poser une question sur les procédures et consulter les passages cités avec leur numéro de page. | Première version disponible |
| Pilotage | Comparer les volumes hebdomadaires, les statuts, les retards SLA et la charge par équipe. Filtrer par période, équipe et catégorie. | Disponible |
| Commandes SAP | Consulter les commandes, les montants, les lignes et les documents liés du bac à sable officiel. | Disponible en lecture seule avec une clé SAP |

L’accès est géré par compte et par rôle. Les décisions et les actions sensibles sont tracées.

## Aperçu

| Proposition de tri à valider | Extraction d’une facture |
| --- | --- |
| ![Catégorie, priorité et équipe proposées avec les choix d’acceptation, de correction et de rejet](docs/screenshots/demandes-proposition-tri.jpg) | ![Aperçu du PDF et champs extraits à vérifier avant validation](docs/screenshots/documents-extraction.jpg) |

| Suivi des documents | Qualité du tri |
| --- | --- |
| ![Liste des factures et garanties avec statuts et anomalies](docs/screenshots/documents-liste.jpg) | ![Résultats de l’évaluation du tri sur 30 demandes de test](docs/screenshots/demandes-qualite-tri.jpg) |

| Pilotage opérationnel | Commandes SAP |
| --- | --- |
| ![Volumes hebdomadaires et analyse des retards SLA sur les données de démonstration](docs/screenshots/pilotage.jpg) | ![Répartition des statuts, montants par commande et liste paginée du bac à sable officiel SAP](docs/screenshots/sap-commandes.jpg) |

[Analyse des données](docs/screenshots/analyse-donnees.jpg) · [Documents liés à la commande SAP](docs/screenshots/sap-documents-lies.jpg) · [Flux SAP SD simulé](docs/screenshots/flux-sap.jpg) · [Vue d’ensemble](docs/screenshots/vue-ensemble.jpg) · [Administration](docs/screenshots/administration.png)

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
- **Extraction locale bilingue** · Les nouveaux imports reconnaissent les libellés de facture français et anglais. Sur le sous-ensemble de 13 PDF texte du lot de diagnostic, les règles bilingues lisent correctement **13 documents sur 13**, contre **10 sur 13** pour les règles historiques. Le résultat couvre les cas synthétiques mesurés. Docling dispose d’un banc d’essai local avec mesure des erreurs et du temps de traitement. [Évaluation de l’extraction](docs/07-ai-governance/document-extraction-evaluation.md#essai-des-règles-bilingues-et-de-docling)

## Module 3 : assistant de connaissance

- Quatre procédures synthétiques couvrent les demandes, les factures, la garantie et une escalade réservée aux responsables.
- Les responsables et les administrateurs peuvent importer un PDF et choisir sa visibilité. Le texte est indexé par page, avec OCR pour les scans. L’import est journalisé.
- L’assistant cite le document, la page et le passage retenu. Il signale les informations manquantes si la recherche ne retourne aucun extrait suffisamment pertinent. La recherche lexicale fonctionne sans clé API.
- Les responsables peuvent lancer l’évaluation du corpus de démonstration depuis l’écran Assistant. Voir [le protocole d’évaluation](docs/07-ai-governance/knowledge-evaluation.md).

## Module 4 : pilotage

La page Pilotage rassemble les volumes, les statuts, les retards SLA et la charge par équipe. Les filtres par période, équipe et catégorie s’appliquent aux indicateurs et aux listes ouvertes depuis le cockpit. La période utilise la date de création des demandes et la date d’import des documents, en UTC. Les filtres équipe et catégorie d’un document utilisent sa demande rattachée, si celle-ci est visible.

Le graphique hebdomadaire compare les demandes créées et les documents importés. La section **Analyse des données** compare deux semaines terminées et calcule le taux de retard SLA, la part des retards par équipe et leur cumul. Les colonnes et les noms d’équipe ouvrent les listes correspondantes.

Les responsables voient aussi le nombre de recherches dans l’assistant, la part avec source, les abstentions et la durée moyenne. Une recherche lancée depuis une demande est comptée dans son équipe et sa catégorie au moment de la question. Les fiches intégrées précisent le calcul, la source, la fréquence et l’interprétation des indicateurs.

Le projet Power BI de démonstration utilise les mêmes vues de calcul que le cockpit. La recette couvre la structure du rapport et la concordance des indicateurs SQL. L’ouverture, le rafraîchissement et le contrôle visuel restent à faire dans Power BI Desktop. [Rapport Power BI](analytics/power-bi/OperationsHub.pbip) · [Connexion et actualisation](analytics/power-bi/README.md)

## Extension SAP SD · Simulation du flux de vente

Recherchez `SAP SD` dans **Demandes** pour ouvrir les cas de livraison en retard, facture contestée et demande de copie de facture. La fiche de la demande affiche la commande, la livraison et la facture. Les rattachements suivent les droits et l’historique des demandes. Le cockpit compte les commandes rattachées, les livraisons en retard et les factures contestées dans le périmètre filtré.

Les trois cas fonctionnent avec les données fictives chargées au démarrage, sans environnement SAP. [Jouer les scénarios et consulter le mapping des objets](docs/03-processes/sap-sd-simulation.md).

### Consultation du bac à sable officiel SAP

Dans **Commandes SAP**, un responsable ou un administrateur peut lire une commande via l’API **Sales Order (A2X)** de SAP S/4HANA Cloud. Renseignez `SAP_SANDBOX_API_KEY` dans l’environnement de l’API, par exemple dans le `.env` local utilisé par Docker Compose, puis lancez `docker compose up -d --build api web`. Connectez-vous et recherchez la commande `1`. La clé reste côté serveur et l’accès est en lecture seule. [Documentation de l’API SAP](https://help.sap.com/docs/r/03c04db2a7434731b7fe21dca77440da/LATEST/en-US/00d244581efca007e10000000a441470.html)

La fiche affiche le total net dans la devise de la commande et détaille chaque poste avec sa référence article, sa quantité demandée et son montant net.

La rubrique **Documents liés** présente les références de livraison, de facturation et des autres documents associés par SAP à la commande ou à ses postes. La commande `1` permet de voir la livraison `80000000` et la facture `90000000`. [Flux documentaire des commandes SAP](https://help.sap.com/docs/SAP_S4HANA_CLOUD/03c04db2a7434731b7fe21dca77440da/aa567da4f9a045b7a0a443edc853d76b.html)

Le tableau de bord charge 20 commandes à la fois. Les graphiques et les totaux se recalculent à chaque page, avec des montants séparés par devise. Clique sur un numéro pour voir les postes, la liste des documents liés et le schéma des relations directes disponibles dans SAP.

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
test -f .env || cp .env.example .env
docker compose up --build
```

Sous PowerShell, la première commande devient `if (-not (Test-Path .env)) { Copy-Item .env.example .env }`.

Ouvrez [l’application](http://localhost:3000) et connectez-vous avec `admin@example.com` et la valeur de `DEMO_PASSWORD` dans le fichier `.env`. Au premier démarrage, l’application crée 63 demandes, dont trois cas SAP SD, 10 documents, 7 utilisateurs fictifs, 4 équipes et 10 clients ou partenaires. Laissez `AI_PROVIDER=mock` pour utiliser la démo sans clé d’API.

[Comptes et profils de démo](backend/app/demo_profiles.py) · [Documentation de l’API](http://localhost:8000/api/docs)

### Laboratoire Kubernetes local

Le chart Helm déploie l’API, le frontend et PostgreSQL dans kind. Le test Helm vérifie la connexion via le frontend, l’accès aux demandes et le téléchargement d’un PDF après migration. [Déploiement et contrôle de persistance](docs/runbooks/kind.md)

### Développement avec l’API et le frontend en local

Avec Python 3.12 et Node.js 22, démarrer PostgreSQL depuis la racine.

```sh
docker compose up -d --wait db
```

Dans un premier terminal Bash, charger la configuration locale, puis lancer l’API.

```sh
cd backend
set -a
. ../.env
set +a
python -m pip install -e ".[dev]"
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
```

Dans un second terminal, depuis la racine.

```sh
cd frontend
npm ci
npm run dev
```

### Tests et qualité

Dans `backend`, lancez `ruff check .`, `mypy app` et `pytest` avec la base dédiée `boh_test`. Dans `frontend`, lancez `npm run lint` et `npx tsc --noEmit`.

La suite Python recrée le schéma de `boh_test` sur la boucle locale. Pour utiliser un port différent, renseignez `TEST_DATABASE_URL` avec une base jetable nommée `boh_test` et un hôte `127.0.0.1` ou `::1`. Docker Compose exécute la migration avant de lancer l’API et publie les ports sur la boucle locale. Les sondes `/api/live` et `/api/ready` vérifient respectivement le processus et sa connexion à PostgreSQL.

Les tests Playwright couvrent le classement manuel après rejet du tri, la reprise après attente client, la clôture d’une demande, la correction et le rattachement d’une facture, la consultation du flux SAP SD, les recherches de l’assistant et les droits en lecture seule. [Exécution et critères de recette](docs/08-project-management/recette.md).

## Documentation

[Audit technique](AUDIT.md) · [Architecture et décisions](ARCHITECTURE.md) · [Sécurité](SECURITY.md) · [Feuille de route](ROADMAP.md) · [État et preuves d’implémentation](IMPLEMENTATION_STATUS.md)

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
| [Étude de cas · Colis non reçu](docs/08-project-management/case-study-customer-request.md) | BPMN 2.0, matrice d’écarts Dynamics 365 Customer Service, recette et démonstration bilingue |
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
- Les types TypeScript de l’API sont maintenus à la main.
