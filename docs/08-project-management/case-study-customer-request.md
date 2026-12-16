

# Étude de cas Business Analyst · Colis non reçu

Un distributeur B2B reçoit une réclamation lorsqu’un client attend un colis dont la livraison était prévue la veille. Le support doit enregistrer le signalement, identifier l’équipe compétente, suivre les délais et pouvoir expliquer comment le dossier a été traité.

Le parcours et les chiffres proviennent du jeu de démonstration du Business Operations Hub. Les personas sont fictifs. L’atelier ci-dessous est une préparation d’entretien. La comparaison Dynamics 365 Customer Service s’appuie sur Microsoft Learn et ses scénarios restent à valider dans un environnement cible.

## 1. Comprendre et modéliser le processus

| Modèle | Lecture |
|---|---|
| **AS-IS** · [Aperçu](../03-processes/bpmn/colis-non-recu-as-is.svg) · [BPMN 2.0](../03-processes/bpmn/colis-non-recu-as-is.bpmn) | Le support lit une boîte partagée et transmet le signalement. Si l’équipe ne peut pas traiter la demande, le dossier repart en réorientation. |
| **TO-BE** · [Aperçu](../03-processes/bpmn/colis-non-recu-to-be.svg) · [BPMN 2.0](../03-processes/bpmn/colis-non-recu-to-be.bpmn) | L’agent enregistre le dossier et vérifie la proposition de tri. Le Hub calcule les échéances après le classement. Un membre de l’équipe prend en charge la demande, recueille un complément si nécessaire, puis résout et clôture le dossier. |

