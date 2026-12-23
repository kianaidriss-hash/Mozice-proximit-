# Document de besoins

## 1. Présentation de l'application

### 1.1 Nom de l'application
Mozice

### 1.2 Description de l'application
Mozice est une plateforme SaaS multiservices de découverte et de mise en relation entre clients et professionnels dans les secteurs de l'hébergement (hôtels, appartements en location), de la restauration et de la location de véhicules. La plateforme intègre un portail public pour la recherche, la consultation d'annonces multimédias et un flux de vidéos verticales interactives accessible avec ou sans compte, un espace professionnel pour la gestion des activités et des abonnements, ainsi qu'un espace super administrateur pour la gouvernance, la modération globale et le paramétrage des périodes d'essai gratuit.

## 2. Utilisateurs et scénarios d'utilisation

### 2.1 Utilisateurs cibles
- **Visiteurs et clients** : Utilisateurs consultant des services d'hébergement, de restauration ou de location de véhicules, pouvant explorer des annonces, interagir librement avec les flux vidéo (likes, commentaires, partages) même sans compte, obtenir des itinéraires et entrer en contact avec des prestataires.
- **Professionnels (partenaires)** : Établissements et prestataires publiant des annonces enrichies (photos, vidéos), diffusant des vidéos courtes promotionnelles reliées à leurs fiches, gérant leurs interactions clients et souscrivant aux formules d'abonnement ou périodes d'essai.
- **Super Administrateurs** : Gestionnaires assurant la modération, la gestion des utilisateurs, la configuration des abonnements, des essais gratuits et le paramétrage global de la plateforme.

### 2.2 Scénarios d'utilisation clés
- Recherche d'établissements et services par filtres, mots-clés et carte interactive.
- Consultation des détails d'une annonce avec galerie photo plein écran, lecture vidéo intégrée et calcul direct d'itinéraire vers l'établissement.
- Défilement immersif d'un flux de vidéos courtes verticales avec interactions immédiates (mentions J'aime, commentaires, partages vers WhatsApp, Facebook, etc.) sans obligation de connexion.
- Redirection directe depuis l'auteur d'une vidéo verticale vers la fiche détaillée de l'annonce correspondante.
- Inscription et connexion modernisées, activation de la période d'essai gratuit ou souscription d'un abonnement payant, et publication d'annonces multimédias.
- Configuration administrative de la durée et du statut de la période d'essai gratuit.

## 3. Structure des pages et spécifications fonctionnelles

### 3.1 Arborescence de la plateforme

```
Mozice
├── Portail Public
│   ├── Page d'accueil
│   ├── Flux de vidéos verticales
│   ├── Page d'exploration et recherche
│   ├── Page de recherche à proximité (Carte)
│   ├── Page de détail d'une annonce
│   ├── Page des favoris
│   ├── Page d'authentification (Connexion / Inscription client / Mot de passe oublié)
│   └── Page d'inscription professionnelle
├── Espace Professionnel
│   ├── Tableau de bord (Vue d'ensemble)
│   ├── Gestion du profil professionnel
│   ├── Gestion des annonces (Création, modification, statut, médias photo/vidéo)
│   ├── Galerie photos et vidéos
│   ├── Messagerie et demandes de contact
│   ├── Gestion des avis clients
│   ├── Statistiques et performances
│   ├── Gestion de l'abonnement, période d'essai et facturation
│   ├── Notifications
│   └── Paramètres et sécurité du compte
└── Espace Super Administrateur
    ├── Tableau de bord analytique
    ├── Gestion des utilisateurs et professionnels
    ├── Modération des annonces et des vidéos
    ├── Gestion des abonnements, licences et essais gratuits
    └── Paramètres de la plateforme
```

### 3.2 Spécifications fonctionnelles par page

#### 3.2.1 Portail Public

