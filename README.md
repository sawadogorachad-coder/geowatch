# GéoWatch

Plateforme de veille géopolitique centrée sur le Burkina Faso et l’AES. Site statique, sans serveur ni bibliothèque externe.

## Les dix pages

| Page | Ce qu’on y trouve |
|---|---|
| Situation | Quatre écrans, une idée chacun : l’alerte à lire, le Burkina Faso et l’AES, le reste du monde, les priorités de la semaine |
| Alertes | Faits graves des sept derniers jours, filtrables, avec affichage en grand écran |
| Dépêches | Tous les articles conservés, avec recherche et filtres |
| Dossiers | Dix conflits : analyse rédigée, dates repères, dernières dépêches |
| Statistiques | Volumes, conflits, thèmes, zones, origine des médias, pays, sources, alertes |
| Carte | Conflits suivis et pays cités |
| Livrables | Brief du jour, note de situation, revue de presse, bulletin (Word, impression, courriel) |
| Hypothèses | Analyse des hypothèses concurrentes (ACH) |
| Sources | Les 136 flux, leur cote et leur état |
| Méthode | Règles de la cellule, matrice de pertinence, sauvegarde des données |

## D’où viennent les données

- `data/generated/veille.json`, `accueil.json` (son extrait léger, qui ouvre le site), `stats-history.json` et `memoire-agent.json` sont écrits par l’agent (`scripts/geowatch-agents.mjs`), que GitHub lance plusieurs fois par jour : toutes les trois heures en théorie, souvent avec du retard. Il ne faut pas les modifier à la main.
- `data/generated/dossiers.json` contient les analyses rédigées. Une tâche séparée en réécrit quatre tous les trois jours.

## Régler l’outil

- Ajouter, retirer ou recoter une source : `sources.js`.
- Modifier la matrice, les conflits suivis ou les règles d’alerte : `noyau.js`.
- Ajouter une date repère vérifiée : `fiches.js`.

## Courriel du matin

Il est demandé pour 7 h 08 (heure de Ouagadougou), mais GitHub le lance souvent avec plusieurs heures de retard. Il ne part que si ces secrets existent dans les réglages du dépôt (Settings, Secrets and variables, Actions) : `EMAIL_TO`, `EMAIL_FROM`, et une clé parmi `RESEND_API_KEY`, `BREVO_API_KEY` ou `SENDGRID_API_KEY`.

## Polices

Montserrat et Inter sont distribuées sous licence libre SIL Open Font License 1.1, qui autorise leur diffusion avec le site. Les fichiers se trouvent dans `polices/`, avec le texte de la licence.
