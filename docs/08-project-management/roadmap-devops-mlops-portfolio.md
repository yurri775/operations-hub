# Feuille de route DevOps, DataOps et MLOps du portfolio

L’ordre proposé part de la revue GitHub des 77 dépôts accessibles, dont 29 publics. Operations Hub sert de référence pour livrer et exploiter une application. France Weather Intelligence sert de référence DataOps. Guardloop sert de référence pour la fiabilité des traitements LLM. [Revue multi-dépôts](../validation/github-portfolio.md)

## 1. Installer le minimum sur Windows et WSL

Les tests locaux précédents ont utilisé **Kali sous WSL, Docker Engine 28.5.2 et Docker Compose 2.40.3**. WSL disposait alors de **7,7 GiB de RAM**. Conserve cet environnement Docker et fais tourner une pile lourde à la fois. [Commandes WSL](https://learn.microsoft.com/en-us/windows/wsl/basic-commands) · [Installation Docker Compose](https://docs.docker.com/compose/install/)

Depuis PowerShell, vérifie la distribution puis entre dans WSL.

```powershell
wsl --list --verbose
wsl -d kali-linux
```

Les commandes suivantes s’exécutent dans **Bash sous WSL**.

```bash
git --version
docker version
docker compose version
python3 --version
command -v uv
command -v node
```

Installe les outils Linux suivants seulement si l’un d’eux manque.

```bash
sudo apt update
sudo apt install git curl ca-certificates make jq
```

Pour travailler sur le backend Operations Hub directement sous WSL, utilise **Python 3.12** avec **uv**. Installe uv seulement s’il manque dans ce terminal. Lance le script depuis un fichier temporaire, puis rouvre le terminal si la commande n’apparaît pas encore. [Installation uv](https://docs.astral.sh/uv/getting-started/installation/) · [Gestion des versions Python](https://docs.astral.sh/uv/guides/install-python/)

```bash
uv_installateur="$(mktemp)"
curl -fsSL https://astral.sh/uv/install.sh -o "$uv_installateur" && sh "$uv_installateur"
rm -f -- "$uv_installateur"
```

```bash
uv --version
uv python install 3.12
```

Pour le frontend en développement, installe **nvm** sous WSL avec son guide, puis lance `nvm install 22` et `nvm use 22` pour Operations Hub. Le build Docker du projet fournit déjà Node pour un démarrage via Compose. Vérifie la version déclarée dans chaque dépôt avant de changer celle de sa CI. [Installation nvm](https://github.com/nvm-sh/nvm#install--update-script) · [Versions Node.js](https://nodejs.org/en/about/previous-releases)

```bash
nvm_installateur="$(mktemp)"
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh -o "$nvm_installateur" \
  && bash "$nvm_installateur"
rm -f -- "$nvm_installateur"
```

Dans un nouveau terminal WSL, lance ensuite `nvm install 22`, `nvm use 22`, `node --version` et `npm --version`.

GitHub Actions s’exécute sur des runners GitHub dans ce plan. PostgreSQL est fourni par Compose. Ruff, mypy, Pytest, ESLint et Playwright se chargent avec les dépendances des dépôts. Gitleaks, Trivy et k6 peuvent tourner via leurs images Docker. [Gitleaks](https://github.com/gitleaks/gitleaks#installing) · [Trivy](https://trivy.dev/docs/dev/getting-started/installation/) · [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/)

## 2. Télécharger les outils spécialisés au moment de les utiliser

| Quand | Technologie | Installation et première vérification |
|---|---|---|
| Exécuter les tests web | Chromium pour Playwright | Après `npm ci`, lance `npx playwright install chromium` dans le projet. Sur ta machine, les tests Operations Hub ont déjà fonctionné avec Playwright sous Windows. Garde Ubuntu comme référence pour la CI Linux et utilise une version Playwright identique au lockfile. [Guide Playwright](https://playwright.dev/docs/browsers) |
| Tester l’OCR hors Docker | Tesseract et données linguistiques françaises | Dans WSL, `sudo apt install tesseract-ocr tesseract-ocr-fra`, puis `tesseract --list-langs`. Operations Hub embarque déjà Tesseract dans son image API. |
| Produire des vidéos | FFmpeg | Pour doc2video, `sudo apt install ffmpeg` dans WSL, puis `ffmpeg -version`. Le moteur de voix silencieuse permet de vérifier le montage et les sous-titres même sans voix de synthèse. [doc2video](https://github.com/yurri775/doc2video) |
| Ouvrir et rafraîchir le modèle BI | Power BI Desktop | Installe-le depuis Microsoft Store sous Windows quand tu travailles sur le fichier PBIP d’Operations Hub. [Microsoft Learn](https://learn.microsoft.com/power-bi/fundamentals/desktop-get-the-desktop) |
| Travailler directement sur PalAPI | JDK 21 | Le dépôt cible Java 21 et contient le wrapper Maven. Dans un terminal avec le JDK, `java -version` puis `./mvnw -B verify`. Le Dockerfile fournit déjà Temurin pour le parcours conteneurisé. [POM et Java](https://github.com/yurri775/palapi-pal-default/blob/master/pom.xml) · [Build Docker et wrapper](https://github.com/yurri775/palapi-pal-default/blob/master/Dockerfile) |
| Développer merveille-studio avec une base de test | Supabase CLI | Installe la CLI comme dépendance de développement si elle manque. Démarre Supabase sur Docker avec la configuration locale du dépôt et réserve une session à cette pile. Vérifie que le jeu d’essai et les migrations ciblent l’environnement local. [Guide Supabase](https://supabase.com/docs/guides/local-development/cli/getting-started) |
| Travailler sur France Weather Intelligence ou les workflows n8n | Airflow et dbt, ou n8n et Qdrant | Utilise la configuration Compose du dépôt concerné ou ajoute-la si elle manque. Prépare une fixture locale du fournisseur ou du CRM pour les tests. [Démarrage météo](https://github.com/yurri775/france-weather-intelligence#demarrage-rapide) · [Installation n8n avec Compose](https://docs.n8n.io/deploy/host-n8n/install-options/install-using-docker-compose.md) |
| Observer un service web | OpenTelemetry Collector, Prometheus et Grafana | Ajoute-les à un profil Compose sur Operations Hub. Commence par un tableau de bord HTTP en trafic local et corrèle une erreur avec les logs. [Collector avec Docker](https://opentelemetry.io/docs/collector/install/docker/) |
| Entraîner un modèle que tu possèdes | scikit-learn et MLflow Tracking | Installe-les dans l’environnement Python de ce dépôt uniquement. Dans un projet déjà géré par uv, `uv add scikit-learn mlflow`, puis `uv run mlflow server --host 127.0.0.1 --port 5500`. Lie chaque exécution à une version des données, aux paramètres et aux métriques. DVC devient utile si les jeux de données évoluent régulièrement ou dépassent ce que Git peut gérer proprement. [MLflow](https://mlflow.org/docs/latest/getting-started/intro-quickstart/index.html) · [DVC](https://doc.dvc.org/start) |
| Tracer plusieurs flux LLM | Langfuse | Évalue-le après les journaux JSONL et les tests hors ligne. Lance un environnement local dédié si tu as besoin de comparer plusieurs traces, prompts et modèles au même endroit. [Langfuse avec Docker Compose](https://langfuse.com/self-hosting/deployment/docker-compose) |
| Mesurer un serveur GPU | vLLM | Vérifie d’abord le matériel et la compatibilité WSL du GPU. Pour NVIDIA, utilise la documentation du pilote Windows et vérifie `nvidia-smi`. Installe vLLM dans un environnement séparé lorsque le dépôt de serving arrive à cette étape. [NVIDIA pour WSL](https://docs.nvidia.com/cuda/wsl-user-guide/index.html) · [vLLM](https://docs.vllm.ai/en/latest/getting_started/installation/gpu/index.html) |
| Démontrer un déploiement orchestré | kind, kubectl, éventuellement Helm | Installe kind et kubectl pour un seul exercice local, après la validation de Compose. Ajoute Helm lorsque tu peux montrer un déploiement paramétrable et un retour à une version précédente. Réserve Argo CD à un exercice GitOps sur ce même déploiement. [kind](https://kind.sigs.k8s.io/docs/user/quick-start/) · [kubectl](https://kubernetes.io/docs/tasks/tools/) · [Helm](https://helm.sh/docs/intro/quickstart/) |
| Préparer une option Azure | Terraform | Prépare d’abord un module testable localement avec `terraform fmt -check -recursive`, `terraform init -backend=false` puis `terraform validate`. L’estimation de coût, la publication dans un registre et le provisionnement sont des décisions distinctes à approuver. [Validation Terraform](https://developer.hashicorp.com/terraform/cli/commands/validate) |

## 3. Exécuter la feuille de route, dépôt par dépôt

Termine la vérification d’un dépôt avant de reprendre le chantier suivant. Pour chaque projet, crée une branche de travail, note le commit de départ et les commandes reproductibles, exécute les tests de référence, puis fais une amélioration qu’un autre lecteur peut vérifier. Dès qu’une CI de pull request est établie, utilise son résultat comme contrôle avant fusion si le dépôt le permet. [Règles de protection GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository)

| Ordre | Projet | Travail prioritaire | Preuve pour passer au suivant |
|---|---|---|---|
| 1 | [Operations Hub](https://github.com/yurri775/operations-hub) | Reprendre la branche locale. Verrouiller les dépendances Python puis vérifier le même lockfile en CI et dans le build. Examiner les alertes Trivy résiduelles et qualifier chaque résultat prioritaire. Ajouter ensuite métriques et traces HTTP, puis tester le retour à l’image applicative précédente. | Tests backend et navigateur, inventaire de l’image, mesure k6 sur le même scénario, restauration base et PDF, rollback versionné. |
| 2 | [France Weather Intelligence](https://github.com/yurri775/france-weather-intelligence) | Utiliser Airflow et dbt existants. Ajouter une CI sur réponses météo de test, vérifier unicité et fraîcheur, puis rendre le rejeu de collecte et la reprise après panne vérifiables. | Journée rejouée deux fois sans doublon, panne simulée du fournisseur, avertissement de fraîcheur visible et référence à la restauration. |
| 3 | [guardloop](https://github.com/yurri775/guardloop) | Renforcer la validation LLM hors ligne. Versionner le jeu de cas et les prompts. Couvrir les erreurs transitoires, l’épuisement de quota, le repli, la reprise et le budget. | Rapport par scénario avec résultat, nombre de tentatives et temps. Les coûts fournisseur proviennent d’un essai réel volontaire et sont distingués des données simulées. |
| 4 | [spec2diagram](https://github.com/yurri775/spec2diagram) | Vérifier le contrat JSON et produire les SVG ou PPTX de démonstration en CI avec les versions Python prises en charge. | Exemples générés et test d’un fichier invalide avec erreur claire. |
| 5 | [doc2video](https://github.com/yurri775/doc2video) | Vérifier la chaîne Markdown, slides, narration et sous-titres avec FFmpeg et la voix silencieuse. Tester le planificateur LLM de manière isolée. | MP4 et SRT récupérables en CI, contrôle de la durée et des sous-titres. |
| 6 | [rag-over-your-docs](https://github.com/yurri775/rag-over-your-docs) | Constituer un corpus autorisé et un jeu de questions gelé. Évaluer séparément la récupération des documents, la justesse des citations et les abstentions. | Taille du corpus, Recall@k de la récupération, taux de citations valides et cas d’échec reproductibles. |
| 7 | [rag](https://github.com/yurri775/rag) | Rejouer les variantes n8n avec les mêmes questions et les mêmes documents que le projet 6. | Comparaison par variante avec qualité de récupération, latence et coût disponible. |
| 8 | [ai-agent-long-horizon](https://github.com/yurri775/ai-agent-long-horizon) | Créer des tests hors ligne pour les limites de budget, l’arrêt, les permissions des outils et les refus d’actions qui attendent une validation humaine. | Rapport des tâches terminées, bloquées à juste titre ou en échec. |
| 9 | [deploy-open-llm](https://github.com/yurri775/deploy-open-llm) | Le script compte aujourd’hui les fragments du flux. Mesurer les tokens avec les compteurs d’usage du serveur ou le tokenizer associé et préparer un essai à plusieurs niveaux de concurrence. | Tableau horodaté indiquant le modèle, le GPU ou CPU, le temps au premier token, le débit réel et le taux d’erreur. [Script actuel](https://github.com/yurri775/deploy-open-llm/blob/main/loadtest.py) |
| 10 | [prospect-qualifier](https://github.com/yurri775/prospect-qualifier) | Isoler les workflows n8n et le stockage Qdrant. Tester sur prospects fictifs, avec un CRM simulé et une validation avant toute écriture externe. | Rejeu d’un même événement sans doublon dans la simulation et journal des décisions. |
| 11 | [PalAPI](https://github.com/yurri775/palapi-pal-default) | Exécuter Maven `verify` dans la CI avant d’accepter une image. Tester le contrat REST et l’intégration avec PostgreSQL. | Tests, lancement du conteneur et création ou lecture d’un objet via l’API. |
| 12 | [test-mately](https://github.com/yurri775/test-mately) | Tester le scénario de reconnexion Socket.io et isoler MongoDB pour l’intégration. | Deux clients constatent le même état après déconnexion puis reconnexion. |
| 13 | [merveille-studio](https://github.com/yurri775/merveille-studio) | Tester les migrations Supabase, les droits RLS et la double réservation dans un environnement local avec des données de démonstration. | Un utilisateur ne voit que ses données autorisées et deux tentatives simultanées n’occupent pas le même créneau. |
| 14 | [maroc-en-balade](https://github.com/yurri775/maroc-en-balade) | Stabiliser le build et les tests mobile, clavier et RTL. Vérifier la licence et l’attribution des données cartographiques. Ajouter Spring Boot et PostGIS lorsque leur cas métier est prêt. | Parcours vérifiable sur navigateur mobile et clavier avec fixtures cartographiques reproductibles. |
| 15 | [Portfolio GitHub Pages](https://github.com/yurri775/yurri775.github.io) | Conserver la CI et le déploiement existants. Vérifier les liens directs vers les projets, le budget de poids et l’accès mobile. | Build et aperçu validés, parcours en français et anglais fonctionnels. |

## 4. Traiter les autres dépôts avec une exigence adaptée

| Dépôts | Intervention |
|---|---|
| `yurri775`, `3-ai-projects`, `MY-PORTFOLIO` | Mettre à jour les liens vers les projets actifs et leurs preuves. Choisir la vitrine à maintenir avant d’investir dans un second site. |
| `kit-candidature` | Produire et tester un PDF et un DOCX avec un profil fictif. Tester les formulaires sur des pages locales et garder la validation humaine avant un envoi. |
| `nurse-rostering-vns` | Commencer par vérifier contenu et provenance. Si le solveur VNS est présent, mesurer les contraintes respectées, le score, le temps et la stabilité entre graines sur des plannings fictifs. |
| `MAYA`, `Face-Morphing` | Documenter la provenance des échantillons, figer les dépendances et rendre la démo reproductible avec des exemples autorisés. |
| `system_detection_fraud_credit_card`, `mistral-common`, `skills-introduction-to-github` | Vérifier l’amont et identifier les contributions attribuables avant d’en faire une vitrine. Si tu maintiens une contribution, teste-la et lie la PR ou le patch. |
| `CascadeProjects`, `data` | Identifier les sources, dépendances, droits de diffusion et usages avant de choisir un objectif technique. |
| `pour-gabrielle`, `pour-bibou` | Vérifier uniquement les besoins du projet, par exemple un build si le site reste actif et un contrôle de liens. |
| Dépôts privés | Faire l’inventaire par langage, propriétaire, données, dépendances externes et état des tests. Choisir ensuite un niveau de maintenance. Utiliser des exemples de test synthétiques et réserver tout partage à ce qui est autorisé. |

## 5. Reconnaître la preuve adaptée à chaque type de projet

- **DevOps** · Partir d’un checkout, reconstruire le même service, vérifier un parcours utilisateur, lire ses logs, sauvegarder ses données si elles existent et revenir à une image précédente sur un exercice isolé.
- **DataOps** · Rejouer la même fenêtre. Vérifier schéma, unicité, fraîcheur et lignage. Montrer ce que voit le tableau de bord pendant une panne de collecte.
- **LLMOps** · Versionner le jeu de test, le prompt et le modèle. Vérifier la qualité, les citations, l’abstention, la latence et le coût disponible. Garder les tests de CI hors ligne pour les règles et les cas de panne. Planifier les évaluations avec un fournisseur séparément.
- **MLOps** · Appliquer ce parcours au premier projet dans lequel tu entraînes un modèle et disposes des droits nécessaires. Fixer un jeu de données et un découpage sans fuite, mesurer une baseline simple, lancer l’entraînement avec une commande, journaliser dans MLflow, tester l’inférence à partir de l’artefact, puis comparer la version candidate à la référence avant de la promouvoir.

Pour une première publication d’image, choisis un seul dépôt pilote. Ajoute une version, une nomenclature logicielle (SBOM), l’empreinte de l’image, une preuve de provenance et une vérification à l’installation. Active la publication depuis un workflow dédié avec les permissions strictement nécessaires et un accord explicite avant d’ouvrir un registre externe. [Attestations de provenance GitHub](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations)

## Premier chantier à lancer

Dans le Bash WSL, vérifie que tu es sur la branche locale `engineering/enterprise-foundation` et utilise `AI_PROVIDER=mock` dans le fichier `.env` pour le scénario de démonstration. Si le fichier `.env` est déjà présent, la commande de copie le conserve.

```bash
cd /mnt/c/Users/marwa/Downloads/business-operations-hub-main
git status -sb
test -f .env || cp .env.example .env
docker compose config --quiet
docker compose up -d --build
curl --fail --retry 8 --retry-all-errors --retry-max-time 30 --max-time 5 \
  http://127.0.0.1:3000/api/ready
```

Compare avec le [rapport local de référence](../validation/local.md). La première tâche de code est de produire `backend/uv.lock` avec `uv lock --python 3.12` dans `backend/`, puis de configurer la CI et le build pour refuser une divergence. Une fois la base de test jetable `boh_test` disponible, vérifie le verrou avec `uv sync --locked --extra dev` puis lance `uv run --locked --extra dev pytest -q`. Le changement est terminé quand une nouvelle copie du dépôt installe ce même verrou et passe les tests. Ensuite, traite les alertes prioritaires et refais le scénario k6 aux mêmes paramètres. [Verrouillage avec uv](https://docs.astral.sh/uv/concepts/projects/sync/)