- **Règles générales d'interface, de typographie et de navigation**
  - Utilisation d'un système visuel cohérent intégrant des icônes de style 3D douce (Soft 3D Icons).
  - En-tête (header) doté d'une image d'arrière-plan professionnelle adaptée à toutes les résolutions d'écran sans déformation.
  - Règle anti-débordement universelle : adaptation dynamique et gestion stricte des retours à la ligne ou troncatures contrôlées sur l'ensemble des boutons, étiquettes, noms d'utilisateurs, légendes et conteneurs pour éviter tout dépassement textuel quelle que soit la taille d'écran.
  - Lors de chaque navigation vers une nouvelle page ou lors de l'ouverture d'un lien, la page de destination s'affiche systématiquement depuis son sommet (remise à zéro du défilement vertical).

- **Page d'accueil**
  - En-tête principal avec barre de recherche (mots-clés, catégorie, localisation).
  - Mise en avant des catégories (Hébergements, Restauration, Véhicules) et des annonces en vedette.
  - Point d'accès interactif et geste de glissement vers la gauche permettant d'ouvrir directement le flux de vidéos verticales.
  - Liens rapides vers la recherche cartographique et les espaces de connexion / inscription.

- **Flux de vidéos verticales**
  - Interface plein écran dédiée à la lecture continue de vidéos au format vertical avec défilement vertical (haut/bas).
  - Lecture automatique de la vidéo visible et mise en pause automatique dès qu'elle quitte l'écran.
  - Superposition des informations de l'auteur (photo de profil, nom/pseudonyme, légende de la vidéo).
  - **Redirection vers l'annonce associée** : un clic sur la photo de profil ou sur le nom de l'auteur redirige instantanément l'utilisateur vers la page de détail de l'annonce rattachée à la vidéo (hébergement, restauration ou véhicule concerné). En l'absence d'annonce rattachée, redirection de repli vers la page d'exploration de la catégorie concernée.
  - **Interactions sans authentification requise** :
    - Attribution d'une mention « J'aime » avec mise à jour du compteur, accessible aux visiteurs connectés comme non connectés.
    - Consultation de l'ensemble des commentaires dans un panneau coulissant.
    - Publication libre de commentaires par tout visiteur sans obligation de création de compte.
    - Partage direct de la vidéo vers WhatsApp, Facebook, autres applications tierces prises en charge et copie du lien direct.
  - **Protection anti-spam et sécurité des interactions publiques** :
    - Identification technique des visiteurs non connectés pour réguler les interactions.
    - Limitation du débit (rate limiting) sur le nombre de likes et de commentaires par visiteur sur une fenêtre temporelle donnée.
    - Contrôle de la longueur et du format des commentaires avec blocage automatique des textes répétitifs et des messages contenant un excès de liens hypertextes.

- **Page d'exploration et recherche**
  - Liste des annonces correspondant aux filtres saisis (catégorie, prix, note, équipements, localisation).
  - Options de tri par pertinence, note, prix et nouveauté.

- **Page de recherche à proximité (Carte)**
  - Carte interactive affichant les marqueurs géolocalisés des annonces.
  - Synchronisation de la liste avec la zone visible de la carte et aperçu rapide au clic sur un marqueur.

- **Page de détail d'une annonce**
  - Présentation complète : titre, catégorie, description, tarifs, adresse, horaires, commodités.
  - Galerie photos interactive : ouverture en mode plein écran par double-clic sur une image, navigation latérale (glissement gauche/droite) et bouton de fermeture.
  - Lecteur vidéo intégré : affichage et lecture de la vidéo de présentation lorsqu'elle est disponible.
  - Bouton « Itinéraire » (fiches d'hébergement/hôtel) : guidage d'itinéraire entre la position actuelle de l'utilisateur (après accord) et l'établissement.
  - Module de contact direct (formulaire de message, coordonnées téléphoniques, liens).
  - Section d'avis et notes, et bouton d'ajout/retrait aux favoris.

- **Page des favoris**
  - Consultation et retrait des annonces enregistrées par l'utilisateur connecté.

- **Page d'authentification (Connexion / Inscription client / Récupération)**
  - Refonte visuelle complète : interface moderne, responsive, épurée et alignée avec la charte graphique globale.
  - Champs de saisie optimisés avec étiquettes claires, gestion des états actifs/inactifs et messages d'erreurs contextuels soignés.
  - Connexion par e-mail et mot de passe, inscription client simplifiée, et formulaire de réinitialisation de mot de passe.

- **Page d'inscription professionnelle**
  - Formulaire d'adhésion pour les prestataires (raison sociale, secteur d'activité, contact, justificatifs) avec design modernisé et responsive.
  - Attribution automatique de la formule d'essai gratuit active ou sélection de la formule d'abonnement initiale.

