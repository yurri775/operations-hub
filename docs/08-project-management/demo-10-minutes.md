# Démonstration · Business Operations Hub en 10 minutes

## Préparation

- Démarrez l’application avec `docker compose up --build` et ouvrez [la démo locale](http://localhost:3000). Utilisez `lucie.manager@example.com` et le mot de passe de démonstration défini dans `.env`.
- Gardez `AI_PROVIDER=mock` pour rejouer le tri et l’extraction sans clé d’API. Le jeu initial contient 63 demandes, 10 documents et 4 procédures.
- Si Power BI Desktop est disponible, ouvrez le [projet Power BI](../../analytics/power-bi/OperationsHub.pbip) et suivez le [guide de connexion](../../analytics/power-bi/README.md) avant la présentation. Le cockpit web suffit pour présenter les mêmes indicateurs sur les données de démo.

## Déroulé

| Temps | Écran et action | Ce que le public doit voir |
|---|---|---|
| 0:00–0:45 | **Vue d’ensemble**. Présentez le cas d’un distributeur qui centralise le support, l’après-vente et la comptabilité. | Une équipe peut suivre la demande, les pièces et les échéances dans le même outil. |
| 0:45–2:30 | **Demandes → Nouvelle demande**. Choisissez Atelier Morel SARL. Saisissez « Colis non reçu » et indiquez que la livraison prévue hier n’est pas arrivée. Ouvrez la proposition de tri, vérifiez l’équipe et acceptez-la. Affectez la demande à Sarah Support. | La proposition affiche catégorie, priorité, équipe et justification. L’affectation, le SLA et l’historique deviennent visibles après validation humaine. |
| 2:30–4:00 | **Documents**. Cliquez sur **Anomalie bloquante**, ouvrez une facture à vérifier et montrez le PDF, les champs extraits et le contrôle. | Le bouton de validation est bloqué tant que le contrôle échoue. La version d’origine reste disponible après correction. |
| 4:00–5:45 | **Demandes**. Recherchez `SAP SD` et ouvrez **Commande non reçue**. Présentez la commande `0000052001`, la date promise et la facture à émettre. Comparez au cas **Facture contestée**. | Les références relient le dossier support à un flux de vente simulé. Le premier cas porte sur la livraison, le second sur la facturation. |
| 5:45–7:15 | Depuis la demande **Commande non reçue**, choisissez **Interroger l’assistant**. Posez « Quelle est la durée de la garantie standard ? » puis « Quel est le délai de remboursement international ? ». | La première recherche cite le guide des garanties, page 1. La seconde signale qu’aucune source suffisante n’a été trouvée. |
| 7:15–9:15 | **Pilotage**. Filtrez l’équipe **Support client** et la catégorie **Livraison et suivi**. Ouvrez la liste depuis un indicateur. Si Power BI est ouvert, actualisez et sélectionnez les mêmes filtres. | Les filtres se conservent dans la liste. Les recherches effectuées depuis la demande apparaissent dans le périmètre. Power BI lit les données synthétiques depuis les mêmes vues de calcul. |
| 9:15–10:00 | Déconnectez-vous et ouvrez une session `direction@example.com`. Consultez les documents, puis revenez aux demandes. | Le profil de lecture consulte les dossiers. Les actions de création et d’import sont réservées aux profils habilités. |

La demande saisie et les recherches de l’assistant s’ajoutent aux données d’usage. Pour répéter le scénario, utilisez un objet de demande distinct. Les chiffres évoluent avec l’activité et les échéances.
