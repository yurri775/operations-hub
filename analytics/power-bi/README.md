# Rapport Power BI · Business Operations Hub

Le projet [OperationsHub.pbip](OperationsHub.pbip) contient une page de pilotage, un modèle sémantique et une connexion PostgreSQL en mode Import. Les segments filtrent la période UTC, l’équipe et la catégorie. Les visuels couvrent les demandes, les documents, l’assistant et les ventes SAP SD simulées.

## Ouvrir la démonstration

1. Démarrez l’application avec `docker compose up --build` à la racine du dépôt. Attendez l’application de la migration `0007` et le chargement de la démo.
2. Créez une fois le compte de lecture ci-dessous dans PostgreSQL. Avec les valeurs Compose par défaut, ouvrez `docker compose exec db psql -U boh -d boh`.

   ```sql
   CREATE ROLE boh_powerbi LOGIN;
   \password boh_powerbi
   GRANT CONNECT ON DATABASE boh TO boh_powerbi;
   GRANT USAGE ON SCHEMA analytics TO boh_powerbi;
   GRANT SELECT ON analytics.demo_activity TO boh_powerbi;
   ```

   `\password` demande le mot de passe dans le terminal. Si `POSTGRES_USER` ou `POSTGRES_DB` diffèrent des valeurs par défaut, adaptez la commande `psql` et le nom de la base dans `GRANT CONNECT`.

3. Ouvrez [OperationsHub.pbip](OperationsHub.pbip) dans une version récente de Power BI Desktop. Activez les projets Power BI si Desktop vous le demande. Le modèle utilise `localhost:5434` et la base `boh` par défaut. Les paramètres `ServeurPostgreSQL` et `BasePostgreSQL` sont modifiables dans Power Query. [Projets Power BI Desktop](https://learn.microsoft.com/fr-fr/power-bi/developer/projects/projects-overview)
4. Lancez **Actualiser**, choisissez l’authentification **Base de données** et utilisez `boh_powerbi` et son mot de passe. Autorisez la requête SQL de lecture si Power Query vous le demande. Si Desktop demande de confirmer une connexion sans SSL, cette option s’applique ici à la base de démonstration sur `localhost`. [Connecteur PostgreSQL](https://learn.microsoft.com/fr-fr/power-query/connectors/postgresql)

## Vérifier les chiffres

- **Demandes** · Le délai SLA est recalculé à chaque actualisation des données. Dans le segment Équipe, sélectionnez **Support** et comparez la charge et les retards avec le cockpit web sur la même période.
- **Documents** · Les anomalies bloquantes comptent les documents à vérifier, à raison d’une occurrence par document.
- **Assistant** · Posez une question depuis l’application, puis actualisez le rapport. Une recherche lancée depuis une demande hérite de son équipe et de sa catégorie. Les statistiques d’évaluation n’entrent pas dans les mesures d’usage.
- **SAP SD** · Une commande rattachée à plusieurs demandes est comptée une seule fois après application des filtres. Les données SAP proviennent de la simulation locale.

Le cockpit calcule ces indicateurs sur les vues `analytics.fact_request`, `analytics.fact_document` et `analytics.fact_search` en appliquant les droits de session. Le modèle Power BI utilise `analytics.demo_activity`, qui regroupe ces vues pour les organisations synthétiques. Cette projection contient les libellés de filtrage et les valeurs numériques nécessaires au rapport. Le compte de lecture reçoit uniquement les droits sur cette projection. Les vues sources, demandes, pièces jointes et questions saisies restent hors de ce périmètre d’accès.