#### 3.2.2 Espace Professionnel

- **Tableau de bord (Vue d'ensemble)**
  - Indicateurs clés : vues des annonces, clics de contact, avis récents, statut et jours restants sur la période d'essai ou l'abonnement.
  - Raccourcis pour créer une annonce ou répondre aux messages.

- **Gestion du profil professionnel**
  - Édition des coordonnées, raison sociale, logo, description, réseaux sociaux et horaires.

- **Gestion des annonces**
  - Liste des annonces avec statut (active, en attente, brouillon, suspendue).
  - Formulaire de création et modification : saisie des informations descriptives, téléversement de photos et ajout facultatif d'une vidéo de présentation reliée avec prévisualisation avant publication.
  - Gestion du remplacement ou de la suppression des médias associés.

- **Galerie photos et vidéos**
  - Organisation des fichiers multimédias liés aux établissements et aux contenus courts.

- **Messagerie et demandes de contact**
  - Consultation des messages entrants des clients et réponses directes.

- **Gestion des avis clients**
  - Lecture des avis reçus, publication d'une réponse officielle par avis, et signalement des avis non conformes.

- **Statistiques et performances**
  - Données de consultation par annonce (vues, clics itinéraire/contact, favoris, interactions vidéo).

- **Gestion de l'abonnement, période d'essai et facturation**
  - Affichage de l'état du forfait (période d'essai en cours ou abonnement payant, date d'échéance).
  - Passage automatique ou manuel à l'abonnement payant à l'expiration de l'essai.
  - Historique des transactions et factures.

- **Notifications et paramètres**
  - Centre d'alertes (messages, avis, fin d'essai/abonnement, modération) et gestion de la sécurité du compte.

#### 3.2.3 Espace Super Administrateur

- **Tableau de bord analytique**
  - Métriques globales : utilisateurs, professionnels actifs, volume d'annonces et vidéos, revenus générés, alertes de modération.

- **Gestion des utilisateurs et professionnels**
  - Liste complète des comptes, consultation, activation, suspension ou blocage.

- **Modération des annonces et des vidéos**
  - File d'attente de modération pour les annonces, médias associés, publications vidéo et commentaires signalés.
  - Approbation, rejet motivé ou demande de correction.

