{
const $=(s,e=document)=>e.querySelector(s), app=$('#app');
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KAT=['Hauptgericht','Suppe','Salat & Beilage','Backen','Nachtisch','Frühstück','Getränk'];
const BUCH=window.BUCH||{rezepte:[]};
const lies=(k,d)=>{try{return JSON.parse(localStorage.getItem('fkb-'+k))??d}catch{return d}};
const merke=(k,v)=>{try{localStorage.setItem('fkb-'+k,JSON.stringify(v))}catch{}};
const weg=k=>localStorage.removeItem('fkb-'+k);
const neueId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let rezepte=[], fav=lies('fav',[]), einkauf=lies('einkauf',[]), suche='', filter='', portionen={}, haken={}, foto='', zettel=[], scanArt='', schritt=0, wach=null, tt;
const meta=()=>({titel:'Unser Familien-Kochbuch',widmung:'',...BUCH.meta,...lies('meta',{})});
const toast=t=>{$('#toast').textContent=t;clearTimeout(tt);tt=setTimeout(()=>$('#toast').textContent='',3500)};

/* ---------- Speicher (IndexedDB, damit auch viele Fotos passen) ---------- */
let db;
const oeffne=()=>new Promise((ok,no)=>{const q=indexedDB.open('familienkochbuch',1);q.onupgradeneeded=()=>q.result.createObjectStore('rezepte',{keyPath:'id'});q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
const dbDo=(modus,fn)=>new Promise((ok,no)=>{const t=db.transaction('rezepte',modus),r=fn(t.objectStore('rezepte'));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>no(t.error)});
const text=(v,n=20000)=>typeof v==='string'?v.slice(0,n):'';
const liste=v=>Array.isArray(v)?v.map(x=>text(x,3000)).filter(Boolean):[];
const istBild=v=>typeof v==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
const sauber=r=>({id:text(r.id,60)||neueId(),titel:text(r.titel,200)||'Ohne Titel',von:text(r.von,100),kat:KAT.includes(r.kat)?r.kat:KAT[0],
  menge:Number(r.menge)>0?Number(r.menge):4,einheit:text(r.einheit,40)||'Portionen',zeit:Number(r.zeit)>0?Math.round(r.zeit):0,
  geschichte:text(r.geschichte),zutaten:liste(r.zutaten),schritte:liste(r.schritte),
  foto:istBild(r.foto)?r.foto:'',zettel:(Array.isArray(r.zettel)?r.zettel:[]).filter(istBild).slice(0,8),ausBuch:!!r.ausBuch,geaendert:Number(r.geaendert)||0});
const laden=async()=>{rezepte=(await dbDo('readonly',s=>s.getAll())).sort((a,b)=>a.titel.localeCompare(b.titel,'de'))};
/* Mitgelieferte Rezepte übernehmen. Was hier selbst geändert oder gelöscht wurde, bleibt so. */
async function abgleich(){
  await laden();
  const geloescht=lies('geloescht',[]), buch=(BUCH.rezepte||[]).map(r=>({...sauber(r),ausBuch:true,geaendert:0})), ids=new Set(buch.map(r=>r.id));
  const da=new Map(rezepte.map(r=>[r.id,r]));
  await dbDo('readwrite',s=>{
    for(const r of buch){const alt=da.get(r.id);if(!geloescht.includes(r.id)&&(!alt||(alt.ausBuch&&!alt.geaendert)))s.put(r)}
    for(const r of rezepte)if(r.ausBuch&&!r.geaendert&&!ids.has(r.id))s.delete(r.id);
  });
  await laden();
}

/* ---------- Mengen ---------- */
const BR={'½':.5,'¼':.25,'¾':.75,'⅓':1/3,'⅔':2/3};
const Z='(?:\\d+\\s*/\\s*\\d+|\\d+(?:[.,]\\d+)?(?:\\s*[½¼¾⅓⅔])?|[½¼¾⅓⅔])';
const RE=new RegExp('^\\s*('+Z+')(?:\\s*(-|–|bis)\\s*('+Z+'))?(?![\\d.,/])');
const zahl=s=>{s=s.trim();if(s.includes('/')){const[a,b]=s.split('/');return a/b}
  const l=s.slice(-1);return l in BR?(parseFloat(s.slice(0,-1).replace(',','.'))||0)+BR[l]:parseFloat(s.replace(',','.'))};
const zeig=n=>{if(n>=20)return String(Math.round(n));const g=Math.floor(n+.01),r=n-g;
  if(Math.abs(r)<.02)return String(g);for(const k in BR)if(Math.abs(r-BR[k])<.02)return(g||'')+k;
  return n.toLocaleString('de-DE',{maximumFractionDigits:n<1?2:1})};
const skal=(z,f)=>f===1?z:z.replace(RE,(m,a,t,b)=>zeig(zahl(a)*f)+(b?(t==='bis'?' bis ':'–')+zeig(zahl(b)*f):''));
const dauer=m=>!m?'':m<60?m+' Min.':Math.floor(m/60)+' Std.'+(m%60?' '+m%60+' Min.':'');

/* ---------- Zeichnungen: Emaille-Geschirr von oben ---------- */
const teller=(x,y,r)=>`<circle cx="${x+r*.07}" cy="${y+r*.1}" r="${r}" fill="#0b1f4a" opacity=".28"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r*.965}" fill="none" stroke="#123a80" stroke-width="${r*.07}"/><circle cx="${x}" cy="${y}" r="${r*.7}" fill="#e3ebfa"/><circle cx="${x+r*.02}" cy="${y+r*.03}" r="${r*.67}" fill="#f8faff"/>`;
const topf=(x,y,r,c,c2)=>`<g><rect x="${x-r*1.32}" y="${y-r*.2}" width="${r*2.64}" height="${r*.4}" rx="${r*.2}" fill="#123a80"/><circle cx="${x+r*.08}" cy="${y+r*.12}" r="${r}" fill="#0b1f4a" opacity=".3"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r*.96}" fill="none" stroke="#123a80" stroke-width="${r*.07}"/><circle cx="${x}" cy="${y}" r="${r*.83}" fill="${c2}"/><circle cx="${x+r*.03}" cy="${y+r*.05}" r="${r*.78}" fill="${c}"/></g>`;
const blatt=(x,y,a,s=1)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M0 0C10-16 32-16 44 0C32 16 10 16 0 0Z" fill="#3f9a4b"/><path d="M0 0C10 16 32 16 44 0Z" fill="#2c7a3a"/><path d="M2 0H40" stroke="#bfe5b5" stroke-width="1.6"/></g>`;
const kipf=(x,y,a,s=1)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-26 10C-22-22 22-22 26 10C27 17 17 18 15 11C10-3-10-3-15 11C-17 18-27 17-26 10Z" fill="#c07f2f"/><path d="M-26 8C-22-24 22-24 26 8C18-10-18-10-26 8Z" fill="#f3cf8e"/></g>`;
const knolle=(x,y,a)=>`<g transform="translate(${x} ${y}) rotate(${a})"><ellipse cx="2" cy="4" rx="25" ry="18" fill="#c99a2b"/><ellipse rx="25" ry="18" fill="#ffd865"/><ellipse cx="-6" cy="-5" rx="11" ry="6" fill="#ffeaa6"/></g>`;
const roul=(x,y,a)=>`<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-38" y="-17" width="76" height="40" rx="19" fill="#5b2415"/><rect x="-38" y="-20" width="76" height="38" rx="19" fill="#8f3f24"/><path d="M-14-20V18M14-20V18" stroke="#f0d9b0" stroke-width="4"/><path d="M-28-11H-18M-6-11H6" stroke="#c4714b" stroke-width="5" stroke-linecap="round"/></g>`;
const hash=s=>[...String(s)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
const dreh=(a,s)=>`<g transform="rotate(${a} 200 150)">${s}</g>`;
const teig=f=>teller(200,150,128)+f;
const kekse=()=>teig([[160,112,-20],[225,105,25],[250,160,80],[205,155,0],[150,170,-60],[190,212,10],[238,208,150]].map(p=>kipf(...p)).join(''));
const gugel=()=>{let r='',z='';for(let i=0;i<12;i++){const a=i*Math.PI/6,x=200+Math.cos(a)*54,y=150+Math.sin(a)*54;r+=`<circle cx="${x}" cy="${y}" r="27" fill="${i%2?'#a8602a':'#b96d31'}"/>`;z+=`<circle cx="${x-4}" cy="${y-5}" r="15" fill="#fff" opacity=".85"/>`}
  return teig(`<circle cx="207" cy="161" r="80" fill="#0b1f4a" opacity=".16"/><circle cx="200" cy="150" r="66" fill="#8c4c1e"/>${r}${z}<circle cx="200" cy="150" r="21" fill="#6d3813"/><circle cx="201" cy="152" r="16" fill="#eaf0fb"/>`)};
/* Farbe, Schriftfarbe, Zeichnung */
const ART={
 'Hauptgericht':['#d8392b','#fff',()=>teig(`<path d="M130 178C140 120 235 108 268 160C280 205 170 232 130 178Z" fill="#7a3018"/>`+roul(178,140,-18)+roul(212,182,-18)+blatt(236,112,-30))],
 'Suppe':['#ffc93f','#182a5c',()=>topf(200,150,112,'#e98524','#b95d12')+[[165,125],[225,110],[240,170],[185,190],[205,148]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${11+i%3*3}" fill="${i%2?'#ffd98a':'#c94f1c'}"/>`).join('')+blatt(150,165,20,.8)+blatt(215,200,-25,.8)],
 'Salat & Beilage':['#7cc4ea','#182a5c',()=>teig([[165,120,10],[215,115,-20],[245,155,30],[155,168,-15],[200,155,5],[215,195,20],[172,203,-10]].map(p=>knolle(...p)).join('')+[[185,137],[230,135],[190,182],[238,182],[160,145]].map(([x,y])=>`<rect x="${x}" y="${y}" width="12" height="5" rx="2" fill="#2c7a3a" transform="rotate(${x} ${x} ${y})"/>`).join(''))],
 'Backen':['#f7a6b4','#182a5c',t=>/kipf|plätz|keks|stern|makron/i.test(t||'')?kekse():gugel()],
 'Nachtisch':['#ff9d6e','#182a5c',()=>teig([[165,125,12],[215,115,-24],[245,160,35],[195,165,-10],[155,175,40],[215,205,15]].map(([x,y,a])=>`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-28-15L20-22L30 14L-18 24Z" fill="#b9701f"/><path d="M-28-19L20-26L30 10L-18 20Z" fill="#f2b84b"/><path d="M-18-13L14-18L18-4L-10 2Z" fill="#fff" opacity=".85"/></g>`).join('')+[[185,140],[232,138],[180,195],[238,190]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="8" fill="#5b1a3c"/>`).join(''))],
 'Frühstück':['#ffc93f','#182a5c',()=>teig(`<path d="M130 150C125 95 190 85 220 98C275 95 285 150 262 185C240 225 150 220 130 150Z" fill="#fff"/><path d="M130 150C150 220 240 225 262 185C240 208 165 205 130 150Z" fill="#d7e1f4"/><circle cx="200" cy="146" r="33" fill="#e99413"/><circle cx="198" cy="142" r="32" fill="#ffc02e"/><ellipse cx="188" cy="130" rx="10" ry="6" fill="#ffe59a"/>`+blatt(238,200,-20,.8))],
 'Getränk':['#5d2145','#fff',()=>`<path d="M285 125h50a22 22 0 0 1 0 50h-50" fill="none" stroke="#123a80" stroke-width="20"/>`+topf(200,150,94,'#a3203c','#6b1027').replace(/<rect[^>]*>/,'')+`<circle cx="185" cy="145" r="34" fill="#f08a1d"/><circle cx="185" cy="145" r="27" fill="#ffc061"/><path d="M185 118V172M158 145H212M166 126L204 164M204 126L166 164" stroke="#f08a1d" stroke-width="3"/>`]};
const bild=r=>r.foto?`<img class="pic" src="${h(r.foto)}" alt="${h(r.titel)}">`:`<svg class="pic" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="300" fill="${ART[r.kat][0]}"/><g fill="none" stroke="#fff" stroke-width="3" opacity=".3"><circle cx="200" cy="150" r="165"/><circle cx="200" cy="150" r="200"/></g>${dreh(hash(r.id)%50-25,ART[r.kat][2](r.titel))}</svg>`;
const tomate=(x,y,r)=>`<circle cx="${x+5}" cy="${y+8}" r="${r}" fill="#0b1f4a" opacity=".3"/><circle cx="${x}" cy="${y}" r="${r}" fill="#b3261c"/><circle cx="${x-3}" cy="${y-3}" r="${r*.9}" fill="#e5483a"/><ellipse cx="${x-r*.35}" cy="${y-r*.45}" rx="${r*.25}" ry="${r*.15}" fill="#ff9c8a"/><path d="M${x} ${y-r*.75}l${r*.16} ${r*.5}l${r*.55} ${r*.02}l${-r*.45} ${r*.32}l${r*.2} ${r*.5}l${-r*.46} ${-r*.3}l${-r*.46} ${r*.3}l${r*.2} ${-r*.5}l${-r*.45} ${-r*.32}l${r*.55} ${-r*.02}Z" fill="#2c7a3a"/>`;
const ei=(x,y,a)=>`<g transform="translate(${x} ${y}) rotate(${a})"><ellipse cx="4" cy="8" rx="25" ry="32" fill="#0b1f4a" opacity=".3"/><path d="M0-34C18-34 26-8 26 6A26 25 0 0 1-26 6C-26-8-18-34 0-34Z" fill="#dca877"/><path d="M-2-32C14-32 21-8 21 4A22 22 0 0 1-23 4C-23-8-17-32-2-32Z" fill="#f0c79c"/><ellipse cx="-9" cy="-10" rx="5" ry="9" fill="#fff" opacity=".6"/></g>`;
const tisch=()=>{let t='';for(let i=0;i<10;i++)t+=`<path d="M${i*40+10} 0V340" stroke="#d8392b" stroke-width="20" opacity=".62"/><path d="M0 ${i*40+10}H400" stroke="#d8392b" stroke-width="20" opacity=".62"/>`;
 return `<svg viewBox="0 0 640 460" preserveAspectRatio="xMinYMid slice" aria-hidden="true">
 <g transform="translate(330 175) rotate(12)"><rect x="8" y="12" width="390" height="330" fill="#0b1f4a" opacity=".3"/><rect width="390" height="330" fill="#fff"/><svg width="390" height="330">${t}</svg></g>
 <g transform="translate(-28 -14) scale(1.34)">${ART['Hauptgericht'][2]()}</g>
 ${topf(500,100,108,'#e98524','#b95d12')}<circle cx="470" cy="80" r="13" fill="#ffd98a"/><circle cx="530" cy="118" r="16" fill="#c94f1c"/><circle cx="485" cy="138" r="11" fill="#ffd98a"/>${blatt(500,72,30,1)}
 <g transform="translate(505 330) scale(.8) translate(-200 -150)">${gugel()}</g>
 ${tomate(362,392,30)}${tomate(312,418,23)}${ei(60,378,-24)}${ei(112,408,38)}
 <g transform="translate(140 440) rotate(-14)"><rect x="-90" y="7" width="230" height="15" rx="7" fill="#0b1f4a" opacity=".3"/><rect x="-90" width="230" height="15" rx="7" fill="#d59a55"/><rect x="-90" width="230" height="6" rx="3" fill="#efc083"/></g></svg>`};
const IK={kamera:'<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.7"/>'};
const icon=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IK[n]}</svg>`;

/* ---------- Rezept aus Foto oder Text ---------- */
let seiten=[], uebergabe=null, liest=false, tesseract;
const KATWORT=[[/suppe|eintopf/i,'Suppe'],[/salat|knödel|klöße|rotkohl|rotkraut/i,'Salat & Beilage'],[/pudding|creme|crème|dessert|\beis\b|schmarrn|kompott|grütze|mousse/i,'Nachtisch'],[/kuchen|torte|plätzchen|kipferl|keks|brot|brötchen|stollen|gebäck|muffin|lebkuchen|waffel|makrone|zopf|stern/i,'Backen'],[/marmelade|müsli|frühstück/i,'Frühstück'],[/punsch|saft|likör|bowle|glühwein|limonade/i,'Getränk']];
const EINH='(?:g|gr|kg|ml|cl|dl|l|EL|TL|Ltr|Liter|Tassen?|Prisen?|Bund|Pck|Päckchen|Pfund|Pfd|Msp|Dosen?|Becher|Stück|Stk|Würfel|Zehen?|Scheiben?|Blatt|Tropfen|Gramm)';
const korr=s=>s.replace(/[|_~»«]/g,' ').replace(/^\s*(?:[•*·▪●°º—–=+-]\s*)+/,'').replace(/^(\d{2,3})\s?9(?=\s+[A-ZÄÖÜ])/,'$1 g').replace(/^(\d+)\s?(m1|mi)(?=\s)/,'$1 ml')
  .replace(/^(\d+)\s*[EF][L1I](?=\s)/,'$1 EL').replace(/^(\d+)\s*T[L1I](?=\s)/,'$1 TL').replace(new RegExp('^(\\d+)('+EINH+')(?=[.\\s])'),'$1 $2').replace(/\s+/g,' ').trim();
function gliedere(roh){
  const r={titel:'',von:'',kat:KAT[0],menge:4,einheit:'Portionen',zeit:'',zutaten:'',schritte:'',geschichte:''}, zut=[], body=[];
  let modus='', ueber=false;
  const zahlZeile=z=>RE.test(z)&&!/^\d{1,2}[.)]\s/.test(z), klein=z=>z.length<=28&&!/[.!?:]$/.test(z);
  for(const zeile of roh.replace(/\r/g,'').split('\n')){
    let z=korr(zeile);
    if((z.match(/[A-Za-zÄÖÜäöüß]/g)||[]).length<2){if(!z)body.push('');continue}
    const m=z.match(/(?:für\s+)?(?:ca\.?\s*|etwa\s+)?(\d+)\s*(Personen|Portionen|Stücke?|Stk|Gläser)\b/i), t=z.match(/(?:zeit|dauer)\D{0,20}(\d+)\s*(min|std|stunde)/i);
    if(t){r.zeit=t[1]*(/^m/i.test(t[2])?1:60);if(z.length<60)continue}
    if(m&&modus!=='s'&&z.length<60){r.menge=+m[1];r.einheit=/^st/i.test(m[2])?'Stück':m[2][0].toUpperCase()+m[2].slice(1).toLowerCase();z=z.replace(m[0],'').replace(/[():]/g,' ').trim();if(!z)continue}
    let k=z.match(/^(?:die\s+)?(?:zutaten(?:liste)?|man nehme|du brauchst)\b\s*:?\s*/i);if(k){modus='z';ueber=true;z=z.slice(k[0].length);if(!z)continue}
    k=z.match(/^(?:die\s+)?(?:zubereitung|anleitung|arbeitsschritte|so geht'?s|und so geht'?s)\b\s*:?\s*/i);if(k){modus='s';z=z.slice(k[0].length);if(!z)continue}
    if(!r.titel&&!modus&&!zahlZeile(z)&&z.length<80){r.titel=z===z.toUpperCase()?z.toLowerCase().replace(/(^|[\s-])\S/g,c=>c.toUpperCase()):z;continue}
    if(modus!=='s'){
      if(zahlZeile(z)){modus='z';zut.push(...z.split(/[,;]\s+(?=\d)/));continue}
      if(modus==='z'){
        if(!ueber&&zut.length&&!klein(z)||ueber&&(z.length>60||/\.$/.test(z)&&z.length>35))modus='s';
        else{if(/^[a-zäöü(]/.test(z)&&zut.length&&!/^(etwas|evtl|ein|n\.)/.test(z))zut[zut.length-1]+=' '+z;else zut.push(z);continue}
      }
    }
    body.push(z);
  }
  /* Zeilen zu Sätzen, Sätze zu Schritten */
  const nr=/^(?:schritt\s*)?\d{1,2}\s*[.):]\s+(?=\D)/i, abs=[];let neu=true;const nummeriert=body.filter(z=>nr.test(z)).length>1;
  for(let z of body){
    if(!z){if(abs.length&&/[.!?:]$/.test(abs[abs.length-1]))neu=!nummeriert;continue}
    if(nummeriert&&nr.test(z)){neu=true;z=z.replace(nr,'')}
    if(neu||!abs.length)abs.push(z);else{const a=abs[abs.length-1];abs[abs.length-1]=/[a-zäöüß]-$/.test(a)&&/^[a-zäöü]/.test(z)?a.slice(0,-1)+z:a+' '+z}
    neu=false;
  }
  const schritte=[];
  for(const a of abs){
    if(nummeriert||a.length<170){schritte.push(a);continue}
    let s='';for(const x of a.replace(/([.!?])\s+(?=[A-ZÄÖÜ])/g,(m,p,o,g)=>/(?:^|[\s.])(?:[A-Za-z]|ca|evtl|Pck|gestr|geh)$/.test(g.slice(0,o))?m:p+'\n').split('\n')){s+=(s?' ':'')+x;if(s.length>=80){schritte.push(s);s=''}}
    if(s)schritte.push(s);
  }
  r.zutaten=zut.join('\n');r.schritte=schritte.join('\n\n');
  r.kat=(KATWORT.find(([re])=>re.test(r.titel))||[0,KAT[0]])[1];
  return r;
}
const alsBild=src=>new Promise((ok,no)=>{const b=new Image();b.onload=()=>ok(b);b.onerror=()=>no(Error('Das Foto lässt sich nicht öffnen.'));b.src=src});
async function drehe(src){const b=await alsBild(src),c=document.createElement('canvas');c.width=b.height;c.height=b.width;const x=c.getContext('2d');x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(b,0,0);return c.toDataURL('image/jpeg',.88)}
/* Schatten und vergilbtes Papier herausrechnen: jedes Pixel durch die Helligkeit seiner Umgebung teilen */
async function klar(src){
  const b=await alsBild(src),f=Math.max(1,Math.min(2,1800/b.width)),w=Math.round(b.width*f),hh=Math.round(b.height*f),mk=(a,c)=>{const e=document.createElement('canvas');e.width=a;e.height=c;return e};
  const c=mk(w,hh),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0,w,hh);
  const k=mk(Math.max(1,w>>5),Math.max(1,hh>>5)),g=mk(w,hh),y=g.getContext('2d',{willReadFrequently:true});k.getContext('2d').imageSmoothingQuality='high';k.getContext('2d').drawImage(b,0,0,k.width,k.height);y.imageSmoothingQuality='high';y.drawImage(k,0,0,w,hh);
  const d=x.getImageData(0,0,w,hh),u=y.getImageData(0,0,w,hh).data,p=d.data;
  for(let i=0;i<p.length;i+=4){const l=p[i]*.3+p[i+1]*.59+p[i+2]*.11,n=u[i]*.3+u[i+1]*.59+u[i+2]*.11,v=Math.max(0,Math.min(255,(l/Math.max(n,1)-.45)*430));p[i]=p[i+1]=p[i+2]=v}
  x.putImageData(d,0,0);return c;
}
const ladeTesseract=()=>tesseract||(tesseract=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.integrity='sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F';s.crossOrigin='anonymous';s.onload=()=>ok(window.Tesseract);s.onerror=()=>{tesseract=null;s.remove();no(Error('Die Texterkennung braucht beim ersten Mal Internet.'))};document.head.append(s)}));
async function lesen(){
  if(liest||!seiten.length)return;liest=true;zeichne();let w,nr=0;
  const stand=(t,v)=>{const a=$('#lesestand'),p=$('#lesebalken');if(a)a.textContent=t;if(p)v===undefined?p.removeAttribute('value'):p.value=v};
  try{
    stand('Texterkennung wird geladen …');const T=await ladeTesseract();
    w=await T.createWorker('deu',1,{logger:m=>{if(m.status==='recognizing text')stand(`Seite ${nr} von ${seiten.length} wird gelesen …`,m.progress)},errorHandler:console.error});
    let t='',sicher=0;for(const s of seiten){nr++;const{data}=await w.recognize(await klar(s));t+=data.text+'\n';sicher+=data.confidence}
    sicher/=seiten.length;
    if((t.match(/[A-Za-zÄÖÜäöüß]{3,}/g)||[]).length<4)throw Error('Auf dem Foto war kein Text zu erkennen.');
    if(teile()[0]!=='foto')return;
    uebernehmen(gliedere(t),sicher<65?'unsicher':'ok');
  }finally{liest=false;w?.terminate();if(teile()[0]==='foto')zeichne()}
}
function uebernehmen(r,art){
  const alt=lies('entwurf-neu',null);
  if(alt&&(alt.titel||alt.zutaten||alt.schritte)&&!confirm('Es gibt noch ein angefangenes Rezept'+(alt.titel?' („'+alt.titel+'“)':'')+'. Soll das neue es ersetzen?'))return;
  if(r)merke('entwurf-neu',r);else weg('entwurf-neu');
  uebergabe={zettel:seiten.slice(),art};seiten=[];location.hash='#/neu';
}
const fotoSeite=()=>`<div class="w narrow"><h1>Rezept abfotografieren</h1>
 <div class="aufnahme"><p>Leg das Rezept flach hin, geh nah heran und achte auf gutes Licht. Mehrere Seiten gehen auch.</p>
 ${seiten.length?`<div class="seiten">${seiten.map((s,i)=>`<figure><img src="${h(s)}" alt="Seite ${i+1}"><div class="row" style="gap:6px"><button data-a="drehen" data-i="${i}" ${liest?'disabled':''}>Drehen</button><button data-a="seiteweg" data-i="${i}" ${liest?'disabled':''}>Entfernen</button></div></figure>`).join('')}</div>`:''}
 ${liest?'<div role="status"><strong id="lesestand">Texterkennung wird geladen …</strong><progress id="lesebalken" max="1"></progress></div>':`<div class="row"><label class="btn ${seiten.length?'':'pri'}">${icon('kamera')}${seiten.length?'Noch eine Seite':'Foto aufnehmen'}<input id="k-kamera" type="file" accept="image/*" capture="environment"></label><label class="btn">Aus Fotos wählen<input id="k-galerie" type="file" accept="image/*" multiple></label></div>
 ${seiten.length?'<div class="row"><button class="pri" data-a="lesen">Text erkennen</button><button data-a="nurfoto">Selbst abtippen, Foto behalten</button></div>':''}`}</div>
 <section class="b"><h2>Handgeschrieben?</h2><p>Gedruckte Rezepte liest die App selbst. Bei Handschrift hilft dein Handy: Öffne das Foto in der Fotos-App oder in Google Lens, kopiere dort den Text und füge ihn hier ein. Die App ordnet dann Zutaten und Schritte.</p>
 <label class="f">Kopierter Text<textarea id="k-text" rows="5"></textarea></label><div><button data-a="texteinfuegen">Rezept daraus machen</button></div></section></div>`;

/* ---------- Ansichten ---------- */
const finde=id=>rezepte.find(r=>r.id===id);
const cover=()=>{const m=meta();return `<header class="cover"><div class="in"><div><h1>${h(m.titel)}</h1>${m.widmung?`<p>${h(m.widmung)}</p>`:''}</div>${tisch()}</div></header>`};
const karten=()=>{
  const q=suche.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const l=rezepte.filter(r=>(!filter||(filter==='fav'?fav.includes(r.id):r.kat===filter))&&q.every(w=>[r.titel,r.von,r.kat,r.geschichte,...r.zutaten].join(' ').toLowerCase().includes(w)));
  return l.length?`<div class="grid">${l.map(r=>`<a href="#/r/${encodeURIComponent(r.id)}">${bild(r)}<div><h3>${h(r.titel)}</h3><p class="meta">${h([r.von&&'von '+r.von,dauer(r.zeit)].filter(Boolean).join(' · ')||r.kat)}</p></div></a>`).join('')}</div>`
  :`<p class="empty">${filter==='fav'&&!q.length?'Noch keine Lieblinge. Öffne ein Rezept und tippe auf „Merken“.':'Kein Rezept gefunden.'}</p>`};
const leer=()=>`<div class="w"><div class="wahl"><a href="#/foto"><svg viewBox="0 0 210 170" aria-hidden="true"><g transform="translate(95 18) rotate(9)"><rect x="5" y="7" width="92" height="122" fill="#182a5c" opacity=".2"/><rect width="92" height="122" fill="#fff"/><path d="M12 22H64" stroke="#d8392b" stroke-width="7"/><path d="M12 42H78M12 56H70M12 70H76M12 84H60M12 98H72" stroke="#8fa3d1" stroke-width="4"/></g><path d="M62 38V22H78M170 22H190V38M62 128V146H78M190 128V146H172" fill="none" stroke="#182a5c" stroke-width="6" stroke-linecap="round"/></svg><h2>Altes Rezept abfotografieren</h2><p>Die App liest den Text und ordnet Zutaten und Schritte.</p></a>
 <a href="#/neu"><svg viewBox="0 0 210 170" aria-hidden="true"><g transform="translate(128 92) rotate(40)"><rect x="-10" y="-82" width="28" height="118" fill="#182a5c" opacity=".2"/><rect x="-14" y="-88" width="28" height="112" fill="#1d4fa3"/><rect x="-14" y="-88" width="10" height="112" fill="#4a7fd6"/><rect x="-14" y="-98" width="28" height="14" fill="#d8392b"/><path d="M-14 24H14L0 58Z" fill="#f0c79c"/><path d="M-5 46H5L0 58Z" fill="#182a5c"/></g></svg><h2>Rezept selbst eintragen</h2><p>Mit Foto vom Gericht und der Geschichte dazu.</p></a></div></div>`;
const start=()=>{if(!rezepte.length)return cover()+leer();const k=KAT.filter(k=>rezepte.some(r=>r.kat===k));if(filter&&filter!=='fav'&&!k.includes(filter))filter='';
  return cover()+`<div class="w"><div class="tools"><input id="suche" type="search" placeholder="Rezept oder Zutat suchen" aria-label="Rezept oder Zutat suchen" value="${h(suche)}"><div class="chips">${[['','Alle'],['fav','Lieblinge'],...k.map(x=>[x,x])].map(([v,t])=>`<button data-a="filter" data-v="${h(v)}" aria-pressed="${filter===v}">${h(t)}</button>`).join('')}</div></div><div id="karten">${karten()}</div></div>`};
const mengen=r=>portionen[r.id]||r.menge;
const inhalt=r=>{const p=mengen(r),f=p/r.menge,ha=haken[r.id]||[],[fa,ta]=ART[r.kat];return `
 <header class="kopf" style="--f:${fa};--t:${ta}"><div class="in"><div class="tx"><h1>${h(r.titel)}</h1><p class="meta">${h([r.von&&'von '+r.von,r.kat,dauer(r.zeit)].filter(Boolean).join(' · '))}</p>
 <div class="row">${r.schritte.length?'<button class="pri" data-a="kochen">Jetzt kochen</button>':''}<button data-a="fav" aria-pressed="${fav.includes(r.id)}">${fav.includes(r.id)?'Gemerkt ♥':'Merken ♡'}</button><a class="btn" href="#/r/${encodeURIComponent(r.id)}/bearbeiten">Bearbeiten</a></div></div>${bild(r)}</div></header>
 ${r.geschichte?`<div class="w story"><p>${h(r.geschichte)}</p></div>`:''}
 <div class="w cols">${r.zutaten.length?`<div class="zettel"><h2>Zutaten</h2><div class="row" style="margin-top:16px"><button class="step" data-a="minus" aria-label="Weniger">−</button><span class="port">${zeig(p)} ${h(r.einheit)}</span><button class="step" data-a="plus" aria-label="Mehr">+</button></div>
 <ul class="ing">${r.zutaten.map((z,i)=>`<li><label><input type="checkbox" data-h="${i}" ${ha.includes(i)?'checked':''}><span>${h(skal(z,f))}</span></label></li>`).join('')}</ul><button data-a="einkaufen">Auf die Einkaufsliste</button></div>`:''}
 ${r.schritte.length?`<div><h2>Zubereitung</h2><ol class="steps" style="margin-top:22px">${r.schritte.map(s=>`<li>${h(s)}</li>`).join('')}</ol></div>`:''}</div>
 ${r.zettel.length?`<div class="w orig"><h2>Das Original</h2><div class="row">${r.zettel.map((z,i)=>`<button data-a="gross" data-i="${i}" aria-label="Original Seite ${i+1} groß ansehen"><img src="${h(z)}" alt=""></button>`).join('')}</div></div>`:''}`};
const zeitIn=s=>{const m=s.match(/(\d+(?:,\d+)?)(?:\s*(?:bis|-|–)\s*\d+(?:,\d+)?)?\s*(Minuten?|Min\b|Stunden?|Std\b)/i);return m?Math.round(parseFloat(m[1].replace(',','.'))*(/^s/i.test(m[2])?60:1)):0};
const kochen=r=>{const s=r.schritte[schritt],m=zeitIn(s);return `<div class="cook"><div class="row"><strong>Schritt ${schritt+1} von ${r.schritte.length}</strong><button data-a="ende">Beenden</button></div><div class="txt"><div>${h(s)}</div>${m?`<button data-a="timer" data-m="${m}">Timer ${h(dauer(m))} starten</button>`:''}</div><div class="row nav"><button data-a="vor" data-d="-1" ${schritt?'':'disabled'}>Zurück</button><button data-a="${schritt<r.schritte.length-1?'vor':'ende'}" data-d="1">${schritt<r.schritte.length-1?'Weiter':'Fertig'}</button></div></div>`};
const formular=r=>{const e=lies('entwurf-'+(r?r.id:'neu'),null),v={kat:KAT[0],menge:4,einheit:'Portionen',...(r||{})};v.zutaten=(v.zutaten||[]).join('\n');v.schritte=(v.schritte||[]).join('\n\n');if(e)Object.assign(v,e);
 return `<form class="w" id="form" data-id="${h(r?r.id:'')}"><h1>${r?'Rezept bearbeiten':'Neues Rezept'}</h1>
 ${!r&&zettel.length?`<div class="hinweis"><p>${scanArt==='ok'?'<strong>Text erkannt.</strong> Vergleiche bitte kurz mit dem Original, vor allem die Mengen.':scanArt==='unsicher'?'<strong>Schwer zu lesen.</strong> Vieles dürfte falsch sein. Verbessere es hier, oder kopiere den Text mit der Fotos-App oder Google Lens und füge ihn unter „Foto“ ein.':'<strong>Das Original bleibt beim Rezept.</strong> Du kannst es hier in Ruhe abtippen.'}</p>${zettel.map(z=>`<img src="${h(z)}" alt="Originalrezept">`).join('')}</div>`:!r?'<div><a class="btn" href="#/foto">'+icon('kamera')+'Lieber abfotografieren</a></div>':''}
 <label class="f">Name<input id="f-titel" name="titel" required maxlength="200" value="${h(v.titel)}"></label>
 <label class="f">Von wem ist das Rezept?<input id="f-von" name="von" maxlength="100" placeholder="z. B. Oma" value="${h(v.von)}"></label>
 <label class="f">Art<select id="f-kat" name="kat">${KAT.map(k=>`<option ${k===v.kat?'selected':''}>${h(k)}</option>`).join('')}</select></label>
 <div class="three"><label class="f">Menge<input id="f-menge" name="menge" type="number" min="0.5" step="0.5" required value="${h(v.menge)}"></label><label class="f">Einheit<input id="f-einheit" name="einheit" maxlength="40" value="${h(v.einheit)}"></label><label class="f">Minuten<input id="f-zeit" name="zeit" type="number" min="0" value="${h(v.zeit||'')}"></label></div>
 <label class="f">Zutaten<small>Eine pro Zeile, die Menge zuerst: 250 g Mehl</small><textarea id="f-zutaten" name="zutaten" rows="9">${h(v.zutaten)}</textarea></label>
 <label class="f">Zubereitung<small>Zwischen zwei Schritten eine Leerzeile lassen. Steht eine Zeit im Text („20 Minuten“), gibt es dafür beim Kochen einen Timer.</small><textarea id="f-schritte" name="schritte" rows="11">${h(v.schritte)}</textarea></label>
 <label class="f">Geschichte dazu<small>Wer hat es gekocht, zu welchem Anlass?</small><textarea id="f-geschichte" name="geschichte" rows="3">${h(v.geschichte)}</textarea></label>
 <label class="f">Foto vom Gericht<input id="f-foto" type="file" accept="image/*"></label><div id="prev">${vorschau()}</div>
 ${r&&zettel.length?`<div class="f">Originalrezept<div class="seiten">${zettel.map((z,i)=>`<figure><img src="${h(z)}" alt="Seite ${i+1}"><button type="button" data-a="zettelweg" data-i="${i}">Entfernen</button></figure>`).join('')}</div></div>`:''}
 <div class="row"><button class="pri" type="submit">Speichern</button><button type="button" data-a="abbrechen">Abbrechen</button>${r?'<button type="button" class="warn" data-a="loeschen">Rezept löschen</button>':''}</div></form>`};
const vorschau=()=>foto?`<img class="pic prev" src="${h(foto)}" alt="Gewähltes Foto"><button type="button" data-a="fotoweg" style="margin-top:10px">Foto entfernen</button>`:'';
const einkaufSeite=()=>`<div class="w narrow"><h1>Einkaufsliste</h1><form id="eform" style="padding:0;display:flex;gap:10px"><input id="e-neu" aria-label="Eintrag hinzufügen" placeholder="Was fehlt noch?" autocomplete="off"><button class="pri">Hinzufügen</button></form>
 ${einkauf.length?`<div class="zettel"><ul class="ing" style="margin-top:0">${einkauf.map((e,i)=>`<li><label><input type="checkbox" data-e="${i}" ${e.ok?'checked':''}><span>${h(e.t)}${e.r?` <small class="meta">${h(e.r)}</small>`:''}</span></label></li>`).join('')}</ul><div class="row"><button data-a="eweg">Erledigte entfernen</button><button data-a="eleer">Liste leeren</button></div></div>`:'<p class="meta">Die Liste ist leer. In jedem Rezept kannst du die Zutaten mit einem Tipp hierher übernehmen.</p>'}</div>`;
const alsApp=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const buchSeite=()=>{const m=meta();return `<div class="w narrow"><h1>Unser Buch</h1>
 ${alsApp()?'':`<div class="hinweis"><h2>Als App aufs Handy</h2><p>${/iPhone|iPad|Macintosh/.test(navigator.userAgent)?'In Safari auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.':'Im Browser-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.'} Am besten, bevor du Rezepte einträgst: Auf dem iPhone hat die App einen eigenen Speicher.</p></div>`}
 <form id="mform" style="padding:0"><label class="f">Titel<input id="m-titel" name="titel" maxlength="100" value="${h(m.titel)}"></label><label class="f">Widmung<textarea id="m-widmung" name="widmung" rows="3" maxlength="600">${h(m.widmung)}</textarea></label><div><button class="pri">Titelseite speichern</button></div></form>
 <section class="b"><h2>Sichern und weitergeben</h2><p>Eure Rezepte liegen nur auf diesem Gerät. Mit der Sicherungsdatei kommen sie auf ein anderes und gehen nicht verloren.</p><div class="row"><button data-a="sichern">Sicherung speichern</button><label class="btn">Sicherung einlesen<input id="imp" type="file" accept=".json,application/json"></label></div></section></div>`};

/* ---------- Navigation ---------- */
const teile=()=>location.hash.replace(/^#\/?/,'').split('/').map(x=>{try{return decodeURIComponent(x)}catch{return x}});
const aktuell=()=>finde(teile()[1]);
async function licht(an){try{if(an&&!wach&&navigator.wakeLock){wach=await navigator.wakeLock.request('screen');wach.addEventListener('release',()=>wach=null)}else if(!an&&wach)await wach.release()}catch{}}
function zeichne(oben){
  const[a,b,c]=teile(),r=a==='r'?finde(b):null;let s;
  if(a==='r'&&!r)s='<div class="w narrow"><h1>Rezept nicht gefunden</h1><a href="#/">Zu allen Rezepten</a></div>';
  else if(r)s=c==='bearbeiten'?formular(r):c==='kochen'&&r.schritte.length?(schritt=Math.min(schritt,r.schritte.length-1),kochen(r)):inhalt(r);
  else s=a==='neu'?formular():a==='einkauf'?einkaufSeite():a==='buch'?buchSeite():a==='foto'?fotoSeite():start();
  app.innerHTML=s;licht(c==='kochen');document.title=r?r.titel:meta().titel;
  document.querySelectorAll('nav a').forEach(l=>{const z=l.getAttribute('href').slice(2);z===(a==='r'?'':a)?l.setAttribute('aria-current','page'):l.removeAttribute('aria-current')});
  if(oben)scrollTo(0,0);
}
const anhang=r=>{foto=r?.foto||'';zettel=[...(r?.zettel||[])]};
let listenPos=0,vorher='';
addEventListener('scroll',()=>{if(!teile()[0])listenPos=scrollY},{passive:true});
addEventListener('hashchange',()=>{const[a,b,c]=teile();if(c==='bearbeiten')anhang(finde(b));if(a==='neu'){foto='';zettel=uebergabe?.zettel||[];scanArt=uebergabe?.art||'';uebergabe=null}if(c==='kochen')schritt=0;const p=listenPos;zeichne(true);if(!a&&vorher==='r')scrollTo(0,p);vorher=a});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&teile()[2]==='kochen')licht(true)});

/* ---------- Timer ---------- */
let timer=[],ton;
const pieps=()=>{if(!ton)return;for(let i=0;i<3;i++){const o=ton.createOscillator(),g=ton.createGain(),t=ton.currentTime+i*.35;o.frequency.value=880;g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.connect(g).connect(ton.destination);o.start(t);o.stop(t+.3)}};
const tick=()=>{const n=Date.now();$('#timers').innerHTML=timer.map((t,i)=>{const s=Math.max(0,Math.ceil((t.bis-n)/1000));return `<button data-a="tstopp" data-i="${i}" class="${s?'':'done'}" aria-label="Timer beenden">${s?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):'Fertig: '+h(t.n)}</button>`}).join('');if(timer.some(t=>t.bis<=n)&&Math.floor(n/1000)%2)pieps()};
setInterval(()=>{if(timer.length)tick()},1000);

/* ---------- Aktionen ---------- */
const setzeMenge=(r,d)=>{const m=mengen(r),st=r.menge>=20?5:1;portionen[r.id]=Math.max(st===1?1:5,Math.round((m+d*st)*2)/2);zeichne()};
const A={
 filter(e){filter=e.dataset.v;document.querySelectorAll('.chips button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===filter));$('#karten').innerHTML=karten()},
 fav(){const id=aktuell().id;fav=fav.includes(id)?fav.filter(x=>x!==id):[...fav,id];merke('fav',fav);zeichne()},
 plus(){setzeMenge(aktuell(),1)},minus(){setzeMenge(aktuell(),-1)},
 lesen,
 async drehen(e){const i=+e.dataset.i;seiten[i]=await drehe(seiten[i]);zeichne()},
 seiteweg(e){seiten.splice(+e.dataset.i,1);zeichne()},
 nurfoto(){uebernehmen(null,'foto')},
 texteinfuegen(){const t=$('#k-text').value.trim();if(!t){toast('Füge zuerst den Text ein.');return}uebernehmen(gliedere(t),'ok')},
 zettelweg(e){zettel.splice(+e.dataset.i,1);const f=$('#form');merke('entwurf-'+f.dataset.id,Object.fromEntries(new FormData(f)));zeichne()},
 gross(e){const d=document.createElement('dialog'),b=new Image(),z=document.createElement('button');b.src=aktuell().zettel[e.dataset.i];b.alt='Originalrezept';z.textContent='Schließen';d.append(b,z);d.onclick=()=>d.close();d.onclose=()=>d.remove();document.body.append(d);d.showModal()},
 kochen(){ton=ton||new(window.AudioContext||window.webkitAudioContext)();ton.resume();location.hash+='/kochen'},
 ende(){location.hash='#/r/'+encodeURIComponent(teile()[1])},
 vor(e){schritt+=+e.dataset.d;zeichne()},
 timer(e){ton=ton||new(window.AudioContext||window.webkitAudioContext)();ton.resume();timer.push({bis:Date.now()+e.dataset.m*60000,n:aktuell().titel});tick()},
 tstopp(e){const t=timer[e.dataset.i];if(t&&(t.bis<=Date.now()||confirm('Diesen Timer beenden?'))){timer=timer.filter(x=>x!==t);tick()}},
 einkaufen(){const r=aktuell(),f=mengen(r)/r.menge,ha=haken[r.id]||[],neu=r.zutaten.filter((z,i)=>!ha.includes(i));einkauf.push(...neu.map(z=>({t:skal(z,f),r:r.titel,ok:false})));merke('einkauf',einkauf);toast(neu.length+' Zutaten auf der Einkaufsliste')},
 eweg(){einkauf=einkauf.filter(e=>!e.ok);merke('einkauf',einkauf);zeichne()},
 eleer(){if(confirm('Die ganze Einkaufsliste leeren?')){einkauf=[];merke('einkauf',einkauf);zeichne()}},
 fotoweg(){foto='';$('#prev').innerHTML=''},
 abbrechen(){const id=$('#form').dataset.id,k='entwurf-'+(id||'neu');if(lies(k,null)&&!confirm('Änderungen verwerfen?'))return;weg(k);location.hash=id?'#/r/'+encodeURIComponent(id):'#/'},
 async loeschen(){const r=aktuell();if(!confirm('„'+r.titel+'“ wirklich löschen?'))return;await entferne([r]);location.hash='#/';toast('Rezept gelöscht')},
 async sichern(){const d={meta:meta(),rezepte:rezepte.map(({ausBuch,geaendert,...r})=>r)},t=new Date(),n=`familienkochbuch-${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}.json`,b=new Blob([JSON.stringify(d,null,1)],{type:'application/json'});
  const u=URL.createObjectURL(b),l=document.createElement('a');l.href=u;l.download=n;l.click();setTimeout(()=>URL.revokeObjectURL(u),9000);toast('Sicherung mit '+rezepte.length+' Rezepten gespeichert')}
};
async function entferne(l){await dbDo('readwrite',s=>{l.forEach(r=>s.delete(r.id))});merke('geloescht',[...new Set([...lies('geloescht',[]),...l.filter(r=>r.ausBuch).map(r=>r.id)])]);await laden()}
const fehler=e=>{console.error(e);toast('Das hat nicht geklappt: '+(e?.message||e))};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)Promise.resolve().then(()=>A[b.dataset.a](b)).catch(fehler)});
document.addEventListener('input',e=>{
  if(e.target.id==='suche'){suche=e.target.value;$('#karten').innerHTML=karten()}
  const f=e.target.closest('#form');if(f&&e.target.name)merke('entwurf-'+(f.dataset.id||'neu'),Object.fromEntries(new FormData(f)));
});
async function verkleinern(datei,max=1280){const b=await createImageBitmap(datei,{imageOrientation:'from-image'}),f=Math.min(1,max/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.round(b.width*f);c.height=Math.round(b.height*f);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82)}
document.addEventListener('change',async e=>{const t=e.target;try{
  if(t.dataset.h!==undefined){const id=aktuell().id,i=+t.dataset.h;haken[id]=(haken[id]||[]).filter(x=>x!==i);if(t.checked)haken[id].push(i)}
  if(t.dataset.e!==undefined){einkauf[t.dataset.e].ok=t.checked;merke('einkauf',einkauf)}
  if(t.id==='f-foto'&&t.files[0]){try{foto=await verkleinern(t.files[0])}catch{throw Error('Dieses Bildformat kann der Browser nicht lesen. Bitte JPG oder PNG nehmen.')}$('#prev').innerHTML=vorschau()}
  if((t.id==='k-kamera'||t.id==='k-galerie')&&t.files.length){for(const f of [...t.files].slice(0,8-seiten.length)){try{seiten.push(await verkleinern(f,2000))}catch{throw Error('Dieses Bildformat kann der Browser nicht lesen. Bitte JPG oder PNG nehmen.')}}zeichne()}
  if(t.id==='imp'&&t.files[0]){let d;try{d=JSON.parse(await t.files[0].text())}catch{throw Error('Das ist keine Sicherungsdatei.')}
    if(!Array.isArray(d?.rezepte))throw Error('Das ist keine Sicherungsdatei.');
    const l=d.rezepte.map(r=>({...sauber(r),ausBuch:finde(r.id)?.ausBuch||false,geaendert:Date.now()})),alt=l.filter(r=>finde(r.id)).length;
    if(!confirm(l.length+' Rezepte einlesen?'+(alt?' '+alt+' davon gibt es hier schon, sie werden ersetzt.':'')))return void(t.value='');
    await dbDo('readwrite',s=>{l.forEach(r=>s.put(r))});if(d.meta)merke('meta',{titel:text(d.meta.titel,100),widmung:text(d.meta.widmung,600)});await laden();zeichne();toast(l.length+' Rezepte eingelesen')}
}catch(x){fehler(x)}});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f));try{
  if(f.id==='eform'){const v=$('#e-neu').value.trim();if(v){einkauf.push({t:v,ok:false});merke('einkauf',einkauf);zeichne();$('#e-neu').focus()}}
  if(f.id==='mform'){merke('meta',{titel:d.titel.trim()||'Unser Familien-Kochbuch',widmung:d.widmung.trim()});zeichne();toast('Titelseite gespeichert')}
  if(f.id==='form'){const alt=finde(f.dataset.id),zeilen=(s,re)=>s.replace(/\r/g,'').split(re).map(x=>x.trim()).filter(Boolean);
    const r=sauber({...d,id:alt?.id,titel:d.titel.trim(),von:d.von.trim(),zutaten:zeilen(d.zutaten,/\n/),schritte:zeilen(d.schritte,/\n\s*\n/),foto,zettel,ausBuch:alt?.ausBuch,geaendert:Date.now()});
    await dbDo('readwrite',s=>s.put(r));weg('entwurf-'+(f.dataset.id||'neu'));delete portionen[r.id];delete haken[r.id];await laden();navigator.storage?.persist?.();location.hash='#/r/'+encodeURIComponent(r.id);toast('Rezept gespeichert')}
}catch(x){fehler(x)}});

(async()=>{try{db=await oeffne();await abgleich()}catch(e){rezepte=(BUCH.rezepte||[]).map(sauber);fehler(Error('Der Browser erlaubt hier kein Speichern.'))}
  const[a,b,c]=teile();if(c==='bearbeiten')anhang(finde(b));vorher=a;zeichne();
  if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
}
