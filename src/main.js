
import './style.css';
import {
  register,
  login,
  logout,
  getCurrentUser,
  getOrCreateFarm,
  loadCloudData,
  saveCloudData
} from './cloud.js';

const STORE = 'agri-app-data-v1';
const USER_STORE = id => `${STORE}:user:${id}`;

const empty = {
  farm: { name: 'Mon exploitation', country: 'Sénégal', currency: 'FCFA' },
  plots: [],
  crops: [],
  animals: [],
  stocks: [],
  sales: [],
  expenses: [],
  tasks: []
};

let db = clone(empty);
let page = 'dashboard';
let currentUser = null;
let selectedCatalogCrop = null;
let currentFarm = null;
let cloudReady = false;
let syncTimer = null;
let syncing = false;
let authMessage = '';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function readStore(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

function normalize(data) {
  const result = { ...clone(empty), ...(data || {}) };
  result.farm = { ...clone(empty.farm), ...(data?.farm || {}) };

  for (const key of [
    'plots', 'crops', 'animals', 'stocks',
    'sales', 'expenses', 'tasks'
  ]) {
    if (!Array.isArray(result[key])) result[key] = [];
  }

  return result;
}

function loadLocal(key) {
  return normalize(readStore(key) || empty);
}

function saveLocal() {
  const key = currentUser ? USER_STORE(currentUser.id) : STORE;
  localStorage.setItem(key, JSON.stringify(db));
}

function save() {
  saveLocal();
  render();
  scheduleSync();
}

function mergeData(localData, cloudData) {
  const local = normalize(localData);
  const cloud = normalize(cloudData);

  const merged = { ...cloud, ...local };
  merged.farm = { ...cloud.farm, ...local.farm };

  for (const key of [
    'plots', 'crops', 'animals', 'stocks',
    'sales', 'expenses', 'tasks'
  ]) {
    const byId = new Map();

    for (const item of cloud[key]) {
      if (item?.id) byId.set(item.id, item);
    }

    for (const item of local[key]) {
      if (item?.id) byId.set(item.id, item);
    }

    merged[key] = [
      ...local[key].filter(item => !item?.id),
      ...cloud[key].filter(item => !item?.id),
      ...byId.values()
    ];
  }

  return merged;
}

function scheduleSync() {
  if (!currentUser || !currentFarm || !cloudReady || !navigator.onLine) return;

  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, 1800);
}

async function syncNow() {
  if (!currentUser || !currentFarm || !cloudReady || !navigator.onLine) return;

  if (syncing) return;

  syncing = true;
  setSyncStatus('Synchronisation en cours…');

  try {
    await saveCloudData(currentFarm.id, db);
    setSyncStatus('Synchronisé');
  } catch (error) {
    console.error('Synchronisation impossible :', error);
    setSyncStatus('En attente de connexion');
  } finally {
    syncing = false;
  }
}

function setSyncStatus(message) {
  const el = document.querySelector('#syncStatus');
  if (el) el.textContent = message;
}

async function initializeAccount(user) {
  currentUser = user;
  cloudReady = false;

  const userKey = USER_STORE(user.id);
  const existingUserData = readStore(userKey);
  const legacyData = readStore(STORE);

  // Conserver les anciennes données de l'application.
  // Les transférer uniquement si le compte ne possède pas encore
  // de données locales.
  if (!existingUserData && legacyData) {
    localStorage.setItem(
      userKey,
      JSON.stringify(normalize(legacyData))
    );
  }

  db = loadLocal(userKey);
  render();

  setSyncStatus(
    navigator.onLine ? 'Connexion au cloud…' : 'Hors connexion'
  );

  if (!navigator.onLine) {
    authMessage = 'Session retrouvée sur cet appareil. Les données restent disponibles hors connexion.';
    render();
    return;
  }

  try {
    currentFarm = await getOrCreateFarm(
      db.farm.name || 'Mon exploitation'
    );

    const cloudRecord = await loadCloudData(currentFarm.id);

    if (cloudRecord?.data) {
      db = mergeData(db, cloudRecord.data);
      saveLocal();
    } else {
      await saveCloudData(currentFarm.id, db);
    }

    cloudReady = true;
    authMessage = '';

    render();
    setSyncStatus('Synchronisé');

  } catch (error) {
    console.error('Initialisation cloud :', error);

    authMessage = 'Connexion au cloud impossible. Les données locales restent disponibles. Réessaie lorsque Internet fonctionne.';
    render();

    setSyncStatus('Hors connexion / cloud indisponible');
  }
}

function money(n) {
  return new Intl.NumberFormat('fr-FR')
    .format(Number(n) || 0) + ' ' + (db.farm.currency || 'FCFA');
}

