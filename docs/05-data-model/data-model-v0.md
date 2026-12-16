# Modèle de données (proposition v0)

> **État réel au 13/11/2026.** Tables créées : migration `0001` (organisations, équipes, utilisateurs, journal d'audit), migration `0002` (`accounts`, `categories`, `sla_policies`, `requests`, `request_events`, `comments`, `attachments`, `ai_suggestions`) et migration `0003` (`documents`, `extractions`, `anomalies`). Écarts avec la proposition ci-dessous : pas de table `CONTACT` (le client est porté par `accounts`, avec un niveau Standard ou Premium) ; la politique SLA est rattachée à la **priorité** et les échéances sont copiées sur la demande ; `ai_suggestions` est générique (`target_type`, `kind`) et sert aussi au module Documents ; `extractions` est **versionnée** (une ligne par proposition ou correction, jamais modifiée), `anomalies` est recalculée à chaque version, et `documents` porte une `duplicate_key` indexée pour la détection des doublons (RC-05). Les entités des modules 3 et 4 arrivent avec leur module.

Toutes les tables métier portent `organization_id`, `created_at`, `updated_at`. Les données de démonstration portent `is_synthetic = true`.

```mermaid
erDiagram
    ORGANIZATION ||--o{ USER : emploie
    ORGANIZATION ||--o{ TEAM : contient
    USER }o--o{ TEAM : "membre de"
    ORGANIZATION ||--o{ ACCOUNT : "clients et partenaires"
    ACCOUNT ||--o{ CONTACT : a

    ACCOUNT ||--o{ REQUEST : émet
    CATEGORY ||--o{ REQUEST : classe
    TEAM ||--o{ REQUEST : traite
    USER ||--o{ REQUEST : "assignée à"
    SLA_POLICY ||--o{ REQUEST : "s'applique à"
    REQUEST ||--o{ REQUEST_EVENT : historise
    REQUEST ||--o{ COMMENT : a
    REQUEST ||--o{ ATTACHMENT : a

    REQUEST ||--o{ DOCUMENT : "rattaché à"
    DOCUMENT ||--o{ EXTRACTION : produit
    EXTRACTION ||--o{ ANOMALY : signale

    KB_DOCUMENT ||--o{ KB_CHUNK : découpé
    USER ||--o{ CONVERSATION : ouvre
    CONVERSATION ||--o{ MESSAGE : contient
    MESSAGE ||--o{ MESSAGE_SOURCE : cite
    KB_CHUNK ||--o{ MESSAGE_SOURCE : "est cité par"
    MESSAGE ||--o| ANSWER_FEEDBACK : évalué

    AI_SUGGESTION }o--|| USER : "décidée par"
    AUDIT_LOG }o--|| USER : "action de"
```

## Tables principales

| Table | Rôle | Champs clés |
|---|---|---|
| `organizations`, `users`, `teams`, `user_teams` | Socle | `users.role` (`ADMIN`, `MANAGER`, `AGENT`, `VIEWER`), `password_hash` |
| `accounts`, `contacts` | Clients et partenaires (revendeurs, distributeurs) | `accounts.type` (`CUSTOMER`, `PARTNER`), `tier` |
| `categories`, `sla_policies` | Paramétrage | SLA : `priority`, `response_minutes`, `resolution_minutes` |
| `requests` | Demandes | `reference`, `title`, `description`, `channel`, `status`, `priority`, `category_id`, `team_id`, `assignee_id`, `due_response_at`, `due_resolution_at`, `resolved_at`, `closed_at` |
| `request_events` | Historique | `event_type`, `field`, `old_value`, `new_value`, `actor_id` |
| `comments`, `attachments` | Échanges, fichiers | `attachments.storage_key`, `mime_type`, `size_bytes`, `sha256` |
| `documents` | Documents traités | `doc_type` (`INVOICE`, `WARRANTY_CLAIM`, …), `status` (`UPLOADED` → `EXTRACTED` → `VALIDATED` / `REJECTED`), `sha256`, `ocr_used`, `request_id` |
| `extractions` | Résultat d'extraction versionné | `data` (JSONB validé par schéma Pydantic), `field_confidence` (JSONB), `provider`, `validated_by` |
| `anomalies` | Contrôles | `type` (`MISSING_FIELD`, `DUPLICATE`, `INCONSISTENT_AMOUNT`, …), `field`, `message`, `resolved` |
| `kb_documents`, `kb_chunks` | Base de connaissance | `visibility` (`ALL`, `TEAM`, `MANAGERS`), `kb_chunks.embedding vector(N)`, `page`, `position` |
| `conversations`, `messages`, `message_sources`, `answer_feedback` | Assistant | `messages.role`, `latency_ms`, `answer_status` (`ANSWERED`, `INSUFFICIENT_INFO`) ; feedback `rating` ±1 |
| `ai_suggestions` | Toute proposition IA | `target_type`, `target_id`, `kind`, `proposal` (JSONB), `explanation`, `confidence`, `provider`, `decision` (`PENDING`, `ACCEPTED`, `MODIFIED`, `REJECTED`), `final_value` |
| `audit_log` | Actions sensibles | `action`, `entity`, `entity_id`, `actor_id`, `details` |

## Assistant · modèle livré par la migration `0004`

La table `knowledge_documents` rattache chaque procédure à `organization_id` et conserve le titre, le texte `pages` dans l’ordre du PDF, la `visibility` (`ORGANIZATION` ou `MANAGEMENT`) et le compte à l’origine de l’import (`uploaded_by_id`). Le code `demo_code`, unique par organisation, permet de relancer le chargement du corpus de démonstration. La migration se retire avec `alembic downgrade 0003`.

Les tables de conversation et d’avis figurent dans le modèle cible.

La migration `0006` ajoute `knowledge_searches` pour le pilotage. Chaque ligne conserve l’organisation, la date UTC, la présence d’une source et la durée de recherche. Une question lancée depuis une demande conserve l’équipe et la catégorie observées à cet instant. Les mesures ne contiennent ni le texte de la question ni l’identité de l’auteur.

## Schéma `analytics` · cockpit et Power BI

La migration `0007` définit `fact_request` (statut, ouverture, délai SLA, rattachement SAP SD), `fact_document` (statut et anomalie bloquante) et `fact_search` (résultat et durée des recherches). Une ligne représente respectivement une demande, un document ou une recherche. Les colonnes de temps d’origine restent dans les vues et l’API conserve les filtres et droits de session.

`analytics.demo_activity` regroupe ces trois sources et les projette pour les organisations de démonstration. La date UTC, l’équipe et la catégorie servent de filtres communs dans Power BI. Une clé de commande fictive permet de dédupliquer les commandes SAP liées à plusieurs demandes. Les dates, statuts et mesures sont réévalués lors de l’actualisation de l’import. [Projet Power BI](../../analytics/power-bi/README.md).

Le dictionnaire de données complet (types, contraintes, règles) sera produit en phase 1 à partir des migrations.
