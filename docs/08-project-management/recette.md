# Recette · Operations Hub

## Exécution

Les parcours navigateur se jouent sur une base de démonstration. La suite crée une demande et une facture uniques et enregistre deux recherches dans l’assistant. Elle vérifie les libellés, les actions et les données de l’API sans simuler les réponses du serveur.

Avec l’application démarrée et les données de démo chargées, exécutez depuis `frontend` :

```sh
npm ci
npx playwright install chromium --only-shell
npm run test:e2e
```

Si le mot de passe de démo diffère de `.env.example`, transmettez `DEMO_PASSWORD` au processus Playwright. `E2E_BASE_URL` permet de viser une autre adresse locale. En CI, `E2E_START_SERVERS=1` démarre FastAPI et Next.js après les migrations et le chargement d’une base de démo dédiée. [Configuration Playwright](https://playwright.dev/docs/test-webserver)

Pour rejouer uniquement la branche de classement manuel du cas « Colis non reçu », lancez `npm run test:e2e -- --grep "rejette le tri"` depuis `frontend`.

## Traçabilité

| Exigences | Cas exécuté | Critère d’acceptation |
|---|---|---|
| US-001, US-101, US-103, US-106, US-201, US-202 | Création et clôture d’une demande dans Chromium | La suggestion est observable avant décision. L’acceptation, l’affectation, la prise en charge et le motif de résolution sont visibles avant la clôture. |
| BR-03, US-103, US-104, US-202, RG-05, RG-06, RG-08, RG-10 | Rejet, classement manuel et reprise après attente client | Le rejet laisse les champs de classement libres. Une fois la priorité Critique renseignée avec la catégorie et l’équipe, les délais de démo sont de 1 h et 8 h après création. La reprise conserve la première prise en charge et l’échéance de résolution. Le rejet, le changement de priorité et la demande de complément sont visibles après rechargement. |
| US-301 à US-306 | Import, correction, validation et rattachement d’une facture | Le PDF est accessible, le total incohérent bloque la validation et la correction permet de valider puis de rattacher le document. |
| US-402, US-403, US-502, US-503 | Flux SAP SD, interrogation depuis une demande et pilotage filtré | La référence de commande et le retard sont visibles. Une question cite sa source, l’autre donne lieu à une abstention. Les deux recherches apparaissent dans le périmètre et les liens gardent les filtres. |
| NFR-01, BR-12, BR-15 | Profil de lecture et contrôles API | Une session est exigée. Le profil de lecture consulte les documents, perd l’accès aux actions d’écriture et reçoit un refus de l’API de statistiques de l’assistant. Les tests backend complètent la couverture des droits. |
| US-505, BR-14 | Comparaison SQL entre Power BI et le cockpit | Les agrégats de démonstration concordent avec l’API. L’export exclut les organisations réelles et le compte de lecture est limité à la projection. |

Les [tests navigateur](../../frontend/e2e/workflows.spec.ts) couvrent le parcours intégré. Le [scénario de dix minutes](demo-10-minutes.md) sert à la recette métier et à la présentation du portfolio.

## Résultat de la recette locale

Les cinq parcours Chromium passent sur l’API FastAPI et une base PostgreSQL isolée chargée avec le profil de distribution B2B. Le parcours de classement manuel a été exécuté avec le profil agent. Une recette précédente a reproduit une perte de navigation lorsqu’une recherche différée se terminait après l’ouverture d’une fiche. Les listes affichent maintenant les résultats de la recherche active uniquement. Les parcours Demandes et Documents vérifient l’ouverture d’une fiche après saisie d’un terme de recherche.

[Capture du cockpit](../screenshots/pilotage.jpg) · [Capture du flux SAP SD](../screenshots/flux-sap.jpg)

La recette locale de Power BI a vérifié la structure du rapport, le chargement des métadonnées du modèle et la concordance des chiffres SQL. L’ouverture du projet, le premier rafraîchissement et le contrôle visuel restent à faire sur un poste équipé de Power BI Desktop.

## Contrôles de sécurité couverts

- Les tests backend vérifient les droits par rôle, l’isolation entre organisations et le périmètre des équipes. La recette navigateur vérifie la redirection vers la connexion, la fin de session et les restrictions du profil en lecture seule.
- Le chargement de documents contrôle le fichier et sa taille côté API. Les tests documentaires couvrent la validation bloquée et les droits des opérations de modification.
- Le test de parité Power BI vérifie que l’export analytique exclut une organisation réelle et omet les identifiants de demande et le contenu des questions. La connexion de démonstration utilise un rôle de lecture limité à la projection analytique.
- La limitation des tentatives de connexion figure dans les limites connues du projet.
