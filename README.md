# Planning Urgences – hiver 2026-27

Site statique : chaque interne choisit son nom et voit son planning (novembre → avril), la vue équipe du jour, et peut exporter son planning vers son agenda (.ics).

Le site lit directement `planning.xlsx` dans le navigateur, il n'y a rien à compiler.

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

- Une fois la page ouverte avec du réseau, elle reste consultable **sans connexion** : le planning, la police et la bibliothèque Excel sont enregistrés sur le téléphone. Un bandeau jaune s'affiche quand on est hors ligne.
- Pour l'avoir comme une appli : **iPhone (Safari)** Partager → « Sur l'écran d'accueil » ; **Android (Chrome)** menu ⋮ → « Installer l'application ».
- À chaque ouverture avec du réseau, l'appli récupère automatiquement la dernière version du planning.

## Mettre à jour le planning

1. Exporte le nouveau planning en `.xlsx`, avec la même structure : un onglet par mois, une ligne de dates, puis une ligne par interne, et les mêmes couleurs.
2. Renomme le fichier en **`planning.xlsx`**.
3. Sur GitHub : **Add file → Upload files**, dépose le fichier (il remplace l'ancien), puis **Commit changes**.

Le site est à jour en 1 à 2 minutes, et les téléphones récupèrent le nouveau planning à la prochaine ouverture avec du réseau. Avant de publier, tu peux vérifier un fichier avec le lien « Tester un autre fichier Excel » en bas de page : l'aperçu ne s'affiche que sur ton appareil.

## Contenu du dossier

| Fichier | Rôle |
|---|---|
| `index.html`, `style.css`, `app.js` | L'application |
| `parser.js` | Lecture de l'Excel (couleurs → types de journée) |
| `planning.xlsx` | **Le planning** (seul fichier à remplacer) |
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

Ensuite, pour publier un nouveau planning : remplace `planning.xlsx`, puis lance `git commit -am "Nouveau planning" && git push`.
