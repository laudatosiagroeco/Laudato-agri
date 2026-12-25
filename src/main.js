import './style.css';

import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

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
  clients: [],
  clientActivities: [],
  expenses: [],
    tasks: [],
  cropCalendars: [],
  cropLogs: []
};

let db = clone(empty);
let page = 'dashboard';
let currentUser = null;
let selectedCatalogCrop = null;
let selectedCropTrack = null;
let currentFarm = null;
let cloudReady = false;
let syncTimer = null;
let syncing = false;
let authMessage = '';
const cropWorkTemplates = {
  'Tomate': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière', category: 'Semis' },
    { day: 21, base: 'sowing', work: 'Préparation de la parcelle et compost mûr', category: 'Fertilité' },
    { day: 25, base: 'sowing', work: 'Repiquage', category: 'Plantation' },
    { day: 35, base: 'transplanting', work: 'Surveillance des ravageurs et maladies', category: 'Protection biologique' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr ou fertilisant organique', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Début de récolte selon variété', category: 'Récolte' }
  ],
  'Oignon': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière', category: 'Semis' },
    { day: 30, base: 'sowing', work: 'Désherbage régulier et surveillance de la pépinière', category: 'Entretien' },
    { day: 45, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 50, base: 'sowing', work: 'Repiquage selon le développement des plants', category: 'Plantation' },
    { day: 75, base: 'sowing', work: 'Surveillance des thrips et désherbage', category: 'Protection biologique' },
    { day: 110, base: 'sowing', work: 'Surveillance du grossissement des bulbes', category: 'Entretien' },
    { day: 130, base: 'sowing', work: 'Récolte selon maturité', category: 'Récolte' }
  ],
  'Gombo': [
    { day: 0, base: 'sowing', work: 'Semis direct et arrosage', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Vérification de la levée', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Désherbage et apport organique léger', category: 'Fertilité' },
    { day: 30, base: 'sowing', work: 'Surveillance des pucerons et jassides', category: 'Protection biologique' },
    { day: 50, base: 'sowing', work: 'Début de récolte selon variété', category: 'Récolte' }
  ],
    'Aubergine africaine (Jaxatu)': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Vérification de la levée', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance et arrosage de la pépinière', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 35, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Plantation' },
    { day: 15, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 25, base: 'transplanting', work: 'Désherbage et apport organique si nécessaire', category: 'Fertilité' },
    { day: 35, base: 'transplanting', work: 'Surveillance des jassides et pucerons', category: 'Protection biologique' },
    { day: 45, base: 'transplanting', work: 'Surveillance de la floraison et de la nutrition', category: 'Entretien' },
    { day: 65, base: 'transplanting', work: 'Surveillance des premiers fruits et de leur maturité', category: 'Récolte' },
    { day: 75, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' }
  ],
    'Aubergine violette': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Vérification de la levée et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance des plants et désherbage de la pépinière', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 40, base: 'sowing', work: 'Repiquage des plants vigoureux', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Désherbage et paillage du sol', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Surveillance des pucerons, jassides et acariens', category: 'Protection biologique' },
    { day: 40, base: 'transplanting', work: 'Apport complémentaire de fertilisant organique si nécessaire', category: 'Fertilité' },
    { day: 55, base: 'transplanting', work: 'Surveillance de la floraison et de la formation des fruits', category: 'Entretien' },
    { day: 70, base: 'transplanting', work: 'Surveillance des premiers fruits mûrs', category: 'Récolte' },
    { day: 80, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' }
  ],
  
  'Piment': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Vérification de la levée et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Désherbage léger et surveillance de la pépinière', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 40, base: 'sowing', work: 'Repiquage des plants vigoureux', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Désherbage et paillage du sol', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Surveillance des pucerons, thrips et jassides', category: 'Protection biologique' },
    { day: 40, base: 'transplanting', work: 'Apport complémentaire de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 50, base: 'transplanting', work: 'Surveillance de la floraison et de la nouaison', category: 'Entretien' },
    { day: 65, base: 'transplanting', work: 'Surveillance des premiers fruits et de leur maturité', category: 'Récolte' },
    { day: 75, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 90, base: 'transplanting', work: 'Récoltes régulières et surveillance sanitaire', category: 'Récolte' }
  ],
  
  'Poivron': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Vérification de la levée et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance sanitaire et désherbage léger', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 40, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Désherbage et paillage du sol', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Surveillance des pucerons, thrips et acariens', category: 'Protection biologique' },
    { day: 40, base: 'transplanting', work: 'Apport de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 50, base: 'transplanting', work: 'Surveillance de la floraison et de la nouaison', category: 'Entretien' },
    { day: 65, base: 'transplanting', work: 'Surveillance de la formation et du grossissement des fruits', category: 'Entretien' },
    { day: 80, base: 'transplanting', work: 'Contrôle de la maturité des premiers fruits', category: 'Récolte' },
    { day: 90, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 105, base: 'transplanting', work: 'Récoltes régulières et surveillance sanitaire', category: 'Récolte' }
  ],
  'Concombre': [
    { day: 0, base: 'sowing', work: 'Semis direct en poquets ou en pépinière sur planche', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et contrôle de l’humidité du sol', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Éclaircissage des poquets et remplacement des manquants', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Désherbage et paillage léger', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance des pucerons, aleurodes et chrysomèles', category: 'Protection biologique' },
    { day: 25, base: 'sowing', work: 'Apport de compost mûr autour des plants si nécessaire', category: 'Fertilité' },
    { day: 30, base: 'sowing', work: 'Surveillance de la floraison et de la présence des pollinisateurs', category: 'Entretien' },
    { day: 35, base: 'sowing', work: 'Surveillance des premières formations de fruits', category: 'Entretien' },
    { day: 40, base: 'sowing', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 45, base: 'sowing', work: 'Récoltes régulières et surveillance sanitaire', category: 'Récolte' },
    { day: 55, base: 'sowing', work: 'Suivi de la production et retrait des fruits abîmés', category: 'Récolte' }
  ],
  'Laitue': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et arrosage doux', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Surveillance de la pépinière et maintien de l’humidité', category: 'Entretien' },
    { day: 18, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 25, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Plantation' },
    { day: 5, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 10, base: 'transplanting', work: 'Désherbage léger et paillage adapté', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Surveillance des pucerons, chenilles et limaces', category: 'Protection biologique' },
    { day: 20, base: 'transplanting', work: 'Arrosages réguliers et contrôle de l’humidité du sol', category: 'Irrigation' },
    { day: 25, base: 'transplanting', work: 'Surveillance de la formation des pommes', category: 'Entretien' },
    { day: 35, base: 'transplanting', work: 'Contrôle de la maturité des laitues', category: 'Récolte' },
    { day: 40, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' }
  ],
  'Haricot vert': [
    { day: 0, base: 'sowing', work: 'Semis direct en poquets', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et de l’humidité du sol', category: 'Entretien' },
    { day: 10, base: 'sowing', work: 'Éclaircissage et remplacement des plants manquants si nécessaire', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Désherbage léger et paillage', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance des pucerons, aleurodes et chenilles', category: 'Protection biologique' },
    { day: 25, base: 'sowing', work: 'Surveillance de la floraison et de la nutrition', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Surveillance de la formation des premières gousses', category: 'Entretien' },
    { day: 40, base: 'sowing', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 45, base: 'sowing', work: 'Récoltes régulières des gousses tendres', category: 'Récolte' },
    { day: 55, base: 'sowing', work: 'Suivi de la production et retrait des plants malades', category: 'Entretien' }
  ],
  
  'Carotte': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes dans un sol fin et meuble', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Vérification de la levée et maintien de l’humidité', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Désherbage manuel très léger', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Éclaircissage pour respecter l’espacement des plants', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Apport de compost mûr si nécessaire, sans excès d’azote', category: 'Fertilité' },
    { day: 40, base: 'sowing', work: 'Surveillance des ravageurs et maladies du feuillage', category: 'Protection biologique' },
    { day: 50, base: 'sowing', work: 'Contrôle du développement des racines et de l’humidité', category: 'Entretien' },
    { day: 65, base: 'sowing', work: 'Vérification de la taille des premières racines', category: 'Récolte' },
    { day: 80, base: 'sowing', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 90, base: 'sowing', work: 'Récolte progressive et tri des racines', category: 'Récolte' }
  ],
  
  'Chou cabus (chou pommé)': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et arrosage doux', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Surveillance de la pépinière et désherbage léger', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 30, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Désherbage et paillage du sol', category: 'Entretien' },
    { day: 25, base: 'transplanting', work: 'Surveillance des chenilles, pucerons et aleurodes', category: 'Protection biologique' },
    { day: 35, base: 'transplanting', work: 'Apport complémentaire de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 45, base: 'transplanting', work: 'Surveillance de la formation de la pomme', category: 'Entretien' },
    { day: 60, base: 'transplanting', work: 'Contrôle de la fermeté et du développement des pommes', category: 'Récolte' },
    { day: 75, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 85, base: 'transplanting', work: 'Récolte et tri des pommes mûres', category: 'Récolte' }
  ],
  
  'Chou chinois': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et arrosage doux', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Surveillance de la pépinière et maintien de l’humidité', category: 'Entretien' },
    { day: 18, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 21, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Plantation' },
    { day: 5, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 12, base: 'transplanting', work: 'Désherbage léger et paillage', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Surveillance des chenilles, altises et pucerons', category: 'Protection biologique' },
    { day: 25, base: 'transplanting', work: 'Contrôle de l’humidité et arrosages réguliers', category: 'Irrigation' },
    { day: 30, base: 'transplanting', work: 'Surveillance de la formation des pommes', category: 'Entretien' },
    { day: 40, base: 'transplanting', work: 'Contrôle de la maturité des pommes', category: 'Récolte' },
    { day: 50, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 60, base: 'transplanting', work: 'Récolte et tri des pommes mûres', category: 'Récolte' }
  ],
  
  'Chou-fleur': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et arrosage doux', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Surveillance de la pépinière et désherbage léger', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 30, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Désherbage et paillage du sol', category: 'Entretien' },
    { day: 25, base: 'transplanting', work: 'Surveillance des chenilles, pucerons et aleurodes', category: 'Protection biologique' },
    { day: 35, base: 'transplanting', work: 'Apport complémentaire de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 45, base: 'transplanting', work: 'Surveillance de la formation de la pomme florale', category: 'Entretien' },
    { day: 60, base: 'transplanting', work: 'Contrôle de la taille et de la compacité de la pomme', category: 'Récolte' },
    { day: 75, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 85, base: 'transplanting', work: 'Récolte des pommes bien formées avant leur desserrage', category: 'Récolte' }
  ],
  
  'Chou-rave': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et arrosage doux', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Surveillance de la pépinière et désherbage léger', category: 'Entretien' },
    { day: 18, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 21, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Plantation' },
    { day: 5, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 12, base: 'transplanting', work: 'Désherbage léger et paillage', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Surveillance des chenilles, pucerons et altises', category: 'Protection biologique' },
    { day: 25, base: 'transplanting', work: 'Arrosages réguliers pour éviter le durcissement des tiges renflées', category: 'Irrigation' },
    { day: 30, base: 'transplanting', work: 'Surveillance du grossissement de la tige renflée', category: 'Entretien' },
    { day: 40, base: 'transplanting', work: 'Contrôle du calibre et de la tendreté des choux-raves', category: 'Récolte' },
    { day: 45, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 55, base: 'transplanting', work: 'Récolte avant que les tiges renflées deviennent fibreuses', category: 'Récolte' }
  ],
  
  'Brocoli': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et arrosage doux', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Surveillance de la pépinière et désherbage léger', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 30, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Désherbage et paillage du sol', category: 'Entretien' },
    { day: 25, base: 'transplanting', work: 'Surveillance des chenilles, pucerons et aleurodes', category: 'Protection biologique' },
    { day: 35, base: 'transplanting', work: 'Apport de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 45, base: 'transplanting', work: 'Surveillance de la formation de la tête principale', category: 'Entretien' },
    { day: 60, base: 'transplanting', work: 'Contrôle de la compacité des bouquets floraux', category: 'Récolte' },
    { day: 70, base: 'transplanting', work: 'Début prévisionnel de récolte avant l’ouverture des fleurs', category: 'Récolte' },
    { day: 80, base: 'transplanting', work: 'Récolte des pousses secondaires si présentes', category: 'Récolte' }
  ],
  
  'Céleri': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche, en surface ou très légèrement couvert', category: 'Semis' },
    { day: 10, base: 'sowing', work: 'Vérification progressive de la levée et maintien de l’humidité', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Surveillance de la pépinière et arrosage régulier', category: 'Entretien' },
    { day: 40, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 50, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Désherbage manuel et paillage du sol', category: 'Entretien' },
    { day: 25, base: 'transplanting', work: 'Surveillance des pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 30, base: 'transplanting', work: 'Arrosages réguliers et maintien de l’humidité du sol', category: 'Irrigation' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance du développement des pétioles et du feuillage', category: 'Entretien' },
    { day: 75, base: 'transplanting', work: 'Contrôle du calibre et de la qualité des tiges', category: 'Récolte' },
    { day: 90, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' }
  ],
  
  'Courgette': [
    { day: 0, base: 'sowing', work: 'Semis direct en poquets ou en pépinière sur planche', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et contrôle de l’humidité du sol', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Éclaircissage des poquets et remplacement des plants manquants', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Désherbage léger et paillage du sol', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance des pucerons, aleurodes et oïdium', category: 'Protection biologique' },
    { day: 25, base: 'sowing', work: 'Apport de compost mûr autour des plants si nécessaire', category: 'Fertilité' },
    { day: 30, base: 'sowing', work: 'Surveillance de la floraison et des pollinisateurs', category: 'Entretien' },
    { day: 35, base: 'sowing', work: 'Contrôle de la formation des premiers fruits', category: 'Entretien' },
    { day: 40, base: 'sowing', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 45, base: 'sowing', work: 'Récoltes régulières des fruits jeunes et tendres', category: 'Récolte' },
    { day: 55, base: 'sowing', work: 'Suivi de la production et retrait des feuilles malades', category: 'Entretien' }
  ],
  
  'Melon': [
    { day: 0, base: 'sowing', work: 'Semis direct en poquets ou en pépinière sur planche', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et maintien de l’humidité', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Éclaircissage des poquets et remplacement des plants manquants', category: 'Entretien' },
    { day: 18, base: 'sowing', work: 'Désherbage léger et paillage du sol', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Surveillance des pucerons, aleurodes et chrysomèles', category: 'Protection biologique' },
    { day: 30, base: 'sowing', work: 'Surveillance du développement des tiges et de la floraison', category: 'Entretien' },
    { day: 35, base: 'sowing', work: 'Surveillance de la pollinisation et de la nouaison', category: 'Entretien' },
    { day: 40, base: 'sowing', work: 'Apport de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 50, base: 'sowing', work: 'Contrôle du grossissement des fruits et de l’humidité du sol', category: 'Entretien' },
    { day: 65, base: 'sowing', work: 'Surveillance de la maturité des premiers melons', category: 'Récolte' },
    { day: 75, base: 'sowing', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 85, base: 'sowing', work: 'Récolte et tri des fruits mûrs', category: 'Récolte' }
  ],
  
  'Pastèque': [
    { day: 0, base: 'sowing', work: 'Semis direct en poquets', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et maintien de l’humidité', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Éclaircissage des poquets et remplacement des plants manquants', category: 'Entretien' },
    { day: 18, base: 'sowing', work: 'Désherbage léger et paillage du sol', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Surveillance des pucerons, aleurodes et chrysomèles', category: 'Protection biologique' },
    { day: 30, base: 'sowing', work: 'Surveillance du développement des tiges et de la floraison', category: 'Entretien' },
    { day: 35, base: 'sowing', work: 'Surveillance de la pollinisation et de la nouaison', category: 'Entretien' },
    { day: 40, base: 'sowing', work: 'Apport de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 50, base: 'sowing', work: 'Contrôle du grossissement des fruits et de l’humidité du sol', category: 'Entretien' },
    { day: 60, base: 'sowing', work: 'Surveillance des mouches des fruits et des maladies foliaires', category: 'Protection biologique' },
    { day: 70, base: 'sowing', work: 'Contrôle des signes de maturité des premiers fruits', category: 'Récolte' },
    { day: 80, base: 'sowing', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 90, base: 'sowing', work: 'Récolte et tri des fruits mûrs', category: 'Récolte' }
  ],
  
  'Radis': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes dans un sol fin et meuble', category: 'Semis' },
    { day: 4, base: 'sowing', work: 'Vérification de la levée et maintien de l’humidité', category: 'Entretien' },
    { day: 10, base: 'sowing', work: 'Éclaircissage pour respecter l’espacement des plants', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Désherbage manuel léger', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance des altises et autres ravageurs', category: 'Protection biologique' },
    { day: 25, base: 'sowing', work: 'Contrôle du grossissement des racines et de l’humidité', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Vérification du calibre et de la tendreté des radis', category: 'Récolte' },
    { day: 35, base: 'sowing', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 40, base: 'sowing', work: 'Récolte progressive avant que les racines deviennent creuses ou fibreuses', category: 'Récolte' }
  ],
  
  'Navet (radis chinois)': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes dans un sol meuble et bien préparé', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et maintien de l’humidité', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Éclaircissage pour respecter l’espacement des plants', category: 'Entretien' },
    { day: 18, base: 'sowing', work: 'Désherbage manuel léger', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Surveillance des altises, pucerons et chenilles', category: 'Protection biologique' },
    { day: 30, base: 'sowing', work: 'Contrôle du développement du feuillage et des racines', category: 'Entretien' },
    { day: 40, base: 'sowing', work: 'Maintien d’une humidité régulière pour favoriser le grossissement', category: 'Irrigation' },
    { day: 50, base: 'sowing', work: 'Vérification du calibre et de la qualité des racines', category: 'Récolte' },
    { day: 60, base: 'sowing', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 70, base: 'sowing', work: 'Récolte progressive avant le durcissement des racines', category: 'Récolte' }
  ],
  
  'Poireau': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Vérification de la levée et arrosage doux', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance de la pépinière et désherbage léger', category: 'Entretien' },
    { day: 35, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 50, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Désherbage et paillage du sol', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Surveillance des thrips et maladies foliaires', category: 'Protection biologique' },
    { day: 40, base: 'transplanting', work: 'Apport de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 55, base: 'transplanting', work: 'Buttage léger pour favoriser le blanchiment du fût', category: 'Entretien' },
    { day: 75, base: 'transplanting', work: 'Contrôle du calibre et du développement des fûts', category: 'Entretien' },
    { day: 100, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' },
    { day: 120, base: 'transplanting', work: 'Récolte progressive des poireaux', category: 'Récolte' }
  ],
  
  'Niébé': [
    { day: 0, base: 'sowing', work: 'Semis direct en poquets', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée et de l’humidité du sol', category: 'Entretien' },
    { day: 10, base: 'sowing', work: 'Éclaircissage et remplacement des plants manquants', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Désherbage manuel léger', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance des pucerons et des thrips', category: 'Protection biologique' },
    { day: 30, base: 'sowing', work: 'Surveillance de la floraison et de la nutrition', category: 'Entretien' },
    { day: 40, base: 'sowing', work: 'Surveillance de la formation des gousses', category: 'Entretien' },
    { day: 50, base: 'sowing', work: 'Surveillance des foreurs et des punaises des gousses', category: 'Protection biologique' },
    { day: 60, base: 'sowing', work: 'Début prévisionnel de récolte des gousses vertes selon la variété', category: 'Récolte' },
    { day: 75, base: 'sowing', work: 'Récolte des gousses sèches ou vertes selon l’objectif', category: 'Récolte' },
    { day: 85, base: 'sowing', work: 'Récolte finale et séchage des graines', category: 'Récolte' }
  ],
  
  'Manioc': [
    { day: 0, base: 'sowing', work: 'Préparation du terrain et plantation des boutures saines', category: 'Plantation' },
    { day: 7, base: 'sowing', work: 'Contrôle de la reprise des boutures', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Remplacement des boutures non reprises', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Premier désherbage manuel', category: 'Entretien' },
    { day: 45, base: 'sowing', work: 'Surveillance des cochenilles et acariens', category: 'Protection biologique' },
    { day: 60, base: 'sowing', work: 'Apport de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 90, base: 'sowing', work: 'Deuxième désherbage et contrôle du développement', category: 'Entretien' },
    { day: 120, base: 'sowing', work: 'Surveillance des maladies et ravageurs du feuillage', category: 'Protection biologique' },
    { day: 180, base: 'sowing', work: 'Contrôle du développement des racines tubéreuses', category: 'Entretien' },
    { day: 240, base: 'sowing', work: 'Évaluation de la maturité et du calibre des racines', category: 'Récolte' },
    { day: 300, base: 'sowing', work: 'Début prévisionnel de récolte selon la variété', category: 'Récolte' }
  ],
  
  'Patate douce': [
    { day: 0, base: 'sowing', work: 'Préparation du terrain et plantation des boutures saines', category: 'Plantation' },
    { day: 7, base: 'sowing', work: 'Contrôle de la reprise des boutures', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Remplacement des boutures non reprises', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Premier désherbage manuel', category: 'Entretien' },
    { day: 35, base: 'sowing', work: 'Surveillance des chenilles et ravageurs du feuillage', category: 'Protection biologique' },
    { day: 45, base: 'sowing', work: 'Contrôle du développement des tiges et de la couverture du sol', category: 'Entretien' },
    { day: 60, base: 'sowing', work: 'Apport léger de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 75, base: 'sowing', work: 'Surveillance des charançons et des attaques au niveau du sol', category: 'Protection biologique' },
    { day: 90, base: 'sowing', work: 'Contrôle du développement des racines tubéreuses', category: 'Entretien' },
    { day: 110, base: 'sowing', work: 'Évaluation du calibre des premières racines', category: 'Récolte' },
    { day: 120, base: 'sowing', work: 'Début prévisionnel de récolte selon la variété', category: 'Récolte' },
    { day: 135, base: 'sowing', work: 'Récolte progressive et tri des tubercules', category: 'Récolte' }
  ],
  
  'Pomme de terre': [
    { day: 0, base: 'sowing', work: 'Préparation du sol et plantation des tubercules germés', category: 'Plantation' },
    { day: 7, base: 'sowing', work: 'Vérification de la levée', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Remplacement des plants manquants si nécessaire', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Premier désherbage manuel', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Premier buttage autour des plants', category: 'Entretien' },
    { day: 35, base: 'sowing', work: 'Surveillance des doryphores et maladies foliaires', category: 'Protection biologique' },
    { day: 45, base: 'sowing', work: 'Deuxième buttage et apport de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 55, base: 'sowing', work: 'Surveillance du mildiou et maintien d’une bonne aération', category: 'Protection biologique' },
    { day: 65, base: 'sowing', work: 'Contrôle du développement des tubercules', category: 'Entretien' },
    { day: 80, base: 'sowing', work: 'Surveillance du jaunissement et de la maturité du feuillage', category: 'Entretien' },
    { day: 90, base: 'sowing', work: 'Début prévisionnel de récolte selon la variété', category: 'Récolte' },
    { day: 100, base: 'sowing', work: 'Récolte, tri et séchage à l’ombre des tubercules', category: 'Récolte' }
  ],
  
  'Gingembre': [
    { day: 0, base: 'sowing', work: 'Préparation du terrain et plantation des rhizomes sains', category: 'Plantation' },
    { day: 10, base: 'sowing', work: 'Contrôle de la reprise et de l’humidité du sol', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Remplacement des rhizomes non repris', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Premier désherbage manuel', category: 'Entretien' },
    { day: 45, base: 'sowing', work: 'Apport de compost mûr autour des plants', category: 'Fertilité' },
    { day: 60, base: 'sowing', work: 'Paillage pour conserver l’humidité du sol', category: 'Entretien' },
    { day: 90, base: 'sowing', work: 'Surveillance des maladies et du pourrissement des rhizomes', category: 'Protection biologique' },
    { day: 120, base: 'sowing', work: 'Deuxième désherbage et contrôle du développement', category: 'Entretien' },
    { day: 150, base: 'sowing', work: 'Apport de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 180, base: 'sowing', work: 'Contrôle du développement des rhizomes', category: 'Entretien' },
    { day: 240, base: 'sowing', work: 'Évaluation de la maturité des rhizomes', category: 'Récolte' },
    { day: 270, base: 'sowing', work: 'Début prévisionnel de récolte selon l’objectif de production', category: 'Récolte' }
  ],
  
  'Curcuma': [
    { day: 0, base: 'sowing', work: 'Préparation du terrain et plantation des rhizomes sains', category: 'Plantation' },
    { day: 10, base: 'sowing', work: 'Contrôle de la reprise et de l’humidité du sol', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Remplacement des rhizomes non repris', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Premier désherbage manuel', category: 'Entretien' },
    { day: 45, base: 'sowing', work: 'Apport de compost mûr autour des plants', category: 'Fertilité' },
    { day: 60, base: 'sowing', work: 'Paillage pour conserver l’humidité du sol', category: 'Entretien' },
    { day: 90, base: 'sowing', work: 'Surveillance des maladies et du pourrissement des rhizomes', category: 'Protection biologique' },
    { day: 120, base: 'sowing', work: 'Désherbage et contrôle du développement du feuillage', category: 'Entretien' },
    { day: 150, base: 'sowing', work: 'Apport complémentaire de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 180, base: 'sowing', work: 'Contrôle du développement des rhizomes', category: 'Entretien' },
    { day: 240, base: 'sowing', work: 'Surveillance du jaunissement et du dessèchement naturel du feuillage', category: 'Entretien' },
    { day: 270, base: 'sowing', work: 'Évaluation de la maturité des rhizomes', category: 'Récolte' },
    { day: 300, base: 'sowing', work: 'Début prévisionnel de récolte selon la variété', category: 'Récolte' }
  ],
  
  'Sésame': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes ou en poquets', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Éclaircissage des plants si nécessaire', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Premier désherbage manuel', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Surveillance des pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 40, base: 'sowing', work: 'Contrôle de la croissance et de la floraison', category: 'Entretien' },
    { day: 50, base: 'sowing', work: 'Surveillance de la formation des capsules', category: 'Entretien' },
    { day: 65, base: 'sowing', work: 'Contrôle du développement et de la maturité des capsules', category: 'Entretien' },
    { day: 80, base: 'sowing', work: 'Surveillance du jaunissement des feuilles et des capsules', category: 'Récolte' },
    { day: 90, base: 'sowing', work: 'Début prévisionnel de récolte selon la variété', category: 'Récolte' },
    { day: 100, base: 'sowing', work: 'Récolte des plants et séchage des capsules', category: 'Récolte' }
  ],
  
  'Soja': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes ou en poquets', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Éclaircissage si nécessaire et contrôle des manquants', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Premier désherbage manuel', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Surveillance des insectes ravageurs et maladies', category: 'Protection biologique' },
    { day: 40, base: 'sowing', work: 'Surveillance du début de floraison', category: 'Entretien' },
    { day: 50, base: 'sowing', work: 'Contrôle de la formation des gousses', category: 'Entretien' },
    { day: 60, base: 'sowing', work: 'Surveillance du remplissage des gousses et de l’humidité du sol', category: 'Entretien' },
    { day: 75, base: 'sowing', work: 'Contrôle du jaunissement et de la maturité des gousses', category: 'Récolte' },
    { day: 90, base: 'sowing', work: 'Début prévisionnel de récolte selon la variété', category: 'Récolte' },
    { day: 100, base: 'sowing', work: 'Récolte et séchage des plants', category: 'Récolte' }
  ],
  
  'Sorgho': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes ou en poquets', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Éclaircissage et remplacement des plants manquants', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Premier désherbage manuel', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Surveillance des chenilles et autres ravageurs', category: 'Protection biologique' },
    { day: 45, base: 'sowing', work: 'Deuxième désherbage et contrôle de la croissance', category: 'Entretien' },
    { day: 60, base: 'sowing', work: 'Surveillance de la montaison et de l’apparition des panicules', category: 'Entretien' },
    { day: 75, base: 'sowing', work: 'Contrôle de la floraison et de la formation des grains', category: 'Entretien' },
    { day: 90, base: 'sowing', work: 'Surveillance du remplissage des grains', category: 'Entretien' },
    { day: 110, base: 'sowing', work: 'Contrôle de la maturité des panicules', category: 'Récolte' },
    { day: 120, base: 'sowing', work: 'Récolte et séchage des panicules', category: 'Récolte' }
  ],
  
  'Mil': [
    { day: 0, base: 'sowing', work: 'Semis direct en poquets', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Éclaircissage et remplacement des plants manquants', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Premier désherbage manuel', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Surveillance des ravageurs et des maladies', category: 'Protection biologique' },
    { day: 40, base: 'sowing', work: 'Deuxième désherbage et entretien des poquets', category: 'Entretien' },
    { day: 50, base: 'sowing', work: 'Surveillance de la montaison', category: 'Entretien' },
    { day: 60, base: 'sowing', work: 'Contrôle de l’apparition des épis', category: 'Entretien' },
    { day: 70, base: 'sowing', work: 'Surveillance de la floraison et de la formation des grains', category: 'Entretien' },
    { day: 85, base: 'sowing', work: 'Contrôle du remplissage des grains', category: 'Entretien' },
    { day: 95, base: 'sowing', work: 'Surveillance de la maturité des épis', category: 'Récolte' },
    { day: 105, base: 'sowing', work: 'Récolte et séchage des épis', category: 'Récolte' }
  ],
  
  'Pois': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes ou en poquets', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Vérification de la levée', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Éclaircissage si nécessaire', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Désherbage manuel et contrôle de la croissance', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Surveillance des pucerons et maladies', category: 'Protection biologique' },
    { day: 40, base: 'sowing', work: 'Surveillance de la floraison', category: 'Entretien' },
    { day: 50, base: 'sowing', work: 'Contrôle de la formation des gousses', category: 'Entretien' },
    { day: 60, base: 'sowing', work: 'Surveillance du remplissage des gousses', category: 'Entretien' },
    { day: 70, base: 'sowing', work: 'Première récolte des gousses tendres selon la variété', category: 'Récolte' },
    { day: 85, base: 'sowing', work: 'Récolte des gousses ou des graines mûres selon l’objectif', category: 'Récolte' }
  ],
  
  'Persil': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche ou en place', category: 'Semis' },
    { day: 10, base: 'sowing', work: 'Contrôle de l’humidité et de la levée progressive', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance de la levée et maintien d’un arrosage régulier', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Désherbage manuel et éclaircissage si nécessaire', category: 'Entretien' },
    { day: 40, base: 'sowing', work: 'Apport léger de compost mûr', category: 'Fertilité' },
    { day: 50, base: 'sowing', work: 'Surveillance des pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 60, base: 'sowing', work: 'Contrôle du développement des feuilles', category: 'Entretien' },
    { day: 70, base: 'sowing', work: 'Première coupe des feuilles bien développées', category: 'Récolte' },
    { day: 85, base: 'sowing', work: 'Nouvelle coupe en préservant le cœur des plants', category: 'Récolte' },
    { day: 100, base: 'sowing', work: 'Apport léger de compost après plusieurs coupes', category: 'Fertilité' },
    { day: 120, base: 'sowing', work: 'Poursuite des récoltes régulières', category: 'Récolte' }
  ],
  
  'Poireau': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche', category: 'Semis' },
    { day: 10, base: 'sowing', work: 'Contrôle de la levée et maintien de l’humidité', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Désherbage manuel de la pépinière', category: 'Entretien' },
    { day: 45, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr', category: 'Fertilité' },
    { day: 60, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Plantation' },
    { day: 75, base: 'sowing', work: 'Contrôle de la reprise et remplacement des plants manquants', category: 'Entretien' },
    { day: 90, base: 'sowing', work: 'Désherbage et paillage léger', category: 'Entretien' },
    { day: 110, base: 'sowing', work: 'Apport de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 130, base: 'sowing', work: 'Surveillance des thrips et maladies foliaires', category: 'Protection biologique' },
    { day: 160, base: 'sowing', work: 'Contrôle du grossissement du fût', category: 'Entretien' },
    { day: 180, base: 'sowing', work: 'Début prévisionnel de récolte selon la variété', category: 'Récolte' }
  ],
  
  'Papaye': [
    { day: 0, base: 'transplanting', work: 'Plantation des jeunes papayers dans des trous enrichis en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Remplacement des plants non repris', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour des plants', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport complémentaire de compost mûr', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des pucerons, acariens et symptômes viraux', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur des plants', category: 'Fertilité' },
    { day: 150, base: 'transplanting', work: 'Surveillance de l’apparition des fleurs', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Contrôle de la nouaison et des premiers fruits', category: 'Entretien' },
    { day: 240, base: 'transplanting', work: 'Surveillance du grossissement et de la maturité des fruits', category: 'Entretien' },
    { day: 270, base: 'transplanting', work: 'Début prévisionnel des récoltes selon la variété', category: 'Récolte' }
  ],
  
  'Manguier': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune manguier dans un trou enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Vérification de la reprise et remplacement si nécessaire', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Contrôle de l’humidité et de la croissance', category: 'Entretien' },
    { day: 60, base: 'transplanting', work: 'Apport de compost mûr sans toucher le tronc', category: 'Fertilité' },
    { day: 90, base: 'transplanting', work: 'Surveillance des cochenilles, pucerons et maladies', category: 'Protection biologique' },
    { day: 120, base: 'transplanting', work: 'Désherbage et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Contrôle de la croissance et de la structure de la jeune couronne', category: 'Entretien' },
    { day: 270, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur du manguier', category: 'Fertilité' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et entretien du jeune arbre', category: 'Entretien' }
  ],
  
  'Goyavier': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune goyavier dans un trou enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Vérification de la reprise et remplacement si nécessaire', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport léger de compost mûr', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des mouches des fruits et des cochenilles', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Désherbage et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur du plant', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Surveillance de la floraison et de la formation des fruits', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et entretien du goyavier', category: 'Entretien' }
  ],
  
  'Citronnier': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune citronnier dans un trou enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Vérification de la reprise et remplacement si nécessaire', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr en couronne, sans toucher le tronc', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des pucerons, cochenilles et mineuses des agrumes', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Désherbage et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur du citronnier', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Surveillance de la floraison et de la nouaison', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et contrôle sanitaire', category: 'Entretien' }
  ],
  
  'Oranger': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune oranger dans un trou enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Vérification de la reprise et remplacement si nécessaire', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr en couronne, sans toucher le tronc', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des pucerons, cochenilles et mineuses des agrumes', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Désherbage et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur de l’oranger', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Surveillance de la floraison et de la nouaison', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et contrôle sanitaire', category: 'Entretien' }
  ],
  
  'Mandarine': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune mandarinier dans un trou enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Vérification de la reprise et remplacement si nécessaire', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr en couronne, sans toucher le tronc', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des pucerons, cochenilles et mineuses des agrumes', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Désherbage et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur du mandarinier', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Surveillance de la floraison et de la nouaison', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et contrôle sanitaire', category: 'Entretien' }
  ],
  
  'Pamplemousse': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune pamplemoussier dans un trou enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Vérification de la reprise et remplacement si nécessaire', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr en couronne, sans toucher le tronc', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des pucerons, cochenilles et mineuses des agrumes', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Désherbage et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur du pamplemoussier', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Surveillance de la floraison et de la nouaison', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et contrôle sanitaire', category: 'Entretien' }
  ],
  
  'Clémentinier': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune clémentinier dans un trou enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Vérification de la reprise et remplacement si nécessaire', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr en couronne, sans toucher le tronc', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des pucerons, cochenilles et mineuses des agrumes', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Désherbage et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur du clémentinier', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Surveillance de la floraison et de la nouaison', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et contrôle sanitaire', category: 'Entretien' }
  ],
  
  'Avocatier': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune avocatier dans un trou enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Protection du jeune plant contre le soleil intense et le vent', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage sans toucher le tronc', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport léger de compost mûr en périphérie du plant', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des maladies racinaires et de l’excès d’humidité', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Renouvellement du paillage et désherbage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur du plant', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Contrôle de la ramification et suppression des parties mortes', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et contrôle sanitaire', category: 'Entretien' }
  ],
  
  'Corossolier': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune corossolier dans un trou enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Protection du jeune plant contre le vent et le soleil intense', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr en périphérie du plant', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des cochenilles, pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Désherbage et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur du plant', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Surveillance de la floraison et de la formation des fruits', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et contrôle sanitaire', category: 'Entretien' }
  ],
  
  'Cocotier': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune cocotier dans une fosse enrichie en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Protection du jeune cocotier contre le vent fort', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr autour du plant', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Contrôle de l’humidité du sol et de l’état des jeunes feuilles', category: 'Entretien' },
    { day: 90, base: 'transplanting', work: 'Renouvellement du paillage et désherbage', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Surveillance des ravageurs et symptômes de carences', category: 'Protection biologique' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon le développement du cocotier', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Contrôle de la croissance et maintien du paillage', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et entretien de la cuvette d’arrosage', category: 'Entretien' }
  ],
  
  'Bananier': [
    { day: 0, base: 'transplanting', work: 'Plantation du rejet sain dans un trou enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Vérification de la reprise du rejet', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du bananier', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr autour du pied', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des charançons et des symptômes de maladies', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et maintien de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Suppression des mauvaises herbes et renouvellement du paillage', category: 'Entretien' },
    { day: 150, base: 'transplanting', work: 'Apport complémentaire de compost mûr', category: 'Fertilité' },
    { day: 180, base: 'transplanting', work: 'Sélection du rejet successeur et entretien du pied', category: 'Entretien' },
    { day: 240, base: 'transplanting', work: 'Surveillance de l’apparition de l’inflorescence', category: 'Entretien' },
    { day: 300, base: 'transplanting', work: 'Surveillance du développement du régime', category: 'Entretien' },
    { day: 360, base: 'transplanting', work: 'Évaluation de la maturité et récolte selon le cycle', category: 'Récolte' }
  ],
  
  'Fraisier': [
    { day: 0, base: 'transplanting', work: 'Plantation des jeunes fraisiers en sol enrichi en compost mûr', category: 'Plantation' },
    { day: 5, base: 'transplanting', work: 'Contrôle de la reprise et arrosage doux', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Vérification de l’enracinement et remplacement des plants manquants', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Paillage du sol pour limiter les mauvaises herbes et protéger les fruits', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Surveillance des pucerons, acariens et maladies foliaires', category: 'Protection biologique' },
    { day: 40, base: 'transplanting', work: 'Apport léger de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 50, base: 'transplanting', work: 'Surveillance de la floraison et suppression des stolons excédentaires', category: 'Entretien' },
    { day: 60, base: 'transplanting', work: 'Contrôle de la nouaison et de l’état sanitaire des fruits', category: 'Entretien' },
    { day: 70, base: 'transplanting', work: 'Début prévisionnel de récolte selon la variété', category: 'Récolte' },
    { day: 85, base: 'transplanting', work: 'Récolte régulière des fruits mûrs', category: 'Récolte' },
    { day: 100, base: 'transplanting', work: 'Nettoyage des feuilles abîmées et entretien des plants', category: 'Entretien' }
  ],
  
  'Framboisier': [
    { day: 0, base: 'transplanting', work: 'Plantation des jeunes framboisiers dans un sol enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Vérification de l’enracinement et remplacement des plants manquants', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Paillage et désherbage manuel autour des plants', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr en périphérie des plants', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Installation de supports si nécessaire et surveillance des maladies', category: 'Entretien' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Surveillance des pucerons, acariens et maladies foliaires', category: 'Protection biologique' },
    { day: 180, base: 'transplanting', work: 'Taille des tiges mortes ou faibles selon le type de framboisier', category: 'Entretien' },
    { day: 240, base: 'transplanting', work: 'Surveillance de la floraison et de la formation des fruits', category: 'Entretien' },
    { day: 300, base: 'transplanting', work: 'Récolte des fruits mûrs si la variété et le cycle le permettent', category: 'Récolte' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel et taille adaptée à la variété', category: 'Entretien' }
  ],
  
  'Figuier': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune figuier dans un trou enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Vérification de la reprise et remplacement si nécessaire', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr en périphérie du plant', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des cochenilles et autres ravageurs', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Désherbage et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur du figuier', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Contrôle de la ramification et suppression du bois mort', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et surveillance de la fructification', category: 'Entretien' }
  ],
  
  'Raisin (vigne)': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune plant de vigne dans un sol bien drainé', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage modéré', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Vérification de l’enracinement et remplacement si nécessaire', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Installation du support ou du palissage', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Désherbage manuel et paillage léger', category: 'Entretien' },
    { day: 60, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur du plant', category: 'Fertilité' },
    { day: 90, base: 'transplanting', work: 'Surveillance de l’oïdium, du mildiou et des ravageurs', category: 'Protection biologique' },
    { day: 120, base: 'transplanting', work: 'Guidage des rameaux et entretien du palissage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Contrôle de la croissance et de la formation des grappes', category: 'Entretien' },
    { day: 240, base: 'transplanting', work: 'Surveillance de la maturation des raisins selon la variété', category: 'Récolte' },
    { day: 300, base: 'transplanting', work: 'Taille et entretien adaptés au cycle végétatif', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et planification de la taille', category: 'Entretien' }
  ],
  
  'Passiflore': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune plant de passiflore dans un sol enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Installation du support de palissage', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr en périphérie du plant', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Guidage des premières tiges sur le support', category: 'Entretien' },
    { day: 90, base: 'transplanting', work: 'Surveillance des pucerons, acariens et maladies foliaires', category: 'Protection biologique' },
    { day: 120, base: 'transplanting', work: 'Taille légère et entretien du palissage', category: 'Entretien' },
    { day: 150, base: 'transplanting', work: 'Surveillance de la floraison et de la pollinisation', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Contrôle de la nouaison et du développement des fruits', category: 'Entretien' },
    { day: 240, base: 'transplanting', work: 'Surveillance de la maturité des fruits', category: 'Récolte' },
    { day: 270, base: 'transplanting', work: 'Début prévisionnel de récolte selon la variété', category: 'Récolte' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel, taille et renouvellement du paillage', category: 'Entretien' }
  ],
  
  'Vanillier': [
    { day: 0, base: 'transplanting', work: 'Plantation de la bouture de vanillier au pied d’un support vivant adapté', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et maintien d’une humidité régulière', category: 'Entretien' },
    { day: 20, base: 'transplanting', work: 'Vérification de l’enracinement et de l’attachement de la bouture', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Installation du paillage organique et contrôle de l’ombrage', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport léger de compost mûr autour de la zone racinaire', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Guidage des tiges sur le support', category: 'Entretien' },
    { day: 90, base: 'transplanting', work: 'Surveillance des pourritures et des maladies liées à l’excès d’humidité', category: 'Protection biologique' },
    { day: 120, base: 'transplanting', work: 'Contrôle de l’ombrage, de l’humidité et du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur de la liane', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Contrôle du développement des tiges et des racines aériennes', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et entretien du support', category: 'Entretien' }
  ],
  
  'Laurier': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune laurier dans un sol bien drainé enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage modéré', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Protection du jeune plant contre le soleil intense', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport léger de compost mûr', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des cochenilles et des pucerons', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Désherbage et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur du plant', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Taille légère de formation si nécessaire', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et récolte légère des feuilles si le plant est bien établi', category: 'Récolte' }
  ],
  
  'Lentille': [
    { day: 0, base: 'sowing', work: 'Semis direct en sol meuble et bien drainé', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Vérification de la levée et de l’humidité du sol', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Désherbage manuel autour des jeunes plants', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Surveillance des pucerons et des maladies foliaires', category: 'Protection biologique' },
    { day: 35, base: 'sowing', work: 'Contrôle de la croissance et du développement végétatif', category: 'Entretien' },
    { day: 45, base: 'sowing', work: 'Surveillance de la floraison et de la formation des gousses', category: 'Entretien' },
    { day: 60, base: 'sowing', work: 'Contrôle du remplissage des graines et de l’état sanitaire', category: 'Entretien' },
    { day: 75, base: 'sowing', work: 'Surveillance du jaunissement et de la maturité des gousses', category: 'Récolte' },
    { day: 90, base: 'sowing', work: 'Récolte lorsque la majorité des gousses est mûre et sèche', category: 'Récolte' }
  ],
  
  'Moringa': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune moringa dans un sol bien drainé enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Vérification de la reprise et remplacement des plants morts', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage autour du plant', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr en couronne', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Pincement de la tige principale pour favoriser la ramification', category: 'Entretien' },
    { day: 90, base: 'transplanting', work: 'Surveillance des chenilles, termites et pucerons', category: 'Protection biologique' },
    { day: 120, base: 'transplanting', work: 'Première coupe légère des feuilles si les plants sont bien établis', category: 'Récolte' },
    { day: 150, base: 'transplanting', work: 'Apport de compost après la coupe', category: 'Fertilité' },
    { day: 180, base: 'transplanting', work: 'Taille de formation et entretien des ramifications', category: 'Entretien' },
    { day: 240, base: 'transplanting', work: 'Récolte progressive des feuilles et jeunes pousses', category: 'Récolte' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel, taille et renouvellement du paillage', category: 'Entretien' }
  ],
  
  'Noni': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune noni dans un sol bien drainé enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Vérification de l’enracinement et remplacement des plants morts', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et installation du paillage', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr autour du plant', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 90, base: 'transplanting', work: 'Surveillance des cochenilles, pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 120, base: 'transplanting', work: 'Désherbage manuel et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost selon la vigueur du plant', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Surveillance de la floraison et de la formation des fruits', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan de croissance et contrôle de la fructification', category: 'Entretien' },
    { day: 540, base: 'transplanting', work: 'Récolte des fruits mûrs selon le stade de maturité', category: 'Récolte' }
  ],
  
  'Pomme-cannelle': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune arbre dans un sol bien drainé enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage modéré', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Vérification de l’enracinement et protection contre le soleil intense', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et installation du paillage', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr autour du jeune arbre', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des cochenilles et des attaques d’insectes', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Contrôle de la croissance et de l’humidité du sol', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Désherbage et renouvellement du paillage', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Apport de compost mûr selon la vigueur de l’arbre', category: 'Fertilité' },
    { day: 270, base: 'transplanting', work: 'Taille légère de formation si nécessaire', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel de croissance et surveillance de la floraison', category: 'Entretien' },
    { day: 540, base: 'transplanting', work: 'Surveillance de la nouaison et du développement des fruits', category: 'Entretien' },
    { day: 720, base: 'transplanting', work: 'Récolte des premiers fruits mûrs si l’arbre est suffisamment développé', category: 'Récolte' }
  ],
  
  'Oignon vert': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière en planches ou directement en lignes', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Contrôle de la levée et maintien d’une humidité régulière', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Désherbage manuel et surveillance des jeunes plants', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Apport léger de compost mûr autour des plants', category: 'Fertilité' },
    { day: 30, base: 'sowing', work: 'Éclaircissage ou repiquage si nécessaire', category: 'Entretien' },
    { day: 40, base: 'sowing', work: 'Surveillance des thrips et des maladies foliaires', category: 'Protection biologique' },
    { day: 50, base: 'sowing', work: 'Contrôle du développement des feuilles et arrosage régulier', category: 'Entretien' },
    { day: 60, base: 'sowing', work: 'Première récolte des feuilles selon le calibre recherché', category: 'Récolte' },
    { day: 75, base: 'sowing', work: 'Récolte progressive des plants arrivés au calibre souhaité', category: 'Récolte' }
  ],
  
  'Origan': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière en planches, avec un substrat fin et léger', category: 'Semis' },
    { day: 10, base: 'sowing', work: 'Contrôle de la levée et maintien d’une humidité régulière', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance des jeunes plants et désherbage manuel', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Repiquage des plants suffisamment développés', category: 'Plantation' },
    { day: 40, base: 'sowing', work: 'Contrôle de la reprise après repiquage', category: 'Entretien' },
    { day: 50, base: 'sowing', work: 'Apport léger de compost mûr', category: 'Fertilité' },
    { day: 60, base: 'sowing', work: 'Surveillance des pucerons et des maladies foliaires', category: 'Protection biologique' },
    { day: 75, base: 'sowing', work: 'Pincement léger des extrémités pour favoriser la ramification', category: 'Entretien' },
    { day: 90, base: 'sowing', work: 'Première coupe des tiges lorsque les plants sont bien développés', category: 'Récolte' },
    { day: 110, base: 'sowing', work: 'Apport de compost après la coupe et arrosage modéré', category: 'Fertilité' },
    { day: 130, base: 'sowing', work: 'Nouvelle récolte des pousses selon la repousse', category: 'Récolte' }
  ],
  
  'Ail': [
    { day: 0, base: 'transplanting', work: 'Plantation des caïeux sains, pointe vers le haut, dans un sol meuble et bien drainé', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la levée et de l’humidité du sol', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Désherbage manuel autour des jeunes plants', category: 'Entretien' },
    { day: 25, base: 'transplanting', work: 'Surveillance des thrips et des maladies foliaires', category: 'Protection biologique' },
    { day: 35, base: 'transplanting', work: 'Apport léger de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 50, base: 'transplanting', work: 'Contrôle du développement des feuilles et de l’irrigation', category: 'Entretien' },
    { day: 65, base: 'transplanting', work: 'Désherbage manuel et surveillance des ravageurs', category: 'Protection biologique' },
    { day: 80, base: 'transplanting', work: 'Surveillance du début de grossissement des bulbes', category: 'Entretien' },
    { day: 95, base: 'transplanting', work: 'Réduction progressive des arrosages selon la maturité', category: 'Irrigation' },
    { day: 110, base: 'transplanting', work: 'Contrôle du jaunissement et de la maturité des feuilles', category: 'Récolte' },
    { day: 120, base: 'transplanting', work: 'Arrachage des bulbes mûrs et séchage à l’ombre ventilée', category: 'Récolte' }
  ],
  
  'Basilic': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière en planches, dans un sol fin et enrichi en compost mûr', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Contrôle de la levée et maintien d’une humidité régulière', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Surveillance des jeunes plants et désherbage manuel', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Contrôle du développement des plants et de leur vigueur', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Repiquage des plants suffisamment développés', category: 'Plantation' },
    { day: 40, base: 'sowing', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 50, base: 'sowing', work: 'Apport léger de compost mûr', category: 'Fertilité' },
    { day: 60, base: 'sowing', work: 'Pincement des extrémités pour favoriser la ramification', category: 'Entretien' },
    { day: 70, base: 'sowing', work: 'Surveillance des pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 80, base: 'sowing', work: 'Première récolte des feuilles et jeunes pousses', category: 'Récolte' },
    { day: 100, base: 'sowing', work: 'Nouvelle récolte et apport léger de compost après coupe', category: 'Récolte' },
    { day: 120, base: 'sowing', work: 'Renouvellement de la récolte selon la repousse', category: 'Récolte' }
  ],
  
  'Arachide': [
    { day: 0, base: 'sowing', work: 'Semis direct de graines saines dans un sol meuble et bien drainé', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Contrôle de la levée et remplacement des manquants', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Premier désherbage manuel sans blesser les jeunes plants', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Surveillance des pucerons et des maladies foliaires', category: 'Protection biologique' },
    { day: 35, base: 'sowing', work: 'Buttage léger et désherbage avant la floraison', category: 'Entretien' },
    { day: 45, base: 'sowing', work: 'Surveillance de la floraison et du début de formation des gynophores', category: 'Entretien' },
    { day: 55, base: 'sowing', work: 'Maintien d’un sol meuble et légèrement humide pour faciliter l’enfouissement des gynophores', category: 'Entretien' },
    { day: 65, base: 'sowing', work: 'Surveillance des maladies foliaires et des ravageurs', category: 'Protection biologique' },
    { day: 75, base: 'sowing', work: 'Contrôle du développement des gousses dans le sol', category: 'Entretien' },
    { day: 90, base: 'sowing', work: 'Réduction progressive de l’irrigation selon la maturité', category: 'Irrigation' },
    { day: 100, base: 'sowing', work: 'Vérification de la maturité des gousses', category: 'Récolte' },
    { day: 110, base: 'sowing', work: 'Arrachage des plants mûrs et séchage des gousses', category: 'Récolte' }
  ],
  'Betterave': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes dans un sol meuble, profond et enrichi en compost mûr', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Contrôle de la levée et maintien d’une humidité régulière', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Éclaircissage pour conserver un espacement adapté entre les plants', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Désherbage manuel sans perturber les racines', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Apport léger de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 40, base: 'sowing', work: 'Surveillance des chenilles, pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 50, base: 'sowing', work: 'Contrôle du grossissement des racines et de l’humidité du sol', category: 'Entretien' },
    { day: 60, base: 'sowing', work: 'Désherbage manuel et surveillance de la qualité des racines', category: 'Entretien' },
    { day: 70, base: 'sowing', work: 'Évaluation du calibre et de la maturité des betteraves', category: 'Récolte' },
    { day: 80, base: 'sowing', work: 'Récolte progressive des racines ayant atteint le calibre souhaité', category: 'Récolte' }
  ],
  
  'Bissap (oseille de Guinée)': [
    { day: 0, base: 'sowing', work: 'Semis direct en poquets dans un sol meuble enrichi en compost mûr', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Contrôle de la levée et remplacement des manquants', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Éclaircissage pour conserver les plants les plus vigoureux', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Premier désherbage manuel autour des plants', category: 'Entretien' },
    { day: 35, base: 'sowing', work: 'Apport de compost mûr selon la vigueur des plants', category: 'Fertilité' },
    { day: 45, base: 'sowing', work: 'Surveillance des pucerons, chenilles et maladies foliaires', category: 'Protection biologique' },
    { day: 60, base: 'sowing', work: 'Contrôle de la ramification et maintien d’une humidité régulière', category: 'Entretien' },
    { day: 75, base: 'sowing', work: 'Surveillance de la floraison et de la formation des calices', category: 'Entretien' },
    { day: 90, base: 'sowing', work: 'Première récolte des feuilles ou des calices selon l’objectif de production', category: 'Récolte' },
    { day: 105, base: 'sowing', work: 'Récolte progressive des calices rouges ou blancs bien développés', category: 'Récolte' },
    { day: 120, base: 'sowing', work: 'Poursuite de la récolte et séchage des calices à l’ombre ventilée', category: 'Récolte' }
  ],
  
  'Coriandre': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes dans un sol meuble et enrichi en compost mûr', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Contrôle de la levée et maintien d’une humidité régulière', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Éclaircissage si nécessaire et désherbage manuel', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Apport léger de compost mûr selon la vigueur des plants', category: 'Fertilité' },
    { day: 30, base: 'sowing', work: 'Surveillance des pucerons et des maladies foliaires', category: 'Protection biologique' },
    { day: 35, base: 'sowing', work: 'Première récolte des feuilles lorsque les plants sont bien développés', category: 'Récolte' },
    { day: 45, base: 'sowing', work: 'Récolte progressive des feuilles et contrôle de la montée en fleurs', category: 'Récolte' },
    { day: 55, base: 'sowing', work: 'Surveillance de la floraison et de la formation des graines', category: 'Entretien' },
    { day: 70, base: 'sowing', work: 'Récolte des graines mûres et séchage à l’ombre ventilée', category: 'Récolte' }
  ],
  
  'Citronnelle': [
    { day: 0, base: 'transplanting', work: 'Plantation des éclats de touffe dans un sol meuble enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Remplacement des éclats qui n’ont pas repris', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et installation du paillage', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport de compost mûr autour des touffes', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des feuilles et élimination des parties sèches', category: 'Entretien' },
    { day: 75, base: 'transplanting', work: 'Contrôle de l’humidité du sol et du développement des touffes', category: 'Entretien' },
    { day: 90, base: 'transplanting', work: 'Première coupe légère des feuilles si les touffes sont bien établies', category: 'Récolte' },
    { day: 120, base: 'transplanting', work: 'Apport de compost après la coupe', category: 'Fertilité' },
    { day: 150, base: 'transplanting', work: 'Récolte progressive des feuilles selon la repousse', category: 'Récolte' },
    { day: 180, base: 'transplanting', work: 'Division des touffes trop denses si nécessaire', category: 'Multiplication' },
    { day: 240, base: 'transplanting', work: 'Récolte et entretien des touffes', category: 'Récolte' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel, apport de compost et renouvellement du paillage', category: 'Entretien' }
  ],
  
  'Cumin': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes dans un sol léger, meuble et bien drainé', category: 'Semis' },
    { day: 10, base: 'sowing', work: 'Contrôle de la levée et maintien d’une humidité modérée', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Désherbage manuel autour des jeunes plants', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Éclaircissage si nécessaire pour favoriser le développement des plants', category: 'Entretien' },
    { day: 40, base: 'sowing', work: 'Surveillance des pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 50, base: 'sowing', work: 'Contrôle de la floraison et limitation des excès d’irrigation', category: 'Entretien' },
    { day: 65, base: 'sowing', work: 'Surveillance du remplissage et de la maturation des graines', category: 'Entretien' },
    { day: 80, base: 'sowing', work: 'Réduction des arrosages à l’approche de la maturité', category: 'Irrigation' },
    { day: 90, base: 'sowing', work: 'Récolte lorsque les ombelles brunissent et que les graines mûrissent', category: 'Récolte' },
    { day: 95, base: 'sowing', work: 'Séchage des ombelles à l’ombre ventilée puis battage des graines', category: 'Récolte' }
  ],
  
  'Courge': [
    { day: 0, base: 'sowing', work: 'Semis direct en poquets dans un sol meuble enrichi en compost mûr', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Contrôle de la levée et remplacement des manquants', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Éclaircissage pour conserver les plants les plus vigoureux', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Désherbage manuel et installation du paillage', category: 'Entretien' },
    { day: 35, base: 'sowing', work: 'Apport de compost mûr autour des plants', category: 'Fertilité' },
    { day: 45, base: 'sowing', work: 'Surveillance des pucerons, aleurodes et attaques de chenilles', category: 'Protection biologique' },
    { day: 55, base: 'sowing', work: 'Surveillance de la floraison et de la pollinisation', category: 'Entretien' },
    { day: 65, base: 'sowing', work: 'Contrôle de la nouaison et du développement des fruits', category: 'Entretien' },
    { day: 80, base: 'sowing', work: 'Surveillance des maladies foliaires et des fruits', category: 'Protection biologique' },
    { day: 95, base: 'sowing', work: 'Évaluation de la maturité des fruits', category: 'Récolte' },
    { day: 105, base: 'sowing', work: 'Récolte des courges arrivées à maturité', category: 'Récolte' }
  ],
  
  'Lavande': [
    { day: 0, base: 'transplanting', work: 'Plantation du jeune plant dans un sol léger, calcaire et très bien drainé', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage modéré', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Vérification de l’enracinement et protection contre les fortes chaleurs', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et contrôle du drainage', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport léger de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des pucerons et maladies liées à l’humidité', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Pincement léger des jeunes pousses pour favoriser la ramification', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Contrôle de la forme du plant et suppression des parties sèches', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Taille légère après floraison si nécessaire', category: 'Entretien' },
    { day: 240, base: 'transplanting', work: 'Surveillance de la floraison et récolte des épis selon l’usage', category: 'Récolte' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel et taille d’entretien', category: 'Entretien' }
  ],
  
  'Marjolaine': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière en planches dans un substrat fin et bien drainé', category: 'Semis' },
    { day: 10, base: 'sowing', work: 'Contrôle de la levée et maintien d’une humidité régulière', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance des jeunes plants et désherbage manuel', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Repiquage des plants suffisamment développés', category: 'Plantation' },
    { day: 40, base: 'sowing', work: 'Contrôle de la reprise après repiquage', category: 'Entretien' },
    { day: 50, base: 'sowing', work: 'Apport léger de compost mûr', category: 'Fertilité' },
    { day: 60, base: 'sowing', work: 'Surveillance des pucerons et des maladies foliaires', category: 'Protection biologique' },
    { day: 75, base: 'sowing', work: 'Pincement léger pour favoriser la ramification', category: 'Entretien' },
    { day: 90, base: 'sowing', work: 'Première récolte des tiges feuillées avant la floraison complète', category: 'Récolte' },
    { day: 110, base: 'sowing', work: 'Séchage des feuilles à l’ombre dans un endroit ventilé', category: 'Récolte' },
    { day: 130, base: 'sowing', work: 'Nouvelle coupe selon la repousse et l’état des plants', category: 'Récolte' }
  ],
  
  'Mélisse': [
    { day: 0, base: 'transplanting', work: 'Plantation des jeunes plants dans un sol meuble enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Vérification de l’enracinement et remplacement des plants morts', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et installation du paillage', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport léger de compost mûr', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Pincement des extrémités pour favoriser la ramification', category: 'Entretien' },
    { day: 75, base: 'transplanting', work: 'Surveillance des pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Première récolte des feuilles avant la floraison', category: 'Récolte' },
    { day: 110, base: 'transplanting', work: 'Apport de compost après la coupe', category: 'Fertilité' },
    { day: 130, base: 'transplanting', work: 'Nouvelle récolte des feuilles selon la repousse', category: 'Récolte' },
    { day: 180, base: 'transplanting', work: 'Division des touffes devenues trop denses si nécessaire', category: 'Multiplication' },
    { day: 240, base: 'transplanting', work: 'Récolte et entretien des touffes', category: 'Récolte' }
  ],
  
  'Menthe': [
    { day: 0, base: 'transplanting', work: 'Plantation des boutures enracinées ou éclats de touffes dans un sol enrichi en compost mûr', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et maintien d’une humidité régulière', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Remplacement des boutures qui n’ont pas repris', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et renouvellement du paillage', category: 'Entretien' },
    { day: 40, base: 'transplanting', work: 'Apport léger de compost mûr', category: 'Fertilité' },
    { day: 50, base: 'transplanting', work: 'Pincement des extrémités pour favoriser la ramification', category: 'Entretien' },
    { day: 60, base: 'transplanting', work: 'Surveillance des pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 75, base: 'transplanting', work: 'Première récolte des feuilles et jeunes tiges', category: 'Récolte' },
    { day: 90, base: 'transplanting', work: 'Apport de compost après la coupe', category: 'Fertilité' },
    { day: 110, base: 'transplanting', work: 'Nouvelle récolte selon la repousse', category: 'Récolte' },
    { day: 150, base: 'transplanting', work: 'Division des touffes trop denses si nécessaire', category: 'Multiplication' },
    { day: 180, base: 'transplanting', work: 'Entretien des touffes et récolte progressive', category: 'Récolte' }
  ],
  
  'Épinard': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes dans un sol meuble enrichi en compost mûr', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Contrôle de la levée et maintien d’une humidité régulière', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Éclaircissage et désherbage manuel', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Apport léger de compost mûr selon la vigueur des plants', category: 'Fertilité' },
    { day: 30, base: 'sowing', work: 'Surveillance des pucerons et des maladies foliaires', category: 'Protection biologique' },
    { day: 35, base: 'sowing', work: 'Première récolte des feuilles extérieures si les plants sont suffisamment développés', category: 'Récolte' },
    { day: 45, base: 'sowing', work: 'Récolte progressive des feuilles et contrôle de la montée en fleurs', category: 'Récolte' },
    { day: 55, base: 'sowing', work: 'Nouvelle récolte selon la repousse et l’état des plants', category: 'Récolte' }
  ],
  
  'Estragon': [
    { day: 0, base: 'transplanting', work: 'Plantation des jeunes plants dans un sol léger et bien drainé', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage modéré', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Vérification de l’enracinement et remplacement des plants morts', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage léger', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport léger de compost mûr', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 75, base: 'transplanting', work: 'Pincement des extrémités pour favoriser la ramification', category: 'Entretien' },
    { day: 90, base: 'transplanting', work: 'Première récolte légère des feuilles et jeunes tiges', category: 'Récolte' },
    { day: 120, base: 'transplanting', work: 'Apport de compost après la coupe', category: 'Fertilité' },
    { day: 150, base: 'transplanting', work: 'Nouvelle récolte selon la repousse', category: 'Récolte' },
    { day: 180, base: 'transplanting', work: 'Division des touffes si nécessaire', category: 'Multiplication' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel et entretien des touffes', category: 'Entretien' }
  ],
  
  'Sarriette': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche dans un substrat léger et fin', category: 'Semis' },
    { day: 7, base: 'sowing', work: 'Contrôle de la levée et maintien d’une humidité légère', category: 'Entretien' },
    { day: 15, base: 'sowing', work: 'Surveillance des jeunes plants et arrosage modéré', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Préparation de la parcelle avec incorporation de compost mûr', category: 'Préparation du sol' },
    { day: 35, base: 'sowing', work: 'Repiquage des plants suffisamment développés', category: 'Repiquage' },
    { day: 45, base: 'sowing', work: 'Contrôle de la reprise et désherbage manuel', category: 'Entretien' },
    { day: 60, base: 'sowing', work: 'Pincement léger des extrémités pour favoriser la ramification', category: 'Entretien' },
    { day: 75, base: 'sowing', work: 'Surveillance des ravageurs et maladies foliaires', category: 'Protection biologique' },
    { day: 90, base: 'sowing', work: 'Première récolte légère des tiges et feuilles', category: 'Récolte' },
    { day: 105, base: 'sowing', work: 'Séchage à l’ombre dans un endroit aéré ou utilisation fraîche', category: 'Post-récolte' },
    { day: 120, base: 'sowing', work: 'Nouvelle récolte selon la repousse', category: 'Récolte' }
  ],
  
  'Sauge': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche dans un sol léger et bien drainé', category: 'Semis' },
    { day: 10, base: 'sowing', work: 'Contrôle de la levée et arrosage léger', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance des jeunes plants et désherbage délicat', category: 'Entretien' },
    { day: 30, base: 'sowing', work: 'Préparation de la parcelle avec incorporation de compost mûr', category: 'Préparation du sol' },
    { day: 45, base: 'sowing', work: 'Repiquage des plants bien développés', category: 'Repiquage' },
    { day: 55, base: 'sowing', work: 'Contrôle de la reprise et arrosage modéré', category: 'Entretien' },
    { day: 70, base: 'sowing', work: 'Désherbage manuel et paillage léger', category: 'Entretien' },
    { day: 85, base: 'sowing', work: 'Surveillance des pucerons et maladies foliaires', category: 'Protection biologique' },
    { day: 100, base: 'sowing', work: 'Pincement léger pour favoriser la ramification', category: 'Entretien' },
    { day: 120, base: 'sowing', work: 'Première récolte légère des feuilles', category: 'Récolte' },
    { day: 150, base: 'sowing', work: 'Nouvelle récolte selon la repousse', category: 'Récolte' },
    { day: 180, base: 'sowing', work: 'Taille légère et apport modéré de compost mûr', category: 'Entretien' }
  ],
  
  'Thym': [
    { day: 0, base: 'sowing', work: 'Semis en pépinière sur planche avec un substrat fin et léger', category: 'Semis' },
    { day: 10, base: 'sowing', work: 'Contrôle de la levée et arrosage léger', category: 'Entretien' },
    { day: 20, base: 'sowing', work: 'Surveillance des jeunes plants et maintien d’une humidité modérée', category: 'Entretien' },
    { day: 35, base: 'sowing', work: 'Préparation de la parcelle avec compost mûr et sol bien drainé', category: 'Préparation du sol' },
    { day: 45, base: 'sowing', work: 'Repiquage des plants suffisamment développés', category: 'Repiquage' },
    { day: 55, base: 'sowing', work: 'Contrôle de la reprise et arrosage modéré', category: 'Entretien' },
    { day: 70, base: 'sowing', work: 'Désherbage manuel et paillage léger', category: 'Entretien' },
    { day: 90, base: 'sowing', work: 'Surveillance des pucerons et maladies liées à l’humidité', category: 'Protection biologique' },
    { day: 110, base: 'sowing', work: 'Pincement léger des extrémités pour favoriser la ramification', category: 'Entretien' },
    { day: 130, base: 'sowing', work: 'Première récolte légère des tiges et feuilles', category: 'Récolte' },
    { day: 160, base: 'sowing', work: 'Récolte progressive et séchage à l’ombre dans un endroit aéré', category: 'Récolte' },
    { day: 190, base: 'sowing', work: 'Taille légère et apport modéré de compost mûr', category: 'Entretien' }
  ],
  
  'Romarin': [
    { day: 0, base: 'transplanting', work: 'Plantation des jeunes plants ou boutures enracinées dans un sol bien drainé', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage modéré', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Vérification de l’enracinement et remplacement des plants morts', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage léger', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport léger de compost mûr si nécessaire', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Surveillance des ravageurs et maladies', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Pincement léger des extrémités pour favoriser la ramification', category: 'Entretien' },
    { day: 120, base: 'transplanting', work: 'Première récolte légère des jeunes tiges', category: 'Récolte' },
    { day: 150, base: 'transplanting', work: 'Taille légère après récolte', category: 'Entretien' },
    { day: 180, base: 'transplanting', work: 'Nouvelle récolte des rameaux selon la vigueur', category: 'Récolte' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel, taille d’entretien et apport de compost si nécessaire', category: 'Entretien' }
  ],
  
  'Roquette': [
    { day: 0, base: 'sowing', work: 'Semis direct en lignes dans un sol meuble enrichi en compost mûr', category: 'Semis' },
    { day: 5, base: 'sowing', work: 'Contrôle de la levée et maintien d’une humidité régulière', category: 'Entretien' },
    { day: 12, base: 'sowing', work: 'Éclaircissage des plants trop serrés', category: 'Entretien' },
    { day: 18, base: 'sowing', work: 'Désherbage manuel et contrôle de l’humidité du sol', category: 'Entretien' },
    { day: 25, base: 'sowing', work: 'Surveillance des altises et autres ravageurs des feuilles', category: 'Protection biologique' },
    { day: 30, base: 'sowing', work: 'Première récolte des jeunes feuilles selon leur développement', category: 'Récolte' },
    { day: 40, base: 'sowing', work: 'Récolte progressive des feuilles extérieures', category: 'Récolte' },
    { day: 50, base: 'sowing', work: 'Nouvelle récolte et surveillance de la montée en fleurs', category: 'Récolte' },
    { day: 60, base: 'sowing', work: 'Préparation d’un nouveau semis pour assurer une production continue', category: 'Semis' }
  ],
  
  'Verveine': [
    { day: 0, base: 'transplanting', work: 'Plantation des jeunes plants dans un sol meuble et bien drainé', category: 'Plantation' },
    { day: 7, base: 'transplanting', work: 'Contrôle de la reprise et arrosage régulier sans excès', category: 'Entretien' },
    { day: 15, base: 'transplanting', work: 'Vérification de l’enracinement et remplacement des plants morts', category: 'Entretien' },
    { day: 30, base: 'transplanting', work: 'Désherbage manuel et paillage léger', category: 'Entretien' },
    { day: 45, base: 'transplanting', work: 'Apport léger de compost mûr autour des plants', category: 'Fertilité' },
    { day: 60, base: 'transplanting', work: 'Pincement des extrémités pour favoriser la ramification', category: 'Entretien' },
    { day: 75, base: 'transplanting', work: 'Surveillance des pucerons et des maladies foliaires', category: 'Protection biologique' },
    { day: 90, base: 'transplanting', work: 'Première récolte légère des feuilles et jeunes tiges', category: 'Récolte' },
    { day: 120, base: 'transplanting', work: 'Taille légère après récolte et apport de compost si nécessaire', category: 'Entretien' },
    { day: 150, base: 'transplanting', work: 'Nouvelle récolte des feuilles selon la repousse', category: 'Récolte' },
    { day: 180, base: 'transplanting', work: 'Contrôle de la vigueur et renouvellement du paillage', category: 'Entretien' },
    { day: 365, base: 'transplanting', work: 'Bilan annuel, taille d’entretien et multiplication par bouturage', category: 'Entretien' }
  ],
  
  
};


 
function generateCropCalendar(crop) {
  if (!crop?.id || !crop?.name) return;

  const templates = cropWorkTemplates[crop.name];

  if (!Array.isArray(templates)) return;

  if (!Array.isArray(db.cropCalendars)) {
    db.cropCalendars = [];
  }

  const existingItems = db.cropCalendars.filter(
    item => item.cropId === crop.id
  );

  const claimedLegacy = new Set();

  for (const model of templates) {
    const oldTemplateKey = [
      model.base,
      model.day,
      model.category || '',
      model.work
    ].join('::');

    const templateKey = [
      crop.id,
      model.base,
      model.day,
      model.category || '',
      model.work
    ].join('::');

    // Reconnaître les opérations déjà générées,
    // avec l'ancien ou le nouveau format de clé.
    const alreadyGenerated = existingItems.find(
      item =>
        item.templateKey === templateKey ||
        item.templateKey === oldTemplateKey
    );

    if (alreadyGenerated) {
      alreadyGenerated.templateKey = templateKey;
      continue;
    }

    // Reconnaître les anciennes opérations sans clé.
    const legacyItem = existingItems.find(
      item =>
        !item.templateKey &&
        !claimedLegacy.has(item) &&
        item.title === model.work &&
        (item.category || '') === (model.category || '')
    );

    if (legacyItem) {
      legacyItem.templateKey = templateKey;
      claimedLegacy.add(legacyItem);
      continue;
    }

    const baseDate = crop[model.base];
    if (!baseDate) continue;

    const [year, month, day] = baseDate.split('-').map(Number);

    if (!year || !month || !day) continue;

    const date = new Date(year, month - 1, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) continue;

    date.setDate(date.getDate() + model.day);

    const formattedDate = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')
    ].join('-');

    const item = {
      id: globalThis.crypto?.randomUUID?.() ||
        `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      cropId: crop.id,
      cropName: crop.name,
      title: model.work,
      category: model.category,
      date: formattedDate,
      status: 'À faire',
      templateKey
    };

    db.cropCalendars.push(item);
    existingItems.push(item);

    scheduleTaskNotifications(item);
  }
}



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
    'plots', 'crops','harvests', 'animals', 'stocks',
    'sales', 'clients','clientActivities', 'expenses', 'tasks',
    'cropCalendars', 'cropLogs'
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
  'sales', 'clients','clientActivities','expenses', 'tasks', 'cropLogs'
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

async function initializeNotifications() {
  if (!Capacitor.isNativePlatform()) return;

  try {
    let permission = await LocalNotifications.checkPermissions();

    if (permission.display === 'prompt' ||
        permission.display === 'prompt-with-rationale') {
      permission = await LocalNotifications.requestPermissions();
    }

    console.log('Autorisation notifications :', permission.display);
  } catch (error) {
    console.error('Erreur notifications :', error);
  }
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
repairExistingCropCalendars();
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
repairExistingCropCalendars();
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
    dashboard: '⌂',
    plots: '▤',
    crops: '♧',
    'crop-calendar': '▦',
    catalog: '▧',
    animals: '♙',
    stocks: '▣',
    sales: '↗',
    clients: '♙',
    expenses: '↘',
    tasks: '☑',
    reports: '▥',
    settings: '⚙'
  };

  return paths[name] || '•';
}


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


const nav = [
  ['dashboard', 'Accueil'],
  ['plots', 'Parcelles'],
  ['crops', 'Cultures'],
  ['harvests', 'Récoltes'],
  ['crop-calendar', 'Calendrier des cultures'],
  ['catalog', 'Catalogue agronomique'],
  ['animals', 'Élevage'],
  ['stocks', 'Stocks'],
  ['sales', 'Ventes'],
  ['clients', 'Clients'],
  ['expenses', 'Dépenses'],
  ['tasks', 'Travaux'],
  ['reports', 'Rapports'],
  ['settings', 'Paramètres']
];

const titles = {
  dashboard: 'Tableau de bord',
  plots: 'Parcelles',
  crops: 'Cultures',
  'crop-calendar': 'Calendrier des cultures',
  catalog: 'Catalogue agronomique',
  animals: 'Élevage',
  stocks: 'Stocks',
  sales: 'Ventes',
  clients: 'Gestion des clients',
  expenses: 'Dépenses',
  tasks: 'Travaux & tâches',
  reports: 'Rapports',
  settings: 'Paramètres'
};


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
  app.querySelectorAll('[data-task-filter]').forEach(b =>
  b.addEventListener('click', () => {
    window.taskFilter = b.dataset.taskFilter;
    render();
  })
);
  app.querySelectorAll('[data-sales-period]').forEach(b =>
  b.addEventListener('click', () => {
    window.salesPeriod = b.dataset.salesPeriod;
    render();
  })
);

  app.querySelector('#menuBtn')?.addEventListener('click', () =>
    app.querySelector('.sidebar').classList.toggle('show')
  );

  app.querySelectorAll('[data-add]').forEach(b =>
  b.addEventListener('click', () =>
    openForm(b.dataset.add, null, b.dataset.clientId || null)
  )
);

  app.querySelectorAll('[data-delete]').forEach(b =>
    b.addEventListener('click', () =>
      removeItem(b.dataset.delete, b.dataset.id)
    )
  );
  app.querySelectorAll('[data-edit]').forEach(b =>
  b.addEventListener('click', () =>
    openForm(b.dataset.edit, b.dataset.id)
  )
);
  app.querySelectorAll('[data-crop-track]').forEach(b =>
  b.addEventListener('click', () => {
    selectedCropTrack = b.dataset.cropTrack;
    render();
  })
);
  app.querySelectorAll('[data-crop-track-back]').forEach(b =>
  b.addEventListener('click', () => {
    selectedCropTrack = null;
    render();
  })
);
  
app.querySelectorAll('[data-calendar-done]').forEach(b =>
  b.addEventListener('click', () => {
    const item = db.cropCalendars.find(
      entry => entry.id === b.dataset.calendarDone
    );

    if (!item) return;

    item.status = 'Terminé';
    save();
  })
);
  
app.querySelectorAll('[data-calendar-postpone]').forEach(b =>
  b.addEventListener('click', () => {
    const item = db.cropCalendars.find(
      entry => entry.id === b.dataset.calendarPostpone
    );

    if (!item) return;

    const newDate = prompt(
      'Saisis la nouvelle date (AAAA-MM-JJ) :',
      item.date
    );

    if (!newDate) return;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
      alert('Format incorrect. Utilise AAAA-MM-JJ.');
      return;
    }

    const checkDate = new Date(`${newDate}T12:00:00`);

    if (
      Number.isNaN(checkDate.getTime()) ||
      checkDate.toISOString().slice(0, 10) !== newDate
    ) {
      alert('Cette date est invalide.');
      return;
    }

    item.date = newDate;
    item.status = 'À faire';

    scheduleTaskNotifications(item);
    save();
  })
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
    varieties: ['Poinsett 76', 'Marketmore', 'Ashley', 'Variétés hybrides adaptées au climat chaud'],
    climate: 'Culture de saison fraîche à chaude modérée. Au Sénégal, privilégier les périodes moins chaudes et éviter les fortes pluies.',
    soil: 'Sol léger à sablo-limoneux, fertile, riche en matière organique et bien drainé. pH idéal de 5,5 à 7.',
    sowing: 'Semis direct en poquets de 2 à 3 graines, puis conserver le plant le plus vigoureux. Possible aussi en pépinière sur planches avec repiquage très jeune.',
    spacing: '80 à 100 cm entre lignes et 40 à 50 cm entre poquets. Adapter selon la variété et le palissage.',
    fertility: 'Incorporer du compost mûr avant semis. Apporter du compost tamisé en complément au cours de la croissance. Utiliser des extraits végétaux fermentés bien dilués.',
    irrigation: 'Arrosages réguliers sans excès. Maintenir le sol frais pendant la floraison et la formation des fruits. Éviter de mouiller le feuillage.',
    maintenance: 'Pailler le sol, désherber régulièrement, guider les tiges si palissage et surveiller la pollinisation.',
    pests: 'Surveiller pucerons, aleurodes, acariens et mouches des fruits. Prévention avec hygiène culturale, filets, pièges adaptés et traitements biologiques autorisés si nécessaire.',
    harvest: 'Récolter les fruits jeunes et fermes, avant le grossissement excessif des graines. Répéter les récoltes tous les 2 à 3 jours.',
    cycle: '45 à 70 jours selon variété et conditions.',
    yield: '10 à 25 t/ha en conduite bien maîtrisée, selon variété et saison.',
    calendar: [
      ['J0', 'Préparer le sol et incorporer du compost mûr.'],
      ['J1', 'Semer directement en poquets.'],
      ['J7-J10', 'Vérifier la levée et éclaircir les poquets.'],
      ['J15', 'Désherber et installer le paillage.'],
      ['J20-J25', 'Surveiller les premières fleurs et les ravageurs.'],
      ['J25-J35', 'Accompagner la floraison et maintenir une irrigation régulière.'],
      ['J35-J45', 'Surveiller la formation des fruits.'],
      ['J45-J70', 'Commencer les récoltes selon la variété.']
    ]
  },

  'CULT-COR-022': {
    name: 'Coriandre',
    scientificName: 'Coriandrum sativum',
    family: 'Apiacées',
    type: 'Plante aromatique',
    varieties: ['Variétés à feuilles', 'Variétés à graines'],
    climate: 'Préfère les températures modérées. Au Sénégal, privilégier les périodes fraîches pour limiter la montée rapide en graines.',
    soil: 'Sol léger, meuble, fertile et bien drainé, enrichi en compost mûr.',
    sowing: 'Semis direct en lignes ou à la volée sur planches bien préparées. Les graines peuvent être légèrement séparées avant semis.',
    spacing: '20 à 30 cm entre lignes. Éclaircir à 5 à 10 cm entre plants pour la production de feuilles.',
    fertility: 'Apporter du compost mûr avant semis. Éviter les excès d’azote qui rendent les plants trop tendres.',
    irrigation: 'Maintenir une humidité régulière sans détremper le sol. Les arrosages légers et fréquents sont préférables.',
    maintenance: 'Désherber tôt, pailler légèrement et effectuer des semis échelonnés pour prolonger les récoltes.',
    pests: 'Surveiller pucerons, chenilles et maladies foliaires. Favoriser l’aération et éliminer les plants malades.',
    harvest: 'Couper les feuilles progressivement lorsque les plants sont suffisamment développés. Pour les graines, récolter les ombelles lorsqu’elles brunissent.',
    cycle: '30 à 50 jours pour les feuilles ; davantage pour les graines.',
    yield: 'Production variable selon la densité, la saison et le nombre de coupes.',
    calendar: [
      ['J0', 'Préparer la planche et semer en lignes.'],
      ['J5-J10', 'Surveiller la levée et maintenir le sol humide.'],
      ['J12-J15', 'Éclaircir et désherber.'],
      ['J20', 'Apporter une petite quantité de compost mûr si nécessaire.'],
      ['J25-J30', 'Surveiller les feuilles et les ravageurs.'],
      ['J30-J50', 'Effectuer les premières coupes de feuilles.'],
      ['Après récolte', 'Arroser et entretenir les plants pour les coupes suivantes.']
    ]
  },

  'CULT-COR-023': {
    name: 'Corossolier',
    scientificName: 'Annona muricata',
    family: 'Annonacées',
    type: 'Arbre fruitier',
    varieties: ['Types locaux sélectionnés', 'Plants issus de semences', 'Plants greffés'],
    climate: 'Climat tropical chaud et humide. Les jeunes plants doivent être protégés des vents desséchants et des périodes de sécheresse.',
    soil: 'Sol profond, fertile, riche en matière organique et bien drainé. Sensible à l’engorgement prolongé.',
    sowing: 'Multiplication par graines fraîches en pépinière sur planches ou en petits pots. Le greffage permet de conserver les caractéristiques d’un arbre sélectionné.',
    spacing: 'Environ 5 à 7 m entre arbres selon la vigueur et le système de conduite.',
    fertility: 'Apporter régulièrement du compost mûr autour de la zone racinaire, sans le coller au tronc. Utiliser un paillage organique.',
    irrigation: 'Arroser régulièrement les jeunes plants. En période sèche, maintenir une humidité suffisante sans inonder les racines.',
    maintenance: 'Former progressivement la charpente, supprimer les branches mortes et pailler. Protéger les jeunes arbres du vent.',
    pests: 'Surveiller les cochenilles, pucerons, foreurs et pourritures des fruits. Retirer les fruits atteints et favoriser l’aération de la couronne.',
    harvest: 'Récolter lorsque le fruit atteint sa taille définitive et que ses épines deviennent moins rigides. Manipuler avec précaution.',
    cycle: 'Première production généralement après 3 à 5 ans selon le mode de multiplication et les conditions.',
    yield: 'Très variable selon l’âge, la variété, la pollinisation et l’entretien.',
    calendar: [
      ['J0', 'Préparer le trou et incorporer du compost mûr à la terre.'],
      ['J1', 'Planter le jeune arbre et arroser.'],
      ['J7', 'Vérifier la reprise et l’humidité du sol.'],
      ['J30', 'Installer un paillage organique autour du plant.'],
      ['Tous les mois', 'Contrôler l’humidité, les ravageurs et l’état du feuillage.'],
      ['Tous les 3 mois', 'Apporter du compost mûr selon la croissance.'],
      ['Après la première année', 'Effectuer une taille légère de formation si nécessaire.']
    ]
  },

  'CULT-COU-024': {
    name: 'Courge',
    scientificName: 'Cucurbita spp.',
    family: 'Cucurbitacées',
    type: 'Culture maraîchère',
    varieties: ['Courge locale', 'Butternut', 'Courge musquée', 'Variétés tropicales adaptées'],
    climate: 'Culture de saison chaude, sensible à l’excès d’humidité et aux fortes attaques de maladies pendant les périodes pluvieuses.',
    soil: 'Sol profond, fertile, riche en matière organique et bien drainé.',
    sowing: 'Semis direct en poquets de 2 à 3 graines. Conserver 1 à 2 plants vigoureux par poquet selon la variété.',
    spacing: '1,5 à 2,5 m entre lignes et 1 à 2 m entre poquets selon le développement des tiges.',
    fertility: 'Préparer des poquets enrichis en compost mûr. Compléter avec du compost en cours de croissance.',
    irrigation: 'Arroser régulièrement pendant l’installation et la formation des fruits. Réduire progressivement les apports à l’approche de la maturité.',
    maintenance: 'Désherber, pailler, guider les tiges et surveiller les fruits en contact direct avec le sol.',
    pests: 'Surveiller les pucerons, aleurodes, chenilles, mouches des fruits et maladies foliaires. Retirer les fruits pourris et utiliser des méthodes biologiques de prévention.',
    harvest: 'Récolter lorsque l’écorce est dure et que le pédoncule commence à sécher, selon la variété.',
    cycle: '80 à 120 jours selon la variété.',
    yield: '8 à 20 t/ha selon la variété et la conduite.',
    calendar: [
      ['J0', 'Préparer les poquets et incorporer du compost mûr.'],
      ['J1', 'Semer 2 à 3 graines par poquet.'],
      ['J7-J10', 'Vérifier la levée et éclaircir.'],
      ['J15-J20', 'Désherber et pailler.'],
      ['J25-J35', 'Surveiller le développement des tiges et les ravageurs.'],
      ['J35-J50', 'Suivre la floraison et favoriser la présence des pollinisateurs.'],
      ['J50-J80', 'Surveiller le grossissement des fruits.'],
      ['J80-J120', 'Récolter les fruits arrivés à maturité.']
    ]
  },

  'CULT-COU-025': {
    name: 'Courgette',
    scientificName: 'Cucurbita pepo',
    family: 'Cucurbitacées',
    type: 'Culture maraîchère',
    varieties: ['Diamant', 'Black Beauty', 'Variétés hybrides vertes ou jaunes'],
    climate: 'Culture de saison chaude modérée. Éviter les fortes chaleurs prolongées et l’humidité excessive.',
    soil: 'Sol meuble, fertile, riche en compost et bien drainé.',
    sowing: 'Semis direct en poquets de 2 graines. Éclaircir après levée pour conserver le plant le plus vigoureux.',
    spacing: '80 à 100 cm entre lignes et 60 à 80 cm entre plants.',
    fertility: 'Incorporer du compost mûr avant semis. Compléter avec du compost en surface pendant la croissance.',
    irrigation: 'Arrosages réguliers au pied. Éviter les alternances de sécheresse et d’excès d’eau.',
    maintenance: 'Pailler, désherber et récolter régulièrement pour stimuler la production de nouveaux fruits.',
    pests: 'Surveiller pucerons, aleurodes, acariens et maladies comme l’oïdium. Favoriser l’aération et retirer les feuilles très atteintes.',
    harvest: 'Récolter les fruits jeunes, généralement lorsqu’ils mesurent 15 à 20 cm selon la variété.',
    cycle: '40 à 60 jours avant les premières récoltes.',
    yield: '10 à 25 t/ha selon la variété, la saison et la régularité des récoltes.',
    calendar: [
      ['J0', 'Préparer le sol et apporter du compost mûr.'],
      ['J1', 'Semer directement en poquets.'],
      ['J7-J10', 'Contrôler la levée et éclaircir.'],
      ['J15', 'Désherber et installer le paillage.'],
      ['J20-J30', 'Surveiller la croissance et les premiers boutons floraux.'],
      ['J30-J40', 'Suivre la floraison et la formation des fruits.'],
      ['J40-J60', 'Commencer les récoltes régulières.'],
      ['Après récolte', 'Continuer les récoltes fréquentes et surveiller les plants.']
    ]
  },

  'CULT-CUM-026': {
    name: 'Cumin',
    scientificName: 'Cuminum cyminum',
    family: 'Apiacées',
    type: 'Plante aromatique et condimentaire',
    varieties: ['Cumin blanc', 'Types locaux ou semences sélectionnées'],
    climate: 'Préfère un climat sec et relativement frais pendant le cycle. La chaleur humide et les pluies excessives sont défavorables.',
    soil: 'Sol léger, sablo-limoneux, bien drainé et peu compact.',
    sowing: 'Semis direct en lignes peu profondes. Éviter le repiquage qui perturbe les racines.',
    spacing: '25 à 30 cm entre lignes et 5 à 10 cm entre plants après éclaircissage.',
    fertility: 'Apporter une quantité modérée de compost mûr avant semis. Éviter les excès de fumure azotée.',
    irrigation: 'Arroser légèrement après semis puis modérément pendant la croissance. Éviter l’excès d’eau, surtout à la floraison.',
    maintenance: 'Désherber soigneusement au début du cycle et maintenir une bonne aération entre les plants.',
    pests: 'Surveiller pucerons et maladies fongiques. Éviter les arrosages sur le feuillage et retirer les plants malades.',
    harvest: 'Récolter lorsque les ombelles brunissent et que les graines sont mûres. Sécher les plantes dans un endroit ventilé.',
    cycle: '100 à 120 jours environ.',
    yield: 'Rendement très variable. Culture à tester localement avant un développement commercial au Sénégal.',
    calendar: [
      ['J0', 'Préparer une planche légère et bien drainée.'],
      ['J1', 'Semer directement en lignes.'],
      ['J10-J15', 'Vérifier la levée et éclaircir.'],
      ['J20-J30', 'Désherber et contrôler la croissance.'],
      ['J40-J60', 'Surveiller la floraison et l’état sanitaire.'],
      ['J70-J90', 'Suivre la formation des graines.'],
      ['J100-J120', 'Récolter les ombelles mûres et sécher.']
    ]
  },

  'CULT-CUR-027': {
    name: 'Curcuma',
    scientificName: 'Curcuma longa',
    family: 'Zingibéracées',
    type: 'Plante à rhizome et épice',
    varieties: ['Curcuma jaune', 'Types locaux sélectionnés'],
    climate: 'Préfère la chaleur, l’humidité et une période de croissance suffisamment longue. Nécessite une bonne disponibilité en eau.',
    soil: 'Sol profond, meuble, riche en matière organique et bien drainé.',
    sowing: 'Plantation de morceaux de rhizomes sains portant au moins un bourgeon. Planter en lignes ou sur planches surélevées.',
    spacing: '30 à 40 cm entre plants et 40 à 50 cm entre lignes.',
    fertility: 'Incorporer du compost mûr avant plantation. Compléter par des apports organiques autour des plants pendant la croissance.',
    irrigation: 'Maintenir le sol humide sans engorgement. Réduire les arrosages lorsque le feuillage jaunit et que les rhizomes mûrissent.',
    maintenance: 'Pailler abondamment, désherber et butter légèrement les plants pour protéger les rhizomes.',
    pests: 'Surveiller les pourritures de rhizomes, les nématodes et les insectes du sol. Utiliser des rhizomes sains et éviter les sols mal drainés.',
    harvest: 'Récolter lorsque les feuilles jaunissent et sèchent, généralement 7 à 9 mois après plantation.',
    cycle: '7 à 9 mois selon les conditions.',
    yield: 'Rendement variable selon la qualité des rhizomes, le sol et l’irrigation.',
    calendar: [
      ['J0', 'Préparer les planches et incorporer du compost mûr.'],
      ['J1', 'Planter les morceaux de rhizomes sains.'],
      ['J15-J30', 'Contrôler la levée et remplacer les manquants.'],
      ['J30-J45', 'Désherber et pailler.'],
      ['J60-J90', 'Apporter du compost mûr et maintenir l’humidité.'],
      ['J120-J180', 'Entretenir, désherber et surveiller les rhizomes.'],
      ['J210-J270', 'Réduire progressivement les arrosages si le feuillage jaunit.'],
      ['J210-J270', 'Récolter les rhizomes mûrs et les nettoyer.']
    ]
  },

  'CULT-EPI-028': {
    name: 'Épinard',
    scientificName: 'Spinacia oleracea',
    family: 'Amaranthacées',
    type: 'Culture maraîchère à feuilles',
    varieties: ['Matador', 'Géant d’hiver', 'Variétés tropicalisées adaptées'],
    climate: 'Préfère les températures fraîches. Au Sénégal, privilégier les périodes les moins chaudes et les variétés adaptées.',
    soil: 'Sol fertile, meuble, riche en matière organique et bien drainé.',
    sowing: 'Semis direct en lignes sur planches. Éviter les semis trop denses.',
    spacing: '20 à 30 cm entre lignes et 8 à 12 cm entre plants après éclaircissage.',
    fertility: 'Incorporer du compost mûr avant semis. Apporter un complément léger si la croissance est lente.',
    irrigation: 'Maintenir le sol frais par des arrosages réguliers et modérés. Éviter le dessèchement et l’engorgement.',
    maintenance: 'Éclaircir, désherber tôt et pailler légèrement. Récolter les feuilles régulièrement.',
    pests: 'Surveiller pucerons, chenilles et maladies foliaires. Favoriser l’aération et retirer les feuilles malades.',
    harvest: 'Récolter les feuilles extérieures progressivement ou couper la plante entière selon le marché.',
    cycle: '30 à 50 jours selon la variété et la saison.',
    yield: '5 à 15 t/ha selon la variété et le nombre de récoltes.',
    calendar: [
      ['J0', 'Préparer la planche et incorporer du compost mûr.'],
      ['J1', 'Semer en lignes.'],
      ['J5-J10', 'Surveiller la levée.'],
      ['J12-J15', 'Éclaircir et désherber.'],
      ['J20', 'Contrôler l’humidité et l’état du feuillage.'],
      ['J25-J35', 'Surveiller les ravageurs et la croissance.'],
      ['J30-J50', 'Commencer les récoltes de feuilles.']
    ]
  },

  'CULT-EST-029': {
    name: 'Estragon',
    scientificName: 'Artemisia dracunculus',
    family: 'Astéracées',
    type: 'Plante aromatique',
    varieties: ['Estragon français', 'Estragon russe'],
    climate: 'Préfère un climat tempéré à chaud modéré. En zone tropicale chaude, privilégier un emplacement légèrement ombragé et bien drainé.',
    soil: 'Sol léger, fertile, riche en matière organique et bien drainé.',
    sowing: 'Multiplication de préférence par division de touffes ou boutures. L’estragon français produit rarement des graines viables.',
    spacing: '40 à 60 cm entre plants.',
    fertility: 'Apporter du compost mûr avant plantation puis en entretien annuel. Éviter les apports excessifs.',
    irrigation: 'Arroser régulièrement pendant l’installation. Une fois établi, éviter les excès d’eau.',
    maintenance: 'Tailler régulièrement les tiges pour favoriser les nouvelles pousses. Protéger des fortes chaleurs et renouveler les touffes si nécessaire.',
    pests: 'Surveiller les pucerons et les maladies liées à l’humidité excessive. Assurer un bon drainage et une bonne circulation de l’air.',
    harvest: 'Couper les jeunes tiges et feuilles au fur et à mesure des besoins, de préférence avant la floraison.',
    cycle: 'Premières coupes possibles après installation, puis production sur plusieurs années.',
    yield: 'Variable selon le mode de multiplication et les conditions climatiques.',
    calendar: [
      ['J0', 'Préparer une planche ou une zone bien drainée.'],
      ['J1', 'Installer les boutures ou divisions de touffes.'],
      ['J7-J15', 'Contrôler la reprise et arroser modérément.'],
      ['J30', 'Pailler légèrement et désherber.'],
      ['J45-J60', 'Effectuer une première taille légère si les plants sont bien établis.'],
      ['Tous les mois', 'Surveiller l’état des feuilles et l’humidité du sol.'],
      ['Chaque année', 'Apporter du compost et diviser les touffes devenues trop denses.']
    ]
  },

  'CULT-FIG-030': {
    name: 'Figuier',
    scientificName: 'Ficus carica',
    family: 'Moracées',
    type: 'Arbre fruitier',
    varieties: ['Brown Turkey', 'Kadota', 'Mission', 'Variétés adaptées aux climats chauds'],
    climate: 'Préfère un climat chaud et ensoleillé avec une période sèche favorable à la maturation des fruits.',
    soil: 'Sol léger à moyen, profond et bien drainé. Supporte une certaine sécheresse une fois installé.',
    sowing: 'Multiplication principalement par boutures ligneuses ou marcottage. Le semis est peu utilisé pour conserver les caractéristiques variétales.',
    spacing: '4 à 6 m entre arbres selon la variété et la conduite.',
    fertility: 'Apporter du compost mûr au pied chaque année. Éviter les excès d’azote qui favorisent les feuilles au détriment des fruits.',
    irrigation: 'Arroser régulièrement les jeunes plants. Les arbres établis tolèrent mieux la sécheresse, mais une irrigation modérée améliore la production.',
    maintenance: 'Tailler légèrement pour aérer la couronne, supprimer les branches mortes et pailler le pied.',
    pests: 'Surveiller les cochenilles, mouches des fruits et pourritures. Ramasser les fruits tombés et éliminer les fruits infestés.',
    harvest: 'Récolter lorsque les fruits deviennent souples, changent de couleur et commencent à s’incliner sur leur pédoncule.',
    cycle: 'Production possible après 2 à 3 ans avec un plant issu de bouture bien développé.',
    yield: 'Variable selon la variété, l’âge de l’arbre et la conduite.',
    calendar: [
      ['J0', 'Préparer le trou et incorporer du compost mûr.'],
      ['J1', 'Planter le figuier et arroser.'],
      ['J7-J15', 'Vérifier la reprise et protéger le jeune plant.'],
      ['J30', 'Installer un paillage organique.'],
      ['Tous les mois', 'Contrôler l’humidité et l’état sanitaire.'],
      ['Tous les 3 mois', 'Apporter du compost selon les besoins.'],
      ['Après la première année', 'Effectuer une taille légère de formation.'],
      ['À maturité', 'Récolter les figues au fur et à mesure.']
    ]
  },

  'CULT-FRA-031': {
    name: 'Fraisier',
    scientificName: 'Fragaria × ananassa',
    family: 'Rosacées',
    type: 'Culture fruitière maraîchère',
    varieties: ['Festival', 'Camarosa', 'Sweet Charlie', 'Variétés adaptées aux climats chauds'],
    climate: 'Préfère les températures modérées. Au Sénégal, privilégier les périodes fraîches et les variétés adaptées aux climats chauds.',
    soil: 'Sol léger, fertile, riche en compost mûr, bien drainé et légèrement acide à neutre.',
    sowing: 'Multiplication de préférence par stolons ou plants certifiés sains. Le semis est possible mais plus lent et moins homogène.',
    spacing: '25 à 30 cm entre plants et 30 à 40 cm entre lignes.',
    fertility: 'Préparer les planches avec du compost mûr. Apporter de petites quantités de compost en cours de culture sans enfouir le collet.',
    irrigation: 'Maintenir une humidité régulière au goutte-à-goutte. Éviter de mouiller les fruits et le feuillage.',
    maintenance: 'Installer un paillage propre, retirer les feuilles mortes et limiter les stolons pour favoriser la production de fruits.',
    pests: 'Surveiller acariens, pucerons, limaces et maladies fongiques. Utiliser des plants sains, aérer la culture et retirer les fruits pourris.',
    harvest: 'Récolter les fruits rouges et fermes, avec leur pédoncule, de préférence aux heures fraîches.',
    cycle: 'Premières récoltes possibles environ 60 à 90 jours après plantation selon les plants et les conditions.',
    yield: 'Très variable selon variété, saison et système de culture.',
    calendar: [
      ['J0', 'Préparer des planches surélevées avec du compost mûr.'],
      ['J1', 'Planter les jeunes fraisiers sans enterrer le collet.'],
      ['J7-J10', 'Contrôler la reprise et l’humidité.'],
      ['J15', 'Installer le paillage autour des plants.'],
      ['J20-J30', 'Supprimer les feuilles mortes et surveiller les ravageurs.'],
      ['J30-J45', 'Suivre la floraison et la formation des fruits.'],
      ['J60-J90', 'Commencer les récoltes selon la variété.'],
      ['Après récolte', 'Entretenir les plants et renouveler les plants faibles si nécessaire.']
    ]
  },

  'CULT-FRA-032': {
    name: 'Framboisier',
    scientificName: 'Rubus idaeus',
    family: 'Rosacées',
    type: 'Arbuste fruitier',
    varieties: ['Heritage', 'Autumn Bliss', 'Polka'],
    climate: 'Préfère les climats frais et tempérés. Très sensible aux fortes chaleurs tropicales ; culture à tester en zone fraîche ou sous ombrage adapté.',
    soil: 'Sol profond, riche en matière organique, frais et bien drainé.',
    sowing: 'Multiplication par drageons, boutures de racines ou plants issus de pépinière. Le semis est peu utilisé.',
    spacing: '40 à 60 cm entre plants et 2 à 2,5 m entre lignes.',
    fertility: 'Apporter du compost mûr avant plantation et en entretien. Pailler avec des matières végétales propres.',
    irrigation: 'Maintenir une humidité régulière sans engorgement. Les besoins en eau sont importants pendant la fructification.',
    maintenance: 'Installer un palissage, supprimer les tiges mortes et contrôler les drageons. Protéger les plants du soleil brûlant.',
    pests: 'Surveiller pucerons, acariens, chenilles et pourritures des fruits. Aérer les rangs et retirer les fruits atteints.',
    harvest: 'Récolter les fruits lorsqu’ils sont entièrement colorés et se détachent facilement.',
    cycle: 'Production généralement à partir de la deuxième année selon la variété.',
    yield: 'Très variable selon la variété et les conditions climatiques.',
    calendar: [
      ['J0', 'Préparer le sol et incorporer du compost mûr.'],
      ['J1', 'Planter les jeunes framboisiers.'],
      ['J7-J15', 'Contrôler la reprise et arroser.'],
      ['J30', 'Installer le paillage et le palissage.'],
      ['Tous les mois', 'Surveiller l’humidité et les ravageurs.'],
      ['Après fructification', 'Supprimer les tiges ayant fructifié selon la variété.'],
      ['Chaque année', 'Apporter du compost et renouveler le paillage.']
    ]
  },

  'CULT-GIN-033': {
    name: 'Gingembre',
    scientificName: 'Zingiber officinale',
    family: 'Zingibéracées',
    type: 'Plante à rhizome et épice',
    varieties: ['Gingembre jaune', 'Gingembre local', 'Gingembre amélioré'],
    climate: 'Aime la chaleur et l’humidité. Se développe bien pendant l’hivernage si le sol reste bien drainé.',
    soil: 'Sol meuble, profond, riche en matière organique et bien drainé.',
    sowing: 'Planter des morceaux de rhizomes sains portant un ou plusieurs bourgeons.',
    spacing: '20 à 30 cm entre plants et 30 à 40 cm entre lignes.',
    fertility: 'Incorporer du compost mûr avant plantation. Apporter du compost supplémentaire pendant la croissance et butter légèrement.',
    irrigation: 'Maintenir le sol humide sans excès. Réduire progressivement l’eau lorsque les feuilles commencent à jaunir.',
    maintenance: 'Pailler abondamment, désherber et butter pour favoriser le développement des rhizomes.',
    pests: 'Surveiller les pourritures des rhizomes, nématodes et insectes du sol. Utiliser des semences saines et éviter les sols inondés.',
    harvest: 'Récolter jeune pour le gingembre frais ou à maturité lorsque le feuillage jaunit et sèche.',
    cycle: '5 à 9 mois selon le stade de récolte et les conditions.',
    yield: 'Rendement variable selon la qualité des rhizomes et la conduite.',
    calendar: [
      ['J0', 'Préparer les planches et incorporer du compost mûr.'],
      ['J1', 'Planter les morceaux de rhizomes.'],
      ['J15-J30', 'Surveiller la levée et remplacer les manquants.'],
      ['J30-J45', 'Désherber et pailler.'],
      ['J60-J90', 'Apporter du compost et butter légèrement.'],
      ['J120-J180', 'Entretenir la culture et surveiller les maladies du sol.'],
      ['J150-J270', 'Récolter selon le stade recherché.']
    ]
  },

  'CULT-GOM-034': {
    name: 'Gombo',
    scientificName: 'Abelmoschus esculentus',
    family: 'Malvacées',
    type: 'Culture maraîchère',
    varieties: ['Clemson Spineless', 'Jambar F1', 'Variétés locales'],
    climate: 'Culture tropicale adaptée aux fortes chaleurs. Sensible à l’engorgement prolongé et aux températures très basses.',
    soil: 'Sol sablo-limoneux à limoneux, profond, fertile et bien drainé.',
    sowing: 'Semis direct en poquets de 2 graines, puis éclaircir pour conserver le plant le plus vigoureux. Faire tremper les graines quelques heures peut faciliter la germination.',
    spacing: 'Environ 40 cm entre plants et 80 cm entre lignes pour une conduite intensive. Adapter selon la variété et la vigueur.',
    fertility: 'Enrichir les poquets avec du compost mûr. Compléter par des apports organiques fractionnés pendant la croissance.',
    irrigation: 'Arroser régulièrement, surtout à la floraison et pendant la production. Éviter les longues périodes de sécheresse.',
    maintenance: 'Désherber tôt, pailler, surveiller les pucerons et récolter fréquemment les jeunes fruits.',
    pests: 'Surveiller pucerons, jassides, aleurodes et chenilles. Utiliser des extraits végétaux adaptés et des méthodes biologiques de prévention.',
    harvest: 'Récolter les jeunes capsules tendres tous les 2 à 3 jours, avant qu’elles ne deviennent fibreuses.',
    cycle: '45 à 60 jours avant les premières récoltes selon la variété.',
    yield: '8 à 15 t/ha comme objectif indicatif en conduite bien maîtrisée.',
    calendar: [
      ['J0', 'Préparer les poquets et incorporer du compost mûr.'],
      ['J1', 'Semer 2 graines par poquet.'],
      ['J5-J10', 'Vérifier la levée et éclaircir.'],
      ['J15', 'Désherber et installer le paillage.'],
      ['J20-J30', 'Surveiller les ravageurs et la croissance.'],
      ['J35-J45', 'Suivre la floraison et la formation des capsules.'],
      ['J45-J60', 'Commencer les récoltes régulières.'],
      ['Tous les 2 à 3 jours', 'Récolter les capsules jeunes et tendres.']
    ]
  },

  'CULT-GOY-035': {
    name: 'Goyavier',
    scientificName: 'Psidium guajava',
    family: 'Myrtacées',
    type: 'Arbre fruitier',
    varieties: ['Goyavier à chair blanche', 'Goyavier à chair rose', 'Variétés améliorées'],
    climate: 'Arbre tropical adapté aux climats chauds. Les jeunes plants nécessitent une irrigation régulière en saison sèche.',
    soil: 'Sol profond, léger à moyen, bien drainé et enrichi en matière organique.',
    sowing: 'Multiplication par graines, boutures ou marcottage. Les plants greffés permettent de reproduire les caractéristiques variétales.',
    spacing: '4 à 6 m entre arbres selon la variété et la conduite.',
    fertility: 'Apporter du compost mûr autour de la zone racinaire plusieurs fois par an. Pailler sans toucher le tronc.',
    irrigation: 'Arroser régulièrement les jeunes plants. Maintenir une humidité suffisante pendant la floraison et le grossissement des fruits.',
    maintenance: 'Tailler légèrement pour former une couronne aérée. Supprimer les branches mortes et les rejets indésirables.',
    pests: 'Surveiller les mouches des fruits, cochenilles et pucerons. Ramasser les fruits tombés et utiliser des pièges adaptés.',
    harvest: 'Récolter lorsque les fruits atteignent leur taille et commencent à changer de couleur selon la variété.',
    cycle: 'Première production possible après 2 à 4 ans selon le plant.',
    yield: 'Variable selon l’âge, la variété et les conditions de culture.',
    calendar: [
      ['J0', 'Préparer le trou et incorporer du compost mûr.'],
      ['J1', 'Planter le jeune goyavier et arroser.'],
      ['J7-J15', 'Vérifier la reprise.'],
      ['J30', 'Installer le paillage organique.'],
      ['Tous les mois', 'Contrôler l’humidité et l’état sanitaire.'],
      ['Tous les 3 mois', 'Apporter du compost selon la croissance.'],
      ['Après la première année', 'Effectuer une taille légère de formation.'],
      ['À maturité', 'Récolter les fruits au fur et à mesure.']
    ]
  },

  'CULT-HAR-036': {
    name: 'Haricot vert',
    scientificName: 'Phaseolus vulgaris',
    family: 'Fabacées',
    type: 'Légumineuse maraîchère',
    varieties: ['Contender', 'Provider', 'Top Crop', 'Variétés naines adaptées'],
    climate: 'Préfère les températures modérées. Éviter les fortes chaleurs pendant la floraison et les périodes de pluies excessives.',
    soil: 'Sol léger, fertile, bien drainé et riche en matière organique.',
    sowing: 'Semis direct en lignes ou en poquets. Ne pas repiquer les plants.',
    spacing: '40 à 50 cm entre lignes et 8 à 12 cm entre plants pour les variétés naines.',
    fertility: 'Apporter du compost mûr avant semis. Éviter les excès d’azote, car le haricot fixe une partie de ses besoins en azote grâce à ses nodosités.',
    irrigation: 'Maintenir une humidité régulière, surtout à la floraison et pendant la formation des gousses.',
    maintenance: 'Désherber tôt, pailler légèrement et éviter de travailler le sol lorsque le feuillage est mouillé.',
    pests: 'Surveiller pucerons, aleurodes, chenilles et maladies foliaires. Favoriser l’aération et utiliser des méthodes biologiques.',
    harvest: 'Récolter les gousses jeunes et tendres avant que les graines ne grossissent trop.',
    cycle: '45 à 65 jours selon la variété.',
    yield: '5 à 12 t/ha selon variété, saison et conduite.',
    calendar: [
      ['J0', 'Préparer la planche et apporter du compost mûr.'],
      ['J1', 'Semer directement en lignes.'],
      ['J5-J10', 'Contrôler la levée.'],
      ['J15', 'Désherber et éclaircir si nécessaire.'],
      ['J20-J30', 'Surveiller la croissance et les ravageurs.'],
      ['J30-J40', 'Suivre la floraison.'],
      ['J45-J65', 'Commencer les récoltes de gousses.'],
      ['Tous les 2 à 3 jours', 'Récolter les gousses jeunes.']
    ]
  },

  'CULT-LAI-037': {
    name: 'Laitue',
    scientificName: 'Lactuca sativa',
    family: 'Astéracées',
    type: 'Culture maraîchère à feuilles',
    varieties: ['Batavia', 'Laitue pommée', 'Laitue romaine', 'Laitue feuille de chêne'],
    climate: 'Préfère les températures fraîches. Au Sénégal, privilégier les périodes moins chaudes et les variétés résistantes à la montée en graines.',
    soil: 'Sol léger, fertile, riche en compost mûr et bien drainé.',
    sowing: 'Semer en pépinière sur planches. Repiquer les jeunes plants lorsqu’ils possèdent 3 à 4 vraies feuilles.',
    spacing: '25 à 30 cm entre plants et 30 à 35 cm entre lignes selon la variété.',
    fertility: 'Incorporer du compost mûr avant plantation. Éviter les apports excessifs d’azote et utiliser des apports organiques bien décomposés.',
    irrigation: 'Arroser régulièrement et légèrement. Éviter le stress hydrique qui accélère la montée en graines.',
    maintenance: 'Repiquer en fin de journée, pailler légèrement, désherber et surveiller la formation de la pomme.',
    pests: 'Surveiller pucerons, chenilles, limaces et pourritures. Maintenir une bonne aération et retirer les feuilles atteintes.',
    harvest: 'Récolter lorsque la pomme est bien formée ou couper les feuilles selon le type de laitue.',
    cycle: '35 à 60 jours après repiquage selon la variété et la saison.',
    yield: '15 à 30 t/ha selon la variété, la densité et la conduite.',
    calendar: [
      ['J0', 'Préparer la planche de pépinière et semer.'],
      ['J7-J12', 'Surveiller la levée.'],
      ['J15-J20', 'Entretenir la pépinière et arroser régulièrement.'],
      ['J20-J30', 'Repiquer les plants ayant 3 à 4 vraies feuilles.'],
      ['J1 après repiquage', 'Arroser pour favoriser la reprise.'],
      ['J7 après repiquage', 'Contrôler la reprise et remplacer les plants manquants.'],
      ['J15 après repiquage', 'Désherber et vérifier la nutrition.'],
      ['J35-J60 après repiquage', 'Récolter selon la variété.']
    ]
  },

  'CULT-LAV-038': {
    name: 'Lavande',
    scientificName: 'Lavandula angustifolia',
    family: 'Lamiacées',
    type: 'Plante aromatique et médicinale',
    varieties: ['Lavande vraie', 'Lavandin', 'Lavande dentée'],
    climate: 'La lavande vraie préfère les climats tempérés et secs. En zone chaude, privilégier les espèces adaptées comme la lavande dentée et tester la culture localement.',
    soil: 'Sol léger, calcaire ou neutre, très bien drainé. Redoute les sols lourds et humides.',
    sowing: 'Multiplication par semis ou boutures. Les boutures permettent de conserver les caractéristiques de la plante mère.',
    spacing: '40 à 60 cm entre plants et 80 à 100 cm entre lignes selon la variété.',
    fertility: 'Apporter peu de compost mûr. Éviter les sols trop riches et les excès d’azote.',
    irrigation: 'Arroser régulièrement pendant l’installation puis modérément. Éviter l’humidité stagnante.',
    maintenance: 'Tailler légèrement après floraison sans couper dans le vieux bois. Désherber et maintenir une bonne aération.',
    pests: 'Surveiller les pourritures racinaires, pucerons et cicadelles. Prévenir surtout les problèmes par un bon drainage.',
    harvest: 'Récolter les tiges florales au début de l’ouverture des fleurs pour le séchage ou la distillation.',
    cycle: 'Première récolte possible la deuxième année selon le mode de multiplication.',
    yield: 'Très variable selon l’espèce, le climat et le débouché.',
    calendar: [
      ['J0', 'Préparer une zone très bien drainée.'],
      ['J1', 'Installer les boutures ou jeunes plants.'],
      ['J7-J15', 'Contrôler la reprise et arroser modérément.'],
      ['J30', 'Désherber et pailler légèrement avec une matière sèche.'],
      ['Tous les mois', 'Surveiller le drainage et l’état des plants.'],
      ['Après floraison', 'Tailler légèrement les tiges florales.'],
      ['Chaque année', 'Apporter une petite quantité de compost si nécessaire.']
    ]
  },

  'CULT-LAU-039': {
    name: 'Laurier',
    scientificName: 'Laurus nobilis',
    family: 'Lauracées',
    type: 'Arbre aromatique',
    varieties: ['Laurier noble', 'Types locaux sélectionnés'],
    climate: 'Préfère les climats méditerranéens doux. En zone tropicale chaude, tester la culture dans un emplacement protégé du soleil brûlant et des vents secs.',
    soil: 'Sol léger à moyen, fertile et bien drainé.',
    sowing: 'Multiplication par boutures semi-ligneuses ou semis de graines fraîches. Les boutures sont généralement préférées.',
    spacing: '2 à 4 m entre plants selon la conduite en arbuste ou en arbre.',
    fertility: 'Apporter du compost mûr une à deux fois par an. Éviter les excès d’engrais.',
    irrigation: 'Arroser régulièrement pendant l’installation puis modérément. Éviter l’engorgement.',
    maintenance: 'Tailler pour maintenir la forme, supprimer les branches mortes et pailler le pied.',
    pests: 'Surveiller cochenilles, psylles et fumagine. Éliminer les parties très infestées et favoriser l’aération.',
    harvest: 'Cueillir les feuilles adultes au fur et à mesure des besoins. Sécher à l’ombre dans un endroit ventilé.',
    cycle: 'Récolte légère possible après installation ; production durable sur plusieurs années.',
    yield: 'Variable selon la taille de l’arbuste et les conditions climatiques.',
    calendar: [
      ['J0', 'Préparer le sol et incorporer du compost mûr.'],
      ['J1', 'Planter le jeune laurier ou la bouture enracinée.'],
      ['J7-J15', 'Vérifier la reprise et arroser.'],
      ['J30', 'Installer un paillage organique.'],
      ['Tous les mois', 'Contrôler l’humidité et les ravageurs.'],
      ['Tous les 3 à 6 mois', 'Apporter du compost si nécessaire.'],
      ['Après installation', 'Commencer les récoltes légères de feuilles.']
    ]
  },

  'CULT-LEN-040': {
    name: 'Lentille',
    scientificName: 'Lens culinaris',
    family: 'Fabacées',
    type: 'Légumineuse à graines',
    varieties: ['Lentille verte', 'Lentille brune', 'Variétés à petits grains'],
    climate: 'Préfère un climat frais et relativement sec pendant la maturation. La culture est à tester au Sénégal pendant la saison fraîche.',
    soil: 'Sol léger à moyen, bien drainé, sans excès d’humidité.',
    sowing: 'Semis direct en lignes peu profondes. Utiliser des semences saines et éviter les sols compactés.',
    spacing: '20 à 30 cm entre lignes et 5 à 8 cm entre plants.',
    fertility: 'Apporter du compost mûr en quantité modérée. Éviter les excès d’azote. La lentille peut fixer l’azote atmosphérique grâce à ses nodosités.',
    irrigation: 'Arroser modérément à l’installation et pendant la floraison si nécessaire. Éviter l’excès d’eau.',
    maintenance: 'Désherber tôt, maintenir une bonne aération et éviter les interventions lorsque les plants sont mouillés.',
    pests: 'Surveiller pucerons, bruches et maladies fongiques. Utiliser des semences saines et conserver les graines sèches après récolte.',
    harvest: 'Récolter lorsque les gousses jaunissent et que les graines sont dures. Sécher avant battage et stockage.',
    cycle: '90 à 120 jours selon la variété et les conditions.',
    yield: 'Rendement variable ; culture à tester localement avant extension.',
    calendar: [
      ['J0', 'Préparer la parcelle et semer en lignes.'],
      ['J7-J12', 'Vérifier la levée.'],
      ['J15-J20', 'Désherber et éclaircir si nécessaire.'],
      ['J30-J45', 'Surveiller la croissance et les ravageurs.'],
      ['J50-J70', 'Suivre la floraison et la formation des gousses.'],
      ['J80-J100', 'Surveiller le jaunissement des gousses.'],
      ['J90-J120', 'Récolter, sécher et battre les graines.']
    ]
  },
  
  'CULT-MAN-041': {
    name: 'Mandarine',
    scientificName: 'Citrus reticulata',
    family: 'Rutacées',
    type: 'Arbre fruitier',
    varieties: ['Clémentine', 'Satsuma', 'Mandarine locale'],
    climate: 'Climat tropical à subtropical. Préfère une période relativement sèche pour favoriser la floraison et la maturation.',
    soil: 'Sol profond, fertile, sablo-limoneux à limoneux et bien drainé.',
    sowing: 'Multiplication principalement par greffage sur porte-greffe adapté. Le semis est possible mais ne garantit pas la fidélité variétale.',
    spacing: '4 à 6 m entre arbres selon le porte-greffe et la vigueur.',
    fertility: 'Apporter du compost mûr autour de la zone racinaire plusieurs fois par an. Compléter avec des apports organiques fractionnés.',
    irrigation: 'Arroser régulièrement, surtout pendant la floraison et le grossissement des fruits. Éviter les excès d’eau.',
    maintenance: 'Pailler, désherber sans blesser les racines superficielles et tailler les branches mortes ou malades.',
    pests: 'Surveiller les cochenilles, pucerons, mineuses des agrumes et mouches des fruits. Favoriser les auxiliaires et éliminer les fruits atteints.',
    harvest: 'Récolter lorsque les fruits ont atteint leur couleur, leur taille et leur goût caractéristiques.',
    cycle: 'Première production généralement après 3 à 5 ans pour un plant greffé.',
    yield: 'Variable selon la variété, l’âge de l’arbre et la conduite.',
    calendar: [
      ['J0', 'Préparer le trou et incorporer du compost mûr.'],
      ['J1', 'Planter le mandarinier greffé et arroser.'],
      ['J7-J15', 'Contrôler la reprise.'],
      ['J30', 'Installer un paillage organique.'],
      ['Tous les mois', 'Surveiller l’humidité et les ravageurs.'],
      ['Tous les 3 mois', 'Apporter du compost selon la croissance.'],
      ['Après la première année', 'Effectuer une taille légère de formation.'],
      ['À maturité', 'Récolter les fruits progressivement.']
    ]
  },

  'CULT-MAN-042': {
    name: 'Manioc',
    scientificName: 'Manihot esculenta',
    family: 'Euphorbiacées',
    type: 'Culture vivrière à racines',
    varieties: ['Variétés locales douces', 'Variétés améliorées à haut rendement'],
    climate: 'Culture tropicale adaptée à la chaleur. Supporte des périodes sèches après installation, mais demande de l’eau pendant la reprise.',
    soil: 'Sol léger, profond, meuble et bien drainé. Éviter les sols très compacts et inondables.',
    sowing: 'Planter des boutures de tiges saines de 15 à 25 cm, comportant plusieurs nœuds. Les placer verticalement ou inclinées.',
    spacing: '1 m × 1 m en conduite courante. Adapter selon la variété et la fertilité du sol.',
    fertility: 'Incorporer du compost mûr avant plantation. Compléter avec des apports organiques selon la croissance et la fertilité du sol.',
    irrigation: 'Arroser à la plantation et pendant la reprise. Ensuite, adapter les apports à la pluviométrie et au développement des plants.',
    maintenance: 'Remplacer les boutures non reprises, désherber durant les premiers mois et butter légèrement si nécessaire.',
    pests: 'Surveiller les cochenilles, acariens, aleurodes et maladies virales. Utiliser des boutures saines et arracher les plants fortement atteints.',
    harvest: 'Récolter les racines selon la variété et le débouché, généralement entre 8 et 15 mois. Ne pas laisser les racines récoltées trop longtemps sans transformation.',
    cycle: '8 à 15 mois selon la variété et les conditions.',
    yield: '10 à 25 t/ha comme fourchette indicative, avec des variations importantes.',
    calendar: [
      ['J0', 'Préparer le sol et apporter du compost mûr.'],
      ['J1', 'Planter les boutures de manioc.'],
      ['J10-J20', 'Vérifier la reprise des boutures.'],
      ['J20-J30', 'Remplacer les plants manquants.'],
      ['J30-J45', 'Effectuer le premier désherbage.'],
      ['J60-J90', 'Désherber et surveiller les ravageurs.'],
      ['J120-J180', 'Entretenir la parcelle et vérifier la croissance.'],
      ['J240-J450', 'Récolter selon la variété et le débouché.']
    ]
  },
  
  'CULT-MAR-043': {
    name: 'Marjolaine',
    scientificName: 'Origanum majorana',
    family: 'Lamiacées',
    type: 'Plante aromatique',
    varieties: ['Marjolaine douce', 'Types aromatiques sélectionnés'],
    climate: 'Préfère la chaleur modérée, le soleil et une atmosphère relativement sèche. Protéger des fortes pluies.',
    soil: 'Sol léger, meuble, fertile et très bien drainé.',
    sowing: 'Semer en pépinière sur planches ou par semis direct superficiel. Les graines sont fines et ne doivent pas être profondément enterrées.',
    spacing: '25 à 30 cm entre plants et 30 à 40 cm entre lignes.',
    fertility: 'Apporter du compost mûr avant plantation. Éviter les excès d’azote qui diminuent la concentration aromatique.',
    irrigation: 'Arroser légèrement et régulièrement pendant l’installation. Réduire les apports une fois les plants établis.',
    maintenance: 'Pincer les extrémités pour favoriser la ramification. Désherber et tailler les tiges avant la floraison pour récolter les feuilles.',
    pests: 'Surveiller pucerons, acariens et maladies liées à l’humidité. Maintenir une bonne aération.',
    harvest: 'Couper les tiges feuillées avant la pleine floraison. Sécher à l’ombre dans un endroit ventilé.',
    cycle: 'Premières coupes possibles environ 60 à 90 jours après installation.',
    yield: 'Variable selon la densité, le nombre de coupes et les conditions.',
    calendar: [
      ['J0', 'Préparer la planche et semer superficiellement.'],
      ['J7-J15', 'Surveiller la levée et maintenir une humidité légère.'],
      ['J20-J30', 'Éclaircir ou repiquer les jeunes plants.'],
      ['J30-J45', 'Désherber et pincer les extrémités.'],
      ['J60-J90', 'Effectuer les premières coupes de tiges.'],
      ['Après chaque coupe', 'Arroser modérément et surveiller la repousse.'],
      ['Tous les 3 mois', 'Apporter un peu de compost si nécessaire.']
    ]
  },

  'CULT-MEL-044': {
    name: 'Mélisse',
    scientificName: 'Melissa officinalis',
    family: 'Lamiacées',
    type: 'Plante aromatique et médicinale',
    varieties: ['Mélisse officinale', 'Types à feuilles citronnées'],
    climate: 'Préfère les températures modérées et une humidité régulière. En zone chaude, installer sous ombrage léger.',
    soil: 'Sol fertile, riche en matière organique, frais et bien drainé.',
    sowing: 'Semer en pépinière sur planches ou multiplier par division de touffes et boutures.',
    spacing: '35 à 45 cm entre plants et 40 à 50 cm entre lignes.',
    fertility: 'Incorporer du compost mûr avant plantation et renouveler les apports après les coupes.',
    irrigation: 'Maintenir une humidité régulière sans engorgement. Éviter le dessèchement prolongé.',
    maintenance: 'Pincer les tiges, supprimer les feuilles abîmées et couper avant la floraison pour favoriser les feuilles aromatiques.',
    pests: 'Surveiller pucerons, aleurodes et maladies foliaires. Aérer les plants et retirer les parties atteintes.',
    harvest: 'Récolter les feuilles et jeunes tiges avant la floraison. Sécher rapidement à l’ombre.',
    cycle: 'Premières récoltes possibles après 60 à 90 jours, puis plusieurs coupes.',
    yield: 'Variable selon le nombre de coupes et les conditions de culture.',
    calendar: [
      ['J0', 'Préparer la pépinière et semer superficiellement.'],
      ['J10-J20', 'Surveiller la levée.'],
      ['J25-J35', 'Repiquer les jeunes plants bien développés.'],
      ['J40-J50', 'Installer un paillage léger et désherber.'],
      ['J60-J90', 'Effectuer les premières récoltes de feuilles.'],
      ['Après chaque coupe', 'Apporter un peu de compost et arroser.'],
      ['Tous les mois', 'Surveiller les ravageurs et l’état du feuillage.']
    ]
  },

  'CULT-MEL-045': {
    name: 'Melon',
    scientificName: 'Cucumis melo',
    family: 'Cucurbitacées',
    type: 'Culture maraîchère fruitière',
    varieties: ['Charentais', 'Galia', 'Ananas', 'Variétés adaptées aux climats chauds'],
    climate: 'Préfère la chaleur, le soleil et une période relativement sèche pendant la maturation.',
    soil: 'Sol léger, profond, fertile et bien drainé.',
    sowing: 'Semis direct en poquets de 2 à 3 graines ou en pépinière sur planches avec repiquage très jeune.',
    spacing: '1,5 à 2 m entre lignes et 60 à 80 cm entre plants selon la variété.',
    fertility: 'Incorporer du compost mûr avant semis. Éviter les excès d’azote pendant la fructification.',
    irrigation: 'Arroser régulièrement pendant la croissance et le grossissement des fruits. Réduire progressivement les apports à l’approche de la maturité.',
    maintenance: 'Pailler, désherber et surveiller les tiges. Favoriser la pollinisation par les insectes.',
    pests: 'Surveiller pucerons, aleurodes, acariens, mouches des fruits et oïdium. Retirer les fruits atteints et maintenir une bonne aération.',
    harvest: 'Récolter selon la variété lorsque le fruit dégage son parfum caractéristique, change de couleur ou se détache facilement.',
    cycle: '70 à 100 jours selon la variété.',
    yield: '10 à 25 t/ha selon la variété et la conduite.',
    calendar: [
      ['J0', 'Préparer les poquets et incorporer du compost mûr.'],
      ['J1', 'Semer 2 à 3 graines par poquet.'],
      ['J7-J10', 'Vérifier la levée et éclaircir.'],
      ['J15-J20', 'Désherber et pailler.'],
      ['J25-J35', 'Surveiller la croissance et les ravageurs.'],
      ['J35-J50', 'Suivre la floraison et la pollinisation.'],
      ['J50-J70', 'Surveiller le grossissement des fruits.'],
      ['J70-J100', 'Récolter les melons mûrs.']
    ]
  },

  'CULT-MEN-046': {
    name: 'Menthe',
    scientificName: 'Mentha spp.',
    family: 'Lamiacées',
    type: 'Plante aromatique et médicinale',
    varieties: ['Menthe verte', 'Menthe poivrée', 'Menthe marocaine'],
    climate: 'Préfère une humidité régulière et un emplacement ensoleillé à mi-ombragé. En zone chaude, protéger du soleil brûlant.',
    soil: 'Sol meuble, fertile, riche en matière organique et frais.',
    sowing: 'Multiplication surtout par stolons, division de touffes ou boutures. Le semis est moins utilisé.',
    spacing: '25 à 30 cm entre plants et 30 à 40 cm entre lignes.',
    fertility: 'Incorporer du compost mûr avant plantation. Renouveler les apports après les coupes.',
    irrigation: 'Arroser régulièrement pour maintenir le sol frais. Éviter l’engorgement et le dessèchement.',
    maintenance: 'Couper régulièrement les tiges, limiter l’envahissement des stolons et renouveler les planches lorsque les touffes vieillissent.',
    pests: 'Surveiller pucerons, acariens et maladies foliaires. Retirer les feuilles atteintes et favoriser la circulation de l’air.',
    harvest: 'Récolter les tiges feuillées avant la floraison. Effectuer plusieurs coupes pendant la période favorable.',
    cycle: 'Premières coupes possibles 30 à 60 jours après installation.',
    yield: 'Variable selon la variété, l’irrigation et le nombre de coupes.',
    calendar: [
      ['J0', 'Préparer une planche fertile et humide.'],
      ['J1', 'Planter les stolons, boutures ou divisions.'],
      ['J7-J15', 'Contrôler la reprise.'],
      ['J20-J30', 'Désherber et installer un paillage.'],
      ['J30-J60', 'Effectuer les premières coupes selon la croissance.'],
      ['Après chaque coupe', 'Arroser et apporter une petite quantité de compost.'],
      ['Tous les mois', 'Surveiller l’envahissement et l’état sanitaire.']
    ]
  },

  'CULT-MIL-047': {
    name: 'Mil',
    scientificName: 'Cenchrus americanus',
    family: 'Poacées',
    type: 'Céréale vivrière',
    varieties: ['Souna 3', 'Souna 4', 'Thialack', 'Variétés locales adaptées'],
    climate: 'Culture tropicale adaptée à la chaleur et à la sécheresse. Très importante pour les zones sahéliennes.',
    soil: 'Sol léger à sablo-limoneux, bien drainé et adapté aux terres pauvres.',
    sowing: 'Semis direct en poquets ou en lignes au début des pluies utiles. Utiliser des semences saines.',
    spacing: '80 à 100 cm entre lignes et 40 à 60 cm entre poquets selon la variété et la fertilité.',
    fertility: 'Apporter du compost mûr ou du fumier bien décomposé avant semis. Compléter avec des apports organiques localisés.',
    irrigation: 'En culture pluviale, semer après une pluie suffisante. En irrigation complémentaire, intervenir surtout pendant la montaison et la formation des grains.',
    maintenance: 'Démarier les poquets, désherber tôt et protéger les épis contre les oiseaux.',
    pests: 'Surveiller les foreurs de tiges, chenilles, oiseaux et maladies des épis. Utiliser des variétés adaptées et des semences saines.',
    harvest: 'Récolter lorsque les épis sont mûrs et les grains durs. Sécher avant battage et stockage.',
    cycle: '75 à 120 jours selon la variété.',
    yield: '0,8 à 2,5 t/ha en conditions courantes, selon variété et pluviométrie.',
    calendar: [
      ['J0', 'Préparer le terrain et apporter du compost mûr.'],
      ['J1', 'Semer en poquets ou en lignes après une pluie utile.'],
      ['J7-J10', 'Vérifier la levée et remplacer les manquants.'],
      ['J15-J20', 'Démarier et désherber.'],
      ['J30-J40', 'Effectuer un second désherbage si nécessaire.'],
      ['J45-J60', 'Surveiller la montaison et les ravageurs.'],
      ['J60-J90', 'Surveiller la formation et le remplissage des grains.'],
      ['J75-J120', 'Récolter les épis mûrs et sécher.']
    ]
  },

  'CULT-MOR-048': {
    name: 'Moringa',
    scientificName: 'Moringa oleifera',
    family: 'Moringacées',
    type: 'Arbre alimentaire et médicinal',
    varieties: ['Moringa oleifera local', 'Lignées sélectionnées pour les feuilles'],
    climate: 'Très adapté aux climats tropicaux chauds et secs. Résiste bien à la sécheresse une fois installé.',
    soil: 'Sol léger, sablo-limoneux et bien drainé. Tolère des sols relativement pauvres.',
    sowing: 'Semis direct en poquets ou en pépinière sur planches. Les graines fraîches germent généralement rapidement.',
    spacing: 'Pour la production de feuilles : 10 à 20 cm entre plants sur lignes rapprochées. Pour les arbres : 2 à 3 m entre plants.',
    fertility: 'Apporter du compost mûr avant semis et après les coupes. Utiliser du paillage organique pour enrichir le sol.',
    irrigation: 'Arroser régulièrement les jeunes plants. Les arbres établis supportent la sécheresse, mais l’irrigation favorise la production de feuilles.',
    maintenance: 'Tailler régulièrement pour favoriser les ramifications et faciliter la récolte des feuilles. Désherber au début du cycle.',
    pests: 'Surveiller chenilles, termites et pucerons. Éliminer les parties infestées et maintenir des plants vigoureux.',
    harvest: 'Récolter les jeunes feuilles et pousses. Pour la production intensive de feuilles, effectuer des coupes régulières.',
    cycle: 'Premières récoltes de feuilles possibles environ 2 à 3 mois après semis.',
    yield: 'Très variable selon la densité, l’irrigation et la fréquence des coupes.',
    calendar: [
      ['J0', 'Préparer la parcelle et incorporer du compost mûr.'],
      ['J1', 'Semer les graines en poquets ou en pépinière.'],
      ['J7-J15', 'Contrôler la levée.'],
      ['J20-J30', 'Éclaircir et désherber.'],
      ['J30-J45', 'Pincer les jeunes plants pour favoriser la ramification.'],
      ['J60-J90', 'Effectuer les premières récoltes de feuilles.'],
      ['Après chaque coupe', 'Apporter du compost et arroser si nécessaire.'],
      ['Tous les mois', 'Surveiller la croissance et les ravageurs.']
    ]
  },

  'CULT-NAV-049': {
    name: 'Navet (radis chinois)',
    scientificName: 'Brassica rapa subsp. rapa',
    family: 'Brassicacées',
    type: 'Culture maraîchère à racine',
    varieties: ['Navet blanc', 'Navet violet', 'Variétés adaptées aux climats chauds'],
    climate: 'Préfère les températures fraîches. Au Sénégal, privilégier la saison fraîche pour obtenir des racines de bonne qualité.',
    soil: 'Sol léger, profond, meuble et sans cailloux. Éviter les sols compactés.',
    sowing: 'Semis direct en lignes. Éclaircir rapidement pour permettre le développement des racines.',
    spacing: '25 à 30 cm entre lignes et 8 à 12 cm entre plants après éclaircissage.',
    fertility: 'Incorporer du compost mûr avant semis. Éviter les fumures fraîches et les excès d’azote.',
    irrigation: 'Maintenir une humidité régulière pour éviter les racines fibreuses ou creuses.',
    maintenance: 'Éclaircir, désherber tôt et pailler légèrement. Éviter les stress hydriques.',
    pests: 'Surveiller altises, chenilles, pucerons et mouches des racines. Utiliser des filets anti-insectes et pratiquer la rotation des cultures.',
    harvest: 'Récolter lorsque les racines atteignent le calibre commercial, avant qu’elles deviennent fibreuses.',
    cycle: '40 à 70 jours selon la variété et la saison.',
    yield: '10 à 25 t/ha selon la variété et la conduite.',
    calendar: [
      ['J0', 'Préparer une planche meuble et incorporer du compost mûr.'],
      ['J1', 'Semer directement en lignes.'],
      ['J5-J10', 'Surveiller la levée.'],
      ['J12-J15', 'Éclaircir et désherber.'],
      ['J20-J30', 'Surveiller le développement des feuilles et des racines.'],
      ['J30-J45', 'Maintenir une humidité régulière.'],
      ['J40-J70', 'Récolter les racines au calibre souhaité.']
    ]
  },

  'CULT-NIE-050': {
    name: 'Niébé',
    scientificName: 'Vigna unguiculata',
    family: 'Fabacées',
    type: 'Légumineuse vivrière',
    varieties: ['Mougne', 'Yacine', 'Mélakh', 'Variétés locales adaptées'],
    climate: 'Culture tropicale adaptée à la chaleur et à la sécheresse. Sensible à l’excès d’eau et à l’humidité prolongée.',
    soil: 'Sol léger à sablo-limoneux, bien drainé et peu compact.',
    sowing: 'Semis direct en poquets de 2 à 3 graines. Semer après une pluie utile ou avec une irrigation de démarrage.',
    spacing: '50 à 60 cm entre lignes et 20 à 30 cm entre poquets selon la variété.',
    fertility: 'Apporter du compost mûr avant semis. Éviter les excès d’azote car le niébé fixe l’azote atmosphérique.',
    irrigation: 'Arroser à l’installation et pendant la floraison si nécessaire. Éviter les excès d’eau.',
    maintenance: 'Désherber tôt, éclaircir si nécessaire et surveiller les fleurs et les jeunes gousses.',
    pests: 'Surveiller pucerons, thrips, punaises et bruches. Utiliser des semences saines, des rotations et des méthodes biologiques de protection.',
    harvest: 'Récolter les gousses vertes pour consommation fraîche ou les gousses sèches lorsque les graines sont mûres.',
    cycle: '60 à 90 jours selon la variété et le type de récolte.',
    yield: '0,8 à 2 t/ha en grains secs selon la variété et les conditions.',
    calendar: [
      ['J0', 'Préparer le terrain et apporter du compost mûr.'],
      ['J1', 'Semer en poquets.'],
      ['J5-J10', 'Vérifier la levée et éclaircir si nécessaire.'],
      ['J15-J20', 'Désherber.'],
      ['J25-J35', 'Surveiller la croissance et les ravageurs.'],
      ['J35-J50', 'Suivre la floraison et la formation des gousses.'],
      ['J50-J70', 'Récolter les gousses vertes si souhaité.'],
      ['J60-J90', 'Récolter les gousses sèches et battre les graines.']
    ]
  },

  'CULT-NON-051': {
    name: 'Noni',
    scientificName: 'Morinda citrifolia',
    family: 'Rubiaceae',
    type: 'Arbre fruitier et plante traditionnelle',
    varieties: ['Morinda citrifolia', 'Types locaux sélectionnés'],
    climate: 'Arbre tropical adapté à la chaleur. Supporte une certaine sécheresse une fois installé.',
    soil: 'Sol léger à moyen, profond et bien drainé. Tolère des sols relativement pauvres.',
    sowing: 'Multiplication par graines fraîches ou boutures. Les graines peuvent avoir une germination lente et irrégulière.',
    spacing: '3 à 5 m entre arbres selon la conduite.',
    fertility: 'Apporter du compost mûr à la plantation puis en entretien. Pailler le pied.',
    irrigation: 'Arroser régulièrement les jeunes plants. Réduire les apports lorsque les arbres sont bien établis.',
    maintenance: 'Désherber autour des jeunes plants, tailler les branches mortes et protéger les arbres des vents forts.',
    pests: 'Surveiller cochenilles, pucerons et maladies des fruits. Retirer les fruits abîmés et maintenir une bonne aération.',
    harvest: 'Récolter les fruits lorsqu’ils deviennent blanchâtres ou jaunâtres et ramollissent, selon l’utilisation prévue.',
    cycle: 'Première production généralement après 2 à 3 ans selon le mode de multiplication.',
    yield: 'Variable selon l’âge de l’arbre et les conditions de culture.',
    calendar: [
      ['J0', 'Préparer le trou et incorporer du compost mûr.'],
      ['J1', 'Planter le jeune noni et arroser.'],
      ['J7-J15', 'Vérifier la reprise.'],
      ['J30', 'Installer un paillage organique.'],
      ['Tous les mois', 'Surveiller l’humidité et les ravageurs.'],
      ['Tous les 3 mois', 'Apporter du compost selon la croissance.'],
      ['Après installation', 'Tailler légèrement si nécessaire.'],
      ['À maturité', 'Récolter les fruits progressivement.']
    ]
  },

  'CULT-OIG-052': {
    name: 'Oignon',
    scientificName: 'Allium cepa',
    family: 'Amaryllidacées',
    type: 'Culture maraîchère à bulbe',
    varieties: ['Safari', 'Ares F1', 'Violet de Galmi', 'Variétés adaptées au Sénégal'],
    climate: 'Préfère des températures modérées pendant la croissance végétative et une période plus sèche pour la maturation des bulbes.',
    soil: 'Sol sablo-limoneux, meuble, fertile et bien drainé.',
    sowing: 'Semis en pépinière sur planches. Repiquer les plants vigoureux lorsqu’ils ont atteint le calibre adapté, généralement après 45 à 60 jours selon la variété.',
    spacing: '10 à 15 cm entre lignes et 8 à 10 cm entre plants selon la variété et le calibre recherché.',
    fertility: 'Incorporer du compost mûr avant plantation. Fractionner les apports organiques et éviter les excès d’azote en phase de grossissement.',
    irrigation: 'Arroser régulièrement après repiquage et pendant la croissance du feuillage. Réduire progressivement puis arrêter les arrosages avant la récolte.',
    maintenance: 'Désherber régulièrement, pailler légèrement si adapté et surveiller le grossissement des bulbes.',
    pests: 'Surveiller thrips, chenilles, pourritures et maladies foliaires. Favoriser l’aération, la rotation et les traitements biologiques adaptés.',
    harvest: 'Récolter lorsque la majorité des feuilles se couchent et que les bulbes sont mûrs. Sécher sous abri ventilé.',
    cycle: '90 à 150 jours après repiquage selon la variété.',
    yield: '15 à 30 t/ha comme objectif indicatif en conduite bien maîtrisée.',
    calendar: [
      ['J0', 'Préparer la planche de pépinière et semer.'],
      ['J7-J12', 'Surveiller la levée.'],
      ['J20-J30', 'Désherber et contrôler la croissance des plants.'],
      ['J45-J60', 'Préparer la parcelle et repiquer les plants vigoureux.'],
      ['J1 après repiquage', 'Arroser pour favoriser la reprise.'],
      ['J10-J15 après repiquage', 'Contrôler la reprise et remplacer les manquants.'],
      ['J30 après repiquage', 'Désherber et apporter du compost si nécessaire.'],
      ['J45-J75 après repiquage', 'Surveiller le grossissement des bulbes et les thrips.'],
      ['J90-J150 après repiquage', 'Réduire les arrosages puis récolter à maturité.']
    ]
  },

  'CULT-OIG-V-053': {
    name: 'Oignon vert',
    scientificName: 'Allium fistulosum',
    family: 'Amaryllidacées',
    type: 'Culture maraîchère à feuilles',
    varieties: ['Oignon bunching', 'Ciboule', 'Types locaux à feuilles'],
    climate: 'Préfère les températures modérées et une humidité régulière. Peut être cultivé pendant une grande partie de l’année avec une irrigation adaptée.',
    soil: 'Sol léger, meuble, fertile et bien drainé.',
    sowing: 'Semis direct en lignes ou en pépinière sur planches, suivi d’un repiquage si nécessaire.',
    spacing: '15 à 20 cm entre lignes et 5 à 8 cm entre plants.',
    fertility: 'Apporter du compost mûr avant semis ou plantation. Compléter avec de petites doses de compost en cours de culture.',
    irrigation: 'Arroser régulièrement pour maintenir le feuillage tendre. Éviter l’engorgement.',
    maintenance: 'Désherber tôt, butter légèrement les plants si souhaité et récolter progressivement.',
    pests: 'Surveiller thrips, pucerons et maladies foliaires. Utiliser la rotation et des méthodes biologiques de prévention.',
    harvest: 'Récolter les plants entiers ou couper les feuilles selon le type de production.',
    cycle: '45 à 70 jours selon la variété et le mode de récolte.',
    yield: 'Variable selon la densité et le nombre de coupes.',
    calendar: [
      ['J0', 'Préparer la planche et semer.'],
      ['J7-J12', 'Surveiller la levée.'],
      ['J15-J20', 'Éclaircir ou repiquer si nécessaire.'],
      ['J25-J30', 'Désherber et apporter du compost si nécessaire.'],
      ['J35-J45', 'Surveiller les thrips et la croissance du feuillage.'],
      ['J45-J70', 'Commencer les récoltes selon le calibre recherché.'],
      ['Après chaque coupe', 'Arroser et entretenir les plants restants.']
    ]
  },

  'CULT-ORA-054': {
    name: 'Oranger',
    scientificName: 'Citrus sinensis',
    family: 'Rutacées',
    type: 'Arbre fruitier',
    varieties: ['Valencia', 'Washington Navel', 'Salustiana', 'Variétés adaptées au Sénégal'],
    climate: 'Climat tropical à subtropical. Nécessite une bonne disponibilité en eau et une période sèche favorable à la maturation.',
    soil: 'Sol profond, fertile, sablo-limoneux à limoneux et bien drainé.',
    sowing: 'Multiplication par greffage sur porte-greffe adapté. Le semis ne garantit pas la fidélité variétale.',
    spacing: '5 à 7 m entre arbres selon la variété et le porte-greffe.',
    fertility: 'Apporter du compost mûr en plusieurs apports autour de la zone racinaire. Éviter les apports concentrés contre le tronc.',
    irrigation: 'Arroser régulièrement, surtout pendant la floraison, la nouaison et le grossissement des fruits.',
    maintenance: 'Pailler, désherber sans blesser les racines et tailler les branches mortes ou malades.',
    pests: 'Surveiller mineuses, cochenilles, pucerons et mouches des fruits. Favoriser les auxiliaires et retirer les fruits atteints.',
    harvest: 'Récolter lorsque les fruits atteignent leur couleur, leur calibre et leur goût caractéristiques.',
    cycle: 'Première production généralement après 3 à 5 ans pour un plant greffé.',
    yield: 'Variable selon la variété, l’âge et la conduite.',
    calendar: [
      ['J0', 'Préparer le trou et incorporer du compost mûr.'],
      ['J1', 'Planter le jeune oranger greffé et arroser.'],
      ['J7-J15', 'Vérifier la reprise.'],
      ['J30', 'Installer un paillage organique.'],
      ['Tous les mois', 'Surveiller l’humidité et les ravageurs.'],
      ['Tous les 3 mois', 'Apporter du compost selon les besoins.'],
      ['Après la première année', 'Effectuer une taille légère de formation.'],
      ['À maturité', 'Récolter les fruits progressivement.']
    ]
  },

  'CULT-ORI-055': {
    name: 'Origan',
    scientificName: 'Origanum vulgare',
    family: 'Lamiacées',
    type: 'Plante aromatique',
    varieties: ['Origan commun', 'Origan grec', 'Origan compact'],
    climate: 'Préfère le soleil et une atmosphère relativement sèche. En climat tropical chaud, privilégier une zone bien aérée.',
    soil: 'Sol léger, meuble et très bien drainé.',
    sowing: 'Semer en pépinière sur planches ou multiplier par boutures et division de touffes.',
    spacing: '30 à 40 cm entre plants et 40 à 50 cm entre lignes.',
    fertility: 'Apporter une quantité modérée de compost mûr avant plantation. Éviter les excès d’azote.',
    irrigation: 'Arroser modérément. Laisser sécher légèrement la surface du sol entre deux arrosages.',
    maintenance: 'Tailler régulièrement les extrémités pour favoriser la ramification. Récolter avant la pleine floraison.',
    pests: 'Surveiller pucerons, acariens et maladies racinaires liées à l’excès d’humidité.',
    harvest: 'Couper les tiges feuillées avant la floraison et sécher à l’ombre dans un endroit ventilé.',
    cycle: 'Premières récoltes possibles après 60 à 90 jours selon le mode de multiplication.',
    yield: 'Variable selon la variété et le nombre de coupes.',
    calendar: [
      ['J0', 'Préparer une planche légère et bien drainée.'],
      ['J1', 'Semer ou installer les boutures.'],
      ['J10-J20', 'Contrôler la levée ou la reprise.'],
      ['J30', 'Éclaircir, désherber et pincer les extrémités.'],
      ['J45-J60', 'Surveiller la ramification.'],
      ['J60-J90', 'Effectuer les premières récoltes.'],
      ['Après chaque coupe', 'Arroser modérément et apporter du compost si nécessaire.']
    ]
  },

  'CULT-PAM-056': {
    name: 'Pamplemousse',
    scientificName: 'Citrus maxima',
    family: 'Rutacées',
    type: 'Arbre fruitier',
    varieties: ['Pamplemousse à chair blanche', 'Pamplemousse à chair rose', 'Pomelo local'],
    climate: 'Climat tropical chaud. Préfère une bonne exposition au soleil et une alimentation hydrique régulière.',
    soil: 'Sol profond, fertile, léger à moyen et bien drainé.',
    sowing: 'Multiplication par greffage pour conserver les caractéristiques variétales. Le semis est possible mais donne des résultats variables.',
    spacing: '6 à 8 m entre arbres selon la vigueur de la variété.',
    fertility: 'Apporter du compost mûr plusieurs fois par an autour de la zone racinaire. Pailler sans toucher le tronc.',
    irrigation: 'Arroser régulièrement, particulièrement pendant la floraison et le grossissement des fruits.',
    maintenance: 'Tailler légèrement pour aérer la couronne, supprimer les branches mortes et maintenir un paillage organique.',
    pests: 'Surveiller cochenilles, pucerons, mineuses et mouches des fruits. Favoriser les auxiliaires et retirer les fruits atteints.',
    harvest: 'Récolter lorsque les fruits atteignent leur calibre et leur maturité caractéristiques.',
    cycle: 'Première production généralement après 3 à 5 ans pour un plant greffé.',
    yield: 'Variable selon la variété, l’âge et les conditions de culture.',
    calendar: [
      ['J0', 'Préparer le trou et incorporer du compost mûr.'],
      ['J1', 'Planter le jeune arbre greffé et arroser.'],
      ['J7-J15', 'Vérifier la reprise.'],
      ['J30', 'Installer un paillage organique.'],
      ['Tous les mois', 'Contrôler l’humidité et les ravageurs.'],
      ['Tous les 3 mois', 'Apporter du compost selon les besoins.'],
      ['Après la première année', 'Former progressivement la couronne.'],
      ['À maturité', 'Récolter les fruits progressivement.']
    ]
  },

  'CULT-PAP-057': {
    name: 'Papaye',
    scientificName: 'Carica papaya',
    family: 'Caricacées',
    type: 'Arbre fruitier herbacé',
    varieties: ['Solo', 'Red Lady', 'Red Royal', 'Horizon F1', 'Vega'],
    climate: 'Culture tropicale adaptée à la chaleur. Sensible au froid, aux vents violents et à l’engorgement.',
    soil: 'Sol léger, profond, riche en matière organique et bien drainé.',
    sowing: 'Semer en pépinière dans des sachets individuels. Repiquer les jeunes plants lorsqu’ils sont vigoureux et bien enracinés.',
    spacing: '2 à 3 m entre plants et 2 à 3 m entre lignes selon la variété.',
    fertility: 'Apporter du compost mûr à la plantation puis régulièrement autour du plant. Éviter le contact direct du compost avec le tronc.',
    irrigation: 'Arroser régulièrement sans excès. Maintenir une humidité suffisante pendant la floraison et la formation des fruits.',
    maintenance: 'Pailler, supprimer les feuilles mortes et surveiller le drainage. Protéger les plants contre les vents forts.',
    pests: 'Surveiller acariens, pucerons, aleurodes, mouches des fruits et viroses. Utiliser des plants sains et éliminer les plants fortement atteints.',
    harvest: 'Récolter lorsque la peau commence à jaunir selon le marché et la distance de transport.',
    cycle: 'Premières récoltes possibles environ 8 à 12 mois après semis selon la variété.',
    yield: 'Variable selon la variété, la densité et les conditions de culture.',
    calendar: [
      ['J0', 'Préparer les sachets et semer les graines.'],
      ['J10-J20', 'Surveiller la levée.'],
      ['J30-J45', 'Sélectionner les plants vigoureux.'],
      ['J45-J60', 'Préparer les trous et enrichir avec du compost mûr.'],
      ['J60-J75', 'Repiquer les plants selon leur développement.'],
      ['J7 après repiquage', 'Contrôler la reprise et l’humidité.'],
      ['Tous les mois', 'Surveiller le feuillage, les ravageurs et la croissance.'],
      ['J240-J360', 'Commencer les récoltes selon la variété.']
    ]
  },

  'CULT-PAS-058': {
    name: 'Passiflore',
    scientificName: 'Passiflora edulis',
    family: 'Passifloracées',
    type: 'Plante fruitière grimpante',
    varieties: ['Passiflore violette', 'Passiflore jaune', 'Maracuja hybride'],
    climate: 'Préfère les climats tropicaux à subtropicaux. Nécessite une bonne disponibilité en eau et une protection contre les vents forts.',
    soil: 'Sol profond, fertile, riche en matière organique et bien drainé.',
    sowing: 'Semer les graines en pépinière ou multiplier par boutures. Installer les plants près d’un support solide.',
    spacing: '2 à 3 m entre plants et 2 à 3 m entre lignes selon le système de palissage.',
    fertility: 'Apporter du compost mûr à la plantation et régulièrement pendant la croissance et la fructification.',
    irrigation: 'Arroser régulièrement, particulièrement pendant la floraison et le grossissement des fruits.',
    maintenance: 'Installer un treillis, guider les tiges et tailler pour maintenir une bonne aération. Favoriser la présence des pollinisateurs.',
    pests: 'Surveiller pucerons, acariens, cochenilles et maladies virales. Éliminer les tiges et fruits atteints.',
    harvest: 'Récolter lorsque les fruits changent de couleur et se détachent facilement ou tombent naturellement selon la variété.',
    cycle: 'Première production possible 8 à 12 mois après plantation selon les conditions.',
    yield: 'Variable selon la variété, le palissage et la pollinisation.',
    calendar: [
      ['J0', 'Préparer la pépinière et semer les graines.'],
      ['J15-J30', 'Surveiller la levée.'],
      ['J45-J60', 'Préparer les trous et installer le support.'],
      ['J60-J75', 'Planter les jeunes plants.'],
      ['J15 après plantation', 'Contrôler la reprise et guider les tiges.'],
      ['J30-J60', 'Attacher les tiges au support et tailler si nécessaire.'],
      ['J90-J180', 'Surveiller la floraison et la pollinisation.'],
      ['J240-J360', 'Commencer les récoltes selon la variété.']
    ]
  },

  'CULT-PAT-059': {
    name: 'Patate douce',
    scientificName: 'Ipomoea batatas',
    family: 'Convolvulacées',
    type: 'Culture vivrière à tubercules',
    varieties: ['Variétés à chair orange', 'Variétés à chair blanche', 'Variétés à chair jaune'],
    climate: 'Culture tropicale adaptée à la chaleur. Supporte une certaine sécheresse après installation.',
    soil: 'Sol léger, meuble, profond et bien drainé. Les sols trop compacts déforment les tubercules.',
    sowing: 'Planter des boutures de tiges saines de 20 à 30 cm sur des billons ou des planches surélevées.',
    spacing: '80 à 100 cm entre billons et 25 à 35 cm entre boutures.',
    fertility: 'Incorporer du compost mûr avant plantation. Éviter les excès d’azote qui favorisent le feuillage au détriment des tubercules.',
    irrigation: 'Arroser à la plantation et pendant la reprise. Maintenir une humidité modérée pendant le développement des tubercules.',
    maintenance: 'Désherber tôt, butter si nécessaire et contrôler le développement excessif des tiges.',
    pests: 'Surveiller charançons, chenilles et pourritures des tubercules. Utiliser des boutures saines et pratiquer la rotation.',
    harvest: 'Récolter lorsque les tubercules ont atteint leur calibre commercial, généralement avant le vieillissement excessif du feuillage.',
    cycle: '90 à 150 jours selon la variété.',
    yield: '10 à 25 t/ha comme fourchette indicative selon la variété et la conduite.',
    calendar: [
      ['J0', 'Préparer les billons et incorporer du compost mûr.'],
      ['J1', 'Planter les boutures de tiges.'],
      ['J7-J15', 'Vérifier la reprise.'],
      ['J20-J30', 'Remplacer les boutures manquantes et désherber.'],
      ['J30-J45', 'Effectuer un entretien des billons.'],
      ['J60-J90', 'Surveiller le développement des tubercules.'],
      ['J90-J150', 'Récolter selon le calibre et la variété.']
    ]
  },
    'CULT-MAN-G-060': {   name: 'Manguier',
    scientificName: 'Mangifera indica',
    family: 'Anacardiacées',
    type: 'Arbre fruitier tropical',
    varieties: ['Kent', 'Keitt', 'Amélie', 'Bouko Diékhal', 'Variétés locales'],
    climate: 'Climat tropical chaud. Une saison sèche favorise la floraison, tandis que l’eau est importante pendant le grossissement des fruits.',
    soil: 'Sol profond, meuble et bien drainé. Éviter les terrains inondables.',
    sowing: 'Multiplier par greffage pour conserver les caractéristiques variétales. Le semis de noyaux est possible mais donne des résultats variables.',
    spacing: '8 à 10 m entre arbres selon la variété et la vigueur.',
    fertility: 'Apporter du compost mûr autour de la zone racinaire, sans le coller au tronc. Pailler le sol.',
    irrigation: 'Arroser régulièrement les jeunes plants. Adapter les apports pendant la floraison et le grossissement des fruits.',
    maintenance: 'Former la charpente, supprimer les branches mortes et maintenir une bonne aération.',
    pests: 'Surveiller mouches des fruits, cochenilles, anthracnose et oïdium. Ramasser les fruits atteints et favoriser les auxiliaires.',
    harvest: 'Récolter lorsque les fruits atteignent leur maturité physiologique, selon la variété.',
    cycle: 'Première production généralement après 3 à 5 ans pour un plant greffé.',
    yield: 'Variable selon la variété, l’âge de l’arbre et la conduite.',
    calendar: [
      ['J0', 'Préparer le trou et incorporer du compost mûr.'],
      ['J1', 'Planter le jeune manguier.'],
      ['J7-J15', 'Contrôler la reprise.'],
      ['J30', 'Installer un paillage organique.'],
      ['Tous les mois', 'Surveiller l’humidité et l’état sanitaire.'],
      ['Avant floraison', 'Éviter les apports excessifs d’azote.'],
      ['Après nouaison', 'Surveiller le grossissement des fruits.'],
      ['À maturité', 'Récolter progressivement les mangues.']
    ]
  },
  
  'CULT-PIM-061': {
    name: 'Piment',
    scientificName: 'Capsicum frutescens',
    family: 'Solanacées',
    type: 'Culture maraîchère fruitière',
    varieties: ['Piment antillais', 'Piment oiseau', 'Piment local', 'Variétés améliorées'],
    climate: 'Culture tropicale adaptée à la chaleur. Éviter les excès d’humidité et les fortes variations d’arrosage.',
    soil: 'Sol léger à moyen, fertile, riche en matière organique et bien drainé.',
    sowing: 'Semer en pépinière sur planches. Repiquer les plants vigoureux lorsqu’ils possèdent 5 à 7 vraies feuilles.',
    spacing: '50 à 60 cm entre lignes et 40 à 50 cm entre plants selon la variété.',
    fertility: 'Incorporer du compost mûr avant plantation. Apporter du compost en complément pendant la croissance et la fructification.',
    irrigation: 'Arroser régulièrement sans engorgement. Éviter les stress hydriques pendant la floraison et la formation des fruits.',
    maintenance: 'Pailler, désherber, tuteurer les variétés vigoureuses et supprimer les feuilles malades.',
    pests: 'Surveiller pucerons, thrips, acariens, aleurodes et chenilles. Favoriser les auxiliaires et utiliser des méthodes biologiques adaptées.',
    harvest: 'Récolter les fruits verts ou mûrs selon le marché et la variété.',
    cycle: '90 à 150 jours selon la variété et les conditions.',
    yield: '8 à 20 t/ha selon la variété et la conduite.',
    calendar: [
      ['J0', 'Préparer la pépinière et semer les graines.'],
      ['J7-J15', 'Surveiller la levée.'],
      ['J20-J30', 'Entretenir la pépinière et sélectionner les plants vigoureux.'],
      ['J35-J50', 'Préparer la parcelle et repiquer les plants.'],
      ['J7 après repiquage', 'Contrôler la reprise.'],
      ['J20 après repiquage', 'Désherber et installer le paillage.'],
      ['J40-J60 après repiquage', 'Surveiller la floraison et les ravageurs.'],
      ['J90-J150 après repiquage', 'Récolter progressivement les fruits.']
    ]
  },

  'CULT-POI-062': {
    name: 'Poireau',
    scientificName: 'Allium ampeloprasum var. porrum',
    family: 'Amaryllidacées',
    type: 'Culture maraîchère à feuilles',
    varieties: ['Géant d’hiver', 'Monstrueux de Carentan', 'Variétés adaptées aux climats chauds'],
    climate: 'Préfère les températures modérées. Au Sénégal, privilégier la saison fraîche et les variétés adaptées.',
    soil: 'Sol profond, meuble, fertile et bien drainé.',
    sowing: 'Semer en pépinière sur planches. Repiquer les jeunes plants lorsqu’ils ont atteint un bon développement.',
    spacing: '30 à 40 cm entre lignes et 10 à 15 cm entre plants.',
    fertility: 'Incorporer du compost mûr avant plantation. Compléter avec des apports organiques bien décomposés.',
    irrigation: 'Maintenir une humidité régulière pendant toute la croissance. Éviter l’engorgement.',
    maintenance: 'Désherber régulièrement et butter progressivement les plants pour favoriser le blanchiment du fût.',
    pests: 'Surveiller thrips, mineuses, teigne du poireau et maladies foliaires. Utiliser des filets et pratiquer la rotation.',
    harvest: 'Récolter lorsque le fût atteint le calibre commercial souhaité.',
    cycle: '100 à 150 jours selon la variété.',
    yield: '15 à 30 t/ha selon la variété et la conduite.',
    calendar: [
      ['J0', 'Préparer la pépinière et semer.'],
      ['J10-J15', 'Contrôler la levée.'],
      ['J25-J40', 'Entretenir la pépinière.'],
      ['J40-J60', 'Préparer la parcelle et repiquer.'],
      ['J10 après repiquage', 'Contrôler la reprise.'],
      ['J25-J35 après repiquage', 'Désherber et commencer le buttage léger.'],
      ['J50-J80 après repiquage', 'Poursuivre le buttage et surveiller les ravageurs.'],
      ['J100-J150 après repiquage', 'Récolter les poireaux au calibre souhaité.']
    ]
  },

  'CULT-POI-063': {
    name: 'Pois',
    scientificName: 'Pisum sativum',
    family: 'Fabacées',
    type: 'Légumineuse maraîchère',
    varieties: ['Pois mangetout', 'Pois à écosser', 'Pois nain', 'Pois grimpant'],
    climate: 'Préfère les températures fraîches. Au Sénégal, privilégier la saison fraîche pour limiter les effets des fortes chaleurs.',
    soil: 'Sol léger à moyen, fertile, meuble et bien drainé.',
    sowing: 'Semis direct en lignes ou en poquets. Éviter le repiquage.',
    spacing: '30 à 40 cm entre lignes et 5 à 10 cm entre plants selon la variété.',
    fertility: 'Apporter du compost mûr avant semis. Éviter les excès d’azote, car le pois fixe une partie de ses besoins grâce aux nodosités.',
    irrigation: 'Arroser modérément et régulièrement. Maintenir une humidité suffisante pendant la floraison et la formation des gousses.',
    maintenance: 'Désherber tôt, installer des supports pour les variétés grimpantes et surveiller la floraison.',
    pests: 'Surveiller pucerons, thrips, chenilles et maladies fongiques. Favoriser les auxiliaires et pratiquer la rotation.',
    harvest: 'Récolter les gousses jeunes pour les pois mangetout ou à maturité selon le type de production.',
    cycle: '60 à 90 jours selon la variété.',
    yield: 'Variable selon la variété et le type de récolte.',
    calendar: [
      ['J0', 'Préparer le terrain et incorporer du compost mûr.'],
      ['J1', 'Semer directement en lignes.'],
      ['J7-J12', 'Contrôler la levée.'],
      ['J15-J20', 'Désherber et installer les supports si nécessaire.'],
      ['J25-J40', 'Surveiller la croissance et les ravageurs.'],
      ['J40-J55', 'Suivre la floraison.'],
      ['J55-J90', 'Récolter les gousses selon leur maturité.']
    ]
  },

  'CULT-POI-064': {
    name: 'Poivron',
    scientificName: 'Capsicum annuum',
    family: 'Solanacées',
    type: 'Culture maraîchère fruitière',
    varieties: ['California Wonder', 'Yolo Wonder', 'Indra F1', 'Variétés adaptées aux climats chauds'],
    climate: 'Préfère les températures modérées à chaudes. Les fortes chaleurs peuvent perturber la floraison et la nouaison.',
    soil: 'Sol fertile, profond, meuble et bien drainé, riche en matière organique.',
    sowing: 'Semer en pépinière sur planches. Repiquer les plants vigoureux possédant environ 5 à 7 vraies feuilles.',
    spacing: '60 à 70 cm entre lignes et 40 à 50 cm entre plants.',
    fertility: 'Incorporer du compost mûr avant plantation. Fractionner les apports organiques pendant la croissance et la fructification.',
    irrigation: 'Maintenir une humidité régulière au goutte-à-goutte. Éviter les alternances de sécheresse et d’excès d’eau.',
    maintenance: 'Pailler, tuteurer si nécessaire, désherber et supprimer les feuilles malades.',
    pests: 'Surveiller pucerons, thrips, acariens, aleurodes et chenilles. Utiliser des méthodes biologiques et favoriser les auxiliaires.',
    harvest: 'Récolter les fruits verts ou colorés selon la variété et le marché.',
    cycle: '90 à 150 jours selon la variété et les conditions.',
    yield: '10 à 25 t/ha selon la variété et la conduite.',
    calendar: [
      ['J0', 'Préparer la pépinière et semer.'],
      ['J7-J15', 'Surveiller la levée.'],
      ['J20-J30', 'Entretenir les plants en pépinière.'],
      ['J40-J55', 'Repiquer les plants vigoureux.'],
      ['J7 après repiquage', 'Contrôler la reprise.'],
      ['J20 après repiquage', 'Désherber et pailler.'],
      ['J40-J60 après repiquage', 'Surveiller la floraison et la nouaison.'],
      ['J90-J150 après repiquage', 'Récolter progressivement les fruits.']
    ]
  },

  'CULT-POM-065': {
    name: 'Pomme de terre',
    scientificName: 'Solanum tuberosum',
    family: 'Solanacées',
    type: 'Culture maraîchère à tubercules',
    varieties: ['Spunta', 'Désirée', 'Atlas', 'Variétés adaptées aux conditions locales'],
    climate: 'Préfère les températures fraîches. Au Sénégal, privilégier la saison fraîche pour limiter les stress thermiques.',
    soil: 'Sol léger, profond, meuble, fertile et bien drainé.',
    sowing: 'Planter des tubercules-semences sains et pré-germés. Éviter les tubercules malades ou endommagés.',
    spacing: '60 à 75 cm entre lignes et 25 à 35 cm entre plants.',
    fertility: 'Incorporer du compost mûr avant plantation. Éviter les fumures fraîches et les excès d’azote.',
    irrigation: 'Maintenir une humidité régulière, particulièrement pendant la tubérisation. Éviter l’engorgement.',
    maintenance: 'Butter progressivement les plants, désherber et maintenir les tubercules couverts de terre.',
    pests: 'Surveiller doryphores, pucerons, teignes et maladies comme le mildiou. Utiliser des plants sains, la rotation et des mesures préventives biologiques.',
    harvest: 'Récolter lorsque le feuillage jaunit et sèche et que la peau des tubercules est suffisamment ferme.',
    cycle: '80 à 120 jours selon la variété.',
    yield: '15 à 30 t/ha comme objectif indicatif selon la variété et les conditions.',
    calendar: [
      ['J0', 'Préparer la parcelle et incorporer du compost mûr.'],
      ['J1', 'Planter les tubercules-semences.'],
      ['J15-J25', 'Surveiller la levée.'],
      ['J25-J35', 'Effectuer le premier buttage.'],
      ['J40-J50', 'Effectuer un second buttage si nécessaire.'],
      ['J50-J80', 'Surveiller la tubérisation et les maladies.'],
      ['J80-J120', 'Récolter lorsque les fanes sont desséchées.']
    ]
  },

  'CULT-POM-CAN-066': {
    name: 'Pomme-cannelle',
    scientificName: 'Annona squamosa',
    family: 'Annonacées',
    type: 'Arbre fruitier',
    varieties: ['Pomme-cannelle locale', 'Types sélectionnés à gros fruits'],
    climate: 'Arbre tropical adapté aux climats chauds. Supporte une certaine sécheresse une fois installé.',
    soil: 'Sol léger à moyen, profond et bien drainé. Éviter les terrains inondables.',
    sowing: 'Multiplication par graines fraîches ou greffage pour conserver les caractéristiques d’un arbre sélectionné.',
    spacing: '4 à 5 m entre arbres selon la vigueur.',
    fertility: 'Apporter du compost mûr autour de la zone racinaire et pailler sans toucher le tronc.',
    irrigation: 'Arroser régulièrement les jeunes plants. Maintenir une humidité suffisante pendant la floraison et la formation des fruits.',
    maintenance: 'Former la charpente, supprimer les branches mortes et protéger les jeunes arbres des vents forts.',
    pests: 'Surveiller cochenilles, foreurs et pourritures des fruits. Retirer les fruits atteints et maintenir une bonne aération.',
    harvest: 'Récolter lorsque les segments du fruit s’écartent légèrement et que le fruit devient moins ferme.',
    cycle: 'Première production généralement après 3 à 4 ans selon le mode de multiplication.',
    yield: 'Variable selon la variété, l’âge de l’arbre et la pollinisation.',
    calendar: [
      ['J0', 'Préparer le trou et incorporer du compost mûr.'],
      ['J1', 'Planter le jeune arbre et arroser.'],
      ['J7-J15', 'Contrôler la reprise.'],
      ['J30', 'Installer un paillage organique.'],
      ['Tous les mois', 'Surveiller l’humidité et l’état sanitaire.'],
      ['Tous les 3 mois', 'Apporter du compost selon la croissance.'],
      ['Après la première année', 'Effectuer une taille légère de formation.'],
      ['À maturité', 'Récolter les fruits progressivement.']
    ]
  },

  'CULT-PAS-067': {
    name: 'Pastèque',
    scientificName: 'Citrullus lanatus',
    family: 'Cucurbitacées',
    type: 'Culture maraîchère fruitière',
    varieties: ['Crimson Sweet', 'Sugar Baby', 'Charleston Gray', 'Variétés hybrides adaptées'],
    climate: 'Culture tropicale appréciant la chaleur et le soleil. Préfère une période relativement sèche pendant la maturation.',
    soil: 'Sol léger, profond, sablo-limoneux et bien drainé.',
    sowing: 'Semis direct en poquets de 2 à 3 graines. Éclaircir après levée pour conserver les plants vigoureux.',
    spacing: '2 à 2,5 m entre lignes et 80 cm à 1 m entre poquets selon la variété.',
    fertility: 'Incorporer du compost mûr dans les poquets avant semis. Éviter les excès d’azote pendant la formation des fruits.',
    irrigation: 'Arroser régulièrement pendant la croissance et le grossissement des fruits. Réduire les apports à l’approche de la maturité.',
    maintenance: 'Pailler, désherber et surveiller les fruits en contact avec le sol. Favoriser la pollinisation.',
    pests: 'Surveiller pucerons, aleurodes, acariens, mouches des fruits et oïdium. Retirer les fruits malades et utiliser des méthodes biologiques adaptées.',
    harvest: 'Récolter lorsque la vrille proche du pédoncule sèche, que la zone de contact avec le sol jaunit et que le fruit présente les signes de maturité propres à la variété.',
    cycle: '70 à 100 jours selon la variété.',
    yield: '15 à 30 t/ha selon la variété, la saison et la conduite.',
    calendar: [
      ['J0', 'Préparer les poquets et incorporer du compost mûr.'],
      ['J1', 'Semer 2 à 3 graines par poquet.'],
      ['J7-J10', 'Contrôler la levée et éclaircir.'],
      ['J15-J20', 'Désherber et pailler.'],
      ['J25-J35', 'Surveiller la croissance des tiges.'],
      ['J35-J50', 'Suivre la floraison et la pollinisation.'],
      ['J50-J70', 'Surveiller le grossissement des fruits.'],
      ['J70-J100', 'Récolter les fruits mûrs.']
    ]
  },

  'CULT-PER-068': {
    name: 'Persil',
    scientificName: 'Petroselinum crispum',
    family: 'Apiacées',
    type: 'Plante aromatique',
    varieties: ['Persil frisé', 'Persil plat', 'Persil géant d’Italie'],
    climate: 'Préfère les températures modérées et une humidité régulière. En zone chaude, privilégier la saison fraîche ou un emplacement légèrement ombragé.',
    soil: 'Sol meuble, fertile, riche en compost mûr et bien drainé.',
    sowing: 'Semer directement en lignes sur planches ou en pépinière. La germination est souvent lente.',
    spacing: '20 à 25 cm entre lignes et 10 à 15 cm entre plants après éclaircissage.',
    fertility: 'Incorporer du compost mûr avant semis. Compléter légèrement après les premières coupes.',
    irrigation: 'Maintenir le sol frais par des arrosages réguliers et modérés.',
    maintenance: 'Désherber tôt, éclaircir et couper régulièrement les feuilles extérieures.',
    pests: 'Surveiller pucerons, chenilles et maladies foliaires. Favoriser l’aération et retirer les feuilles malades.',
    harvest: 'Couper les feuilles extérieures lorsque les plants sont bien développés. Conserver le cœur pour permettre la repousse.',
    cycle: '60 à 90 jours pour les premières récoltes selon la saison.',
    yield: 'Variable selon la densité et le nombre de coupes.',
    calendar: [
      ['J0', 'Préparer la planche et semer en lignes.'],
      ['J15-J25', 'Surveiller la levée.'],
      ['J30-J40', 'Éclaircir et désherber.'],
      ['J45-J60', 'Contrôler le développement du feuillage.'],
      ['J60-J90', 'Commencer les récoltes de feuilles.'],
      ['Après chaque coupe', 'Arroser et apporter un peu de compost si nécessaire.'],
      ['Tous les mois', 'Surveiller les ravageurs et l’état sanitaire.']
    ]
  },

  'CULT-RAD-069': {
    name: 'Radis',
    scientificName: 'Raphanus sativus',
    family: 'Brassicacées',
    type: 'Culture maraîchère à racine',
    varieties: ['Radis rond rouge', 'Radis demi-long', 'Radis noir', 'Radis blanc'],
    climate: 'Préfère les températures fraîches. Les fortes chaleurs peuvent rendre les racines piquantes, fibreuses ou creuses.',
    soil: 'Sol léger, meuble, profond et bien drainé.',
    sowing: 'Semis direct en lignes peu profondes. Éviter le repiquage.',
    spacing: '20 à 25 cm entre lignes et 3 à 5 cm entre plants après éclaircissage.',
    fertility: 'Apporter du compost mûr avant semis. Éviter les fumures fraîches et les excès d’azote.',
    irrigation: 'Maintenir une humidité régulière pour obtenir des racines tendres et bien formées.',
    maintenance: 'Éclaircir rapidement, désherber et pailler légèrement.',
    pests: 'Surveiller altises, pucerons, chenilles et mouches des racines. Utiliser des filets anti-insectes et pratiquer la rotation.',
    harvest: 'Récolter dès que les racines atteignent le calibre commercial, sans attendre qu’elles deviennent fibreuses.',
    cycle: '25 à 60 jours selon la variété.',
    yield: '10 à 20 t/ha selon la variété et les conditions.',
    calendar: [
      ['J0', 'Préparer une planche meuble et incorporer du compost mûr.'],
      ['J1', 'Semer directement en lignes.'],
      ['J4-J8', 'Surveiller la levée.'],
      ['J10-J15', 'Éclaircir et désherber.'],
      ['J15-J25', 'Maintenir une humidité régulière.'],
      ['J25-J60', 'Récolter selon la variété et le calibre souhaité.']
    ]
  },

  'CULT-RAI-070': {
    name: 'Raisin (vigne)',
    scientificName: 'Vitis vinifera',
    family: 'Vitacées',
    type: 'Plante fruitière grimpante',
    varieties: ['Italia', 'Muscat', 'Cardinal', 'Variétés adaptées aux climats chauds'],
    climate: 'Préfère une bonne exposition au soleil et une période sèche pendant la maturation. En climat tropical humide, la pression des maladies peut être élevée.',
    soil: 'Sol profond, léger à moyen et bien drainé. Éviter les sols constamment humides.',
    sowing: 'Multiplication par boutures ligneuses ou plants greffés adaptés au sol et au climat.',
    spacing: '2 à 3 m entre pieds et 2,5 à 3 m entre rangs selon le système de conduite.',
    fertility: 'Apporter du compost mûr à la plantation puis en entretien. Éviter les excès d’azote.',
    irrigation: 'Arroser régulièrement pendant l’installation. Adapter les apports à la croissance et éviter l’excès d’eau à la maturation.',
    maintenance: 'Installer un palissage solide, tailler selon le système de conduite, aérer la végétation et éliminer les grappes abîmées.',
    pests: 'Surveiller mildiou, oïdium, pourriture grise et insectes des grappes. Favoriser l’aération et retirer les parties atteintes.',
    harvest: 'Récolter lorsque les baies ont atteint leur maturité, leur couleur et leur teneur en sucre caractéristiques.',
    cycle: 'Première production possible après 2 à 3 ans selon le plant et la conduite.',
    yield: 'Très variable selon la variété, le palissage, le climat et la pression des maladies.',
    calendar: [
      ['J0', 'Préparer le terrain et installer le palissage.'],
      ['J1', 'Planter les boutures enracinées ou plants greffés.'],
      ['J7-J15', 'Contrôler la reprise.'],
      ['J30', 'Attacher les jeunes pousses au support.'],
      ['Tous les mois', 'Surveiller l’humidité, les maladies et les ravageurs.'],
      ['Avant floraison', 'Effectuer une taille en vert légère si nécessaire.'],
      ['Après nouaison', 'Surveiller le développement des grappes et aérer la végétation.'],
      ['À maturité', 'Récolter les grappes progressivement.']
    ]
  },
  
  'CULT-ROM-071': {
    name: 'Romarin',
    scientificName: 'Salvia rosmarinus',
    family: 'Lamiacées',
    type: 'Plante aromatique vivace',
    varieties: ['Romarin officinal', 'Romarin rampant', 'Romarin à port dressé'],
    climate: 'Apprécie le soleil, la chaleur et les conditions relativement sèches. Sensible à l’excès d’humidité.',
    soil: 'Sol léger, caillouteux ou sablo-limoneux, bien drainé.',
    sowing: 'Multiplier de préférence par boutures de tiges semi-ligneuses. Le semis est possible mais plus lent.',
    spacing: '60 à 80 cm entre plants et 80 à 100 cm entre lignes.',
    fertility: 'Apporter une petite quantité de compost mûr à la plantation. Éviter les apports excessifs.',
    irrigation: 'Arroser après plantation puis espacer les apports une fois les plants installés.',
    maintenance: 'Tailler légèrement après récolte, désherber et éviter l’humidité stagnante.',
    pests: 'Surveiller les cochenilles, pucerons et maladies racinaires liées à l’excès d’eau.',
    harvest: 'Couper les jeunes rameaux progressivement lorsque la plante est bien installée.',
    cycle: 'Plante vivace ; premières récoltes légères après installation.',
    yield: 'Variable selon la densité, l’âge des plants et les coupes.',
    calendar: [
      ['J0', 'Préparer une planche ou des pots avec un substrat drainant.'],
      ['J1', 'Installer les boutures.'],
      ['J15-J30', 'Contrôler l’enracinement.'],
      ['J30-J45', 'Repiquer les boutures enracinées.'],
      ['J60', 'Effectuer un désherbage et contrôler la reprise.'],
      ['J90', 'Effectuer une première coupe légère si les plants sont vigoureux.'],
      ['Après chaque coupe', 'Tailler légèrement et apporter du compost si nécessaire.']
    ]
  },

  'CULT-ROQ-072': {
    name: 'Roquette',
    scientificName: 'Eruca vesicaria',
    family: 'Brassicacées',
    type: 'Culture maraîchère à feuilles',
    varieties: ['Roquette cultivée', 'Roquette sauvage'],
    climate: 'Préfère les températures modérées. Les fortes chaleurs accélèrent la montée en graines.',
    soil: 'Sol léger à moyen, fertile, meuble et bien drainé.',
    sowing: 'Semis direct en lignes ou à la volée sur planches bien préparées.',
    spacing: '20 à 25 cm entre lignes et 5 à 10 cm entre plants après éclaircissage.',
    fertility: 'Incorporer du compost mûr avant semis. Éviter les excès d’azote.',
    irrigation: 'Arroser régulièrement pour maintenir des feuilles tendres.',
    maintenance: 'Éclaircir, désherber et effectuer des coupes régulières avant la montée en graines.',
    pests: 'Surveiller altises, pucerons et chenilles. Utiliser des filets anti-insectes et favoriser les auxiliaires.',
    harvest: 'Couper les feuilles jeunes à partir de 25 à 40 jours selon les conditions.',
    cycle: '25 à 50 jours selon la variété et la saison.',
    yield: 'Variable selon la densité et le nombre de coupes.',
    calendar: [
      ['J0', 'Préparer la planche et incorporer du compost mûr.'],
      ['J1', 'Semer directement en lignes.'],
      ['J4-J8', 'Surveiller la levée.'],
      ['J10-J15', 'Éclaircir et désherber.'],
      ['J20-J30', 'Maintenir une humidité régulière.'],
      ['J25-J40', 'Effectuer les premières coupes de feuilles.'],
      ['Après chaque coupe', 'Arroser et surveiller la repousse.']
    ]
  },

  'CULT-SAR-073': {
    name: 'Sarriette',
    scientificName: 'Satureja hortensis',
    family: 'Lamiacées',
    type: 'Plante aromatique annuelle',
    varieties: ['Sarriette annuelle', 'Sarriette vivace'],
    climate: 'Apprécie le soleil et les températures modérées à chaudes. Éviter les excès d’humidité.',
    soil: 'Sol léger, meuble et bien drainé.',
    sowing: 'Semer directement en lignes peu profondes ou en pépinière sur planches.',
    spacing: '25 à 30 cm entre lignes et 15 à 20 cm entre plants.',
    fertility: 'Apporter du compost mûr avant semis. Éviter les fumures trop riches.',
    irrigation: 'Arroser légèrement après semis puis modérément pendant la croissance.',
    maintenance: 'Désherber, éclaircir et pincer les jeunes tiges pour favoriser la ramification.',
    pests: 'Surveiller pucerons et maladies liées à l’humidité excessive. Favoriser l’aération.',
    harvest: 'Couper les tiges feuillées avant ou au début de la floraison.',
    cycle: '60 à 90 jours pour la sarriette annuelle.',
    yield: 'Variable selon la densité et le nombre de coupes.',
    calendar: [
      ['J0', 'Préparer la planche et semer.'],
      ['J7-J15', 'Surveiller la levée.'],
      ['J20-J30', 'Éclaircir et désherber.'],
      ['J35-J45', 'Pincer les tiges si nécessaire.'],
      ['J50-J70', 'Surveiller la croissance et la floraison.'],
      ['J60-J90', 'Récolter les tiges feuillées.']
    ]
  },

  'CULT-SAU-074': {
    name: 'Sauge',
    scientificName: 'Salvia officinalis',
    family: 'Lamiacées',
    type: 'Plante aromatique vivace',
    varieties: ['Sauge officinale', 'Sauge à feuilles larges', 'Sauge pourpre'],
    climate: 'Préfère le soleil et les conditions relativement sèches. Sensible à l’humidité excessive.',
    soil: 'Sol léger, calcaire ou sablo-limoneux, bien drainé.',
    sowing: 'Multiplier par semis ou boutures. Le bouturage permet une installation plus rapide et homogène.',
    spacing: '50 à 60 cm entre plants et 60 à 70 cm entre lignes.',
    fertility: 'Apporter du compost mûr en quantité modérée. Éviter les excès d’azote.',
    irrigation: 'Arroser régulièrement pendant l’installation puis espacer les apports.',
    maintenance: 'Tailler légèrement après récolte et supprimer les branches mortes.',
    pests: 'Surveiller pucerons, cochenilles et maladies racinaires en cas d’excès d’eau.',
    harvest: 'Récolter les feuilles et jeunes tiges lorsque la plante est bien développée.',
    cycle: 'Vivace ; premières récoltes légères après installation.',
    yield: 'Variable selon l’âge des plants et les conditions de culture.',
    calendar: [
      ['J0', 'Préparer la pépinière ou les boutures.'],
      ['J1', 'Semer ou installer les boutures.'],
      ['J15-J30', 'Contrôler la levée ou l’enracinement.'],
      ['J30-J45', 'Repiquer les plants bien enracinés.'],
      ['J60', 'Désherber et contrôler la reprise.'],
      ['J90', 'Effectuer une première coupe légère si les plants sont vigoureux.'],
      ['Après chaque récolte', 'Tailler légèrement et apporter du compost si nécessaire.']
    ]
  },

  'CULT-SES-075': {
    name: 'Sésame',
    scientificName: 'Sesamum indicum',
    family: 'Pédaliacées',
    type: 'Culture oléagineuse',
    varieties: ['Sésame blanc', 'Sésame noir', 'Variétés locales adaptées'],
    climate: 'Culture tropicale appréciant la chaleur et une saison de croissance sans excès d’humidité.',
    soil: 'Sol léger, sablo-limoneux, profond et bien drainé.',
    sowing: 'Semis direct en lignes peu profondes, de préférence après les fortes pluies.',
    spacing: '50 à 60 cm entre lignes et 10 à 15 cm entre plants après éclaircissage.',
    fertility: 'Apporter du compost mûr avant semis. Éviter les excès d’azote.',
    irrigation: 'Arroser à l’installation si nécessaire. Éviter l’excès d’eau, particulièrement à la maturation.',
    maintenance: 'Éclaircir, désherber tôt et surveiller la formation des capsules.',
    pests: 'Surveiller chenilles, pucerons et maladies foliaires. Pratiquer la rotation et éliminer les plantes atteintes.',
    harvest: 'Récolter lorsque les capsules commencent à jaunir avant leur ouverture complète. Sécher les tiges sur une bâche propre.',
    cycle: '90 à 120 jours selon la variété.',
    yield: '500 à 1 200 kg/ha selon la variété et les conditions.',
    calendar: [
      ['J0', 'Préparer le terrain et incorporer du compost mûr.'],
      ['J1', 'Semer directement en lignes.'],
      ['J5-J10', 'Surveiller la levée.'],
      ['J15-J20', 'Éclaircir et désherber.'],
      ['J30-J45', 'Surveiller la croissance végétative.'],
      ['J45-J65', 'Suivre la floraison et la formation des capsules.'],
      ['J75-J100', 'Surveiller le jaunissement des capsules.'],
      ['J90-J120', 'Récolter et sécher les tiges avant battage.']
    ]
  },

  'CULT-SOJ-076': {
    name: 'Soja',
    scientificName: 'Glycine max',
    family: 'Fabacées',
    type: 'Légumineuse oléagineuse',
    varieties: ['Variétés précoces', 'Variétés à cycle moyen', 'Variétés adaptées au Sénégal'],
    climate: 'Culture tropicale appréciant la chaleur et une bonne disponibilité en eau pendant la floraison et le remplissage des graines.',
    soil: 'Sol meuble, fertile, bien drainé et de préférence légèrement acide à neutre.',
    sowing: 'Semis direct en lignes. Utiliser des semences saines et, si disponible, un inoculant biologique adapté au soja.',
    spacing: '40 à 50 cm entre lignes et 5 à 10 cm entre plants.',
    fertility: 'Apporter du compost mûr avant semis. Éviter les excès d’azote et favoriser la nodulation par les bactéries symbiotiques adaptées.',
    irrigation: 'Maintenir une humidité régulière pendant la floraison et le remplissage des gousses.',
    maintenance: 'Désherber tôt, éclaircir si nécessaire et éviter les blessures racinaires.',
    pests: 'Surveiller chenilles, foreurs de gousses, pucerons et maladies foliaires. Favoriser les auxiliaires et pratiquer la rotation.',
    harvest: 'Récolter lorsque la majorité des gousses sont brunes et que les graines sont mûres.',
    cycle: '90 à 120 jours selon la variété.',
    yield: '1 à 2,5 t/ha selon la variété et les conditions.',
    calendar: [
      ['J0', 'Préparer la parcelle et incorporer du compost mûr.'],
      ['J1', 'Semer directement en lignes.'],
      ['J5-J10', 'Surveiller la levée.'],
      ['J15-J20', 'Désherber et contrôler la nodulation.'],
      ['J30-J45', 'Surveiller la croissance et les ravageurs.'],
      ['J45-J65', 'Suivre la floraison et la formation des gousses.'],
      ['J65-J95', 'Surveiller le remplissage des graines.'],
      ['J90-J120', 'Récolter lorsque les gousses sont mûres.']
    ]
  },

  'CULT-SOR-077': {
    name: 'Sorgho',
    scientificName: 'Sorghum bicolor',
    family: 'Poacées',
    type: 'Céréale',
    varieties: ['Sorgho rouge', 'Sorgho blanc', 'Variétés locales', 'Variétés précoces améliorées'],
    climate: 'Céréale tropicale résistante à la chaleur et relativement tolérante à la sécheresse.',
    soil: 'Sol sablo-limoneux à argileux, bien drainé et moyennement fertile.',
    sowing: 'Semis direct en poquets ou en lignes au début de la saison des pluies.',
    spacing: '60 à 80 cm entre lignes et 20 à 30 cm entre poquets après éclaircissage.',
    fertility: 'Incorporer du compost mûr avant semis. Fractionner les apports organiques selon la croissance.',
    irrigation: 'La pluie peut suffire selon la saison. Apporter de l’eau si nécessaire pendant la floraison et le remplissage des grains.',
    maintenance: 'Éclaircir, désherber tôt et surveiller les oiseaux à l’approche de la maturité.',
    pests: 'Surveiller foreurs de tiges, chenilles, pucerons et oiseaux. Favoriser les auxiliaires et pratiquer la rotation.',
    harvest: 'Récolter les panicules lorsque les grains sont durs et mûrs. Sécher correctement avant stockage.',
    cycle: '90 à 120 jours selon la variété.',
    yield: '1 à 3 t/ha selon la variété, la fertilité et la pluviométrie.',
    calendar: [
      ['J0', 'Préparer le terrain et incorporer du compost mûr.'],
      ['J1', 'Semer en poquets ou en lignes.'],
      ['J5-J10', 'Surveiller la levée.'],
      ['J15-J20', 'Éclaircir et désherber.'],
      ['J30-J45', 'Surveiller la croissance végétative.'],
      ['J50-J70', 'Suivre la montaison et la floraison.'],
      ['J70-J100', 'Surveiller le remplissage des grains.'],
      ['J90-J120', 'Récolter et sécher les panicules.']
    ]
  },

  'CULT-THY-078': {
    name: 'Thym',
    scientificName: 'Thymus vulgaris',
    family: 'Lamiacées',
    type: 'Plante aromatique vivace',
    varieties: ['Thym commun', 'Thym citron', 'Thym à port compact'],
    climate: 'Apprécie le soleil, la chaleur et une atmosphère relativement sèche.',
    soil: 'Sol léger, caillouteux ou sablo-limoneux, très bien drainé.',
    sowing: 'Multiplier par semis en pépinière ou par boutures de tiges.',
    spacing: '25 à 30 cm entre plants et 40 à 50 cm entre lignes.',
    fertility: 'Apporter une petite quantité de compost mûr à la plantation. Éviter les apports excessifs.',
    irrigation: 'Arroser après plantation puis modérément une fois les plants installés.',
    maintenance: 'Tailler légèrement après récolte et éviter les excès d’eau.',
    pests: 'Surveiller pucerons, acariens et maladies racinaires liées à l’humidité excessive.',
    harvest: 'Couper les tiges feuillées avant la pleine floraison pour obtenir un bon arôme.',
    cycle: 'Vivace ; premières coupes après installation.',
    yield: 'Variable selon la densité et le nombre de coupes.',
    calendar: [
      ['J0', 'Préparer une pépinière avec un substrat léger et drainant.'],
      ['J1', 'Semer ou installer les boutures.'],
      ['J15-J30', 'Contrôler la levée ou l’enracinement.'],
      ['J30-J45', 'Repiquer les plants vigoureux.'],
      ['J60', 'Désherber et contrôler la reprise.'],
      ['J90', 'Effectuer une première coupe légère si les plants sont bien développés.'],
      ['Après chaque coupe', 'Tailler légèrement et maintenir un arrosage modéré.']
    ]
  },

  'CULT-TOM-079': {
    name: 'Tomate',
    scientificName: 'Solanum lycopersicum',
    family: 'Solanacées',
    type: 'Culture maraîchère fruitière',
    varieties: ['Mongal', 'Cobra', 'Roma', 'Variétés locales et hybrides adaptées'],
    climate: 'Préfère les températures modérées à chaudes. Les fortes chaleurs et l’humidité excessive peuvent perturber la floraison et favoriser les maladies.',
    soil: 'Sol profond, fertile, meuble et bien drainé.',
    sowing: 'Semer en pépinière sur planches. Repiquer les plants vigoureux lorsqu’ils possèdent 4 à 6 vraies feuilles.',
    spacing: '80 cm entre lignes et 40 à 50 cm entre plants selon la variété et le mode de conduite.',
    fertility: 'Incorporer du compost mûr avant plantation. Compléter par des apports organiques fractionnés et équilibrés.',
    irrigation: 'Maintenir une humidité régulière au goutte-à-goutte. Éviter de mouiller le feuillage et les alternances de sécheresse et d’excès d’eau.',
    maintenance: 'Pailler, tuteurer, attacher les tiges et supprimer les feuilles en contact avec le sol. Pratiquer une taille adaptée à la variété.',
    pests: 'Surveiller Tuta absoluta, aleurodes, pucerons, acariens et maladies comme le mildiou. Utiliser filets, pièges, surveillance régulière et solutions biologiques adaptées.',
    harvest: 'Récolter les fruits au stade de maturité demandé par le marché.',
    cycle: '90 à 140 jours selon la variété et la conduite.',
    yield: '20 à 50 t/ha selon la variété, la saison et la conduite.',
    calendar: [
      ['J0', 'Préparer la pépinière et semer.'],
      ['J5-J10', 'Surveiller la levée.'],
      ['J20-J30', 'Entretenir les plants en pépinière.'],
      ['J30-J40', 'Préparer la parcelle et repiquer.'],
      ['J7 après repiquage', 'Contrôler la reprise.'],
      ['J15-J25 après repiquage', 'Installer le paillage et les tuteurs.'],
      ['J30-J45 après repiquage', 'Surveiller la floraison et les ravageurs.'],
      ['J60-J90 après repiquage', 'Commencer les récoltes selon la variété.'],
      ['J90-J140 après semis', 'Poursuivre les récoltes et le suivi sanitaire.']
    ]
  },

  'CULT-VER-080': {
    name: 'Verveine',
    scientificName: 'Aloysia citrodora',
    family: 'Verbénacées',
    type: 'Plante aromatique vivace',
    varieties: ['Verveine citronnelle', 'Verveine odorante'],
    climate: 'Apprécie le soleil et la chaleur. Demande une bonne disponibilité en eau pendant l’installation.',
    soil: 'Sol léger à moyen, fertile et bien drainé.',
    sowing: 'Multiplier principalement par boutures de tiges ou marcottage. Le semis est moins courant.',
    spacing: '80 cm à 1 m entre plants et 1 m entre lignes.',
    fertility: 'Apporter du compost mûr à la plantation puis en entretien.',
    irrigation: 'Arroser régulièrement pendant l’installation puis adapter les apports à la saison.',
    maintenance: 'Tailler pour favoriser la ramification et récolter régulièrement les feuilles.',
    pests: 'Surveiller pucerons, cochenilles et acariens. Favoriser l’aération et retirer les parties atteintes.',
    harvest: 'Récolter les feuilles et jeunes rameaux avant ou au début de la floraison.',
    cycle: 'Vivace ; premières récoltes après installation.',
    yield: 'Variable selon l’âge des plants et le nombre de coupes.',
    calendar: [
      ['J0', 'Préparer les boutures et le substrat.'],
      ['J1', 'Installer les boutures.'],
      ['J20-J30', 'Contrôler l’enracinement.'],
      ['J30-J45', 'Repiquer les boutures enracinées.'],
      ['J60', 'Contrôler la reprise et désherber.'],
      ['J90', 'Effectuer une première taille légère si les plants sont vigoureux.'],
      ['Après chaque récolte', 'Tailler légèrement et apporter du compost si nécessaire.']
    ]
  },
  
  'CULT-VAN-081': {
    name: 'Vanillier',
    scientificName: 'Vanilla planifolia',
    family: 'Orchidacées',
    type: 'Plante grimpante tropicale',
    varieties: ['Vanilla planifolia', 'Vanilla tahitensis'],
    climate: 'Climat tropical chaud et humide, avec une ombre légère et une bonne circulation de l’air.',
    soil: 'Sol riche en matière organique, léger, humifère et bien drainé.',
    sowing: 'Multiplication principalement par boutures de tiges saines. Installer un support vivant ou artificiel.',
    spacing: 'Environ 1,5 à 2 m entre plants selon le système de conduite.',
    fertility: 'Apporter régulièrement du compost mûr et du paillage organique. Éviter les engrais concentrés.',
    irrigation: 'Maintenir une humidité régulière sans engorgement. Adapter les arrosages à la saison.',
    maintenance: 'Guider les tiges sur les supports, tailler légèrement et effectuer la pollinisation manuelle lorsque les pollinisateurs naturels sont absents.',
    pests: 'Surveiller pourritures des tiges et racines, cochenilles et insectes piqueurs. Retirer les parties malades et améliorer l’aération.',
    harvest: 'Récolter les gousses encore vertes lorsqu’elles atteignent leur maturité physiologique, puis procéder à leur préparation après récolte.',
    cycle: 'Première floraison généralement après 3 à 4 ans selon les conditions.',
    yield: 'Très variable selon le climat, la pollinisation et la conduite.',
    calendar: [
      ['J0', 'Préparer les supports et le sol enrichi en compost.'],
      ['J1', 'Installer les boutures.'],
      ['J15-J30', 'Contrôler la reprise.'],
      ['J30-J60', 'Guider les tiges sur les supports.'],
      ['Tous les mois', 'Contrôler l’humidité et l’état sanitaire.'],
      ['À la floraison', 'Effectuer la pollinisation manuelle le matin si nécessaire.'],
      ['Après nouaison', 'Suivre le développement des gousses.'],
      ['À maturité', 'Récolter les gousses et les préparer après récolte.']
    ]
  },

  'CULT-ZIN-082': {
    name: 'Ziziphus (jujubier)',
    scientificName: 'Ziziphus mauritiana',
    family: 'Rhamnacées',
    type: 'Arbre fruitier tropical',
    varieties: ['Jujubier local', 'Variétés améliorées de jujubier indien'],
    climate: 'Arbre adapté aux zones chaudes et sèches. Très bonne tolérance à la sécheresse une fois installé.',
    soil: 'Sol léger à moyen, même pauvre, mais bien drainé.',
    sowing: 'Multiplication par graines, greffage ou plants issus de pépinière. Le greffage permet de conserver les caractéristiques variétales.',
    spacing: '6 à 8 m entre arbres selon la variété et le système de plantation.',
    fertility: 'Apporter du compost mûr dans le trou de plantation puis en entretien annuel.',
    irrigation: 'Arroser régulièrement les jeunes plants. Espacer les apports après installation.',
    maintenance: 'Former la charpente, tailler les branches mortes et protéger les jeunes plants des animaux.',
    pests: 'Surveiller les mouches des fruits, cochenilles et chenilles. Ramasser les fruits tombés et éliminer les parties infestées.',
    harvest: 'Récolter les fruits lorsqu’ils prennent leur coloration caractéristique et atteignent leur maturité.',
    cycle: 'Première production après 2 à 4 ans selon le mode de multiplication.',
    yield: 'Variable selon la variété, l’âge de l’arbre et les conditions de culture.',
    calendar: [
      ['J0', 'Préparer le trou de plantation et incorporer du compost mûr.'],
      ['J1', 'Planter le jeune jujubier.'],
      ['J7-J15', 'Contrôler la reprise.'],
      ['J30', 'Installer un paillage organique.'],
      ['Tous les mois', 'Surveiller l’humidité et les ravageurs.'],
      ['Chaque année', 'Apporter du compost et effectuer une taille légère.'],
      ['À maturité', 'Récolter les fruits progressivement.']
    ]
  }
  
};

function pageContent() {
  if (page === 'dashboard') {

    const balance =
      total(db.sales, 'amount') -
      total(db.expenses, 'amount');
    
    const today = todayISO();
    // STATISTIQUES COMMERCIALES

const salesData = db.sales || [];
const clientsData = db.clients || [];

const currentDate = new Date();
const currentYear = currentDate.getFullYear();
const currentMonth = currentDate.getMonth();
const salesPeriod = window.salesPeriod || 'month';

const periodLabels = {
  month: 'Mensuel',
  quarter: 'Trimestriel',
  year: 'Annuel'
};
const periodSales = salesData.filter(sale => {
  if (!sale.date) return false;

  const date = new Date(sale.date + 'T00:00:00');

  if (salesPeriod === 'month') {
    return date.getFullYear() === currentYear &&
      date.getMonth() === currentMonth;
  }

  if (salesPeriod === 'quarter') {
    return date.getFullYear() === currentYear &&
      Math.floor(date.getMonth() / 3) ===
      Math.floor(currentMonth / 3);
  }

  return date.getFullYear() === currentYear;
});

const monthRevenue = periodSales.reduce(
  (sum, sale) => sum + (Number(sale.amount) || 0),
  0
);

const monthCount = periodSales.length;

const averageBasket = monthCount
  ? monthRevenue / monthCount
  : 0; 
    // CHIFFRE D'AFFAIRES DES 12 DERNIERS MOIS

const monthlyRevenueChart = [];

for (let i = 11; i >= 0; i--) {
  const monthDate = new Date(
    currentYear,
    currentMonth - i,
    1
  );

  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();

  const revenue = salesData
    .filter(sale => {
      if (!sale.date) return false;

      const date = new Date(sale.date + 'T00:00:00');

      return date.getFullYear() === year &&
        date.getMonth() === month;
    })
    .reduce(
      (sum, sale) => sum + (Number(sale.amount) || 0),
      0
    );

  monthlyRevenueChart.push({
    label: monthDate.toLocaleDateString('fr-FR', {
      month: 'short',
      year: '2-digit'
    }),
    revenue
  });
}
    // COMPARAISON AVEC LA PERIODE PRECEDENTE

let previousStart;
let previousEnd;

if (salesPeriod === 'month') {
  previousStart = new Date(currentYear, currentMonth - 1, 1);
  previousEnd = new Date(currentYear, currentMonth, 1);
} else if (salesPeriod === 'quarter') {
  const currentQuarterStart = Math.floor(currentMonth / 3) * 3;
  previousStart = new Date(currentYear, currentQuarterStart - 3, 1);
  previousEnd = new Date(currentYear, currentQuarterStart, 1);
} else {
  previousStart = new Date(currentYear - 1, 0, 1);
  previousEnd = new Date(currentYear, 0, 1);
}

const previousSales = salesData.filter(sale => {
  if (!sale.date) return false;

  const date = new Date(sale.date + 'T00:00:00');

  return date >= previousStart && date < previousEnd;
});

const previousRevenue = previousSales.reduce(
  (sum, sale) => sum + (Number(sale.amount) || 0),
  0
);

const revenueDifference = previousRevenue
  ? ((monthRevenue - previousRevenue) / previousRevenue) * 100
  : null;
const newClientsThisMonth = clientsData.filter(client => {
  if (!client.createdAt) return false;

  const date = new Date(client.createdAt + 'T00:00:00');

  if (salesPeriod === 'month') {
    return date.getFullYear() === currentYear &&
      date.getMonth() === currentMonth;
  }

  if (salesPeriod === 'quarter') {
    return date.getFullYear() === currentYear &&
      Math.floor(date.getMonth() / 3) ===
      Math.floor(currentMonth / 3);
  }

  return date.getFullYear() === currentYear;
}).length;

const manualTasks = (db.tasks || []);
const calendarTasks = (db.cropCalendars || []);

const allTasks = [
  ...manualTasks,
  ...calendarTasks
];

const todayTasks = allTasks.filter(task =>
  task.date === today
);

const overdueTasks = allTasks.filter(task =>
  task.date &&
  task.date < today &&
  (task.status || 'À faire') !== 'Terminé'
);

  const clientFollowUps = (db.clientActivities || [])
  .filter(activity =>
    activity.followUp &&
    activity.status !== 'Effectuée'
  )
  .map(activity => {
    const client = (db.clients || []).find(
      c => String(c.id) === String(activity.clientId)
    );

    return {
      ...activity,
      clientName: client?.name || 'Client inconnu'
    };
  })
  .sort((a, b) =>
    a.followUp.localeCompare(b.followUp)
  );

const overdueFollowUps = clientFollowUps.filter(
  activity => activity.followUp < today
);

const todayFollowUps = clientFollowUps.filter(
  activity => activity.followUp === today
);

const upcomingFollowUps = clientFollowUps.filter(
  activity => activity.followUp > today
);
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
      <div class="panel" style="margin-bottom:20px">
  <div class="panel-head">
    <div>
      <h3>📊 Performances commerciales</h3>
      <p>Résultats : ${periodLabels[salesPeriod]}</p>
    </div>
    <button class="text-btn" data-page="sales">
      Voir les ventes →
    </button>
  </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0">
    <button class="text-btn"
      data-sales-period="month"
      style="${salesPeriod === 'month' ? 'font-weight:bold;color:#216b3a' : ''}">
      Mensuel
    </button>

    <button class="text-btn"
      data-sales-period="quarter"
      style="${salesPeriod === 'quarter' ? 'font-weight:bold;color:#216b3a' : ''}">
      Trimestriel
    </button>

    <button class="text-btn"
      data-sales-period="year"
      style="${salesPeriod === 'year' ? 'font-weight:bold;color:#216b3a' : ''}">
      Annuel
    </button>
  </div>
  <div style="
  margin-top:12px;
  padding:12px;
  border-radius:8px;
  background:#f1f6f2;
">
  <strong>Évolution du chiffre d'affaires</strong>

  <div style="margin-top:6px;font-weight:600;color:${
    revenueDifference === null
      ? '#666'
      : revenueDifference >= 0
        ? '#216b3a'
        : '#c0392b'
  }">
    ${
      revenueDifference === null
        ? 'Pas de comparaison disponible'
        : `${revenueDifference >= 0 ? '▲ +' : '▼ '}${revenueDifference.toFixed(1)} % par rapport à la période précédente`
    }
  </div>

  <small class="muted">
    Période précédente : ${money(previousRevenue)}
  </small>
</div>

  ${stat('Chiffre d’affaires', money(monthRevenue), periodLabels[salesPeriod], '💰')}
${stat('Ventes', monthCount, periodLabels[salesPeriod], '🧾')}
${stat('Panier moyen', money(averageBasket), 'Par vente', '📈')}
${stat('Nouveaux clients', newClientsThisMonth, periodLabels[salesPeriod], '👥')}
 <div style="margin-top:20px">
  <h4>📈 Évolution sur 12 mois</h4>

  <div style="
    display:flex;
    align-items:flex-end;
    gap:6px;
    height:160px;
    padding:12px 4px 0;
    border-bottom:1px solid #ddd;
  ">
    ${monthlyRevenueChart.map(item => {
      const maxRevenue = Math.max(
        ...monthlyRevenueChart.map(x => x.revenue),
        1
      );

      const height = Math.max(
        (item.revenue / maxRevenue) * 125,
        3
      );

      return `
        <div style="
          flex:1;
          min-width:0;
          display:flex;
          flex-direction:column;
          align-items:center;
          justify-content:flex-end;
          height:100%;
        ">
          <small style="
            font-size:9px;
            color:#666;
            margin-bottom:4px;
          ">${item.revenue > 0 ? Math.round(item.revenue / 1000) + 'k' : ''}</small>

          <div style="
            width:100%;
            height:${height}px;
            background:#39845a;
            border-radius:4px 4px 0 0;
          "></div>

          <small style="
            font-size:9px;
            color:#666;
            margin-top:5px;
            white-space:nowrap;
          ">${item.label}</small>
        </div>
      `;
    }).join('')}
  </div>

  <small class="muted">
    Chiffre d'affaires mensuel en FCFA (en milliers sur le graphique).
  </small>
</div>
  </div>
</div>
      <div class="panel" style="margin-bottom:20px">
  <div class="panel-head">
    <div>
      <h3>📞 Relances commerciales</h3>
      <p>Suivi des clients à recontacter</p>
    </div>
    <button class="text-btn" data-page="clients">
      Voir les clients →
    </button>
  </div>

  ${overdueFollowUps.length ? `
    <h4 style="color:#c0392b">⚠️ En retard (${overdueFollowUps.length})</h4>
    ${overdueFollowUps.map(a => `
      <div class="task-line">
        <span class="task-bullet"></span>
        <div>
          <b>${esc(a.clientName)}</b>
          <small>Relance prévue le ${esc(a.followUp)} · ${esc(a.type)}</small>
        </div>
      </div>
    `).join('')}
  ` : ''}

  ${todayFollowUps.length ? `
    <h4>📅 À relancer aujourd'hui (${todayFollowUps.length})</h4>
    ${todayFollowUps.map(a => `
      <div class="task-line">
        <span class="task-bullet"></span>
        <div>
          <b>${esc(a.clientName)}</b>
          <small>${esc(a.type)} · ${esc(a.notes || 'Sans compte rendu')}</small>
        </div>
      </div>
    `).join('')}
  ` : ''}

  ${upcomingFollowUps.length ? `
    <h4>Prochaines relances (${upcomingFollowUps.length})</h4>
    ${upcomingFollowUps.slice(0, 5).map(a => `
      <div class="task-line">
        <span class="task-bullet"></span>
        <div>
          <b>${esc(a.clientName)}</b>
          <small>Le ${esc(a.followUp)} · ${esc(a.type)}</small>
        </div>
      </div>
    `).join('')}
  ` : ''}

  ${clientFollowUps.length === 0 ? `
    <div class="empty-mini">
      Aucune relance commerciale programmée.
    </div>
  ` : ''}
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
      <h3>Travaux du jour</h3>
      <p>${todayTasks.length} travail(aux) prévu(s) aujourd'hui</p>
    </div>
    <button class="text-btn" data-page="tasks">
      Voir tout →
    </button>
  </div>

  ${overdueTasks.length ? `
    <p class="muted">
      ⚠️ ${overdueTasks.length} travail(aux) en retard
    </p>
  ` : ''}

  ${todayTasks.length ? todayTasks.map(t => `
    <div class="task-line">
      <span class="task-bullet"></span>
      <div>
        <b>${esc(t.title || 'Travail agricole')}</b>
        <small>
          ${esc(t.cropName || t.responsible || 'Exploitation')}
          · ${esc(t.status || 'À faire')}
        </small>
      </div>
    </div>
  `).join('') : `
    <div class="empty-mini">
      Aucun travail prévu aujourd'hui.
    </div>
  `}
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

  
if (page === 'plots') {
  const plots = db.plots || [];

  return `
    <div class="list-head">
      <div>
        <p class="muted">GESTION FONCIÈRE</p>
        <h2 style="color:#153d30;margin:5px 0">Mes parcelles</h2>
        <span class="count">${plots.length} parcelle(s) enregistrée(s)</span>
      </div>
      <button class="primary" data-add="plots">
        ＋ Ajouter une parcelle
      </button>
    </div>

    <div class="plot-grid">
      ${plots.length ? plots.map(plot => `
        <article class="plot-card">
          <div class="plot-card-head">
            <span class="plot-icon">🌱</span>
            <button class="delete"
              data-delete="plots"
              data-id="${plot.id}"
              title="Supprimer">×</button>
          </div>

          <h3>${esc(plot.name || 'Parcelle sans nom')}</h3>

          <div class="plot-area">
            ${esc(plot.area ?? '—')}
            <small>${esc(plot.unit || '')}</small>
          </div>

          <div class="plot-soil">
            <span>Type de sol</span>
            <strong>${esc(plot.soil || 'Non renseigné')}</strong>
          </div>
        </article>
      `).join('') : `
        <div class="empty">
          <div>🌱</div>
          <b>Aucune parcelle enregistrée</b>
          <p>Commencez par ajouter votre première parcelle.</p>
          <button class="primary" data-add="plots">
            ＋ Ajouter une parcelle
          </button>
        </div>
      `}
    </div>
  `;
}
  
  

if (page === 'crops') {
  const crops = db.crops || [];

  const selectedCrop = crops.find(
    crop => String(crop.id) === String(selectedCropTrack)
  );

  if (selectedCrop) {
    const logs = (db.cropLogs || [])
      .filter(log => String(log.cropId) === String(selectedCrop.id))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    return `
      <div class="crop-detail-head">
        <button class="file-btn" data-crop-track-back>
          ← Retour aux cultures
        </button>

        <div class="crop-detail-title">
          <span class="crop-icon-large">🌱</span>
          <div>
            <p class="muted">FICHE AGRONOMIQUE</p>
            <h2>${esc(selectedCrop.name)}</h2>
            <span class="count">${logs.length} intervention(s) enregistrée(s)</span>
          </div>
        </div>

        <div class="crop-info-grid">
          <div class="crop-info">
            <span>Variété</span>
            <strong>${esc(selectedCrop.variety || 'Non renseignée')}</strong>
          </div>
          <div class="crop-info">
            <span>Parcelle</span>
            <strong>${esc(selectedCrop.plot || 'Non renseignée')}</strong>
          </div>
        </div>

        <button class="primary" data-add="cropLogs">
          ＋ Ajouter une intervention
        </button>
      </div>

      <div class="panel crop-history">
        <div class="panel-head">
          <h3>Historique des interventions</h3>
          <span class="count">${logs.length} intervention(s)</span>
        </div>

        ${logs.length ? logs.map(log => `
          <div class="crop-log-card">
            <div class="crop-log-date">
              <span>📅</span>
              <small>${esc(log.date || 'Date non précisée')}</small>
            </div>

            <div class="crop-log-content">
              <b>${esc(log.type || 'Intervention')}</b>
              <p>${esc(log.description || 'Aucune description')}</p>

              ${log.product || log.quantity ? `
                <div class="crop-log-product">
                  ${esc(log.product || '')}
                  ${esc(log.quantity || '')}
                  ${esc(log.unit || '')}
                </div>
              ` : ''}

              ${log.notes ? `
                <small class="muted">${esc(log.notes)}</small>
              ` : ''}
            </div>
          </div>
        `).join('') : `
          <div class="empty">
            <div>📋</div>
            <b>Aucune intervention enregistrée</b>
            <p>Ajoutez votre première intervention pour suivre cette culture.</p>
          </div>
        `}
      </div>
    `;
  }

  return `
    <div class="list-head">
      <div>
        <p class="muted">SUIVI DE PRODUCTION</p>
        <h2 style="color:#153d30;margin:5px 0">Mes cultures</h2>
        <span class="count">${crops.length} culture(s) enregistrée(s)</span>
      </div>

      <button class="primary" data-add="crops">
        ＋ Ajouter une culture
      </button>
    </div>

    <div class="crop-grid">
      ${crops.length ? crops.map(crop => {
        const logs = (db.cropLogs || []).filter(
          log => String(log.cropId) === String(crop.id)
        );

        return `
          <article class="crop-card">
            <div class="crop-card-head">
              <span class="crop-icon">🌱</span>
              <span class="crop-log-count">
                ${logs.length} intervention(s)
              </span>
            </div>

            <h3>${esc(crop.name || 'Culture sans nom')}</h3>

            <div class="crop-card-info">
              <div>
                <span>Variété</span>
                <strong>${esc(crop.variety || 'Non renseignée')}</strong>
              </div>
              <div>
                <span>Parcelle</span>
                <strong>${esc(crop.plot || 'Non renseignée')}</strong>
              </div>
            </div>

            <button class="primary crop-track-button"
              data-crop-track="${esc(crop.id)}">
              Voir le suivi agronomique →
            </button>
          </article>
        `;
      }).join('') : `
        <div class="empty">
          <div>🌱</div>
          <b>Aucune culture enregistrée</b>
          <p>Commencez par ajouter votre première culture.</p>
          <button class="primary" data-add="crops">
            ＋ Ajouter une culture
          </button>
        </div>
      `}
    </div>
  `;
}
  
  if (page === 'animals')
    return listPage('Cheptel et élevage', 'animals',
      'Ajouter un lot',
      ['species', 'count', 'category', 'note'],
      ['Espèce', 'Effectif', 'Catégorie / lot', 'Notes']);

  
  if (page === 'stocks') {
  const stocks = db.stocks || [];

  return `
    <div class="list-head">
      <div>
        <p class="muted">GESTION DES APPROVISIONNEMENTS</p>
        <h2 style="color:#153d30;margin:5px 0">Mon inventaire</h2>
        <span class="count">${stocks.length} article(s) enregistré(s)</span>
      </div>

      <button class="primary" data-add="stocks">
        ＋ Ajouter un article
      </button>
    </div>

    <div class="stock-grid">
      ${stocks.length ? stocks.map(item => `
        <article class="stock-card">
          <div class="stock-card-head">
            <span class="stock-icon">📦</span>
            <button class="delete"
              data-delete="stocks"
              data-id="${item.id}"
              title="Supprimer">×</button>
          </div>

          <h3>${esc(item.name || 'Article sans nom')}</h3>

          <div class="stock-quantity">
            ${esc(item.quantity ?? '0')}
            <small>${esc(item.unit || '')}</small>
          </div>

          <div class="stock-category">
            <span>Catégorie</span>
            <strong>${esc(item.category || 'Non renseignée')}</strong>
          </div>
        </article>
      `).join('') : `
        <div class="empty">
          <div>📦</div>
          <b>Aucun article en stock</b>
          <p>Ajoutez vos premiers articles à l'inventaire.</p>
          <button class="primary" data-add="stocks">
            ＋ Ajouter un article
          </button>
        </div>
      `}
    </div>
  `;
}
  
if (page === 'sales') {
  const sales = db.sales || [];

  const totalSales = sales.reduce(
    (sum, sale) => sum + (Number(sale.amount) || 0),
    0
  );

  return `
    <div class="list-head">
      <div>
        <p class="muted">GESTION COMMERCIALE</p>
        <h2 style="color:#153d30;margin:5px 0">Mes ventes</h2>
        <span class="count">${sales.length} vente(s) enregistrée(s)</span>
      </div>

      <button class="primary" data-add="sales">
        ＋ Nouvelle vente
      </button>
    </div>

    <div class="sales-summary">
      <span>Chiffre d'affaires enregistré</span>
      <strong>${totalSales.toLocaleString('fr-FR')} FCFA</strong>
    </div>

    <div class="sales-grid">
      ${sales.length ? sales.map(sale => `
        <article class="sales-card">
          <div class="sales-card-head">
            <span class="sales-icon">🧾</span>
            <button class="delete"
              data-delete="sales"
              data-id="${sale.id}"
              title="Supprimer">×</button>
          </div>

          <h3>${esc(sale.product || 'Produit non précisé')}</h3>

          <div class="sales-amount">
            ${esc(Number(sale.amount || 0).toLocaleString('fr-FR'))}
            <small>FCFA</small>
          </div>

          <div class="sales-info">
            <div>
              <span>Client</span>
              <strong>${esc(sale.customer || 'Client non précisé')}</strong>
            </div>
            <div>
              <span>Date de vente</span>
              <strong>${esc(sale.date || 'Date non précisée')}</strong>
            </div>
          </div>
        </article>
      `).join('') : `
        <div class="empty">
          <div>🧾</div>
          <b>Aucune vente enregistrée</b>
          <p>Vos transactions apparaîtront ici.</p>
          <button class="primary" data-add="sales">
            ＋ Nouvelle vente
          </button>
        </div>
      `}
    </div>
  `;
}
  
  
if (page === 'clients') {
  const clients = db.clients || [];
    const topClients = clients.map(client => {
    const sales = (db.sales || []).filter(
      sale =>
        (sale.customer || '').trim().toLowerCase() ===
        (client.name || '').trim().toLowerCase()
    );

    const total = sales.reduce(
      (sum, sale) => sum + (Number(sale.amount) || 0),
      0
    );

    const lastPurchase = sales
      .map(sale => sale.date)
      .filter(Boolean)
      .sort()
      .reverse()[0] || 'Aucun achat';

    return {
      ...client,
      salesCount: sales.length,
      totalSpent: total,
      lastPurchase
    };
  })
  .filter(client => client.salesCount > 0)
  .sort((a, b) => b.totalSpent - a.totalSpent)
  .slice(0, 5);

  return `
    <div class="list-head">
      <div>
        <p class="muted">GESTION COMMERCIALE</p>
        <h2 style="color:#153d30;margin:5px 0">Mes clients</h2>
        <span class="count">${clients.length} client(s) enregistré(s)</span>
      </div>

      <button class="primary" data-add="clients">
        ＋ Nouveau client
      </button>
    </div>
    <div class="sales-summary" style="margin:15px 0">
      <h3 style="color:#153d30;margin:0 0 12px">
        🏆 Top 5 des meilleurs clients
      </h3>

      ${topClients.length ? `
        ${topClients.map((client, index) => `
          <div style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            gap:10px;
            padding:10px 0;
            border-bottom:1px solid #ddd;
          ">
            <div>
              <strong>${index + 1}. ${esc(client.name)}</strong>
              <div class="muted">
                ${client.salesCount} vente(s) · Dernier achat : ${esc(client.lastPurchase)}
              </div>
            </div>
            <strong>
              ${client.totalSpent.toLocaleString('fr-FR')} FCFA
            </strong>
          </div>
        `).join('')}
      ` : `
        <p class="muted">
          Aucun achat enregistré pour le moment.
        </p>
      `}
    </div>
    <div class="sales-grid">
      ${clients.length ? clients.map(client => {
  const clientSales = (db.sales || []).filter(
    sale => (sale.customer || '').trim().toLowerCase() ===
      (client.name || '').trim().toLowerCase()
  );
          const clientLoyalty = clientSales.length >= 5
    ? 'Fidèle'
    : clientSales.length >= 2
      ? 'Régulier'
      : 'Nouveau';

  const loyaltyColor = clientLoyalty === 'Fidèle'
    ? '#216b3a'
    : clientLoyalty === 'Régulier'
      ? '#856404'
      : '#2874a6';

  const loyaltyBackground = clientLoyalty === 'Fidèle'
    ? '#e5f3e9'
    : clientLoyalty === 'Régulier'
      ? '#fff3cd'
      : '#e8f1fa';
  const clientActivities = (db.clientActivities || [])
  .filter(activity =>
    String(activity.clientId) === String(client.id)
  )
  .sort((a, b) =>
    (b.date || '').localeCompare(a.date || '')
  );
  const clientNow = new Date();
  const clientToday = [
    clientNow.getFullYear(),
    String(clientNow.getMonth() + 1).padStart(2, '0'),
    String(clientNow.getDate()).padStart(2, '0')
  ].join('-');

  const clientPendingFollowUps = clientActivities
    .filter(activity =>
      activity.followUp &&
      activity.status !== 'Effectuée'
    )
    .sort((a, b) =>
      a.followUp.localeCompare(b.followUp)
    );

  const nextClientFollowUp = clientPendingFollowUps[0] || null;

  const clientFollowUpStatus = !nextClientFollowUp
    ? null
    : nextClientFollowUp.followUp < clientToday
      ? 'En retard'
      : nextClientFollowUp.followUp === clientToday
        ? "Aujourd'hui"
        : 'À venir';   

  const totalSpent = clientSales.reduce(
    (sum, sale) => sum + (Number(sale.amount) || 0),
    0
  );

  const lastPurchase = clientSales
    .map(sale => sale.date)
    .filter(Boolean)
    .sort()
    .reverse()[0] || 'Aucun achat';

  return `
        <article class="sales-card">
        <div class="sales-card-head">
  <span class="sales-icon">👤</span>
  <div>
    <button class="file-btn"
      data-edit="clients"
      data-id="${client.id}">
      Modifier
    </button>
    <button class="delete"
      data-delete="clients"
      data-id="${client.id}"
      title="Supprimer">×</button>
  </div>
</div>
          <h3>${esc(client.name || 'Client sans nom')}</h3>

<div style="
  display:inline-block;
  margin-top:6px;
  padding:5px 10px;
  border-radius:20px;
  background:${loyaltyBackground};
  color:${loyaltyColor};
  font-size:12px;
  font-weight:600;
">
  ${clientLoyalty === 'Fidèle' ? '★' : clientLoyalty === 'Régulier' ? '●' : '○'}
  Client ${clientLoyalty}
</div>

          <div class="sales-info">
            <div>
              <span>Entreprise</span>
              <strong>${esc(client.company || 'Non renseignée')}</strong>
            </div>
            <div>
              <span>Téléphone</span>
              <strong>${esc(client.phone || 'Non renseigné')}</strong>
            </div>
            <div>
              <span>WhatsApp</span>
              <strong>${esc(client.whatsapp || 'Non renseigné')}</strong>
            </div>
            <div>
              <span>Localité</span>
              <strong>${esc(client.address || 'Non renseignée')}</strong>
            </div>
            <div>
              <span>Type de client</span>
              <strong>${esc(client.type || 'Non renseigné')}</strong>
            </div>
          </div>
     <div class="sales-summary" style="margin-top:14px">
  <span>Historique commercial</span>

  <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:8px">
    <div>
      <small>Nombre de ventes</small>
      <strong>${clientSales.length}</strong>
    </div>
    <div>
      <small>Total des achats</small>
      <strong>${totalSpent.toLocaleString('fr-FR')} FCFA</strong>
    </div>
    <div>
      <small>Dernier achat</small>
      <strong>${esc(lastPurchase)}</strong>
    </div>
  </div>

  <div style="margin-top:14px">
    <strong>Détail des achats</strong>

    ${clientSales.length ? `
      ${clientSales
        .slice()
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .map(sale => `
          <div style="padding:10px 0;border-bottom:1px solid #ddd">
            <strong>${esc(sale.product || 'Produit non renseigné')}</strong>
            <div class="muted" style="margin-top:4px">
              Date : ${esc(sale.date || 'Non renseignée')}
            </div>
            <div style="margin-top:4px">
              Montant :
              <strong>${(Number(sale.amount) || 0).toLocaleString('fr-FR')} FCFA</strong>
            </div>
          </div>
        `).join('')}
    ` : `
      <p class="muted">Aucun achat enregistré.</p>
    `}
  </div>
</div>               
  <span>Historique des échanges</span>

${nextClientFollowUp ? `
  <div style="
    margin-top:10px;
    padding:10px;
    border-radius:8px;
    background:${
      clientFollowUpStatus === 'En retard' ? '#fde8e7' :
      clientFollowUpStatus === "Aujourd'hui" ? '#fff3cd' :
      '#e5f3e9'
    };
    color:${
      clientFollowUpStatus === 'En retard' ? '#a12622' :
      clientFollowUpStatus === "Aujourd'hui" ? '#856404' :
      '#216b3a'
    };
  ">
    <strong>
      ${clientFollowUpStatus === 'En retard' ? '⚠ Relance en retard' :
        clientFollowUpStatus === "Aujourd'hui" ? '● Relance aujourd’hui' :
        '✓ Relance à venir'}
    </strong>
    <div style="margin-top:5px">
      Date : ${esc(nextClientFollowUp.followUp)}
    </div>
  </div>
` : `
  <p class="muted" style="margin-top:10px">
    Aucune relance en attente.
  </p>
`}
  ${clientActivities.length ? `
    <div style="margin-top:10px">
      ${clientActivities.map(activity => `
        <div style="padding:10px 0;border-bottom:1px solid #ddd">
          <strong>${esc(activity.type || 'Autre')}</strong>
         <div style="margin-top:5px">
  <span class="muted">
    Relance : ${esc(activity.status || 'À faire')}
  </span>
</div>
         <div style="display:flex;gap:8px;margin-top:8px">
  <button class="file-btn"
    data-edit="clientActivities"
    data-id="${activity.id}">
    Modifier
  </button>

  <button class="delete"
    data-delete="clientActivities"
    data-id="${activity.id}"
    title="Supprimer">
    ×
  </button>
</div>
          <div class="muted">
            Date : ${esc(activity.date || 'Non renseignée')}
          </div>
          <p>${esc(activity.notes || 'Aucun compte rendu')}</p>
          ${activity.followUp ? `
            <div>
              <strong>Prochaine relance :</strong>
              ${esc(activity.followUp)}
            </div>
          ` : ''}
        </div>
      `).join('')}
    </div>
  ` : `
    <p class="muted">Aucun échange enregistré pour ce client.</p>
  `}
</div>
          <button class="primary"
  data-add="clientActivities"
  data-client-id="${client.id}"
  style="margin-top:12px">
  ＋ Ajouter un échange
</button>
          ${client.whatsapp ? `
            <a
              href="https://wa.me/${String(client.whatsapp).replace(/[^0-9]/g, '')}"
              target="_blank"
              rel="noopener"
              class="primary"
              style="display:inline-block;text-decoration:none;margin-top:12px">
              Contacter sur WhatsApp
            </a>
          ` : ''}
          

          ${client.notes ? `
            <p class="muted">${esc(client.notes)}</p>
          ` : ''}
                </article>
      `;
  }).join('') : `
        <div class="empty">
          <div>👥</div>
          <b>Aucun client enregistré</b>
          <p>Ajoutez vos premiers clients.</p>
          <button class="primary" data-add="clients">
            ＋ Nouveau client
          </button>
        </div>
      `}
    </div>
  `;
}
  
  if (page === 'harvests')
  return listPage(
    'Récoltes prévisionnelles et réelles',
    'harvests',
    'Enregistrer une récolte',
    ['type', 'crop', 'plot', 'date', 'quantity', 'unit', 'losses'],
    ['Type', 'Culture', 'Parcelle', 'Date', 'Quantité', 'Unité', 'Pertes']
  );

  if (page === 'expenses')
    return listPage('Dépenses enregistrées', 'expenses',
      'Ajouter une dépense',
      ['label', 'category', 'amount', 'date'],
      ['Désignation', 'Catégorie', 'Montant', 'Date']);

if (page === 'crop-calendar') {
  const items = [...(db.cropCalendars || [])]
    .sort((a, b) => a.date.localeCompare(b.date));

  return `
    <div class="list-head">
      <div>
        <p class="muted">Calendrier prévisionnel</p>
        <span class="count">${items.length} opération(s) programmée(s)</span>
      </div>
    </div>

    <div class="panel table-panel">
      ${items.length ? `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Culture</th>
                <th>Travail</th>
                <th>Date</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${items.map(item => `
                <tr>
                  <td>${esc(item.cropName)}</td>
                  <td>${esc(item.title)}</td>
                  <td>${esc(item.date)}</td>
                  <td>${esc(item.status)}</td>
                  <td>
                    ${item.status !== 'Terminé' ? `
                      <button data-calendar-done="${esc(item.id)}">
                        Terminé
                      </button>
                      <button data-calendar-postpone="${esc(item.id)}">
                        Reporter
                      </button>
                    ` : '✓ Réalisé'}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="empty">
          <div>🌱</div>
          <b>Aucun calendrier généré</b>
          <p>Ajoutez une culture avec une date de semis ou de repiquage.</p>
        </div>
      `}
    </div>
  `;
}
  if (page === 'tasks')
    return tasksPage();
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
  ['CULT-AUB-AFR-003', 'Aubergine africaine (Jaxatu)', '🍆'],
  ['CULT-AUB-VIO-004', 'Aubergine violette', '🍆'],
  ['CULT-AVO-005', 'Avocatier', '🥑'],

  ['CULT-BAN-006', 'Bananier', '🍌'],
  ['CULT-BAS-007', 'Basilic', '🌿'],
  ['CULT-BET-008', 'Betterave', '🟣'],
  ['CULT-BIS-009', 'Bissap (oseille de Guinée)', '🌺'],
  ['CULT-BRO-010', 'Brocoli', '🥦'],

  ['CULT-CAR-011', 'Carotte', '🥕'],
  ['CULT-CEL-012', 'Céleri', '🌿'],
  ['CULT-CHO-CAB-013', 'Chou cabus (chou pommé)', '🥬'],
  ['CULT-CHO-CHI-014', 'Chou chinois', '🥬'],
  ['CULT-CHO-FLE-015', 'Chou-fleur', '🥦'],
  ['CULT-CHO-RAV-016', 'Chou-rave', '🥬'],
  ['CULT-CIT-017', 'Citronnelle', '🌿'],
  ['CULT-CIT-018', 'Citronnier', '🍋'],
  ['CULT-CLE-019', 'Clémentinier', '🍊'],
  ['CULT-COC-020', 'Cocotier', '🥥'],
  ['CULT-CON-021', 'Concombre', '🥒'],
  ['CULT-COR-022', 'Coriandre', '🌿'],
  ['CULT-COR-023', 'Corossolier', '🍈'],
  ['CULT-COU-024', 'Courge', '🎃'],
  ['CULT-COU-025', 'Courgette', '🥒'],
  ['CULT-CUM-026', 'Cumin', '🌿'],
  ['CULT-CUR-027', 'Curcuma', '🟠'],

  ['CULT-EPI-028', 'Épinard', '🥬'],
  ['CULT-EST-029', 'Estragon', '🌿'],

  ['CULT-FIG-030', 'Figuier', '🟣'],
  ['CULT-FRA-031', 'Fraisier', '🍓'],
  ['CULT-FRA-032', 'Framboisier', '🫐'],

  ['CULT-GIN-033', 'Gingembre', '🫚'],
  ['CULT-GOM-034', 'Gombo', '🌱'],
  ['CULT-GOY-035', 'Goyavier', '🍈'],

  ['CULT-HAR-036', 'Haricot vert', '🫘'],

  ['CULT-LAI-037', 'Laitue', '🥬'],
  ['CULT-LAV-038', 'Lavande', '💜'],
  ['CULT-LAU-039', 'Laurier', '🌿'],
  ['CULT-LEN-040', 'Lentille', '🫘'],

  ['CULT-MAN-041', 'Mandarine', '🍊'],
  ['CULT-MAN-042', 'Manioc', '🌱'],
  ['CULT-MAN-G-060', 'Manguier', '🥭'],
  ['CULT-MAR-043', 'Marjolaine', '🌿'],
  ['CULT-MEL-044', 'Mélisse', '🌿'],
  ['CULT-MEL-045', 'Melon', '🍈'],
  ['CULT-MEN-046', 'Menthe', '🌿'],
  ['CULT-MIL-047', 'Mil', '🌾'],
  ['CULT-MOR-048', 'Moringa', '🌳'],

  ['CULT-NAV-049', 'Navet (radis chinois)', '🥕'],
  ['CULT-NIE-050', 'Niébé', '🫘'],
  ['CULT-NON-051', 'Noni', '🍈'],

  ['CULT-OIG-052', 'Oignon', '🧅'],
  ['CULT-OIG-V-053', 'Oignon vert', '🌱'],
  ['CULT-ORA-054', 'Oranger', '🍊'],
  ['CULT-ORI-055', 'Origan', '🌿'],

  ['CULT-PAM-056', 'Pamplemousse', '🍊'],
  ['CULT-PAP-057', 'Papaye', '🥭'],
  ['CULT-PAS-058', 'Passiflore', '🍈'],
  ['CULT-PAT-059', 'Patate douce', '🍠'],
  ['CULT-PER-068', 'Persil', '🌿'],
  ['CULT-PIM-061', 'Piment', '🌶️'],
  ['CULT-POI-062', 'Poireau', '🥬'],
  ['CULT-POI-063', 'Pois', '🫛'],
  ['CULT-POI-064', 'Poivron', '🫑'],
  ['CULT-POM-CAN-066', 'Pomme-cannelle', '🍈'],
  ['CULT-POM-065', 'Pomme de terre', '🥔'],
  ['CULT-PAS-067', 'Pastèque', '🍉'],

  ['CULT-RAD-069', 'Radis', '🌱'],
  ['CULT-RAI-070', 'Raisin (vigne)', '🍇'],
  ['CULT-ROM-071', 'Romarin', '🌿'],
  ['CULT-ROQ-072', 'Roquette', '🥬'],

  ['CULT-SAR-073', 'Sarriette', '🌿'],
  ['CULT-SAU-074', 'Sauge', '🌿'],
  ['CULT-SES-075', 'Sésame', '🌾'],
  ['CULT-SOJ-076', 'Soja', '🫘'],
  ['CULT-SOR-077', 'Sorgho', '🌾'],

  ['CULT-THY-078', 'Thym', '🌿'],
  ['CULT-TOM-079', 'Tomate', '🍅'],

  ['CULT-VAN-081', 'Vanillier', '🌿'],
  ['CULT-VER-080', 'Verveine', '🌿']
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
function todayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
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
function tasksPage() {
  const today = todayISO();
  const rows = db.tasks || [];

  const filters = [
    ['all', 'Tous'],
    ['today', "Aujourd'hui"],
    ['upcoming', 'À venir'],
    ['overdue', 'En retard'],
    ['done', 'Terminés']
  ];

  const filter = window.taskFilter || 'all';

  const filtered = rows.filter(task => {
    const status = task.status || 'À faire';

    if (filter === 'done') return status === 'Terminé';
    if (filter === 'today') return task.date === today && status !== 'Terminé';
    if (filter === 'upcoming') return task.date > today && status !== 'Terminé';
    if (filter === 'overdue') return task.date < today && status !== 'Terminé';

    return true;
  });

  return `
    <div class="list-head">
      <div>
        <p class="muted">Organisation et suivi des travaux agricoles</p>
        <span class="count">${filtered.length} travail(aux)</span>
      </div>
      <button class="primary" data-add="tasks">
        ＋ Ajouter un travail
      </button>
    </div>

    <div class="panel">
      <div class="filters">
        ${filters.map(([value, label]) => `
          <button class="text-btn"
            data-task-filter="${value}"
            style="${filter === value ? 'font-weight:bold;text-decoration:underline' : ''}">
            ${label}
          </button>
        `).join('')}
      </div>

      ${filtered.length ? filtered.map(task => {
        const status = task.status || 'À faire';
        return `
          <div class="task-line">
            <span class="task-bullet"></span>
            <div>
              <b>${esc(task.title)}</b>
              <small>
                ${esc(task.date || 'Sans date')}
                · ${esc(task.responsible || 'Sans responsable')}
                · ${esc(status)}
              </small>
            </div>
            <button class="delete"
              data-delete="tasks"
              data-id="${task.id}"
              title="Supprimer">×</button>
          </div>
        `;
      }).join('') : `
        <div class="empty-mini">Aucun travail dans cette catégorie.</div>
      `}
    </div>
  `;
}


async function scheduleTaskNotifications(task) {
  if (!Capacitor.isNativePlatform()) return;
  if (!task?.id || !task?.date || !task?.title) return;

  try {
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') return;

    const hash = [...String(task.id)].reduce(
      (h, char) => (Math.imul(h, 31) + char.charCodeAt(0)) >>> 0,
      7
    );

    const baseId = (hash % 1000000000) * 2;
    const eveId = baseId + 1;
    const morningId = baseId + 2;

    await LocalNotifications.cancel({
      notifications: [{ id: eveId }, { id: morningId }]
    });

    const taskDate = new Date(`${task.date}T07:00:00`);
    if (Number.isNaN(taskDate.getTime())) return;

    const eveDate = new Date(taskDate);
    eveDate.setDate(eveDate.getDate() - 1);
    eveDate.setHours(18, 0, 0, 0);

    const morningDate = new Date(taskDate);
    morningDate.setHours(7, 0, 0, 0);

    const notifications = [];

    if (eveDate > new Date()) {
      notifications.push({
        id: eveId,
        title: 'Travail prévu demain',
        body: task.title,
        schedule: { at: eveDate }
      });
    }

    if (morningDate > new Date()) {
      notifications.push({
        id: morningId,
        title: 'Travail prévu aujourd’hui',
        body: task.title,
        schedule: { at: morningDate }
      });
    }

    if (notifications.length) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch (error) {
    console.error('Programmation des rappels :', error);
  }
}


function openForm(kind, id = null, clientId = null) {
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
  harvests: [
  ['type', 'Type de récolte (Prévision / Réelle)'],
  ['crop', 'Culture'],
  ['plot', 'Parcelle'],
  ['date', 'Date de récolte'],
  ['quantity', 'Quantité récoltée ou prévue'],
  ['unit', 'Unité (kg, tonnes, caisses)'],
  ['losses', 'Pertes après récolte'],
  ['notes', 'Observations']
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
    clients: [
  ['name', 'Nom du client'],
  ['company', 'Entreprise ou organisation'],
  ['phone', 'Téléphone'],
  ['whatsapp', 'Numéro WhatsApp'],
  ['address', 'Adresse ou localité'],
  ['type', 'Type de client'],
  ['source', 'Origine du contact'],
  ['notes', 'Besoins et observations']
],
    clientActivities: [
  ['clientId', 'Client'],
  ['type', 'Type de contact'],
  ['date', 'Date de l’échange'],
  ['notes', 'Compte rendu'],
  ['followUp', 'Date de prochaine relance'],
  ['status', 'Statut de la relance']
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
    ],
    cropLogs: [
  ['cropId', 'Culture concernée'],
  ['date', 'Date de l’intervention'],
  ['type', 'Type d’intervention'],
  ['description', 'Description'],
  ['product', 'Produit ou intrant utilisé'],
  ['quantity', 'Quantité utilisée'],
  ['unit', 'Unité'],
  ['notes', 'Observations']
]
    
  };

  if (!defs[kind]) return;
  const existingItem = id
  ? (db[kind] || []).find(item => String(item.id) === String(id))
  : null;

if (id && !existingItem) return;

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
      <h3>${
  existingItem
    ? kind === 'clients' ? 'Modifier le client'
      : kind === 'clientActivities' ? 'Modifier un échange'
      : 'Modifier un enregistrement'
    : kind === 'clientActivities' ? 'Nouvel échange client'
    : kind === 'clients' ? 'Nouveau client'
    : 'Nouvel enregistrement'
}</h3>

      <form id="itemForm">
        
${fields.map(([key, label]) => `
  <label>
    ${esc(label)}
    ${kind === 'harvests' && key === 'type' ? `
      <select name="type" required>
        <option value="">Choisir le type</option>
        <option value="Prévisionnelle" ${existingItem?.type === 'Prévisionnelle' ? 'selected' : ''}>Prévisionnelle</option>
        <option value="Réelle" ${existingItem?.type === 'Réelle' ? 'selected' : ''}>Réelle</option>
      </select>
    ` : kind === 'harvests' && key === 'crop' ? `
      <select name="crop" required>
        <option value="">Choisir une culture</option>
        ${(db.crops || []).map(crop => `
          <option value="${esc(crop.name)}" ${existingItem?.crop === crop.name ? 'selected' : ''}>
            ${esc(crop.name)} ${crop.variety ? '— ' + esc(crop.variety) : ''}
          </option>
        `).join('')}
      </select>
    ` : kind === 'harvests' && key === 'plot' ? `
      <select name="plot" required>
        <option value="">Choisir une parcelle</option>
        ${(db.plots || []).map(plot => `
          <option value="${esc(plot.name)}" ${existingItem?.plot === plot.name ? 'selected' : ''}>
            ${esc(plot.name)}
          </option>
        `).join('')}
      </select>
    ` : kind === 'crops' && key === 'name' ? `
      <select name="name" required>
        <option value="">Choisir une culture</option>
        ${Object.values(catalogData).map(crop => `
          <option value="${esc(crop.name)}">${esc(crop.name)}</option>
        `).join('')}
      </select>
    ` : kind === 'crops' && key === 'plot' ? `
      <select name="plot" required>
        <option value="">Choisir une parcelle</option>
        ${(db.plots || []).map(plot => `
          <option value="${esc(plot.name)}">${esc(plot.name)}</option>
        `).join('')}
      </select>
    ` : kind === 'cropLogs' && key === 'cropId' ? `
      <select name="cropId" required>
        <option value="">Choisir une culture</option>
        ${(db.crops || []).map(crop => `
          <option value="${esc(crop.id)}">
            ${esc(crop.name)}
            ${crop.variety ? ' — ' + esc(crop.variety) : ''}
            ${crop.plot ? ' · ' + esc(crop.plot) : ''}
          </option>
        `).join('')}
      </select>
    ` : kind === 'cropLogs' && key === 'type' ? `
      <select name="type" required>
        <option value="">Choisir le type d'intervention</option>
        <option value="Observation">Observation</option>
        <option value="Fertilisation organique">Fertilisation organique</option>
        <option value="Traitement phytosanitaire biologique">Traitement phytosanitaire biologique</option>
        <option value="Irrigation">Irrigation</option>
        <option value="Désherbage et entretien">Désherbage et entretien</option>
        <option value="Repiquage">Repiquage</option>
        <option value="Récolte">Récolte</option>
      </select>
    ` : kind === 'clientActivities' && key === 'clientId' ? `
      <select name="clientId" required>
        <option value="">Choisir un client</option>
        ${(db.clients || []).map(client => `
          <option value="${client.id}" ${String(existingItem?.clientId || clientId || '') === String(client.id) ? 'selected' : ''}>
            ${esc(client.name)}
          </option>
        `).join('')}
      </select>
    ` : kind === 'clientActivities' && key === 'type' ? `
      <select name="type" required>
        <option value="Appel" ${existingItem?.type === 'Appel' ? 'selected' : ''}>Appel téléphonique</option>
        <option value="WhatsApp" ${existingItem?.type === 'WhatsApp' ? 'selected' : ''}>WhatsApp</option>
        <option value="Visite" ${existingItem?.type === 'Visite' ? 'selected' : ''}>Visite</option>
        <option value="E-mail" ${existingItem?.type === 'E-mail' ? 'selected' : ''}>E-mail</option>
        <option value="Autre" ${existingItem?.type === 'Autre' ? 'selected' : ''}>Autre</option>
      </select>
    ` : kind === 'clients' && key === 'type' ? `
      <select name="type" required>
        <option value="">Choisir le type de client</option>
        <option value="Particulier" ${existingItem?.type === 'Particulier' ? 'selected' : ''}>Particulier</option>
        <option value="Commerçant" ${existingItem?.type === 'Commerçant' ? 'selected' : ''}>Commerçant</option>
        <option value="Restaurant" ${existingItem?.type === 'Restaurant' ? 'selected' : ''}>Restaurant</option>
        <option value="Grossiste" ${existingItem?.type === 'Grossiste' ? 'selected' : ''}>Grossiste</option>
        <option value="Coopérative" ${existingItem?.type === 'Coopérative' ? 'selected' : ''}>Coopérative</option>
        <option value="Autre" ${existingItem?.type === 'Autre' ? 'selected' : ''}>Autre</option>
      </select>
    ` : kind === 'clientActivities' && key === 'status' ? `
      <select name="status" required>
        <option value="À faire" ${existingItem?.status === 'À faire' ? 'selected' : ''}>À faire</option>
        <option value="Effectuée" ${existingItem?.status === 'Effectuée' ? 'selected' : ''}>Effectuée</option>
      </select>
    ` : key === 'status' ? `
      <select name="status" required>
        <option value="À faire">À faire</option>
        <option value="En cours">En cours</option>
        <option value="Terminé">Terminé</option>
      </select>
    ` : `
      <input name="${key}"
        value="${esc(existingItem?.[key] || '')}"
        type="${['date', 'followUp', 'sowing', 'transplanting', 'expectedHarvest'].includes(key) ? 'date' :
          ['area', 'count', 'quantity', 'amount', 'losses'].includes(key) ? 'number' : 'text'}"
        ${['area', 'count', 'quantity', 'amount', 'losses'].includes(key) ? 'step="any"' : ''}
        required="${['name', 'species', 'product', 'label', 'title', 'phone', 'type'].includes(key)}">
    `}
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
  id: existingItem?.id ||
    (globalThis.crypto?.randomUUID?.() ||
      `${Date.now()}-${Math.random().toString(36).slice(2)}`)
};

for (const [key] of fields) {
  item[key] = String(formData.get(key) || '').trim();
}
if (kind === 'clients') {
  item.createdAt = existingItem
    ? (existingItem.createdAt || '')
    : new Date().toISOString().slice(0, 10);
}
if (kind === 'clients') {
  const phoneExists = (db.clients || []).some(
    client =>
      client.phone === item.phone &&
      String(client.id) !== String(item.id)
  );

  if (phoneExists) {
    alert('Ce numéro de téléphone existe déjà dans les clients.');
    return;
  }
}

if (existingItem) {
  const index = db[kind].findIndex(
    entry => String(entry.id) === String(existingItem.id)
  );

  if (index !== -1) {
    db[kind][index] = item;
  }
} else {
  db[kind].push(item);
}

    if (kind === 'sales' && item.customer) {
  const customerName = item.customer.trim().toLowerCase();

  const clientExists = (db.clients || []).some(
    client => client.name.trim().toLowerCase() === customerName
  );

  if (!clientExists) {
    db.clients.push({
      id: globalThis.crypto?.randomUUID?.() ||
        `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: item.customer,
      company: '',
      phone: '',
      whatsapp: '',
      address: '',
      type: 'Autre',
      source: 'Vente',
      createdAt: new Date().toISOString().slice(0, 10),
      notes: 'Client ajouté automatiquement depuis une vente.'
    });
  }
    }

if (kind === 'crops') {
  generateCropCalendar(item);
}

overlay.remove();
save();

if (kind === 'tasks') {
  scheduleTaskNotifications(item);
}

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

function repairExistingCropCalendars() {
  if (!Array.isArray(db.crops)) return;

  db.crops.forEach(crop => {
    generateCropCalendar(crop);
  });

  saveLocal();
}


async function start() {
  try {
    await initializeNotifications();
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

