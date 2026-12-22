# Daniel & Grace — Wedding Experience

Application de démonstration locale : invitation animée, administration et accueil partagent une base SQLite. La date et le lieu ont été fournis par l’organisation ; les invités de démonstration sont fictifs. Le diaporama utilise des copies WebP allégées des cinq portraits fournis, dans `public/dan-grace-01.webp` à `public/dan-grace-05.webp`. Les photos originales restent dans le dossier Pictures du Bureau.

## Démarrage

Installer Node.js 22.13 ou plus, puis exécuter `npm install` et `npm start`. Ouvrir http://127.0.0.1:3003. Si le port est déjà utilisé, PowerShell permet de choisir un autre port : `$env:PORT='3004'; npm start`. Le port 3002 peut encore servir une ancienne version lors d'une session précédente.

- Invitation de démonstration : bouton « Découvrir l’invitation de démonstration » ; récupération : Élie Exemple / AMOUR2027. La récupération renouvelle le lien précédent : une fois utilisée, le bouton initial ne fonctionnera plus.
- Espace organisation séparé : http://127.0.0.1:3003/workspace.html. Mots de passe de démonstration : `admin-demo` (administration) et `protocole-demo` (protocole). Les nouveaux liens personnels ouvrent directement `invitation.html` ; les anciens liens restent compatibles.
- `npm test` vérifie les parcours et les cas d’erreur avec une base isolée en mémoire ; un test utilise aussi une base temporaire pour vérifier la persistance après redémarrage. Il ne modifie pas la base de démonstration.

La base persistante `wedding-demo.sqlite` est créée automatiquement et ignorée par Git. Elle contient les données saisies localement. Le serveur écoute uniquement sur 127.0.0.1.

## Stockage sur Render

Render doit recevoir `DATABASE_URL` avec l’URL interne d’une base PostgreSQL dans la même région, ainsi que `DEMO_ADMIN_PASSWORD` et `DEMO_STAFF_PASSWORD`. Au démarrage, l’application crée les tables manquantes et refuse de démarrer sur Render si la base n’est pas configurée, pour éviter un stockage temporaire silencieux. Les invités, invitations, mots, réponses, arrivées et installations sont conservés dans PostgreSQL, y compris après un redéploiement ou une déconnexion. L’instance gratuite de Render Postgres expire après 30 jours : organiser un export ou un passage à une offre durable avant cette date.

Une nouvelle base PostgreSQL démarre vide : les données de l’ancien système de fichiers temporaire ou du fichier SQLite local ne sont pas automatiquement transférées. Avant toute bascule, exporter la liste des invités depuis l’ancienne instance si elle est encore accessible ; cet export ne contient pas les secrets des invitations ni les messages du livre d’or.

### Maintien en éveil de l’instance gratuite

Le workflow `.github/workflows/keep-render-awake.yml` appelle l’endpoint léger `/health` toutes les cinq minutes. Dans GitHub, ouvrir **Settings → Secrets and variables → Actions → Variables**, créer `KEEP_ALIVE_URL` avec l’origine publique Render, par exemple `https://nom-du-service.onrender.com`, puis lancer une première fois **Actions → Keep Render awake → Run workflow** pour vérifier la configuration. L’URL étant publique, une variable suffit : aucun secret n’est nécessaire.

Ce mécanisme réduit les mises en veille, mais ne constitue pas une garantie de disponibilité : les tâches GitHub planifiées peuvent être retardées. Une instance Render gratuite maintenue active en continu consomme aussi les heures gratuites mensuelles du workspace.

## Fonctions présentes

Animation d’ouverture que l’on peut passer, diaporama, informations configurables, invitation individuelle par lien, récupération avec code, RSVP enregistré, QR téléchargeable, plan de salle, calendrier ; création, modification et suppression d’invités, génération d’un lien et d’un code, partage WhatsApp préparé, affectation de places, création et déplacement des tables, export CSV et journal ; recherche et contrôle d’arrivée, suivi séparé de l’installation, annulation motivée et refus des doublons. Le scanner utilise la caméra et un lecteur QR compatible avec les navigateurs sans BarcodeDetector ; la recherche par nom reste disponible.

Les pages d’accueil et d’invitation exposent des métadonnées de partage neutres et la couverture `public/social-cover.jpg` (1200 × 630). Par défaut elles pointent vers l’adresse locale, inaccessible aux services de prévisualisation. Pour un futur environnement HTTPS correctement déployé, configurer `PUBLIC_BASE_URL` avec l’origine publique, par exemple `https://mariage.example`, sans chemin. Les moteurs des réseaux doivent pouvoir accéder à la page et à l’image ; leur cache et leur présentation restent propres à chaque service. Cette configuration ne rend pas le serveur local prêt pour une mise en production.

## Limites et travaux restants

**Ce n’est pas un système prêt à être publié ni utilisé le jour du mariage.** Les identifiants de démonstration sont publics ; les sessions et limites de tentatives résident en mémoire ; SQLite et les comptes communs ne répondent pas aux exigences de production. Ne saisir aucune donnée réelle et ne pas exposer le serveur à Internet.

Le cahier des charges complet reste à terminer : comptes individuels et authentification de production, groupes et accompagnants, import CSV/XLSX avec prévisualisation, révocation/rotation avancée des invitations et pass, plan en brouillon puis publication, éditeur de salle complet et contraintes de capacité plus riches, programme, compte à rebours, sauvegardes/restauration, exports de secours et rapprochement hors ligne, administration des médias, hébergement public et tests réels des aperçus, parcours iOS/Android et scanner sur appareils réels, accessibilité, performance, tests de charge et recette complète. Le plan existant est immédiatement visible après modification ; il ne propose pas de brouillon.

Avant production : architecture et base adaptées à l’hébergement, sessions persistantes et sécurisées, autorisations et audit complets, HTTPS, protection des données, sauvegardes vérifiées et validation de l’organisation. Un accès à la caméra exige un navigateur compatible et un contexte sécurisé.
