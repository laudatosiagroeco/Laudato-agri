import './style.css';

const STORE = 'agri-app-data-v1';
const empty = { farm:{name:'Mon exploitation',country:'Sénégal',currency:'FCFA'}, plots:[], crops:[], animals:[], stocks:[], sales:[], expenses:[], tasks:[] };
let db = load();
let page = 'dashboard';

function load(){ try { return {...empty, ...JSON.parse(localStorage.getItem(STORE) || '{}')}; } catch { return structuredClone(empty); } }
function save(){ localStorage.setItem(STORE, JSON.stringify(db)); render(); }
function money(n){ return new Intl.NumberFormat('fr-FR').format(Number(n)||0) + ' ' + (db.farm.currency||'FCFA'); }
function esc(s=''){ return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function total(arr,key){ return arr.reduce((a,x)=>a+(Number(x[key])||0),0); }
function icon(name){
 const paths={dashboard:'▦',plots:'▤',crops:'♧',animals:'♙',stocks:'▣',sales:'↗',expenses:'↘',tasks:'☑',reports:'▥',settings:'⚙'};
 return paths[name]||'•';
}
const nav=[['dashboard','Accueil'],['plots','Parcelles'],['crops','Cultures'],['animals','Élevage'],['stocks','Stocks'],['sales','Ventes'],['expenses','Dépenses'],['tasks','Travaux'],['reports','Rapports'],['settings','Paramètres']];
const titles={dashboard:'Tableau de bord',plots:'Parcelles',crops:'Cultures',animals:'Élevage',stocks:'Stocks',sales:'Ventes',expenses:'Dépenses',tasks:'Travaux & tâches',reports:'Rapports',settings:'Paramètres'};

function render(){
 const app=document.querySelector('#app');
 app.innerHTML=`
 <aside class="sidebar">
  <div class="brand"><div class="brand-mark">🌱</div><div><b>GESTION AGRICOLE</b><small>Édité par LAUDATO SI AGRO ECO</small></div></div>
  <div class="farm-tag">⌂ &nbsp; ${esc(db.farm.name)}</div>
  <nav>${nav.map(([id,label])=>`<button class="nav-item ${page===id?'active':''}" data-page="${id}"><span>${icon(id)}</span>${label}</button>`).join('')}</nav>
  <div class="side-foot"><span class="online-dot"></span> Données enregistrées sur cet appareil</div>
 </aside>
 <main class="main">
  <header class="topbar"><button class="mobile-menu" id="menuBtn">☰</button><div><div class="eyebrow">ESPACE EXPLOITATION</div><h1>${titles[page]}</h1></div><div class="top-actions"><span class="offline-pill">● Hors connexion disponible</span><div class="avatar">AG</div></div></header>
  <section class="content">${pageContent()}</section>
  <footer>Version de démarrage 0.1 · LAUDATO SI AGRO ECO</footer>
 </main>`;
 app.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{page=b.dataset.page;render();}));
 app.querySelector('#menuBtn')?.addEventListener('click',()=>app.querySelector('.sidebar').classList.toggle('show'));
 app.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>openForm(b.dataset.add)));
 app.querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>removeItem(b.dataset.delete,b.dataset.id)));
 app.querySelector('#exportBtn')?.addEventListener('click',exportData);
 app.querySelector('#importFile')?.addEventListener('change',importData);
 app.querySelector('#saveFarm')?.addEventListener('click',saveFarm);
}

