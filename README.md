# Planning Urgences – hiver 2026-27

Site statique : chaque interne choisit son nom et voit son planning (novembre → avril), la vue équipe du jour, et peut exporter son planning vers son agenda (.ics).

Le site lit directement le **Google Sheet du planning** dans le navigateur : toute modification du Sheet apparaît dans l'appli, sans rien republier sur GitHub. Il n'y a rien à compiler.

## Mise en ligne sur GitHub Pages (5 minutes, sans rien installer)

1. Sur <https://github.com/new>, crée un dépôt nommé `planning-urgences`, laisse les options par défaut, puis **Create repository**.
2. Sur la page du dépôt vide, clique sur **uploading an existing file**. Glisse **tout le contenu** de ce dossier `site` (fichiers et dossiers `vendor`, `fonts`, `icons`), puis **Commit changes**.
3. Va dans **Settings → Pages**. Dans *Build and deployment*, choisis **Source : Deploy from a branch**, branche **main** et dossier **/ (root)**, puis **Save**.
4. Après 1 à 2 minutes, le site est en ligne à l'adresse `https://<ton-pseudo>.github.io/planning-urgences/`. Il ne reste qu'à envoyer ce lien sur le groupe.

Liens directs utiles :
- `…/?nom=Louise` ouvre directement le planning de Louise (le choix est aussi mémorisé sur le téléphone) ;
- `…/?vue=equipe` ouvre la vue équipe.

⚠️ GitHub Pages gratuit nécessite un dépôt **public** : le planning (prénoms et absences) est visible par toute personne qui a le lien. L'adresse n'est référencée nulle part, mais elle n'est pas protégée.

## Hors ligne / installation sur le téléphone

- Une fois la page ouverte avec du réseau, elle reste consultable **sans connexion** : la dernière version du planning, la police et la bibliothèque Excel sont enregistrées sur le téléphone. Un bandeau jaune s'affiche quand on est hors ligne.
- Pour l'avoir comme une appli : **iPhone (Safari)** Partager → « Sur l'écran d'accueil » ; **Android (Chrome)** menu ⋮ → « Installer l'application ».
- À chaque ouverture avec du réseau, l'appli récupère automatiquement la dernière version du planning.

## Mettre à jour le planning

Modifie directement le Google Sheet : <https://docs.google.com/spreadsheets/d/1lOqGkYUcEz__S4lN_yYr6M7-RDnqdXuEUVMjvkAeVBg>

Les téléphones récupèrent la nouvelle version à la prochaine ouverture de l'appli avec du réseau. Google peut mettre environ une minute à la servir. Hors ligne, l'appli affiche la dernière version enregistrée sur le téléphone, avec sa date.

À respecter pour que l'appli lise bien le Sheet :
- le Sheet doit rester partagé en **« Tous les utilisateurs disposant du lien : lecteur »**. S'il devient privé, l'appli affiche une erreur, ou la dernière copie enregistrée ;
- même structure : un onglet par mois, une ligne de dates, puis une ligne par interne avec le nom en colonne A ;
- les couleurs doivent être des **couleurs de remplissage** des cases. Les couleurs de *mise en forme conditionnelle* ne sont pas lues, mais les codes texte (« Long », « Ambu », « Congé »…) marchent toujours.

⚠️ Toute personne qui peut **modifier** le Sheet change le planning affiché par l'appli, immédiatement. L'adresse du Sheet est aussi visible dans le code public du site.

Pour utiliser un autre Google Sheet, remplace l'identifiant `SHEET_ID` en haut de `app.js` (la partie de l'adresse entre `/d/` et `/edit`). Le lien « Tester un autre fichier Excel » en bas de page permet toujours d'afficher un fichier `.xlsx` en aperçu, seulement sur ton appareil.

## Contenu du dossier

| Fichier | Rôle |
|---|---|
| `index.html`, `style.css`, `app.js` | L'application |
| `parser.js` | Lecture de l'Excel (couleurs → types de journée) |
| `sw.js`, `manifest.webmanifest`, `icons/` | Mode hors ligne et installation sur le téléphone |
| `vendor/exceljs.min.js` | Bibliothèque de lecture Excel (ExcelJS, licence MIT) |
| `fonts/` | Police Figtree (SIL Open Font License) |

Pour tester sur ton ordinateur : lance `python -m http.server` dans ce dossier, puis ouvre <http://localhost:8000>. Ouvrir `index.html` en double-cliquant ne marche pas.

## Codes reconnus

Le type de chaque case est déduit d'abord du texte, puis de la couleur :

| Couleur / texte | Signification |
|---|---|
| Bleu « Long » | Long |
| Jaune « Ambu » | Ambulatoire |
| Vert clair | Repos |
| Pêche (week-end) | Week-end libre |
| Rouge clair « Réunion » / « Séminaire » / vide | Réunion / séminaire |
| Rose pâle « Matin » / « Après-midi » | Séminaire sur une demi-journée |
| Orange « Samedi garde » | Garde du samedi |
| Ambre « Dimanche » / « Férié » | Garde du dimanche / d'un jour férié |
| Orange clair « Samedi matin » | Samedi matin travaillé, sans garde |
| Rouge vif | Repos de garde. **La veille est comptée comme une garde**, en plus de l'activité du jour |
| Rose vif | Congé |

## Horaires dans l'export agenda (.ics)

- Journée (Long, Ambu, réunion, séminaire) : 8h30 → 18h30
- Journée suivie d'une garde : 8h30 → 8h30 le lendemain
- Garde de week-end ou de jour férié : 24 h, de 8h30 à 8h30
- Samedi matin : 8h30 → 12h30
- Congé, repos de garde, séminaire d'une demi-journée : journée entière, sans horaire

Les années erronées sont corrigées automatiquement (par ex. « 01/01/2026 » placé après décembre 2026 devient 2027).

## Variante en ligne de commande (git)

Le dossier est déjà un dépôt git prêt à être poussé. Après avoir créé le dépôt vide `planning-urgences` sur GitHub :

```
git remote add origin https://github.com/<ton-pseudo>/planning-urgences.git
git push -u origin main
```

Le planning lui-même se met à jour dans le Google Sheet. Il n'y a plus de fichier à pousser.
