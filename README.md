# Application de gestion agricole — prototype 0.1

Éditeur prévu : LAUDATO SI AGRO ECO  
Nom commercial : à définir  
Public : tous les agriculteurs

## Contenu de cette première base
- Tableau de bord
- Parcelles et cultures
- Élevage
- Stocks
- Ventes et dépenses
- Travaux et tâches
- Rapports simples
- Paramètres de l'exploitation
- Stockage local hors connexion
- Export / import de sauvegarde JSON
- Configuration Capacitor pour Android
- Workflow GitHub Actions pour générer un APK de test

## Tester sur ordinateur
Installer Node.js 20 ou supérieur, puis :
```bash
npm install
npm run dev
```

## Construire le site
```bash
npm run build
```
Les fichiers web sont générés dans `dist/`.

## Générer un APK Android de test
Prérequis : Node.js 20+, Java 17, Android SDK et Gradle via Android Studio.
```bash
npm install
npm run build
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```
APK généré : `android/app/build/outputs/apk/debug/app-debug.apk`

Une génération automatique est également prévue avec GitHub Actions : envoyer le projet dans un dépôt GitHub, ouvrir l'onglet Actions, lancer « Build Android APK », puis télécharger l'artefact `gestion-agricole-apk`.

## Limites à traiter avant commercialisation
Cette base est un prototype fonctionnel local, pas encore un service multi-comptes :
- les données restent sur l'appareil ;
- pas encore de synchronisation cloud entre appareils ;
- pas encore de connexion utilisateur ni de gestion des abonnements ;
- les règles d'accès Free / Pro / Coopérative restent à développer ;
- l'APK debug n'est pas une version signée de production pour Play Store.

## Prochaine étape
Valider l'ergonomie et les champs métier, puis ajouter authentification, séparation des exploitations, synchronisation et licences avant la distribution commerciale.
