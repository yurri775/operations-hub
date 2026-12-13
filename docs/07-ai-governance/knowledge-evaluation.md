# Évaluation de l’assistant de connaissance

Les responsables et les administrateurs peuvent lancer l’évaluation depuis la page Assistant. Le jeu étiqueté contient six questions qui attendent un document et un numéro de page précis, et cinq questions qui attendent une abstention. La même question sur l’escalade interne est posée avec deux périmètres pour vérifier les effets du rôle.

Un cas réussit lorsque la première citation correspond à la source et à la page attendues, ou lorsque la réponse reste vide pour une abstention attendue. Le jeu utilise quatre procédures synthétiques intégrées au projet. Les PDF chargés par les utilisateurs sont couverts par des tests d’intégration dédiés.

L’évaluation du 13 décembre 2026 a réussi 11 cas sur 11, avec six premières citations correctes et cinq abstentions attendues.

La recherche compare les mots significatifs de la question aux passages autorisés et restitue jusqu’à trois extraits. Les variantes lexicales non reconnues peuvent provoquer une abstention. La qualité sur des procédures et formulations inédites reste à mesurer.

L’API filtre au préalable l’organisation et la visibilité en base. Le moteur restitue des passages en texte sans les transmettre à un modèle de langage ni exécuter leurs instructions. Le texte indexé est conservé par page et le PDF original n’est pas stocké par ce module. L’audit enregistre l’import et la visibilité, sans enregistrer le contenu de la procédure.

L’historique des conversations, les avis et la recherche sémantique restent prévus au backlog.

## Suivi de l’usage dans Pilotage

Chaque recherche terminée depuis l’assistant enregistre la date UTC, le résultat avec ou sans source et la durée en millisecondes. Depuis une demande visible, la recherche enregistre également l’équipe et la catégorie en vigueur au moment de la question. Les recherches lancées depuis le menu apparaissent dans le total par période et sortent du périmètre dès qu’une équipe ou une catégorie est sélectionnée.

Les statistiques sont réservées aux responsables et administrateurs de l’organisation. Le texte des questions, les extraits cités, l’auteur et la référence de la demande ne sont pas stockés dans ces mesures. Le jeu d’évaluation n’alimente pas les statistiques d’usage.