function pageContent(){
 if(page==='dashboard'){
  const balance=total(db.sales,'amount')-total(db.expenses,'amount');
  return `<div class="welcome"><div><span class="eyebrow light">VOTRE EXPLOITATION EN UN COUP D'ŒIL</span><h2>Bonjour, bienvenue 👋</h2><p>Suivez vos activités agricoles depuis un seul espace.</p></div><div class="sun">☀️</div></div>
  <div class="stats">
   ${stat('Parcelles',db.plots.length,'Surfaces suivies','▤')}
   ${stat('Cultures',db.crops.length,'Cultures enregistrées','🌿')}
   ${stat('Animaux',db.animals.reduce((a,x)=>a+(Number(x.count)||0),0),'Effectif déclaré','♙')}
   ${stat('Stock',db.stocks.length,'Articles suivis','▣')}
  </div>
  <div class="grid-two"><div class="panel"><div class="panel-head"><div><h3>Situation financière</h3><p>Sommes enregistrées</p></div><span class="panel-icon">▥</span></div><div class="finance"><div><small>Ventes</small><b class="green">${money(total(db.sales,'amount'))}</b></div><div><small>Dépenses</small><b>${money(total(db.expenses,'amount'))}</b></div><div class="balance"><small>Solde indicatif</small><b>${money(balance)}</b></div></div></div>
  <div class="panel"><div class="panel-head"><div><h3>À faire</h3><p>Vos prochaines tâches</p></div><button class="text-btn" data-page="tasks">Voir tout →</button></div>${db.tasks.slice(0,4).map(t=>`<div class="task-line"><span class="task-bullet"></span><div><b>${esc(t.title)}</b><small>${esc(t.date||'Sans date')}</small></div></div>`).join('')||'<div class="empty-mini">Aucune tâche enregistrée.</div>'}</div></div>
  <div class="quick"><h3>Accès rapide</h3><div class="quick-grid">${[['plots','Ajouter une parcelle'],['crops','Enregistrer une culture'],['sales','Nouvelle vente'],['tasks','Planifier un travail']].map(([k,v])=>`<button data-add="${k}"><span>${icon(k)}</span>${v}<b>＋</b></button>`).join('')}</div></div>`;
 }
 if(page==='plots') return listPage('Parcelles enregistrées','plots','Ajouter une parcelle',['name','area','unit','soil'],['Nom de la parcelle','Superficie','Unité (ha, m²)','Type de sol']);
 if(page==='crops') return listPage('Suivi des cultures','crops','Ajouter une culture',['name','variety','plot','sowing'],['Culture','Variété','Parcelle','Date de semis']);
 if(page==='animals') return listPage('Cheptel et élevage','animals','Ajouter un lot',['species','count','category','note'],['Espèce','Effectif','Catégorie / lot','Notes']);
 if(page==='stocks') return listPage('Inventaire des stocks','stocks','Ajouter un article',['name','quantity','unit','category'],['Article','Quantité','Unité','Catégorie']);
 if(page==='sales') return listPage('Ventes enregistrées','sales','Ajouter une vente',['product','customer','amount','date'],['Produit vendu','Client','Montant','Date']);
 if(page==='expenses') return listPage('Dépenses enregistrées','expenses','Ajouter une dépense',['label','category','amount','date'],['Désignation','Catégorie','Montant','Date']);
 if(page==='tasks') return listPage('Travaux à réaliser','tasks','Ajouter une tâche',['title','date','responsible','status'],['Tâche','Date prévue','Responsable','Statut']);
 if(page==='reports') return `<div class="stats">${stat('Total des ventes',money(total(db.sales,'amount')),'Toutes les ventes','↗')}${stat('Total des dépenses',money(total(db.expenses,'amount')),'Toutes les dépenses','↘')}${stat('Solde indicatif',money(total(db.sales,'amount')-total(db.expenses,'amount')),'Ventes moins dépenses','＝')}${stat('Tâches',db.tasks.length,'Tâches enregistrées','☑')}</div><div class="panel"><h3>Résumé de l'exploitation</h3><p class="muted">Ces indicateurs sont calculés à partir des opérations saisies sur cet appareil. Ils ne remplacent pas une comptabilité certifiée.</p><button class="primary" id="exportBtn">Exporter mes données (JSON)</button></div>`;
 if(page==='settings') return `<div class="panel settings-panel"><h3>Informations de l'exploitation</h3><label>Nom de l'exploitation<input id="farmName" value="${esc(db.farm.name)}"></label><label>Pays<input id="farmCountry" value="${esc(db.farm.country)}"></label><label>Devise<input id="farmCurrency" value="${esc(db.farm.currency)}"></label><button class="primary" id="saveFarm">Enregistrer</button></div><div class="panel"><h3>Sauvegarde et transfert</h3><p class="muted">Exportez régulièrement une copie de vos données. La synchronisation cloud entre appareils sera ajoutée dans une prochaine version.</p><div class="button-row"><button class="primary" id="exportBtn">Exporter mes données</button><label class="file-btn">Importer une sauvegarde<input id="importFile" type="file" accept="application/json" hidden></label></div></div><div class="notice">Version initiale : les données sont stockées localement sur cet appareil. Ne désinstallez pas l'application sans exporter vos données.</div>`;
 return '';
}
function stat(label,value,sub,ico){return `<div class="stat-card"><div class="stat-top"><span>${label}</span><i>${ico}</i></div><strong>${value}</strong><small>${sub}</small></div>`;}
function listPage(sub,kind,action,fields,labels){
 const rows=db[kind]||[];
 return `<div class="list-head"><div><p class="muted">${sub}</p><span class="count">${rows.length} enregistrement(s)</span></div><button class="primary" data-add="${kind}">＋ ${action}</button></div>
 <div class="panel table-panel">${rows.length?`<div class="table-wrap"><table><thead><tr>${labels.map(x=>`<th>${x}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(r=>`<tr>${fields.map(f=>`<td>${esc(r[f]??'—')}${f==='amount'?' '+esc(db.farm.currency):''}</td>`).join('')}<td><button class="delete" data-delete="${kind}" data-id="${r.id}" title="Supprimer">×</button></td></tr>`).join('')}</tbody></table></div>`:`<div class="empty"><div>🌱</div><b>Aucune donnée pour le moment</b><p>Commencez par ajouter votre premier élément.</p><button class="primary" data-add="${kind}">＋ ${action}</button></div>`}</div>`;
}
function openForm(kind){
 const defs={
 plots:[['name','Nom de la parcelle'],['area','Superficie'],['unit','Unité (ha, m²)'],['soil','Type de sol']],
 crops:[['name','Culture'],['variety','Variété'],['plot','Parcelle'],['sowing','Date de semis']],
 animals:[['species','Espèce'],['count','Effectif'],['category','Catégorie / lot'],['note','Notes']],
 stocks:[['name','Article'],['quantity','Quantité'],['unit','Unité'],['category','Catégorie']],
 sales:[['product','Produit vendu'],['customer','Client'],['amount','Montant'],['date','Date']],
 expenses:[['label','Désignation'],['category','Catégorie'],['amount','Montant'],['date','Date']],
 tasks:[['title','Tâche'],['date','Date prévue'],['responsible','Responsable'],['status','Statut']]
 };
 const fields=defs[kind]; if(!fields)return;
 const overlay=document.createElement('div');overlay.className='modal-backdrop';
 overlay.innerHTML=`<form class="modal"><button type="button" class="close">×</button><h2>${titles[kind]} · Ajouter</h2>${fields.map(([f,l])=>`<label>${l}<input name="${f}" ${['date','sowing'].includes(f)?'type="date"':''} ${['amount','quantity','count','area'].includes(f)?'type="number" step="any"':''} required></label>`).join('')}<button class="primary full">Enregistrer</button></form>`;
 document.body.append(overlay);overlay.querySelector('.close').onclick=()=>overlay.remove();
 overlay.onclick=e=>{if(e.target===overlay)overlay.remove();};
 overlay.querySelector('form').onsubmit=e=>{e.preventDefault();const obj=Object.fromEntries(new FormData(e.target));obj.id=crypto.randomUUID();db[kind].unshift(obj);save();overlay.remove();};
}
function removeItem(kind,id){if(confirm('Supprimer cet enregistrement ?')){db[kind]=db[kind].filter(x=>x.id!==id);save();}}
function saveFarm(){db.farm.name=document.querySelector('#farmName').value.trim()||'Mon exploitation';db.farm.country=document.querySelector('#farmCountry').value.trim();db.farm.currency=document.querySelector('#farmCurrency').value.trim()||'FCFA';save();}
function exportData(){const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='sauvegarde-exploitation.json';a.click();URL.revokeObjectURL(a.href);}
function importData(e){const file=e.target.files[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const incoming=JSON.parse(reader.result);if(!incoming.farm)throw Error();db={...empty,...incoming};save();alert('Sauvegarde importée.');}catch{alert('Fichier de sauvegarde invalide.');}};reader.readAsText(file);}
if('serviceWorker' in navigator && location.protocol!=='file:'){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));}
render();
