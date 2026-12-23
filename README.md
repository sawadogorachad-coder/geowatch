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
| Sources | Les 155 flux, dont les sites officiels, avec leur cote et leur état |
| Méthode | Règles de la cellule, matrice de pertinence, sauvegarde des données |

## D’où viennent les données

- `data/generated/veille.json`, `accueil.json` (son extrait léger, qui ouvre le site), `stats-history.json`, `memoire-agent.json` et `courriel.json` sont écrits par l’agent (`scripts/geowatch-agents.mjs`). Comme GitHub saute la plupart des passages programmés, on lui en demande un tous les quarts d’heure. Pour ne pas travailler inutilement quand il les honore, l’agent ne relève les flux que si le dernier relevé a près de deux heures. Il ne faut pas les modifier à la main.
- `data/generated/dossiers.json` contient les analyses rédigées. Une tâche séparée en réécrit quatre tous les trois jours.

## Régler l’outil

- Ajouter, retirer ou recoter une source : `sources.js`.
- Modifier la matrice, les conflits suivis ou les règles d’alerte : `noyau.js`.
- Ajouter une date repère vérifiée : `fiches.js`.

## Courriel du matin

Il part au premier passage qui suit 7 h (heure de Ouagadougou), une fois la veille publiée, une seule fois par jour et avec trois essais au plus si l’envoi échoue. Le fichier `data/generated/courriel.json` garde la date du dernier courriel confié à l’envoi et, s’il n’est pas parti, la raison. Il ne contient aucune adresse. Le courriel ne part que si ces secrets existent dans les réglages du dépôt (Settings, Secrets and variables, Actions) : `EMAIL_TO`, `EMAIL_FROM`, et une clé parmi `RESEND_API_KEY`, `BREVO_API_KEY` ou `SENDGRID_API_KEY`.

## Polices

Montserrat et Inter sont distribuées sous licence libre SIL Open Font License 1.1, qui autorise leur diffusion avec le site. Les fichiers se trouvent dans `polices/`, avec le texte de la licence.