function esc(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function total(arr, key) {
  return arr.reduce((a, x) => a + (Number(x[key]) || 0), 0);
}

function icon(name) {
  const paths = {
    dashboard: '▦',
    plots: '▤',
    crops: '♧',
    animals: '♙',
    stocks: '▣',
    sales: '↗',
    expenses: '↘',
    tasks: '☑',
    reports: '▥',
    settings: '⚙'
  };

  return paths[name] || '•';
}

const nav = [
  ['dashboard', 'Accueil'],
  ['plots', 'Parcelles'],
  ['crops', 'Cultures'],
  ['catalog', 'Catalogue agronomique'],
  ['animals', 'Élevage'],
  ['stocks', 'Stocks'],
  ['sales', 'Ventes'],
  ['expenses', 'Dépenses'],
  ['tasks', 'Travaux'],
  ['reports', 'Rapports'],
  ['settings', 'Paramètres']
];

const titles = {
  dashboard: 'Tableau de bord',
  plots: 'Parcelles',
  crops: 'Cultures',
  catalog: 'Catalogue agronomique',
  animals: 'Élevage',
  stocks: 'Stocks',
  sales: 'Ventes',
  expenses: 'Dépenses',
  tasks: 'Travaux & tâches',
  reports: 'Rapports',
  settings: 'Paramètres'
};

function renderAuth() {
  const app = document.querySelector('#app');

  app.innerHTML = `
    <main class="main" style="max-width:520px;margin:7vh auto;padding:20px">
      <div class="panel settings-panel">

        <div class="brand" style="margin-bottom:24px">
          <div class="brand-mark">🌱</div>
          <div>
            <b>LAUDATO AGRI</b>
            <small>Édité par LAUDATO SI AGRO ECO</small>
          </div>
        </div>

        <h2>Votre espace agricole</h2>

        <p class="muted">
          Connectez-vous ou créez votre compte agriculteur.
          Une connexion Internet est nécessaire pour la première
          inscription ou connexion.
        </p>

        <form id="authForm">

          <label>
            Adresse e-mail
            <input id="authEmail" type="email"
              autocomplete="email" required>
          </label>

          <label>
            Mot de passe
            <input id="authPassword" type="password"
              autocomplete="current-password"
              minlength="6" required>
          </label>

          <button class="primary full" type="submit">
            Se connecter
          </button>

          <button class="file-btn" type="button"
            id="registerBtn"
            style="display:block;text-align:center;margin-top:12px">
            Créer un compte
          </button>

        </form>

        <p id="authMessage" class="muted" role="status">
          ${esc(authMessage)}
        </p>

      </div>
    </main>
  `;

  const appForm = app.querySelector('#authForm');
  const email = app.querySelector('#authEmail');
  const password = app.querySelector('#authPassword');

  async function submitAuth(mode) {
    if (!navigator.onLine) {
      authMessage = 'Une connexion Internet est nécessaire pour créer un compte ou ouvrir une nouvelle session.';
      renderAuth();
      return;
    }

    const mail = email.value.trim();
    const pass = password.value;

    if (!mail || !pass) return;

    const message = app.querySelector('#authMessage');
    const buttons = app.querySelectorAll('button');

    buttons.forEach(button => button.disabled = true);

    if (message) message.textContent = 'Patiente…';

    try {
      if (mode === 'register') {
        const result = await register(mail, pass);

        if (result.error) throw result.error;

        if (!result.data.session) {
          authMessage = 'Compte créé. Vérifie ta boîte e-mail pour confirmer ton adresse, puis connecte-toi.';
          renderAuth();
          return;
        }

        await initializeAccount(result.data.user);

      } else {
        const result = await login(mail, pass);

        if (result.error) throw result.error;

        await initializeAccount(result.data.user);
      }

    } catch (error) {
      console.error('Authentification :', error);

      authMessage = error.message ||
        'Une erreur est survenue. Vérifie tes informations et réessaie.';

      renderAuth();
    }
  }

  appForm.addEventListener('submit', event => {
    event.preventDefault();
    submitAuth('login');
  });

  app.querySelector('#registerBtn')
    .addEventListener('click', () => submitAuth('register'));
}

function render() {
  if (!currentUser) {
    renderAuth();
    return;
  }

  const app = document.querySelector('#app');

  app.innerHTML = `
    <aside class="sidebar">

      <div class="brand">
        <div class="brand-mark">🌱</div>
        <div>
          <b>LAUDATO AGRI</b>
          <small>Édité par LAUDATO SI AGRO ECO</small>
        </div>
      </div>

      <div class="farm-tag">
        ⌂ &nbsp; ${esc(db.farm.name)}
      </div>

      <nav>
        ${nav.map(([id, label]) => `
          <button class="nav-item ${page === id ? 'active' : ''}"
            data-page="${id}">
            <span>${icon(id)}</span>${label}
          </button>
        `).join('')}
      </nav>

      <div class="side-foot">
        <span class="online-dot"></span>
        Données enregistrées sur cet appareil
      </div>

    </aside>

    <main class="main">

      <header class="topbar">

        <button class="mobile-menu" id="menuBtn">☰</button>

        <div>
          <div class="eyebrow">ESPACE EXPLOITATION</div>
          <h1>${titles[page]}</h1>
        </div>

        <div class="top-actions">
          <span class="offline-pill" id="syncStatus">
            ${navigator.onLine ? 'Connecté' : 'Hors connexion'}
          </span>
          <div class="avatar">AG</div>
        </div>

      </header>

      <section class="content">
        ${pageContent()}
      </section>

      <footer>
        LAUDATO AGRI · LAUDATO SI AGRO ECO
      </footer>

    </main>
  `;

  app.querySelectorAll('[data-page]').forEach(b =>
    b.addEventListener('click', () => {
      page = b.dataset.page;
      render();
    })
  );

  app.querySelector('#menuBtn')?.addEventListener('click', () =>
    app.querySelector('.sidebar').classList.toggle('show')
  );

  app.querySelectorAll('[data-add]').forEach(b =>
    b.addEventListener('click', () => openForm(b.dataset.add))
  );

  app.querySelectorAll('[data-delete]').forEach(b =>
    b.addEventListener('click', () =>
      removeItem(b.dataset.delete, b.dataset.id)
    )
  );


  app.querySelectorAll('[data-crop-info]').forEach(b =>
    b.addEventListener('click', () => {
      selectedCatalogCrop = b.dataset.cropInfo;
      render();
    })
  );
app.querySelector('[data-catalog-back]')
  ?.addEventListener('click', () => {
    selectedCatalogCrop = null;
    render();
  });
  
  app.querySelector('#exportBtn')
    ?.addEventListener('click', exportData);

  app.querySelector('#importFile')
    ?.addEventListener('change', importData);

  app.querySelector('#saveFarm')
    ?.addEventListener('click', saveFarm);

  app.querySelector('#logoutBtn')
    ?.addEventListener('click', signOut);
}

const catalogData = {
  'CULT-AIL-001': {
    name: 'Ail',
    scientificName: 'Allium sativum',
    family: 'Amaryllidacées',
    type: 'Culture maraîchère',
    varieties: ['Gandiol', 'Mali', 'Cap-Vert', 'Jamaïque', 'Blanc d’Égypte 5'],
    climate: 'Saison fraîche et sèche. Au Sénégal, privilégier généralement les plantations d’octobre à décembre.',
    soil: 'Sol léger, sablo-limoneux, fertile et bien drainé.',
    sowing: 'Plantation directe des caïeux sains. Profondeur de 3 à 5 cm.',
    spacing: '20 cm entre les lignes et 10 cm entre les plants.',
    fertility: 'Compost bien mûr avant plantation. Éviter le fumier frais et les excès d’azote. Veiller à une bonne disponibilité du potassium.',
    irrigation: 'Arrosages réguliers sans excès. Réduire l’eau à l’approche de la maturité.',
    maintenance: 'Désherbage régulier, paillage léger et surveillance du développement des bulbes.',
    pests: 'Surveiller les thrips, la rouille et les pourritures. Utiliser des caïeux sains, pratiquer la rotation et éviter l’humidité excessive.',
    harvest: 'Récolter lorsque les feuilles jaunissent et sèchent. Sécher les bulbes à l’ombre dans un endroit ventilé.',
    cycle: 'Environ 4 à 5 mois.',
    yield: 'Objectif indicatif : 6 à 9 tonnes/ha, selon variété, sol et conduite.',
    calendar: [
      ['J-15 à J-7', 'Préparer le sol et incorporer le compost mûr.'],
      ['J0', 'Planter les caïeux.'],
      ['J+15 à J+25', 'Contrôler la levée et les manques.'],
      ['J+25 à J+35', 'Premier désherbage.'],
      ['J+40 à J+50', 'Observer la croissance et la nutrition.'],
      ['J+60 à J+75', 'Désherber et surveiller les ravageurs.'],
      ['J+80 à J+100', 'Accompagner le grossissement des bulbes.'],
      ['J+100 à J+150', 'Surveiller la maturité, récolter et sécher.']
    ]
  },

  'CULT-ARA-002': {
    name: 'Arachide',
    scientificName: 'Arachis hypogaea',
    family: 'Fabacées',
    type: 'Légumineuse',
    varieties: ['55-437', 'Fleur 11', 'GH 119-20', '73-33'],
    climate: 'Culture de saison des pluies, adaptée aux températures chaudes.',
    soil: 'Sol sableux ou sablo-limoneux, meuble et bien drainé.',
    sowing: 'Semis direct à 3 à 5 cm de profondeur, au début de l’hivernage.',
    spacing: '40 à 50 cm entre les lignes et 15 à 20 cm sur la ligne.',
    fertility: 'Compost mûr avant semis. La plante fixe l’azote atmosphérique. Éviter les excès d’azote. Corriger les carences en calcium uniquement si nécessaire.',
    irrigation: 'Maintenir une humidité suffisante pendant la floraison et la formation des gousses. Éviter l’engorgement.',
    maintenance: 'Premier sarclage 15 à 20 jours après levée. Éviter de perturber les gynophores qui pénètrent dans le sol.',
    pests: 'Surveiller les pucerons, chenilles, cercosporiose et rouille. Utiliser des semences saines et pratiquer la rotation.',
    harvest: 'Arracher à maturité, sécher correctement les gousses et stocker dans un endroit sec.',
    cycle: 'Environ 80 à 120 jours selon la variété.',
    yield: 'Objectif indicatif : 1 à 2 tonnes/ha en fonction de la variété et des conditions.',
    calendar: [
      ['J-15 à J-7', 'Préparer le sol et apporter le compost mûr.'],
      ['J0', 'Semer avec les premières pluies utiles.'],
      ['J+7 à J+10', 'Contrôler la levée.'],
      ['J+15 à J+20', 'Premier sarclage.'],
      ['J+25 à J+35', 'Deuxième sarclage si nécessaire.'],
      ['J+35 à J+45', 'Surveiller la floraison.'],
      ['J+45 à J+60', 'Protéger les gynophores et contrôler les ravageurs.'],
      ['J+60 à J+85', 'Surveiller le remplissage des gousses.'],
      ['J+80 à J+120', 'Vérifier la maturité et récolter.']
    ]
  },

  'CULT-AUB-AFR-003': {
    name: 'Aubergine africaine (Jaxatu)',
    scientificName: 'Solanum aethiopicum',
    family: 'Solanacées',
    type: 'Légume-fruit',
    varieties: ['Kalaha F1', 'Meketan F1', 'Ngalam'],
    climate: 'Culture de climat chaud, adaptée aux conditions tropicales.',
    soil: 'Sol sablo-limoneux à limoneux, profond, fertile et bien drainé.',
    sowing: 'Semis en pépinière sur planches. Repiquer lorsque les plants ont environ 5 à 7 vraies feuilles.',
    spacing: 'Environ 80 cm entre les lignes et 80 cm entre les plants, à ajuster selon la variété.',
    fertility: 'Compost mûr avant repiquage. Apports organiques fractionnés selon la vigueur. Éviter les excès d’azote.',
    irrigation: 'Arrosage régulier au goutte-à-goutte. Maintenir une humidité stable sans excès.',
    maintenance: 'Désherbage, paillage, surveillance de la floraison et récoltes régulières.',
    pests: 'Surveiller les pucerons, aleurodes, acariens, thrips, chenilles et nématodes. Pratiquer la rotation avec des cultures non solanacées.',
    harvest: 'Récolter les fruits fermes régulièrement, avant leur vieillissement.',
    cycle: 'Premières récoltes souvent 50 à 80 jours après repiquage, selon variété.',
    yield: 'Objectif indicatif : 20 à 30 tonnes/ha, selon variété et conduite.',
    calendar: [
      ['J-7', 'Préparer la planche de pépinière.'],
      ['J0', 'Semer en pépinière.'],
      ['J+7 à J+14', 'Surveiller la levée.'],
      ['J+20', 'Contrôler l’état sanitaire et l’arrosage.'],
      ['J+30 à J+45', 'Repiquer les plants suffisamment développés.'],
      ['Repiquage +7 jours', 'Contrôler la reprise.'],
      ['Repiquage +15 jours', 'Désherber et pailler.'],
      ['Repiquage +20 à 30 jours', 'Évaluer les besoins en fertilisation organique.'],
      ['Repiquage +50 à 80 jours', 'Surveiller les premières récoltes.'],
      ['Ensuite', 'Récolter régulièrement et surveiller les ravageurs.']
    ]
  },

  'CULT-AUB-VIO-004': {
    name: 'Aubergine violette',
    scientificName: 'Solanum melongena',
    family: 'Solanacées',
    type: 'Légume-fruit',
    varieties: ['Black Beauty', 'Long Purple', 'Types japonais', 'Hybrides F1 disponibles localement'],
    climate: 'Culture de climat chaud, avec une bonne exposition au soleil.',
    soil: 'Sol profond, fertile, sablo-limoneux à limoneux et bien drainé.',
    sowing: 'Semis en pépinière sur planches. Repiquage à 5 à 7 vraies feuilles.',
    spacing: 'Environ 80 cm entre les lignes et 60 cm entre les plants.',
    fertility: 'Compost mûr avant plantation et apports organiques fractionnés. Éviter les excès d’azote.',
    irrigation: 'Arrosage régulier au goutte-à-goutte. Éviter les alternances de sécheresse et d’excès d’eau.',
    maintenance: 'Désherbage, paillage, tuteurage si nécessaire et récoltes fréquentes.',
    pests: 'Surveiller les acariens, pucerons, aleurodes, thrips, chenilles, flétrissement bactérien et nématodes. Respecter la rotation.',
    harvest: 'Récolter les fruits brillants et fermes, plusieurs fois par semaine.',
    cycle: 'Premières récoltes souvent 45 à 60 jours après repiquage, selon variété.',
    yield: 'Objectif indicatif : 25 à 40 tonnes/ha selon variété et conditions.',
    calendar: [
      ['J-7', 'Préparer la pépinière.'],
      ['J0', 'Semer sur planche.'],
      ['J+7 à J+14', 'Contrôler la levée.'],
      ['J+20', 'Surveiller la croissance des plants.'],
      ['J+30 à J+45', 'Repiquer les plants prêts.'],
      ['Repiquage +7 jours', 'Contrôler la reprise.'],
      ['Repiquage +15 jours', 'Désherber et pailler.'],
      ['Repiquage +20 à 30 jours', 'Évaluer les besoins nutritifs.'],
      ['Repiquage +45 à 60 jours', 'Surveiller les premières récoltes.'],
      ['Ensuite', 'Récolter régulièrement et surveiller les ravageurs.']
    ]
  },

  'CULT-AVO-005': {
    name: 'Avocatier',
    scientificName: 'Persea americana',
    family: 'Lauracées',
    type: 'Arbre fruitier',
    varieties: ['Hass', 'Fuerte', 'Lula', 'Zutano'],
    climate: 'Choisir une variété adaptée aux conditions locales. Protéger les jeunes arbres des vents desséchants.',
    soil: 'Sol profond, aéré et très bien drainé. Sensible à l’engorgement et à la salinité.',
    sowing: 'Privilégier les plants greffés provenant d’une pépinière fiable. Le semis de noyau sert surtout à produire des porte-greffes.',
    spacing: 'Environ 8 m × 8 m, à adapter à la variété et au système de conduite.',
    fertility: 'Apporter du compost bien mûr dans le trou de plantation et en entretien. Ne jamais mettre de fumier frais contre les racines.',
    irrigation: 'Arrosages réguliers et modérés. Élargir progressivement la zone humidifiée avec la croissance de l’arbre.',
    maintenance: 'Paillage sans contact avec le tronc, protection contre le vent, taille de formation et suppression des rejets du porte-greffe.',
    pests: 'Surveiller les pourritures racinaires, notamment Phytophthora, l’anthracnose, les cochenilles et les acariens. Priorité au drainage et aux plants sains.',
    harvest: 'Récolte variable selon variété, âge de l’arbre et conditions locales.',
    cycle: 'Première production possible vers 3 à 5 ans avec un plant greffé.',
    yield: 'Pas de rendement fixe à annoncer sans référence locale par variété et âge de l’arbre.',
    calendar: [
      ['Avant plantation', 'Préparer un emplacement profond et bien drainé.'],
      ['J0', 'Planter le jeune arbre greffé.'],
      ['J+7', 'Vérifier la reprise et l’humidité du sol.'],
      ['J+15', 'Contrôler le paillage et l’arrosage.'],
      ['Chaque mois', 'Surveiller la croissance et l’état sanitaire.'],
      ['Tous les 2 à 3 mois', 'Évaluer les besoins en compost.'],
      ['Avant floraison', 'Vérifier l’état hydrique et sanitaire.'],
      ['Après récolte', 'Contrôler l’arbre et préparer l’entretien suivant.']
    ]
  },
  
  'CULT-BAN-006': {
    name: 'Bananier',
    scientificName: 'Musa spp.',
    family: 'Musacées',
    type: 'Plante fruitière herbacée vivace',
    varieties: ['Grande Naine', 'Cavendish', 'Williams', 'Variétés locales de plantain'],
    climate: 'Climat chaud et humide. Nécessite une irrigation régulière au Sénégal pendant la saison sèche. Protéger des vents forts.',
    soil: 'Sol profond, riche en matière organique, bien drainé. Éviter les sols salés et les terrains inondables.',
    sowing: 'Multiplication par rejets sains ou vitroplants acclimatés. Préparer des trous d’environ 40 × 40 × 40 cm.',
    spacing: 'Environ 3 × 3 m, à adapter selon la variété et le système de culture.',
    fertility: 'Incorporer du compost mûr dans le trou de plantation. Apporter régulièrement du compost en surface et maintenir un paillage organique. Ne pas mettre de fumier frais contre les racines.',
    irrigation: 'Arrosages réguliers et abondants sans engorgement. Sur sol sableux, fractionner les apports.',
    maintenance: 'Désherber, pailler, supprimer les feuilles mortes et limiter les rejets pour conserver les pieds les plus vigoureux.',
    pests: 'Surveiller les charançons, les nématodes et les maladies foliaires. Utiliser du matériel végétal sain, retirer les parties atteintes et nettoyer les outils.',
    harvest: 'Récolter les régimes à maturité physiologique, avant le mûrissement complet si les fruits doivent être transportés.',
    cycle: 'La première récolte intervient généralement plusieurs mois après la plantation, selon la variété et les conditions de culture.',
    yield: 'Rendement très variable selon la variété, la densité, l’eau et la fertilité. Évaluer sur la parcelle.',
    calendar: [
      ['J-15 à J-7', 'Préparer les trous et incorporer le compost mûr.'],
      ['J0', 'Planter les rejets ou vitroplants et arroser.'],
      ['J+7 à J+15', 'Contrôler la reprise.'],
      ['J+30', 'Désherber et vérifier l’humidité du sol.'],
      ['Chaque mois', 'Pailler, apporter du compost si nécessaire et surveiller les ravageurs.'],
      ['À partir de J+3 mois', 'Contrôler la croissance et sélectionner les rejets.'],
      ['À la formation du régime', 'Surveiller le développement des fruits.'],
      ['À maturité', 'Récolter les régimes.']
    ]
  },

  'CULT-BAS-007': {
    name: 'Basilic',
    scientificName: 'Ocimum basilicum',
    family: 'Lamiacées',
    type: 'Plante aromatique annuelle',
    varieties: ['Grand Vert', 'Genovese', 'Basilic pourpre', 'Basilic thaï'],
    climate: 'Aime la chaleur et la lumière. Une légère ombre peut être utile pendant les périodes de forte chaleur.',
    soil: 'Sol léger, fertile, riche en compost et bien drainé.',
    sowing: 'Semer en pépinière sur planche, à faible profondeur. La levée intervient généralement en 5 à 10 jours. Repiquer lorsque les plants sont suffisamment développés.',
    spacing: '25 à 30 cm entre plants et 30 à 40 cm entre lignes.',
    fertility: 'Incorporer du compost mûr avant plantation. Faire de petits apports complémentaires si nécessaire. Éviter les excès d’azote.',
    irrigation: 'Maintenir une humidité régulière sans excès d’eau. Arroser de préférence au pied.',
    maintenance: 'Pincer les extrémités pour favoriser la ramification. Supprimer les fleurs si l’objectif principal est la production de feuilles.',
    pests: 'Surveiller les pucerons, aleurodes et maladies foliaires. Favoriser l’aération et retirer les parties atteintes.',
    harvest: 'Récolter les feuilles après une bonne installation des plants, de préférence avant la floraison importante.',
    cycle: 'Première récolte possible environ 30 à 45 jours après le semis, selon les conditions.',
    yield: 'Dépend de la variété, du nombre de coupes et du débouché. Mesurer le rendement localement.',
    calendar: [
      ['J-7', 'Préparer la planche de pépinière avec du compost mûr.'],
      ['J0', 'Semer en pépinière.'],
      ['J+5 à J+10', 'Surveiller la levée.'],
      ['J+15 à J+25', 'Entretenir les jeunes plants.'],
      ['J+25 à J+35', 'Repiquer les plants suffisamment développés.'],
      ['Après repiquage +7 jours', 'Contrôler la reprise.'],
      ['Après repiquage +15 à 20 jours', 'Pincer les extrémités et désherber.'],
      ['Après repiquage +30 à 45 jours', 'Effectuer la première récolte possible.'],
      ['Ensuite', 'Effectuer des coupes régulières.']
    ]
  },

  'CULT-BET-008': {
    name: 'Betterave',
    scientificName: 'Beta vulgaris',
    family: 'Amaranthacées',
    type: 'Légume-racine',
    varieties: ['Detroit Dark Red', 'Cylindra', 'Egyptian Flat', 'Hybrides adaptés à la chaleur'],
    climate: 'Préfère les températures modérées. Au Sénégal, privilégier les périodes les plus fraîches, notamment de novembre à février selon la zone.',
    soil: 'Sol profond, meuble, sans grosses pierres et bien drainé pour permettre le développement régulier des racines.',
    sowing: 'Semis direct en lignes à 1,5 à 2,5 cm de profondeur. Éclaircir après la levée pour conserver les plants les plus vigoureux.',
    spacing: '25 à 30 cm entre lignes et 8 à 12 cm entre plants après éclaircissage.',
    fertility: 'Incorporer du compost mûr avant le semis. Éviter le fumier frais et les excès d’azote.',
    irrigation: 'Maintenir une humidité régulière, surtout pendant le grossissement des racines. Éviter les alternances de sécheresse et d’arrosage excessif.',
    maintenance: 'Éclaircir, désherber précocement et installer un paillage léger.',
    pests: 'Surveiller les pucerons, chenilles, maladies foliaires et pourritures. Pratiquer la rotation et assurer un bon drainage.',
    harvest: 'Récolter lorsque les racines ont atteint le calibre commercial souhaité, généralement avant qu’elles deviennent trop grosses et fibreuses.',
    cycle: 'Environ 60 à 90 jours après le semis selon la variété et la saison.',
    yield: 'Objectif indicatif de 15 à 25 tonnes par hectare en bonnes conditions. À vérifier localement.',
    calendar: [
      ['J-10 à J-7', 'Préparer le sol et incorporer le compost mûr.'],
      ['J0', 'Effectuer le semis direct.'],
      ['J+7 à J+12', 'Surveiller la levée.'],
      ['J+15 à J+20', 'Éclaircir les plants.'],
      ['J+20 à J+30', 'Effectuer le premier désherbage.'],
      ['J+30 à J+45', 'Surveiller le début du grossissement des racines.'],
      ['J+45 à J+60', 'Contrôler l’irrigation et l’état sanitaire.'],
      ['J+60 à J+90', 'Récolter selon le calibre souhaité.']
    ]
  },

  'CULT-BIS-009': {
    name: 'Bissap (oseille de Guinée)',
    scientificName: 'Hibiscus sabdariffa',
    family: 'Malvacées',
    type: 'Plante annuelle alimentaire et condimentaire',
    varieties: ['Bissap rouge', 'Bissap à calices verts', 'Variétés locales sélectionnées'],
    climate: 'Plante tropicale bien adaptée au Sénégal. La culture est généralement conduite pendant l’hivernage pour la production de calices.',
    soil: 'Sol moyennement fertile, bien drainé et suffisamment profond.',
    sowing: 'Semis direct en poquets de 2 à 4 graines au début de l’hivernage. Éclaircir pour conserver les plants les plus vigoureux.',
    spacing: 'Environ 80 × 80 cm à 1 × 1 m pour la production de calices.',
    fertility: 'Apporter du compost mûr avant le semis. Un complément organique modéré peut être apporté si la croissance est insuffisante.',
    irrigation: 'En culture pluviale, surveiller les périodes de sécheresse. En saison sèche, apporter de l’eau selon les besoins.',
    maintenance: 'Désherber surtout en début de cycle, pailler si nécessaire et éviter les excès d’azote.',
    pests: 'Surveiller les pucerons, chenilles et maladies foliaires. Retirer les organes malades et maintenir une bonne aération.',
    harvest: 'Récolter les feuilles jeunes pour la consommation. Pour les calices, récolter lorsqu’ils sont bien développés, puis sécher rapidement à l’ombre dans un endroit propre et aéré.',
    cycle: 'La récolte des calices intervient généralement environ 90 à 165 jours après le semis selon la variété et les conditions.',
    yield: 'Production indicative de calices secs très variable, environ 250 à 1 000 kg/ha selon la variété et la conduite.',
    calendar: [
      ['J-7', 'Préparer la parcelle et incorporer le compost.'],
      ['J0', 'Semer directement en poquets.'],
      ['J+5 à J+10', 'Surveiller la levée.'],
      ['J+15 à J+25', 'Éclaircir et désherber.'],
      ['J+30 à J+45', 'Entretenir la culture.'],
      ['J+60 à J+80', 'Récolter éventuellement les jeunes feuilles.'],
      ['J+90 à J+120', 'Surveiller la floraison et le développement des calices.'],
      ['J+120 à J+165', 'Récolter les calices selon leur maturité.'],
      ['Après récolte', 'Sécher, trier et stocker au sec.']
    ]
  },

  'CULT-BRO-010': {
    name: 'Brocoli',
    scientificName: 'Brassica oleracea var. italica',
    family: 'Brassicacées',
    type: 'Légume-fleur',
    varieties: ['Calabrese', 'Green Magic F1', 'Marathon F1', 'Hybrides adaptés aux conditions locales'],
    climate: 'Culture de saison fraîche. Au Sénégal, privilégier les périodes les moins chaudes, notamment de novembre à janvier. Les fortes chaleurs peuvent provoquer de petites pommes ou une montée en fleurs.',
    soil: 'Sol profond, fertile, riche en matière organique et bien drainé.',
    sowing: 'Semer en pépinière sur planche. Repiquer lorsque les plants possèdent environ 4 à 5 vraies feuilles et sont suffisamment robustes.',
    spacing: '40 à 50 cm entre plants et 50 à 60 cm entre lignes.',
    fertility: 'Incorporer du compost mûr avant plantation. Faire des apports organiques fractionnés si nécessaire. Éviter les excès d’azote.',
    irrigation: 'Arrosages réguliers, particulièrement pendant la formation de la pomme. Éviter les périodes de stress hydrique.',
    maintenance: 'Pailler, désherber manuellement et surveiller régulièrement la formation de la pomme centrale.',
    pests: 'Surveiller les chenilles, piérides, noctuelles, pucerons et altises. Utiliser des filets anti-insectes et, si nécessaire, du Bacillus thuringiensis autorisé en agriculture biologique contre les jeunes chenilles.',
    harvest: 'Récolter la pomme centrale lorsqu’elle est compacte et avant l’ouverture des boutons floraux. Certaines variétés produisent ensuite des pousses secondaires.',
    cycle: 'Environ 50 à 80 jours après repiquage selon la variété et les températures.',
    yield: 'Objectif indicatif de 8 à 15 tonnes par hectare de pommes commercialisables en bonnes conditions. La chaleur peut fortement réduire le rendement.',
    calendar: [
      ['J-7', 'Préparer la planche de pépinière.'],
      ['J0', 'Semer en pépinière.'],
      ['J+5 à J+10', 'Surveiller la levée.'],
      ['J+20 à J+30', 'Entretenir les jeunes plants.'],
      ['J+25 à J+35', 'Repiquer les plants au stade adapté.'],
      ['Après repiquage +7 jours', 'Vérifier la reprise.'],
      ['Après repiquage +15 à 25 jours', 'Désherber et apporter du compost si nécessaire.'],
      ['Après repiquage +30 à 45 jours', 'Surveiller la formation de la pomme.'],
      ['Après repiquage +50 à 80 jours', 'Récolter selon la variété.']
    ]
  },
  'CULT-CAR-011': {
  name: 'Carotte',
  scientificName: 'Daucus carota',
  family: 'Apiacées',
  type: 'Culture maraîchère',
  varieties: [
    'Nantaise',
    'Chantenay',
    'Kuroda',
    'New Kuroda'
  ],
  climate: 'Préfère les températures modérées. Au Sénégal, privilégier les périodes les moins chaudes, notamment la saison fraîche. Une chaleur excessive peut réduire la qualité des racines.',
  soil: 'Sol léger, profond, meuble, sablo-limoneux, bien drainé et sans cailloux. Éviter les sols compactés et les excès d’eau.',
  sowing: 'Semis direct en lignes. Semer à environ 1 à 2 cm de profondeur. Ne pas repiquer les carottes. Maintenir le sol humide jusqu’à la levée.',
  spacing: '20 à 25 cm entre les lignes et 3 à 5 cm entre les plants après éclaircissage.',
  fertility: 'Incorporer du compost bien mûr avant le semis. Éviter le fumier frais qui favorise les racines fourchues. Utiliser des apports organiques bien décomposés et modérés.',
  irrigation: 'Arroser régulièrement avec de faibles apports pour maintenir une humidité constante. Éviter les alternances de sécheresse et d’excès d’eau qui peuvent provoquer des fissures.',
  maintenance: 'Éclaircir progressivement pour conserver 3 à 5 cm entre les plants. Désherber régulièrement et superficiellement afin de ne pas blesser les racines. Pailler légèrement après l’installation des plants.',
  pests: 'Surveiller les pucerons, les nématodes et les maladies du feuillage. Privilégier la rotation des cultures, l’hygiène de la parcelle, les associations favorables et les préparations végétales autorisées en agriculture biologique.',
  harvest: 'Récolter lorsque les racines ont atteint leur calibre commercial. Arracher délicatement après avoir ameubli le sol si nécessaire.',
  cycle: 'Environ 80 à 110 jours selon la variété, la température et les conditions de culture.',
  yield: 'Rendement indicatif : 15 à 30 tonnes par hectare, selon la variété, le sol et la conduite culturale.',
  calendar: [
    ['J-15 à J-7', 'Préparer une planche profonde et meuble. Incorporer du compost bien mûr.'],
    ['J0', 'Effectuer le semis direct en lignes, à 1 à 2 cm de profondeur.'],
    ['J+7 à J+15', 'Surveiller la levée et maintenir une humidité régulière.'],
    ['J+15 à J+25', 'Effectuer un premier éclaircissage si nécessaire.'],
    ['J+25 à J+35', 'Terminer l’éclaircissage pour obtenir 3 à 5 cm entre les plants.'],
    ['J+30 à J+45', 'Désherber superficiellement et contrôler l’humidité du sol.'],
    ['J+45 à J+60', 'Surveiller le développement des racines et les éventuels ravageurs.'],
    ['J+60 à J+75', 'Maintenir une irrigation régulière et contrôler l’état sanitaire.'],
    ['J+80 à J+110', 'Évaluer le calibre des racines et commencer la récolte selon la variété.']
  ]
},
  
'CULT-CEL-012': {
  name: 'Céleri',
  scientificName: 'Apium graveolens',
  family: 'Apiacées',
  type: 'Culture maraîchère',
  varieties: ['Tall Utah', 'Pascal', 'Géant doré'],
  climate: 'Préfère les températures fraîches et une humidité régulière. Au Sénégal, privilégier la saison fraîche et les emplacements légèrement ombragés.',
  soil: 'Sol profond, riche en matière organique, frais, meuble et bien drainé.',
  sowing: 'Semer en pépinière sur planche fine. Les graines sont très petites et nécessitent peu de couverture. Repiquer lorsque les plants sont suffisamment développés.',
  spacing: '25 à 30 cm entre les plants et 30 à 40 cm entre les lignes.',
  fertility: 'Incorporer du compost mûr avant plantation. Apporter éventuellement un complément de compost tamisé en cours de culture.',
  irrigation: 'Maintenir le sol constamment frais sans provoquer d’engorgement. Arroser régulièrement.',
  maintenance: 'Désherber soigneusement, pailler le sol et surveiller la croissance. Éviter les périodes de stress hydrique.',
  pests: 'Surveiller les pucerons, chenilles et maladies foliaires. Privilégier la rotation, l’aération, l’hygiène et les préparations végétales autorisées en agriculture biologique.',
  harvest: 'Récolter les pétioles lorsque les plants ont atteint un bon développement. Effectuer plusieurs récoltes si la conduite le permet.',
  cycle: 'Environ 100 à 140 jours selon la variété et les conditions.',
  yield: 'Rendement indicatif : 15 à 30 tonnes par hectare.',
  calendar: [
    ['J-30 à J-15', 'Préparer la pépinière sur une planche fine et incorporer du compost mûr.'],
    ['J0', 'Semer les graines en pépinière.'],
    ['J+15 à J+25', 'Surveiller la levée et maintenir une humidité régulière.'],
    ['J+40 à J+55', 'Préparer la parcelle définitive et enrichir le sol avec du compost.'],
    ['J+50 à J+65', 'Repiquer les plants suffisamment développés.'],
    ['J+70 à J+90', 'Désherber, pailler et maintenir une irrigation régulière.'],
    ['J+100 à J+120', 'Surveiller les ravageurs et le développement des pétioles.'],
    ['J+100 à J+140', 'Commencer les récoltes selon le calibre obtenu.']
  ]
},

'CULT-CHO-CAB-013': {
  name: 'Chou cabus (chou pommé)',
  scientificName: 'Brassica oleracea var. capitata',
  family: 'Brassicacées',
  type: 'Culture maraîchère',
  varieties: ['Copenhagen Market', 'Golden Acre', 'Gloria F1', 'Green Boy F1'],
  climate: 'Préfère les températures modérées. Au Sénégal, la saison fraîche est généralement la plus favorable à la formation des pommes.',
  soil: 'Sol profond, fertile, meuble, riche en compost mûr et bien drainé.',
  sowing: 'Semer en pépinière sur planche. Repiquer les plants robustes lorsqu’ils possèdent environ 4 à 6 vraies feuilles.',
  spacing: '50 à 60 cm entre les lignes et 40 à 50 cm entre les plants selon la variété.',
  fertility: 'Apporter du compost mûr avant plantation. Compléter avec des apports organiques bien décomposés pendant la croissance.',
  irrigation: 'Arroser régulièrement pour éviter les stress hydriques, particulièrement pendant la formation de la pomme.',
  maintenance: 'Désherber, pailler et maintenir une bonne alimentation hydrique. Éviter les excès d’azote qui peuvent fragiliser les plants.',
  pests: 'Surveiller les chenilles, piérides, pucerons et altises. Utiliser des filets anti-insectes, la rotation et le Bt homologué en agriculture biologique contre les jeunes chenilles.',
  harvest: 'Récolter lorsque les pommes sont bien formées et fermes.',
  cycle: 'Environ 80 à 120 jours après repiquage selon la variété.',
  yield: 'Rendement indicatif : 20 à 40 tonnes par hectare.',
  calendar: [
    ['J-30 à J-20', 'Préparer la pépinière sur planche et incorporer du compost mûr.'],
    ['J0', 'Semer en pépinière.'],
    ['J+7 à J+15', 'Surveiller la levée et l’humidité.'],
    ['J+25 à J+35', 'Préparer la parcelle et apporter le compost mûr.'],
    ['J+30 à J+40', 'Repiquer les plants ayant 4 à 6 vraies feuilles.'],
    ['J+45 à J+60', 'Désherber, pailler et surveiller les chenilles.'],
    ['J+60 à J+80', 'Maintenir une irrigation régulière et accompagner la croissance.'],
    ['J+80 à J+120', 'Surveiller la formation des pommes et récolter à maturité.']
  ]
},

'CULT-CHO-CHI-014': {
  name: 'Chou chinois',
  scientificName: 'Brassica rapa subsp. pekinensis',
  family: 'Brassicacées',
  type: 'Culture maraîchère',
  varieties: ['Michihili', 'Bilko F1', 'Emiko F1', 'Kasumi F1'],
  climate: 'Préfère les températures fraîches. Les fortes chaleurs peuvent provoquer une montée prématurée en graines.',
  soil: 'Sol fertile, meuble, riche en matière organique et bien drainé.',
  sowing: 'Semer directement en place ou en pépinière sur planche. Le semis direct limite les risques de montée en graines liés au repiquage.',
  spacing: '35 à 45 cm entre les lignes et 30 à 40 cm entre les plants.',
  fertility: 'Incorporer du compost mûr avant le semis ou la plantation. Maintenir une fertilité régulière avec des apports organiques décomposés.',
  irrigation: 'Maintenir une humidité régulière. Éviter les alternances de sécheresse et d’excès d’eau.',
  maintenance: 'Désherber précocement, pailler et éviter les blessures aux racines.',
  pests: 'Surveiller les chenilles, pucerons, altises et maladies foliaires. Installer des filets anti-insectes et utiliser le Bt homologué en bio contre les jeunes chenilles.',
  harvest: 'Récolter lorsque les pommes sont bien formées, avant leur ouverture.',
  cycle: 'Environ 50 à 75 jours selon la variété.',
  yield: 'Rendement indicatif : 20 à 35 tonnes par hectare.',
  calendar: [
    ['J-15 à J-7', 'Préparer la planche et incorporer du compost mûr.'],
    ['J0', 'Semer directement ou en pépinière sur planche.'],
    ['J+5 à J+10', 'Surveiller la levée et maintenir l’humidité.'],
    ['J+15 à J+25', 'Éclaircir si nécessaire ou préparer le repiquage.'],
    ['J+20 à J+30', 'Repiquer délicatement si le semis a été réalisé en pépinière.'],
    ['J+30 à J+40', 'Désherber et pailler. Surveiller les chenilles.'],
    ['J+40 à J+55', 'Maintenir une irrigation régulière pendant la formation de la pomme.'],
    ['J+50 à J+75', 'Récolter les pommes bien formées.']
  ]
},

'CULT-CHO-FLE-015': {
  name: 'Chou-fleur',
  scientificName: 'Brassica oleracea var. botrytis',
  family: 'Brassicacées',
  type: 'Culture maraîchère',
  varieties: ['Snowball', 'Amazing', 'White Excel', 'Flora Blanca'],
  climate: 'Culture de saison fraîche. Les températures élevées peuvent provoquer des pommes petites ou mal formées.',
  soil: 'Sol profond, fertile, riche en matière organique, frais et bien drainé.',
  sowing: 'Semer en pépinière sur planche. Repiquer les plants robustes ayant environ 4 à 6 vraies feuilles.',
  spacing: '50 à 60 cm entre les lignes et 45 à 60 cm entre les plants.',
  fertility: 'Apporter du compost mûr avant plantation. Assurer une nutrition organique régulière sans excès.',
  irrigation: 'Maintenir une humidité constante, surtout pendant la formation de la pomme.',
  maintenance: 'Désherber, pailler et protéger les pommes du soleil si la variété le nécessite, en rabattant quelques feuilles extérieures.',
  pests: 'Surveiller les chenilles, pucerons et maladies foliaires. Utiliser les filets anti-insectes, la rotation et le Bt homologué en agriculture biologique.',
  harvest: 'Récolter lorsque la pomme est compacte, blanche et encore bien serrée.',
  cycle: 'Environ 90 à 130 jours après repiquage selon la variété.',
  yield: 'Rendement indicatif : 15 à 30 tonnes par hectare.',
  calendar: [
    ['J-30 à J-20', 'Préparer la pépinière et incorporer du compost mûr.'],
    ['J0', 'Semer en pépinière sur planche.'],
    ['J+10 à J+20', 'Surveiller la levée et l’humidité.'],
    ['J+30 à J+40', 'Préparer la parcelle définitive et apporter du compost.'],
    ['J+35 à J+45', 'Repiquer les plants robustes.'],
    ['J+50 à J+65', 'Désherber, pailler et surveiller les chenilles.'],
    ['J+70 à J+90', 'Maintenir une irrigation régulière et surveiller la formation des pommes.'],
    ['J+90 à J+130', 'Récolter les pommes compactes selon la variété.']
  ]
},

'CULT-CHO-RAV-016': {
  name: 'Chou-rave',
  scientificName: 'Brassica oleracea var. gongylodes',
  family: 'Brassicacées',
  type: 'Culture maraîchère',
  varieties: ['Azur Star', 'White Vienna', 'Purple Vienna', 'Kossak F1'],
  climate: 'Préfère les températures modérées à fraîches. Les fortes chaleurs et le manque d’eau peuvent rendre les bulbes fibreux.',
  soil: 'Sol meuble, fertile, riche en compost mûr et bien drainé.',
  sowing: 'Semer en pépinière sur planche ou directement en place. Le repiquage doit être réalisé jeune et délicatement.',
  spacing: '25 à 35 cm entre les lignes et 20 à 30 cm entre les plants.',
  fertility: 'Incorporer du compost mûr avant le semis. Éviter les excès d’azote.',
  irrigation: 'Arroser régulièrement pour obtenir des bulbes tendres et éviter leur durcissement.',
  maintenance: 'Désherber superficiellement et pailler. Ne pas butter excessivement les plants.',
  pests: 'Surveiller les chenilles, pucerons et altises. Privilégier les filets, la rotation et les traitements biologiques autorisés.',
  harvest: 'Récolter lorsque la tige renflée atteint environ 5 à 8 cm de diamètre, selon la variété.',
  cycle: 'Environ 60 à 90 jours.',
  yield: 'Rendement indicatif : 15 à 25 tonnes par hectare.',
  calendar: [
    ['J-15 à J-7', 'Préparer la planche et incorporer du compost mûr.'],
    ['J0', 'Semer en pépinière ou directement en place.'],
    ['J+7 à J+15', 'Surveiller la levée et l’humidité.'],
    ['J+20 à J+30', 'Éclaircir ou repiquer délicatement les jeunes plants.'],
    ['J+30 à J+45', 'Désherber et pailler.'],
    ['J+40 à J+55', 'Surveiller le renflement des tiges et maintenir l’humidité.'],
    ['J+60 à J+90', 'Récolter lorsque les bulbes atteignent le calibre souhaité.']
  ]
},

'CULT-CIT-017': {
  name: 'Citronnelle',
  scientificName: 'Cymbopogon citratus',
  family: 'Poacées',
  type: 'Plante aromatique et médicinale',
  varieties: ['Citronnelle de Madagascar', 'Citronnelle des Indes'],
  climate: 'Plante tropicale appréciant la chaleur, le soleil et une humidité suffisante. Adaptée aux conditions du Sénégal.',
  soil: 'Sol léger à sablo-limoneux, fertile et bien drainé.',
  sowing: 'Multiplier principalement par division des touffes. Séparer les rejets munis de racines et les installer directement en place.',
  spacing: '60 à 80 cm entre les lignes et 50 à 60 cm entre les touffes.',
  fertility: 'Incorporer du compost mûr avant plantation. Renouveler les apports organiques après les récoltes.',
  irrigation: 'Arroser régulièrement pendant l’installation. Une fois établie, la plante supporte des périodes relativement sèches.',
  maintenance: 'Désherber, pailler et supprimer les feuilles sèches. Diviser les touffes devenues trop denses.',
  pests: 'Surveiller les termites, cochenilles et maladies liées à l’humidité excessive. Favoriser le drainage et l’entretien des touffes.',
  harvest: 'Couper les feuilles à quelques centimètres du sol lorsque les touffes sont bien développées.',
  cycle: 'Première récolte possible environ 4 à 6 mois après plantation, puis plusieurs récoltes par an.',
  yield: 'Rendement variable selon la densité, l’eau et la fréquence des coupes.',
  calendar: [
    ['J-7 à J-1', 'Préparer le terrain et incorporer du compost mûr.'],
    ['J0', 'Installer les divisions de touffes bien enracinées.'],
    ['J+7 à J+15', 'Contrôler la reprise et arroser régulièrement.'],
    ['J+30 à J+45', 'Désherber et compléter le paillage.'],
    ['J+60 à J+90', 'Apporter du compost mûr autour des touffes.'],
    ['J+120 à J+180', 'Effectuer la première récolte lorsque les touffes sont suffisamment développées.'],
    ['Après chaque récolte', 'Nettoyer les touffes et renouveler si nécessaire les apports organiques.']
  ]
},

'CULT-CIT-018': {
  name: 'Citronnier',
  scientificName: 'Citrus limon',
  family: 'Rutacées',
  type: 'Arboriculture fruitière',
  varieties: ['Eureka', 'Lisbon', 'Meyer', 'Lemon local'],
  climate: 'Arbre fruitier adapté aux régions chaudes, mais sensible aux vents desséchants, au froid et aux excès d’eau.',
  soil: 'Sol profond, léger à sablo-limoneux, fertile et bien drainé. Éviter les sols salés et engorgés.',
  sowing: 'Privilégier les plants greffés issus d’une pépinière fiable. La plantation par graine ne garantit pas la fidélité variétale.',
  spacing: '5 à 7 m entre les arbres selon le porte-greffe, la variété et la conduite.',
  fertility: 'Apporter du compost mûr dans la zone racinaire, en plusieurs apports annuels. Maintenir un paillage sans toucher le tronc.',
  irrigation: 'Arroser régulièrement, surtout pendant la floraison, la nouaison et le grossissement des fruits. Éviter l’eau stagnante.',
  maintenance: 'Former progressivement la charpente, supprimer le bois mort et les gourmands du porte-greffe. Protéger les jeunes arbres du vent.',
  pests: 'Surveiller les cochenilles, pucerons, mineuses des agrumes et maladies des racines. Favoriser les auxiliaires, l’aération et l’hygiène du verger.',
  harvest: 'Récolter lorsque les fruits ont atteint leur taille et leur coloration caractéristiques. La maturité dépend de la variété.',
  cycle: 'Première production généralement après 2 à 4 ans pour un plant greffé.',
  yield: 'Production très variable selon l’âge, la variété, le porte-greffe et l’irrigation.',
  calendar: [
    ['J-30 à J-15', 'Préparer les trous de plantation et incorporer du compost mûr à la terre de surface.'],
    ['J0', 'Planter le citronnier greffé sans enterrer le point de greffe.'],
    ['J+1 à J+30', 'Arroser régulièrement et surveiller la reprise.'],
    ['J+30 à J+60', 'Installer un paillage et contrôler les adventices.'],
    ['J+60 à J+90', 'Contrôler les ravageurs et supprimer les gourmands du porte-greffe.'],
    ['Tous les 3 à 4 mois', 'Apporter du compost mûr selon la vigueur de l’arbre.'],
    ['Chaque année', 'Effectuer une taille légère d’entretien après la période de production principale.'],
    ['Selon la variété', 'Récolter les fruits à maturité.']
  ]
},

'CULT-CLE-019': {
  name: 'Clémentinier',
  scientificName: 'Citrus × clementina',
  family: 'Rutacées',
  type: 'Arboriculture fruitière',
  varieties: ['Clémentine commune', 'Fine de Corse', 'Nules', 'Marisol'],
  climate: 'Agrume appréciant les climats chauds à subtropicaux. La chaleur excessive et les vents desséchants peuvent affecter la floraison et les fruits.',
  soil: 'Sol profond, fertile, léger et bien drainé. Sensible à l’engorgement et à la salinité.',
  sowing: 'Planter des plants greffés de qualité. Certaines variétés nécessitent une pollinisation croisée pour une bonne production.',
  spacing: '5 à 7 m entre les arbres selon le porte-greffe et la conduite du verger.',
  fertility: 'Apporter du compost mûr autour de la zone racinaire. Fractionner les apports organiques pendant l’année.',
  irrigation: 'Maintenir une humidité régulière pendant la floraison, la nouaison et le grossissement des fruits.',
  maintenance: 'Former la charpente, supprimer le bois mort et les gourmands. Maintenir un paillage sans contact avec le tronc.',
  pests: 'Surveiller les cochenilles, pucerons, mineuses et maladies des agrumes. Favoriser les auxiliaires et éviter les traitements non sélectifs.',
  harvest: 'Récolter lorsque les fruits sont colorés, juteux et suffisamment mûrs.',
  cycle: 'Première production généralement après 3 à 4 ans pour un plant greffé.',
  yield: 'Production variable selon la variété, l’âge, la pollinisation et la conduite du verger.',
  calendar: [
    ['J-30 à J-15', 'Préparer les trous et incorporer du compost mûr.'],
    ['J0', 'Planter les plants greffés et arroser abondamment.'],
    ['J+1 à J+30', 'Surveiller la reprise et maintenir une humidité régulière.'],
    ['J+30 à J+60', 'Installer un paillage et désherber autour des arbres.'],
    ['J+60 à J+90', 'Surveiller les ravageurs et supprimer les rejets du porte-greffe.'],
    ['Tous les 3 à 4 mois', 'Apporter du compost mûr en fonction du développement de l’arbre.'],
    ['Chaque année', 'Effectuer une taille légère et contrôler la santé du verger.'],
    ['Selon la variété', 'Surveiller la maturité et récolter les clémentines.']
  ]
},

'CULT-COC-020': {
  name: 'Cocotier',
  scientificName: 'Cocos nucifera',
  family: 'Arécacées',
  type: 'Arboriculture fruitière',
  varieties: ['Grand de l’Ouest africain', 'Nain jaune', 'Nain vert', 'Hybrides nain × grand'],
  climate: 'Plante tropicale exigeant chaleur, lumière et disponibilité en eau. La proximité du littoral peut être favorable, mais les vents violents sont à prendre en compte.',
  soil: 'Sol profond, léger, bien drainé, avec une bonne disponibilité en eau. Tolère certains sols sableux.',
  sowing: 'Multiplier par noix mûres destinées à la germination ou installer des jeunes plants de pépinière de qualité.',
  spacing: 'Environ 7 à 9 m entre les arbres selon la variété et le système de plantation.',
  fertility: 'Apporter régulièrement du compost mûr et des matières organiques autour de la zone racinaire.',
  irrigation: 'Arroser régulièrement les jeunes plants et les arbres en période sèche. Éviter l’engorgement.',
  maintenance: 'Désherber autour du pied, pailler et supprimer uniquement les palmes sèches ou dangereuses.',
  pests: 'Surveiller les termites, cochenilles et ravageurs du cocotier. Maintenir l’hygiène de la plantation et surveiller les signes d’attaque.',
  harvest: 'Récolter les noix jeunes pour l’eau de coco ou mûres pour la chair et les usages traditionnels.',
  cycle: 'Première production généralement après 3 à 7 ans selon la variété.',
  yield: 'Production variable selon le type de cocotier, l’âge et les conditions hydriques.',
  calendar: [
    ['J-30 à J-15', 'Préparer les trous et incorporer du compost mûr.'],
    ['J0', 'Installer le jeune cocotier et arroser abondamment.'],
    ['J+1 à J+30', 'Surveiller la reprise et protéger le jeune plant.'],
    ['J+30 à J+90', 'Désherber et installer un paillage autour du pied.'],
    ['Tous les 3 à 4 mois', 'Apporter du compost mûr selon la croissance.'],
    ['Chaque saison sèche', 'Renforcer l’irrigation des jeunes arbres.'],
    ['À partir de la mise à fruit', 'Surveiller la floraison, les noix et les ravageurs.'],
    ['Selon la maturité', 'Récolter les noix selon leur destination.']
  ]
},

'CULT-CON-021': {
  name: 'Concombre',
  scientificName: 'Cucumis sativus',
  family: 'Cucurbitacées',
  type: 'Culture maraîchère',
  varieties: ['Marketmore 76', 'Poinsett 76', 'Ashley', 'Diamant F1'],
  climate: 'Culture de saison chaude, appréciant le soleil et une bonne disponibilité en eau. Les températures extrêmes peuvent réduire la nouaison.',
  soil: 'Sol léger, fertile, riche en compost mûr et bien drainé.',
  sowing: 'Semer directement en poquets de 2 à 3 graines, puis conserver le plant le plus vigoureux. Le semis peut aussi être réalisé en pépinière sur planche.',
  spacing: '80 à 100 cm entre les lignes et 40 à 60 cm entre les poquets selon la variété et le palissage.',
  fertility: 'Incorporer du compost mûr avant le semis. Apporter un complément organique bien décomposé pendant la croissance.',
  irrigation: 'Arroser régulièrement au pied. Éviter de mouiller excessivement le feuillage et les alternances de sécheresse.',
  maintenance: 'Désherber, pailler et installer un palissage si nécessaire. Surveiller la pollinisation et éviter les blessures aux tiges.',
  pests: 'Surveiller les pucerons, aleurodes, acariens, mouches des fruits et oïdium. Utiliser des filets, des pièges adaptés, la rotation et les produits biologiques autorisés.',
  harvest: 'Récolter les fruits jeunes et fermes, avant qu’ils ne deviennent trop gros ou jaunissent.',
  cycle: 'Environ 45 à 70 jours après semis pour les premières récoltes.',
  yield: 'Rendement indicatif : 15 à 30 tonnes par hectare selon la variété et la conduite.',
  calendar: [
    ['J-15 à J-7', 'Préparer les planches ou poquets et incorporer du compost mûr.'],
    ['J0', 'Semer directement 2 à 3 graines par poquet.'],
    ['J+5 à J+10', 'Surveiller la levée.'],
    ['J+10 à J+15', 'Éclaircir en conservant le plant le plus vigoureux.'],
    ['J+20 à J+30', 'Désherber et installer le paillage.'],
    ['J+30 à J+40', 'Surveiller la floraison et les ravageurs.'],
    ['J+40 à J+50', 'Maintenir une irrigation régulière et surveiller la nouaison.'],
    ['J+40 à J+60', 'Commencer les récoltes et cueillir régulièrement les fruits.']
  ]
},


};

function pageContent() {
  if (page === 'dashboard') {

    const balance =
      total(db.sales, 'amount') -
      total(db.expenses, 'amount');

    return `
      <div class="welcome">
        <div>
          <span class="eyebrow light">
            VOTRE EXPLOITATION EN UN COUP D'ŒIL
          </span>
          <h2>Bonjour, bienvenue 👋</h2>
          <p>Suivez vos activités agricoles depuis un seul espace.</p>
        </div>
        <div class="sun">☀️</div>
      </div>

      <div class="stats">
        ${stat('Parcelles', db.plots.length, 'Surfaces suivies', '▤')}
        ${stat('Cultures', db.crops.length, 'Cultures enregistrées', '🌿')}
        ${stat('Animaux',
          db.animals.reduce((a, x) => a + (Number(x.count) || 0), 0),
          'Effectif déclaré', '♙')}
        ${stat('Stock', db.stocks.length, 'Articles suivis', '▣')}
      </div>

      <div class="grid-two">

        <div class="panel">
          <div class="panel-head">
            <div>
              <h3>Situation financière</h3>
              <p>Sommes enregistrées</p>
            </div>
            <span class="panel-icon">▥</span>
          </div>

          <div class="finance">
            <div>
              <small>Ventes</small>
              <b class="green">${money(total(db.sales, 'amount'))}</b>
            </div>

            <div>
              <small>Dépenses</small>
              <b>${money(total(db.expenses, 'amount'))}</b>
            </div>

            <div class="balance">
              <small>Solde indicatif</small>
              <b>${money(balance)}</b>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div>
              <h3>À faire</h3>
              <p>Vos prochaines tâches</p>
            </div>
            <button class="text-btn" data-page="tasks">
              Voir tout →
            </button>
          </div>

          ${db.tasks.slice(0, 4).map(t => `
            <div class="task-line">
              <span class="task-bullet"></span>
              <div>
                <b>${esc(t.title)}</b>
                <small>${esc(t.date || 'Sans date')}</small>
              </div>
            </div>
          `).join('') || '<div class="empty-mini">Aucune tâche enregistrée.</div>'}
        </div>

      </div>

      <div class="quick">
        <h3>Accès rapide</h3>
        <div class="quick-grid">
          ${[
            ['plots', 'Ajouter une parcelle'],
            ['crops', 'Enregistrer une culture'],
            ['sales', 'Nouvelle vente'],
            ['tasks', 'Planifier un travail']
          ].map(([k, v]) => `
            <button data-add="${k}">
              <span>${icon(k)}</span>${v}<b>＋</b>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (page === 'plots')
    return listPage('Parcelles enregistrées', 'plots',
      'Ajouter une parcelle',
      ['name', 'area', 'unit', 'soil'],
      ['Nom de la parcelle', 'Superficie', 'Unité (ha, m²)', 'Type de sol']);

  
if (page === 'crops')
  return listPage('Suivi des cultures', 'crops',
    'Ajouter une culture',
    [
      'name',
      'variety',
      'plot',
      'sowing',
      'transplanting',
      'productionMode',
      'expectedHarvest',
      'notes'
    ],
    [
      'Culture',
      'Variété',
      'Parcelle',
      'Date de semis',
      'Date de repiquage',
      'Mode de production',
      'Récolte prévue',
      'Observations'
    ]);


  if (page === 'animals')
    return listPage('Cheptel et élevage', 'animals',
      'Ajouter un lot',
      ['species', 'count', 'category', 'note'],
      ['Espèce', 'Effectif', 'Catégorie / lot', 'Notes']);

  if (page === 'stocks')
    return listPage('Inventaire des stocks', 'stocks',
      'Ajouter un article',
      ['name', 'quantity', 'unit', 'category'],
      ['Article', 'Quantité', 'Unité', 'Catégorie']);

  if (page === 'sales')
    return listPage('Ventes enregistrées', 'sales',
      'Ajouter une vente',
      ['product', 'customer', 'amount', 'date'],
      ['Produit vendu', 'Client', 'Montant', 'Date']);

  if (page === 'expenses')
    return listPage('Dépenses enregistrées', 'expenses',
      'Ajouter une dépense',
      ['label', 'category', 'amount', 'date'],
      ['Désignation', 'Catégorie', 'Montant', 'Date']);

  if (page === 'tasks')
    return listPage('Travaux à réaliser', 'tasks',
      'Ajouter une tâche',
      ['title', 'date', 'responsible', 'status'],
      ['Tâche', 'Date prévue', 'Responsable', 'Statut']);

  if (page === 'reports') {
    return `
      <div class="stats">
        ${stat('Total des ventes',
          money(total(db.sales, 'amount')), 'Toutes les ventes', '↗')}
        ${stat('Total des dépenses',
          money(total(db.expenses, 'amount')), 'Toutes les dépenses', '↘')}
        ${stat('Solde indicatif',
          money(total(db.sales, 'amount') - total(db.expenses, 'amount')),
          'Ventes moins dépenses', '＝')}
        ${stat('Tâches', db.tasks.length, 'Tâches enregistrées', '☑')}
      </div>

      <div class="panel">
        <h3>Résumé de l'exploitation</h3>
        <p class="muted">
          Ces indicateurs sont calculés à partir des opérations saisies
          sur cet appareil. Ils ne remplacent pas une comptabilité certifiée.
        </p>
        <button class="primary" id="exportBtn">
          Exporter mes données (JSON)
        </button>
      </div>
    `;
  }

  if (page === 'settings') {
    return `
      <div class="panel settings-panel">
        <h3>Informations de l'exploitation</h3>

        <label>
          Nom de l'exploitation
          <input id="farmName" value="${esc(db.farm.name)}">
        </label>

        <label>
          Pays
          <input id="farmCountry" value="${esc(db.farm.country)}">
        </label>

        <label>
          Devise
          <input id="farmCurrency" value="${esc(db.farm.currency)}">
        </label>

        <button class="primary" id="saveFarm">Enregistrer</button>
      </div>

      <div class="panel">
        <h3>Compte agriculteur</h3>
        <p class="muted">${esc(currentUser.email || '')}</p>
        <button class="file-btn" id="logoutBtn">Se déconnecter</button>
      </div>

      <div class="panel">
        <h3>Sauvegarde et transfert</h3>
        <p class="muted">
          Exportez régulièrement une copie de vos données.
          La synchronisation se fait lorsque la connexion Internet
          est disponible.
        </p>

        <div class="button-row">
          <button class="primary" id="exportBtn">
            Exporter mes données
          </button>

          <label class="file-btn">
            Importer une sauvegarde
            <input id="importFile" type="file"
              accept="application/json" hidden>
          </label>
        </div>
      </div>

      <div class="notice">
        Les données sont conservées sur cet appareil et associées
        au compte connecté. Gardez une sauvegarde JSON.
      </div>
    `;
  }

  
  if (page === 'catalog') {
    
const crops = [
  ['CULT-AIL-001', 'Ail', '🧄'],
  ['CULT-ARA-002', 'Arachide', '🥜'],
  ['CULT-AUB-AFR-003', 'Aubergine africaine (Jaxatu)', '🟢'],
  ['CULT-AUB-VIO-004', 'Aubergine violette', '🍆'],
  ['CULT-AVO-005', 'Avocatier', '🥑'],
  ['CULT-BAN-006', 'Bananier', '🍌'],
  ['CULT-BAS-007', 'Basilic', '🌿'],
  ['CULT-BET-008', 'Betterave', '🫜'],
  ['CULT-BIS-009', 'Bissap (oseille de Guinée)', '🌺'],
  ['CULT-BRO-010', 'Brocoli', '🥦'],
  ['CULT-CAR-011', 'Carotte', '🥕'],
  ['CULT-CEL-012', 'Céleri', '🌿'],
  ['CULT-CHO-CAB-013', 'Chou cabus (chou pommé)', '🥬'],
  ['CULT-CHO-CHI-014', 'Chou chinois', '🥬'],
  ['CULT-CHO-FLE-015', 'Chou-fleur', '🥦'],
  ['CULT-CHO-RAV-016', 'Chou-rave', '🟢'],
  ['CULT-CIT-017', 'Citronnelle', '🌾'],
  ['CULT-CIT-018', 'Citronnier', '🍋'],
  ['CULT-CLE-019', 'Clémentinier (clémentine)', '🍊'],
  ['CULT-COC-020', 'Cocotier', '🥥'],
  ['CULT-CON-021', 'Concombre', '🥒'],
  ['CULT-COR-022', 'Coriandre', '🌿'],
  ['CULT-COR-023', 'Corossolier', '🍈'],
  ['CULT-COU-024', 'Courge', '🎃'],
  ['CULT-COU-025', 'Courgette', '🥒'
],

    ];

    if (selectedCatalogCrop && catalogData[selectedCatalogCrop]) {
      const c = catalogData[selectedCatalogCrop];

      return `
        <div class="panel">
          <button class="primary" data-catalog-back>
            ← Retour au catalogue
          </button>

          <h2>${esc(c.name)}</h2>
          <p class="muted">${esc(c.scientificName)} · ${esc(c.family)}</p>
          <p>${esc(c.type)}</p>
        </div>

        <div class="panel">
          <h3>🌱 Variétés</h3>
          <p>${c.varieties.map(v => esc(v)).join(' · ')}</p>
        </div>

        <div class="panel">
          <h3>☀️ Conditions de culture</h3>
          <p><b>Climat :</b> ${esc(c.climate)}</p>
          <p><b>Sol :</b> ${esc(c.soil)}</p>
        </div>

        <div class="panel">
          <h3>🌿 Installation de la culture</h3>
          <p><b>Semis et plantation :</b> ${esc(c.sowing)}</p>
          <p><b>Espacement :</b> ${esc(c.spacing)}</p>
        </div>

        <div class="panel">
          <h3>♻️ Conduite biologique</h3>
          <p><b>Fertilité :</b> ${esc(c.fertility)}</p>
          <p><b>Irrigation :</b> ${esc(c.irrigation)}</p>
          <p><b>Entretien :</b> ${esc(c.maintenance)}</p>
        </div>

        <div class="panel">
          <h3>🐛 Protection biologique</h3>
          <p>${esc(c.pests)}</p>
        </div>

        <div class="panel">
          <h3>🧺 Récolte et rendement</h3>
          <p><b>Cycle :</b> ${esc(c.cycle)}</p>
          <p><b>Récolte :</b> ${esc(c.harvest)}</p>
          <p><b>Rendement indicatif :</b> ${esc(c.yield)}</p>
        </div>

        <div class="panel">
          <h3>📅 Calendrier des travaux</h3>
          ${c.calendar.map(([date, work]) => `
            <div class="task-line">
              <span class="task-bullet"></span>
              <div>
                <b>${esc(date)}</b>
                <p>${esc(work)}</p>
              </div>
            </div>
          `).join('')}
          <p class="muted">
            Calendrier indicatif. Les dates seront calculées
            à partir du semis ou de la plantation.
          </p>
        </div>
      `;
    }

    return `
      <div class="panel">
        <h3>Catalogue agronomique biologique</h3>
        <p class="muted">
          Fiches techniques adaptées aux conditions agricoles du Sénégal.
        </p>
      </div>

      <div class="grid-two">
        ${crops.map(([id, name, emoji]) => `
          <div class="panel">
            <div class="panel-head">
              <h3>${emoji} ${name}</h3>
            </div>
            <p class="muted">Référence : ${id}</p>
            <button class="primary"
              data-crop-info="${id}">
              Consulter la fiche
            </button>
          </div>
        `).join('')}
      </div>
    `;
  }

  
  return '';
}

function stat(label, value, sub, ico) {
  return `
    <div class="stat-card">
      <div class="stat-top">
        <span>${label}</span>
        <i>${ico}</i>
      </div>
      <strong>${value}</strong>
      <small>${sub}</small>
    </div>
  `;
}

function listPage(sub, kind, action, fields, labels) {
  const rows = db[kind] || [];

  return `
    <div class="list-head">
      <div>
        <p class="muted">${sub}</p>
        <span class="count">${rows.length} enregistrement(s)</span>
      </div>
      <button class="primary" data-add="${kind}">
        ＋ ${action}
      </button>
    </div>

    <div class="panel table-panel">
      ${rows.length ? `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                ${labels.map(x => `<th>${x}</th>`).join('')}
                <th></th>
              </tr>
            </thead>

            <tbody>
              ${rows.map(r => `
                <tr>
                  ${fields.map(f => `
                    <td>
                      ${esc(r[f] ?? '—')}
                      ${f === 'amount' ? ' ' + esc(db.farm.currency) : ''}
                    </td>
                  `).join('')}

                  <td>
                    <button class="delete"
                      data-delete="${kind}"
                      data-id="${r.id}"
                      title="Supprimer">×</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="empty">
          <div>🌱</div>
          <b>Aucune donnée pour le moment</b>
          <p>Commencez par ajouter votre premier élément.</p>
          <button class="primary" data-add="${kind}">
            ＋ ${action}
          </button>
        </div>
      `}
    </div>
  `;
}

function openForm(kind) {
  const defs = {
    plots: [
      ['name', 'Nom de la parcelle'],
      ['area', 'Superficie'],
      ['unit', 'Unité (ha, m²)'],
      ['soil', 'Type de sol']
  
    ],
    
crops: [
  ['name', 'Culture'],
  ['variety', 'Variété'],
  ['plot', 'Parcelle'],
  ['sowing', 'Date de semis'],
  ['transplanting', 'Date de repiquage'],
  ['productionMode', 'Mode de production'],
  ['expectedHarvest', 'Date prévue de récolte'],
  ['notes', 'Observations agronomiques']
],
  
    animals: [
      ['species', 'Espèce'],
      ['count', 'Effectif'],
      ['category', 'Catégorie / lot'],
      ['note', 'Notes']
    ],
    stocks: [
      ['name', 'Article'],
      ['quantity', 'Quantité'],
      ['unit', 'Unité'],
      ['category', 'Catégorie']
    ],
    sales: [
      ['product', 'Produit vendu'],
      ['customer', 'Client'],
      ['amount', 'Montant'],
      ['date', 'Date']
    ],
    expenses: [
      ['label', 'Désignation'],
      ['category', 'Catégorie'],
      ['amount', 'Montant'],
      ['date', 'Date']
    ],
    tasks: [
      ['title', 'Tâche'],
      ['date', 'Date prévue'],
      ['responsible', 'Responsable'],
      ['status', 'Statut']
    ]
  };

  if (!defs[kind]) return;

  const fields = defs[kind];
  const overlay = document.createElement('div');

  overlay.style.cssText = `
    position:fixed;inset:0;background:#0008;z-index:9999;
    display:flex;align-items:center;justify-content:center;
    padding:16px;overflow:auto
  `;

  overlay.innerHTML = `
    <div class="panel settings-panel"
      style="width:100%;max-width:480px;max-height:90vh;overflow:auto">
      <h3>Nouvel enregistrement</h3>

      <form id="itemForm">
        ${fields.map(([key, label]) => `
          <label>
            ${esc(label)}
            <input name="${key}"
              type="${  ['date', 'sowing', 'transplanting', 'expectedHarvest'].includes(key) ? 'date' :
                ['area', 'count', 'quantity', 'amount'].includes(key) ? 'number' : 'text'}"
              ${['area', 'count', 'quantity', 'amount'].includes(key) ? 'step="any"' : ''}
              required="${['name', 'species', 'product', 'label', 'title'].includes(key)}">
          </label>
        `).join('')}

        <div class="button-row">
          <button class="primary" type="submit">Enregistrer</button>
          <button class="file-btn" type="button" id="cancelForm">Annuler</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(overlay);

  overlay.querySelector('#cancelForm').addEventListener('click', () => {
    overlay.remove();
  });

  overlay.addEventListener('click', event => {
    if (event.target === overlay) overlay.remove();
  });

  overlay.querySelector('#itemForm').addEventListener('submit', event => {
    event.preventDefault();

    const formData = new FormData(event.target);
    const item = {
      id: (globalThis.crypto?.randomUUID?.() ||
        `${Date.now()}-${Math.random().toString(36).slice(2)}`)
    };

    for (const [key] of fields) {
      item[key] = String(formData.get(key) || '').trim();
    }

    db[kind].push(item);
    overlay.remove();
    save();
  });
}

function removeItem(kind, id) {
  if (!Array.isArray(db[kind])) return;

  if (!confirm('Voulez-vous vraiment supprimer cet enregistrement ?')) {
    return;
  }

  db[kind] = db[kind].filter(item => String(item.id) !== String(id));
  save();
}

function saveFarm() {
  const name = document.querySelector('#farmName');
  const country = document.querySelector('#farmCountry');
  const currency = document.querySelector('#farmCurrency');

  if (!name || !country || !currency) return;

  db.farm.name = name.value.trim() || 'Mon exploitation';
  db.farm.country = country.value.trim() || 'Sénégal';
  db.farm.currency = currency.value.trim() || 'FCFA';

  save();
  alert('Informations de l’exploitation enregistrées.');
}

function exportData() {
  const content = JSON.stringify(db, null, 2);
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = `LAUDATO-AGRI-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

function importData(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);

      if (!imported || typeof imported !== 'object') {
        throw new Error('Fichier invalide.');
      }

      if (!confirm('Importer cette sauvegarde ? Les données actuelles seront remplacées.')) {
        event.target.value = '';
        return;
      }

      db = normalize(imported);
      save();

      alert('Sauvegarde importée avec succès.');
    } catch (error) {
      alert('Impossible de lire cette sauvegarde : ' + error.message);
    }

    event.target.value = '';
  };

  reader.onerror = () => {
    alert('Erreur lors de la lecture du fichier.');
    event.target.value = '';
  };

  reader.readAsText(file);
}

async function signOut() {
  if (!confirm('Voulez-vous vous déconnecter ?')) return;

  saveLocal();

  try {
    await logout();
  } catch (error) {
    console.error('Déconnexion :', error);
  }

  currentUser = null;
  currentFarm = null;
  cloudReady = false;
  db = clone(empty);
  page = 'dashboard';
  authMessage = 'Vous êtes déconnecté.';

  renderAuth();
}

window.addEventListener('online', async () => {
  if (currentUser) {
    await initializeAccount(currentUser);
  } else {
    setSyncStatus('Connecté');
  }
});

window.addEventListener('offline', () => {
  setSyncStatus('Hors connexion');
});

async function start() {
  try {
    const user = await getCurrentUser();

    if (user) {
      await initializeAccount(user);
    } else {
      renderAuth();
    }
  } catch (error) {
    console.error('Démarrage :', error);
    authMessage = 'Impossible de récupérer la session. Connectez-vous à nouveau.';
    renderAuth();
  }
}

start();