- **Gestion des abonnements, licences et essais gratuits**
  - Paramétrage de la période d'essai gratuit : activation/désactivation de l'offre d'essai, définition de la durée en jours et application automatique aux nouvelles inscriptions.
  - Configuration des forfaits payants (tarification, quotas d'annonces, fonctionnalités incluses).
  - Suivi des licences actives et des transitions d'essai vers le payant.

- **Paramètres de la plateforme**
  - Configuration des règles anti-spam, des catégories de services et des options de publication.

## 4. Règles métier et logique centrale

1. **Accès libre aux interactions vidéo** : Les actions de like, commentaire, consultation de commentaires et partage sur les vidéos verticales ne requièrent aucune création de compte préalable.
2. **Régulation anti-spam pour visiteurs anonymes** : Tout visiteur non authentifié est soumis à des quotas temporels stricts de soumission d'interactions ainsi qu'à des filtres textuels (interdiction de commentaires identiques consécutifs et limitation du nombre d'URL).
3. **Association vidéo-annonce et redirection** : Chaque vidéo verticale publiée par un professionnel est obligatoirement ou optionnellement rattachée à une annonce active. Le clic sur le profil auteur dans le flux vidéo redirige prioritairement vers la fiche détaillée de ladite annonce.
4. **Comportement de repli de redirection** : Si une vidéo n'est liée à aucune annonce active spécifique, le clic sur l'auteur redirige vers la page d'exploration de la catégorie du professionnel.
5. **Intégrité de l'affichage textuel** : Les chaînes de caractères (titres, noms, libellés de boutons) font l'objet d'un dimensionnement élastique ou d'une troncature avec ellipse pour interdire tout débordement visuel hors des cadres et conteneurs.
6. **Gestion de l'essai gratuit** : L'administrateur peut activer/désactiver l'essai gratuit et définir sa durée en jours, appliquée automatiquement aux nouveaux professionnels.
7. **Expiration de l'essai et passage au payant** : À l'échéance de l'essai sans souscription, le système suspend la diffusion publique des annonces du professionnel.
8. **Gestion des médias dans les annonces** : L'ajout d'une vidéo est facultatif ; une annonce contenant les informations textuelles et photographiques de base reste valide.
9. **Comportement du flux vidéo vertical** : Une seule vidéo est lue à la fois ; le défilement met en pause la vidéo quittée et démarre automatiquement la vidéo active.
10. **Réinitialisation du défilement** : Tout changement de route réinitialise la position de la page à son sommet.

## 5. Gestion des anomalies et cas limites

| Situation anormale | Impact | Comportement du système |
| :--- | :--- | :--- |
| Tentative de publication de commentaires multiples en rafale par un anonyme | Risque de spam | Blocage temporaire des soumissions avec message invitant à patienter |
| Commentaire contenant un nombre excessif de liens URL | Risque de phishing / spam | Rejet immédiat du commentaire avec notification d'erreur |
| Vidéo verticale sans annonce rattachée lors du clic sur l'auteur | Absence de fiche cible | Redirection de secours vers la page d'exploration filtrée sur la catégorie concernée |
| Texte de libellé ou nom d'utilisateur exceptionnellement long | Risque de débordement graphique | Troncature automatique avec suspension (...) ou passage à la ligne adaptatif sans casser le conteneur |
| Refus de géolocalisation pour le calcul d'itinéraire | Point de départ indisponible | Invitation à saisir manuellement l'adresse de départ |
| Expiration de la période d'essai sans abonnement | Suspension de compte pro | Dépublication des annonces et redirection du professionnel vers la page de paiement |
| Téléversement d'un média au format incompatible | Échec de publication | Rejet du fichier et affichage des formats acceptés |

## 6. Critères d'acceptation

1. Un visiteur non connecté peut visionner le flux vidéo vertical, cliquer sur « J'aime », ouvrir l'espace commentaires, soumettre un commentaire et partager la vidéo sur WhatsApp ou Facebook sans être redirigé vers une page de connexion.
2. Le mécanisme anti-spam bloque les soumissions abusives et répétitives de likes ou de commentaires provenant d'un même visiteur non authentifié.
3. Dans le flux vidéo, un clic sur la photo ou le nom de l'auteur ouvre directement la page de détail de l'annonce d'hébergement, de restaurant ou de véhicule associée.
4. Les pages de connexion, d'inscription et de récupération de mot de passe présentent une interface responsive, moderne et sans aucun texte qui déborde des boutons ou formulaires sur mobile, tablette et ordinateur.
5. Aucun texte long, nom d'établissement ou libellé de bouton ne dépasse de son conteneur sur l'ensemble des pages du site.
6. Un professionnel peut créer une annonce avec photos et vidéo facultative, et l'associer à ses publications de vidéos courtes.
7. Un administrateur peut modifier la durée de la période d'essai gratuit, l'activer ou la désactiver, et modérer l'ensemble des contenus (annonces, vidéos, commentaires signalés).
8. La navigation d'une page à une autre s'ouvre systématiquement en haut de l'écran.

## 7. Fonctionnalités non incluses dans cette version

- Système de paiement et de réservation transactionnelle directe au sein de la plateforme.
- Outil de visioconférence ou d'appel vocal intégré dans la messagerie.
- Éditeur et studio de montage vidéo avancé intégré dans le navigateur.
- Système d'enchères pour l'achat d'emplacements publicitaires sponsorisés.