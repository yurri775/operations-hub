# SAP SD · Simulation du flux de vente

Ce scénario reproduit dans Operations Hub un parcours de support B2B qui s’appuie sur les références de commande, livraison sortante et facturation. Dans SAP S/4HANA, ces objets peuvent former un flux documentaire. Cette démo suit le cas d’une facturation liée à la livraison. SAP couvre aussi des scénarios de facturation liée à la commande. [Flux documentaire SAP](https://help.sap.com/docs/SAP_S4HANA_CLOUD/a376cd9ea00d476b96f18dea1247e6a5/aa64b65334e6b54ce10000000a174cb4.html) · [Documents de référence pour la facturation](https://help.sap.com/docs/SAP_S4HANA_CLOUD/a376cd9ea00d476b96f18dea1247e6a5/df6fb65334e6b54ce10000000a174cb4.html)

## Rejouer les cas

Démarrez la démo, connectez-vous avec un compte responsable ou administrateur, puis recherchez `SAP SD` dans **Demandes**.

| Demande | Commande | État observé | Action métier |
|---|---|---|---|
| Commande non reçue | `0000052001` | Livraison en retard, facture à émettre | Confirmer la date d’expédition avec l’équipe logistique et répondre au client. |
| Facture contestée | `0000052002` | Livraison confirmée, facture émise et contestée | Comparer les éléments de la commande et de la facture avant de traiter le litige. |
| Copie de facture | `0000052003` | Livraison dans les délais et facture émise | Relever la référence de facturation et répondre au client. |

Dans la demande, la carte **Flux de vente SAP SD** affiche les références et les dates. Les utilisateurs autorisés à modifier la demande peuvent changer ou retirer le rattachement. L’historique conserve les anciennes et nouvelles références. Une commande doit appartenir au même client et à la même organisation que la demande.

## Objets et données

| Objet du flux | Données dans le Hub |
|---|---|
| Client | Compte B2B déjà présent dans le Hub. |
| Commande client | Numéro sur dix caractères avec les zéros initiaux, date de commande et date promise. |
| Livraison sortante | Référence, date d’expédition et date de réception simulée. |
| Document de facturation | Référence, date d’émission et signalement fictif de contestation. |

La migration `0005` crée le catalogue local et ajoute le rattachement facultatif aux demandes. Le scénario contient au plus une livraison et une facture par commande. Les références, états et dates sont synthétiques. Le chargement ajoute les trois cas une seule fois à l’organisation de démonstration. La simulation fonctionne sans connexion SAP et sans clé API.

Dans **Pilotage**, les commandes rattachées, les livraisons en retard et les factures contestées sont calculées sur les demandes visibles du périmètre filtré. Une commande liée à plusieurs demandes compte une seule fois. La date de période est celle de création de la demande, et le retard de livraison se mesure par rapport à la date promise.

La consultation externe se fait dans l’écran **Commandes SAP**, réservé aux responsables et administrateurs. Les résultats proviennent du bac à sable officiel et ne sont pas ajoutés aux dossiers locaux. [Configuration du connecteur](../../README.md#consultation-du-bac-à-sable-officiel-sap).