Les aperçus s’ouvrent dans un navigateur. Les fichiers `.bpmn` sont modifiables dans un modeleur BPMN. Le client est représenté comme un participant externe. La réponse au client et la demande de complément passent par les canaux habituels de l’agent. Celui-ci consigne les informations dans le Hub. Les règles complètes, dont la réouverture d’une demande résolue, figurent dans le dossier du processus. [Traitement des demandes](../03-processes/request-handling.md) · [Spécification BPMN 2.0](https://www.omg.org/spec/BPMN/2.0.2/)

### Questions à poser en atelier

| Interlocuteur | Question | Décision à formaliser |
|---|---|---|
| Agent support | Quelles informations suffisent pour ouvrir le dossier et quelles pièces peuvent arriver après ? | Champs obligatoires et cas d’attente d’informations. |
| Responsable support | Qui peut changer la priorité ou transférer le dossier ? Que mesure exactement la prise en charge ? | Rôles d’affectation, point de départ du SLA et événement qui le satisfait. |
| Équipe livraison | Qui confirme une livraison manquée et par quel canal le support reçoit-il la mise à jour ? | Source de la preuve et responsabilité de la réponse. |
| Responsable métier | Faut-il arrêter l’horloge pendant l’attente client ? Quels dossiers doivent apparaître dans les retards ? | Calendrier SLA, règle de pause et définition commune de l’indicateur. |

## 2. Matrice d’écarts avec Dynamics 365 Customer Service

**Standard** indique une fonction décrite par Microsoft. **Paramétrage** indique un rapprochement fonctionnel à tester. **Écart à qualifier** signale un besoin dont l’équivalence dépend du processus ou de la configuration retenue.

| Besoin | Preuve dans le Hub | Piste Dynamics 365 | Validation demandée |
|---|---|---|---|
| **BR-01** Centraliser la réclamation | Fiche avec référence, client et historique du dossier | **Standard et paramétrage** · Cas client, formulaire et champs requis. [Créer un cas](https://learn.microsoft.com/en-us/dynamics365/customer-service/use/customer-service-hub-user-guide-create-a-case) | Créer « Colis non reçu » et vérifier la référence, le rattachement au compte et les champs obligatoires. |
| **BR-02** Affecter à la bonne personne | L’API impose un membre actif de l’équipe et contrôle les transitions | **Paramétrage** · Files d’attente, routage et affectation. [Gérer les files et le routage](https://learn.microsoft.com/en-us/dynamics365/customer-service/use/customer-service-hub-user-guide-case-queues-and-routing) | Vérifier les règles d’affectation, le changement de file et les transitions autorisées. |
| **BR-03** Suivre deux échéances | Les délais calendaires se calculent à partir de la création, une fois la demande classée. La prise en charge est datée au premier passage en cours. | **Paramétrage** · Deux KPI SLA avec des points de départ et des conditions de réussite configurables. [Configurer les SLA](https://learn.microsoft.com/en-us/dynamics365/customer-service/administer/define-service-level-agreements) | Rejouer un cas classé tardivement et un cas en attente client. Vérifier la sémantique de la prise en charge, les horaires et les pauses. |
| **BR-04, BR-15** Retracer les décisions | Historique avant/après et journal des actions sensibles | **Paramétrage** · Audit Dataverse à activer au périmètre pertinent. [Configurer l’audit](https://learn.microsoft.com/en-us/power-platform/admin/manage-dataverse-auditing) | Modifier une priorité et vérifier auteur, horodatage, ancienne valeur, nouvelle valeur et droits de lecture. |
| **BR-05** Proposer un tri avec validation humaine | L’agent accepte, corrige ou rejette la proposition. Un rejet laisse la demande à classer. | **Écart à qualifier** · Le routage documenté peut classifier et orienter les dossiers. La proposition explicable et la décision humaine tracée doivent être évaluées séparément. [Routage unifié](https://learn.microsoft.com/en-us/dynamics365/customer-service/administer/overview-unified-routing) | Vérifier si une file de qualification ou un composant complémentaire permet de couvrir les trois décisions et leur traçabilité. |
| **BR-13** Suivre la charge et les retards | Pilotage filtrable avec volume, taux SLA et concentration des retards | **Standard et écart à qualifier** · Des rapports historiques existent pour les cas. Les définitions et les dimensions doivent être comparées au Hub. [Analyses du service client](https://learn.microsoft.com/en-us/dynamics365/customer-service/administer/analytics_overview) | Refaire le calcul sur un petit jeu connu et rapprocher le périmètre, le numérateur et le dénominateur de chaque KPI. |

## 3. Traçabilité du besoin jusqu’à la recette

**Story à présenter** · [US-202](backlog.md#e2--demandes-assistance-ia-phase-2). En tant qu’agent support, je veux vérifier et décider du classement d’une réclamation pour orienter le dossier et garder une trace de ma décision.

**Critère principal** · Étant donné une demande « Colis non reçu » avec une proposition en attente, quand l’agent accepte la proposition, alors la demande passe à **Classée**, la catégorie, la priorité et l’équipe sont renseignées, les deux échéances sont calculées et la décision est journalisée.

| Cas | Besoin et règle | Action de recette | Résultat attendu | Preuve automatisée |
|---|---|---|---|---|
| UAT-01 | BR-01, US-101, RG-01 | Créer la réclamation pour Atelier Morel SARL. | Une référence unique et une proposition en attente sont visibles. | `test_create_assigns_sequential_reference_and_pending_suggestion` |
| UAT-02 | BR-03, BR-05, US-104, US-202, RG-03, RG-05, RG-10 | Examiner puis accepter la proposition pour le colis non reçu. | Le dossier est classé. Les échéances partent de la date de création et suivent la politique de la priorité. | `test_accept_classifies_and_sets_sla_due_dates` et le parcours Chromium |
| UAT-03 | BR-05, US-202, RG-10 | Sur deux nouvelles réclamations, corriger la priorité de l’une puis rejeter la proposition de l’autre. | La valeur corrigée est conservée. Le rejet laisse le dossier à classer et une seconde décision sur cette proposition est refusée. | `test_modify_records_final_values`, `test_reject_changes_nothing_and_decision_is_final` et le parcours Chromium du classement manuel |
| UAT-04 | BR-02, US-103, RG-04, RG-08 | Tenter une affectation hors équipe. Affecter ensuite un membre valide, prendre en charge et tenter une résolution sans commentaire. | L’affectation non autorisée et la résolution sans commentaire sont refusées. Avec un commentaire, le dossier peut être résolu puis clôturé. | `test_assignment_requires_team_member_and_drives_status`, `test_full_lifecycle_with_controlled_transitions` et le parcours Chromium |
| UAT-05 | BR-04, US-106, RG-09 | Changer l’affectation et consulter l’historique. | Les anciennes et nouvelles valeurs, la date et l’auteur sont traçables. | `test_history_keeps_before_and_after` |
| UAT-06 | BR-13, US-107 | Dans Pilotage, sélectionner une équipe et ouvrir la liste depuis l’indicateur ou le tableau des retards. | La liste reprend le périmètre sélectionné. Le nombre de retards et le taux de retard sont interprétés avec leurs dénominateurs. | `test_reporting_scope_matches_filtered_request_list` et vérification dans le navigateur |
| UAT-07 | BR-02, BR-03, US-103, US-104, RG-05, RG-06, RG-08 | Après le rejet, classer manuellement le dossier en priorité Critique, l’affecter, demander un complément puis reprendre le travail. | Le motif d’attente est obligatoire. Sur le jeu de démo, les échéances sont à 1 h et 8 h après la création. La reprise conserve la date de première prise en charge et l’échéance de résolution. | Parcours Chromium « rejette le tri, classe manuellement puis reprend une demande en attente d’informations » |

[Tests API](../../backend/tests/test_requests.py) · [Parcours Chromium](../../frontend/e2e/workflows.spec.ts) · [Cahier de recette](recette.md)

### Cas alternatif à montrer en entretien

Avec le profil agent `sarah.support@example.com`, sélectionner **Rejeter et classer moi-même**, puis renseigner **Livraison et suivi**, **Critique** et **Support client**. S’affecter le dossier, le prendre en charge et demander le numéro de suivi au client. Montrer que le motif est obligatoire et que la reprise conserve le délai de résolution.

> “The agent can reject the suggestion and classify the case manually. I verified that the SLA deadlines are calculated from the original creation time. Asking the customer for more information requires a note, and resuming work preserves the existing deadline.”

## 4. Guide de démonstration · Five-minute walkthrough

Préparer la démo locale avec les données synthétiques, le mode de tri de démonstration et le profil responsable `lucie.manager@example.com`. Le mot de passe vient de `.env`. Pour répéter le parcours, donner un titre distinct à la demande créée.

| Temps | Écran et action | Commentaire en français | English narration |
|---|---|---|---|
| 0:00–0:45 | Montrer les deux modèles BPMN. | « La demande arrive dans une boîte partagée et peut rebondir entre équipes. Le parcours cible définit qui qualifie, affecte et traite le dossier. » | “A missing-delivery request starts in a shared inbox and can bounce between teams. The target workflow makes qualification, assignment and ownership explicit.” |
| 0:45–2:00 | **Demandes → Nouvelle demande**. Choisir Atelier Morel SARL et saisir « Colis non reçu » avec une livraison prévue la veille. Lire et accepter la proposition. | « Le Hub propose un classement. L’agent vérifie les valeurs, puis le système applique le classement et calcule les échéances. » | “The Hub suggests a category, priority and team. The agent reviews the proposal. Once accepted, the system applies the classification and sets the SLA deadlines.” |
| 2:00–3:30 | Affecter à Sarah Support si la demande est routée vers le support. **Prendre en charge**, puis **Marquer comme résolue** avec un commentaire. Consulter l’historique. | « L’affectation est contrôlée. Le commentaire explique la résolution et l’historique permet de retrouver les décisions. » | “Assignment is restricted to the responsible team. The resolution note records what happened, and the history shows the key decisions.” |
| 3:30–4:30 | Ouvrir **Pilotage → Analyse des données** et sélectionner un filtre. Cliquer sur une équipe dans les retards. | « Le nombre de retards indique où traiter le plus de dossiers. Le taux indique quelle proportion de la charge ouverte est en retard. » | “The delay count shows where most overdue cases are. The rate shows how much of a team’s open workload is overdue.” |
| 4:30–5:00 | Ouvrir la matrice Dynamics et montrer le cas UAT-02. | « Je commencerais la validation dans Dynamics par le point de départ du SLA et par l’événement qui marque la prise en charge. » | “In Dynamics 365, I would first validate when the SLA clock starts and which event counts as the first response.” |

### Exemple d’interprétation du cockpit

Sur l’instantané de démonstration du 13 décembre 2026, 4 des 29 demandes ouvertes étaient en retard, soit **13,8 %**. L’équipe commerciale représentait **2 des 4 retards** et l’administration avait un taux de **50 %**, calculé sur **1 demande en retard sur 2 ouvertes**. Le volume aide à décider où traiter le plus de dossiers. Le taux signale un risque proportionnel et s’interprète avec la taille de l’équipe et son volume. Les résultats se recalculent à chaque actualisation.
