/* Zenith Music — repertório da igreja: cifras com troca de tom, listas do culto/ensaio,
   modo apresentação e ligação com a banda virtual. Usa ZM (escola.js). */
(function(){
const $=q=>document.querySelector(q);
const TONS=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'],TONSm=['Cm','C#m','Dm','Ebm','Em','Fm','F#m','Gm','G#m','Am','Bbm','Bm'];
const normTom=t=>{const pc=ZM.pcOf(t);if(pc<0)return null;return /m$/.test(t)?TONSm[pc]:TONS[pc]};
const ESTILOS=[['balada','Balada / louvor'],['pop','Pop'],['rock','Rock'],['hino','Hino 4/4'],['valsa','Valsa 3/4'],['marcha','Marcha 2/4'],['samba','Samba'],['baiao','Baião'],['gospel','Gospel'],['seis8','Louvor 6/8']];
let DB={musicas:[],listas:[],pode:false},FS=+(localStorage.getItem('zm-rp-fs')||18),scrollT=null;
const CH_RE=/^[A-G][#b]?(?:maj|min|m|M|dim|aug|sus|add|°|ø|\+|-)*(?:\d{1,2})?(?:M|maj|sus\d?|add\d{1,2}|\d{1,2}|\([#b+\-]?\d{1,2}(?:[,/][#b+\-]?\d{1,2})*\)|[#b+\-]\d{1,2})*(?:\/[A-G][#b]?)?$/;
const isChord=t=>CH_RE.test(t)&&!!ZM.parseChord(t.replace(/[()]/g,'').replace(/M(?=7)/,'maj'));
const isChordLine=l=>{const t=l.trim().split(/\s+/).filter(Boolean);return t.length>0&&t.every(x=>isChord(x)||/^[|%x\-–/.()]+$/.test(x)||/^\(?\d?x\)?$/i.test(x)||isChord(x.replace(/^\(+/,'').replace(/\)+$/,'')))&&t.some(x=>isChord(x)||isChord(x.replace(/^\(+/,'').replace(/\)+$/,'')))};
const isTab=l=>/^\s*[A-Ga-g][#b]?\s*\|[-0-9hpbr\/\\~x|() ]{6,}/.test(l);
const semis=(a,b)=>((ZM.pcOf(b)-ZM.pcOf(a))%12+12)%12;
const tr=(c,n,flat)=>n?c.replace(/[A-G][#b]?/g,(r,i,s)=>i===0||s[i-1]==='/'?(flat?ZM.NF:ZM.NL)[(ZM.pcOf(r)+n+120)%12]:r):c;
const flatFor=tom=>ZM.usaBemol(tom)||/b/.test(tom);
/* cifra em blocos: {tipo:'sec'|'par'|'txt', acordes, letra} já transpostos */
function render(cifra,n,flat){const out=[];const L=ZM.normCifra(cifra).split('\n');
  /* transpõe uma linha de acordes mantendo as colunas (parênteses soltos ficam como estão) */
  const trLine=l=>{let s='',col=0;l.replace(/(\s*)(\S+)/g,(x,sp,tok)=>{col+=sp.length;const a=(tok.match(/^\(+/)||[''])[0],z=(tok.match(/\)+$/)||[''])[0],core=tok.slice(a.length,tok.length-z.length);const c=isChord(tok)?tr(tok,n,flat):isChord(core)?a+tr(core,n,flat)+z:tok;if(s.length>col)s+=' ';else s+=' '.repeat(col-s.length);s+=c;col+=tok.length;return x});return s};
  for(let i=0;i<L.length;i++){let l=L[i];if(/^\{.*\}$/.test(l.trim()))continue;
    /* tablatura: junta as linhas (e os acordes escritos em cima) num bloco que rola de lado, sem quebrar */
    {let k=i;if(isChordLine(l)){k=i+1;while(k<L.length&&!L[k].trim())k++}if(k<L.length&&isTab(L[k])&&(k===i||isChordLine(l))){const ls=[];if(k!==i)ls.push(l);let j=k;while(j<L.length&&(isTab(L[j])||(L[j].trim()&&isChordLine(L[j])&&j+1<L.length&&isTab(L[j+1]))))ls.push(L[j++]);out.push({tipo:'tab',t:ls.join('\n'),n});i=j-1;continue}}
    /* "[Intro] D  D4  D" : título da parte + acordes */
    {const m=/^\s*\[([^\]]+)\]\s+(\S.*)$/.exec(l);if(m&&!isChord(m[1])&&isChordLine(m[2])){out.push({tipo:'sec',t:m[1]});out.push({tipo:'par',a:trLine(m[2].trim()),l:''});continue}}
    const sec=/^\s*\[([^\]]+)\]\s*$/.exec(l);if(sec&&!isChord(sec[1])){out.push({tipo:'sec',t:sec[1]});continue}
    if(/\[[^\]]+\]/.test(l)){/* formato [G]letra */let ac='',le='';const re=/\[([^\]]+)\]/g;let last=0,m;while((m=re.exec(l))){le+=l.slice(last,m.index);const c=tr(m[1],n,flat);if(ac.length>le.length)le+=' '.repeat(ac.length-le.length);ac+=' '.repeat(Math.max(0,le.length-ac.length))+c+' ';last=re.lastIndex}le+=l.slice(last);out.push({tipo:'par',a:ac.trimEnd(),l:le});continue}
    if(isChordLine(l)){/* linha de acordes acima da letra: troca mantendo a coluna */const s=trLine(l);
      const nx=L[i+1];if(nx!==undefined&&nx.trim()&&!isChordLine(nx)&&!/\[[^\]]+\]/.test(nx)&&!/^\s*\[[^\]]+\]\s*$/.test(nx)){out.push({tipo:'par',a:s,l:nx});i++}else out.push({tipo:'par',a:s,l:''});continue}
    out.push({tipo:'txt',t:l})}
  return out}
function chordsOf(cifra){const s=[];for(const b of render(cifra,0,false))if(b.tipo==='par')for(const t of b.a.split(/\s+/))if(isChord(t)&&!s.includes(t))s.push(t);return s}
/* acorde + letra quebrando por palavra: cada acorde fica em cima da sílaba certa e a linha quebra entre as palavras, sem cortar nada */
function parEl(a,l){const d=ZM.el('div',{class:'lw'}),ch=[];a.replace(/\S+/g,(m,k)=>{ch.push([k,m]);return m});
  /* a palavra é a unidade: cada palavra (com os espaços depois dela) leva em cima os acordes que caem nela, na coluna certa */
  const W=[];l.replace(/\S+\s*/g,(m,k)=>{W.push([k,k+m.length,m]);return m});if(!W.length)W.push([0,0,'']);W[0][2]=l.slice(0,W[0][0])+W[0][2];W[0][0]=0;
  const fim=W[W.length-1][1];for(const [p,c] of ch)if(p>=fim){W.push([p,p+c.length+1,''])}
  for(const [s0,e0,tx] of W){let row='';for(const [p,c] of ch){if(p<s0||p>=e0)continue;const off=Math.max(p-s0,row.length?row.length+1:0);row=row.padEnd(off,' ')+c}
    const sg=ZM.el('span',{class:'sg'});sg.append(ZM.el('i',{text:row||' '}),document.createTextNode(tx||' '));d.append(sg)}return d}
function blocksEl(B){const w=ZM.el('div',{class:'cifra',style:'font-size:'+FS+'px'});for(const b of B){if(b.tipo==='sec')w.append(ZM.el('div',{class:'sec',text:b.t}));else if(b.tipo==='tab'){const d=ZM.el('div',{class:'tabb'});d.append(ZM.el('pre',{text:b.t}));if(b.n)d.append(ZM.el('small',{class:'note',text:'Tablatura no tom original da música.'}));w.append(d)}else if(b.tipo==='par'&&b.l&&b.l.trim()){w.append(parEl(b.a||'',b.l))}else if(b.tipo==='par'){const d=ZM.el('div',{class:'par'});d.append(ZM.el('div',{class:'ac',text:b.a||' '}));if(b.l)d.append(ZM.el('div',{class:'le',text:b.l}));w.append(d)}else w.append(ZM.el('div',{class:'le',text:b.t||' '}))}return w}
/* sugestão de capotraste para o violão */
const CAPO_TONS=['C','G','D','A','E','Am','Em','Dm'];
function capo(tom){const mi=/m$/.test(tom);if(CAPO_TONS.includes(tom))return null;for(let c=1;c<=7;c++)for(const t of CAPO_TONS){if(/m$/.test(t)!==mi)continue;if((ZM.pcOf(t)+c)%12===ZM.pcOf(tom))return{c,t}}return null}

async function load(){try{const r=await fetch('/api/repertorio',{credentials:'same-origin'});if(r.ok){DB=await r.json();try{localStorage.setItem('zm-rep',JSON.stringify(DB))}catch(e){}}else throw 0}catch(e){/* sem internet: usa a última cópia */try{const c=JSON.parse(localStorage.getItem('zm-rep')||'null');if(c)DB=Object.assign(c,{pode:false})}catch(x){}}route()}
async function api(u,m,b){const r=await fetch(u,{method:m,credentials:'same-origin',headers:{'Content-Type':'application/json'},body:b?JSON.stringify(b):undefined});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.erro||'Erro');return j}
function hashp(){const o={};location.hash.slice(1).split('&').forEach(kv=>{const [k,v]=kv.split('=');if(k)o[k]=decodeURIComponent(v||'')});return o}
function route(){stopScroll();const h=hashp(),p=$('#pl');p.innerHTML='';
  if(h.m)return viewSong(p,DB.musicas.find(x=>x.id===h.m),h.t,h.l,+h.i||0);if(h.l)return viewList(p,DB.listas.find(x=>x.id===h.l));if('editar' in h)return editSong(p,DB.musicas.find(x=>x.id===h.editar));if('novalista' in h||h.editlista)return editList(p,DB.listas.find(x=>x.id===h.editlista));
  if('listas' in h)return home(p,'listas');home(p,'musicas')}
addEventListener('hashchange',route);

function home(p,tab){p.append(ZM.el('h1',{text:'Repertório'}),ZM.el('p',{class:'lead',text:'As músicas da igreja com cifra, troca de tom com um toque e as listas do culto e dos ensaios. Toque numa música para abrir.'}));
  const tb=ZM.el('div',{class:'vw'});[['musicas','Músicas ('+DB.musicas.length+')'],['listas','Listas do culto ('+DB.listas.length+')']].forEach(([k,t])=>{const b=ZM.el('button',{'aria-pressed':String(tab===k),text:t});b.addEventListener('click',()=>location.hash=k==='listas'?'listas':'');tb.append(b)});
  const top=ZM.el('div',{class:'row',style:'justify-content:space-between'},tb);if(DB.pode)top.append(tab==='listas'?ZM.el('a',{class:'btn pri',href:'#novalista',text:'+ Nova lista'}):ZM.el('a',{class:'btn pri',href:'#editar',text:'+ Nova música'}));p.append(top);
  if(tab==='listas'){const L=ZM.el('div',{class:'grid'});if(!DB.listas.length)L.append(ZM.el('p',{class:'note',text:DB.pode?'Nenhuma lista ainda. Crie a lista do próximo culto ou ensaio.':'Nenhuma lista publicada ainda.'}));
    for(const l of DB.listas){const a=ZM.el('a',{class:'card2',href:'#l='+l.id});a.append(ZM.el('b',{text:l.nome}),ZM.el('small',{text:(l.data?fmtD(l.data)+' · ':'')+l.itens.length+' música(s)'}),ZM.el('span',{class:'note',text:l.itens.map(i=>(DB.musicas.find(m=>m.id===i.musica)||{}).titulo).filter(Boolean).join(' · ')}));L.append(a)}p.append(L);return}
  const q=ZM.el('input',{type:'search',placeholder:'Buscar por título, autor, tom ou etiqueta',class:'busca'});p.append(q);const L=ZM.el('div',{class:'grid'});p.append(L);
  const draw=()=>{L.innerHTML='';const s=q.value.trim().toLowerCase();const M=DB.musicas.filter(m=>!s||(m.titulo+' '+m.autor+' '+m.tom+' '+m.tags).toLowerCase().includes(s));
    if(!M.length)L.append(ZM.el('p',{class:'note',text:DB.musicas.length?'Nada encontrado.':DB.pode?'Nenhuma música ainda. Toque em "+ Nova música" e cole a cifra.':'O repertório ainda está vazio. Seu professor vai adicionar as músicas.'}));
    for(const m of M){const a=ZM.el('a',{class:'card2',href:'#m='+m.id});a.append(ZM.el('b',{text:m.titulo}),ZM.el('small',{text:[m.autor,'Tom '+m.tom,m.bpm+' BPM',m.compasso].filter(Boolean).join(' · ')}));if(m.tags)a.append(ZM.el('span',{class:'note',text:m.tags}));L.append(a)}};
  q.addEventListener('input',draw);draw()}
const fmtD=d=>{const [y,m,dd]=d.split('-');return dd+'/'+m+'/'+y};

function viewSong(p,m,tom,lid,li){if(!m){p.append(ZM.el('p',{text:'Música não encontrada.'}),ZM.el('a',{class:'btn',href:'#',text:'Voltar'}));return}
  const mi=/m$/.test(m.tom);tom=normTom(String(tom||'').replace(/m$/,'')+(mi?'m':''))||normTom(m.tom)||m.tom;
  const n=semis(m.tom,tom),flat=flatFor(tom),lst=lid?DB.listas.find(x=>x.id===lid):null;
  const nav=ZM.el('div',{class:'row'});nav.append(ZM.el('a',{class:'btn',href:lst?'#l='+lst.id:'#',text:'← '+(lst?lst.nome:'Repertório')}));
  if(lst){const prv=lst.itens[li-1],nxt=lst.itens[li+1];if(prv)nav.append(ZM.el('a',{class:'btn',href:`#m=${prv.musica}&t=${encodeURIComponent(prv.tom||'')}&l=${lst.id}&i=${li-1}`,text:'‹ Anterior'}));if(nxt)nav.append(ZM.el('a',{class:'btn pri',href:`#m=${nxt.musica}&t=${encodeURIComponent(nxt.tom||'')}&l=${lst.id}&i=${li+1}`,text:'Próxima ›'}));nav.append(ZM.el('span',{class:'note',text:'Música '+(li+1)+' de '+lst.itens.length}))}
  if(DB.pode){nav.append(ZM.el('a',{class:'btn',href:'#editar='+m.id,text:'Editar'}));if(DB.listas.length){const sl=ZM.el('select',{class:'addsel','aria-label':'Adicionar a uma lista'});sl.append(ZM.el('option',{value:'',text:'+ Adicionar a uma lista…'}));DB.listas.forEach(x=>sl.append(ZM.el('option',{value:x.id,text:x.nome+(x.itens.some(i=>i.musica===m.id)?' ✓':'')})));
    sl.addEventListener('change',async()=>{const x=DB.listas.find(y=>y.id===sl.value);if(!x)return;sl.disabled=true;try{await addToList(x,m,tom);sl.replaceWith(ZM.el('span',{class:'note',text:'✓ Adicionada à lista "'+x.nome+'" no tom '+tom}))}catch(e){alert(e.message);sl.disabled=false}});nav.append(sl)}}p.append(nav);
  p.append(ZM.el('h1',{text:m.titulo}),ZM.el('div',{class:'meta'},...[m.autor,'Tom original: '+m.tom,m.bpm+' BPM',m.compasso,(ESTILOS.find(e=>e[0]===m.estilo)||[,''])[1]].filter(Boolean).map(t=>ZM.el('span',{text:t}))));
  const c=ZM.el('div',{class:'ctl'}),ts=ZM.el('select',{id:'tom','aria-label':'Tom'});(mi?TONSm:TONS).forEach(t=>ts.append(ZM.el('option',{value:t,text:t})));ts.value=tom;
  const go=t=>{location.hash=`m=${m.id}&t=${encodeURIComponent(t)}`+(lst?`&l=${lst.id}&i=${li}`:'')};ts.addEventListener('change',()=>go(ts.value));
  const step=d=>{const pc=(ZM.pcOf(tom)+d+12)%12;go((mi?TONSm:TONS)[pc])};
  c.append(ZM.el('label',{class:'lbl'},'Tom ',ts),ZM.el('button',{class:'btn',text:'−½',title:'Meio tom abaixo',onclick:()=>step(-1)}),ZM.el('button',{class:'btn',text:'+½',title:'Meio tom acima',onclick:()=>step(1)}),
    ZM.el('button',{class:'btn',text:'A−',onclick:()=>{FS=Math.max(12,FS-2);sv();$('.cifra').style.fontSize=FS+'px'}}),ZM.el('button',{class:'btn',text:'A+',onclick:()=>{FS=Math.min(40,FS+2);sv();$('.cifra').style.fontSize=FS+'px'}}),
    ZM.el('button',{class:'btn',id:'rol',text:'▼ Rolar sozinho',onclick:toggleScroll}),ZM.el('button',{class:'btn',text:'⛶ Apresentar',onclick:()=>{const w=$('#cw');(w.requestFullscreen||w.webkitRequestFullscreen||(()=>{})).call(w)}}),
    (m.sequencia||ZM.cifraAcordes(m.cifra).length?ZM.el('a',{class:'btn pri',href:`banda.html#m=${m.id}&t=${encodeURIComponent(tom)}`,text:'🥁 Tocar com a banda'}):ZM.el('span',{class:'note',text:'Banda virtual: esta música ainda não tem acordes. Toque em Editar e preencha a cifra ou a sequência.'})));p.append(c);
  const cp=capo(tom);if(cp)p.append(ZM.el('p',{class:'note',text:`Violão: com capotraste na ${cp.c}ª casa, toque com os desenhos do tom de ${cp.t}.`}));
  if(m.link)p.append(ZM.el('p',{class:'note'},'Referência: ',ZM.el('a',{href:m.link,target:'_blank',rel:'noopener',text:m.link})));
  const B=render(m.cifra,n,flat),cw=ZM.el('div',{class:'cw',id:'cw'});cw.append(ZM.el('h2',{class:'pt',text:m.titulo+' — '+tom}),blocksEl(B));p.append(cw);
  const AC=chordsOf(m.cifra).map(x=>tr(x,n,flat));if(AC.length){const d=ZM.el('details',{class:'acs'});d.append(ZM.el('summary',{text:'Acordes desta música ('+AC.length+')'}));const g=ZM.el('div',{class:'acg'});
    for(const a of AC){const box=ZM.el('button',{class:'acb',title:'Ouvir'});const shape=ZM.ACORDES[a];box.innerHTML=(shape?ZM.chordSvg(a):'')+'<b></b><small></small>';box.querySelector('b').textContent=a;const v=ZM.voicing(a);box.querySelector('small').textContent='Teclado: '+v.R.map(x=>ZM.nome(x)).join(' ')+' / '+ZM.nome(v.L[0]);box.addEventListener('click',()=>{const t=ZM.now()+.03;ZM.tone(v.L[0],t,1.2,'piano',.6);v.R.forEach(x=>ZM.tone(x,t,1.2,'piano',.5))});g.append(box)}d.append(g);p.append(d)}
  if(m.obs)p.append(ZM.el('p',{class:'note',text:m.obs}));}
const sv=()=>{try{localStorage.setItem('zm-rp-fs',FS)}catch(e){}};
function toggleScroll(){if(scrollT)return stopScroll();const b=$('#rol');b.textContent='■ Parar rolagem';let acc=0;scrollT=setInterval(()=>{acc+=FS/40;if(acc>=1){scrollBy(0,Math.floor(acc));acc%=1}const cw=$('#cw');if(document.fullscreenElement&&cw)cw.scrollTop+=1},40)}
function stopScroll(){clearInterval(scrollT);scrollT=null;const b=$('#rol');if(b)b.textContent='▼ Rolar sozinho'}

async function addToList(l,m,tom){const b={nome:l.nome,data:l.data,obs:l.obs,itens:l.itens.concat([{musica:m.id,tom:tom||m.tom}])};await api('/api/admin/listas/'+l.id,'PUT',b);await reload()}
function viewList(p,l){if(!l){p.append(ZM.el('p',{text:'Lista não encontrada.'}),ZM.el('a',{class:'btn',href:'#listas',text:'Voltar'}));return}
  const nav=ZM.el('div',{class:'row'},ZM.el('a',{class:'btn',href:'#listas',text:'← Listas'}));if(DB.pode)nav.append(ZM.el('a',{class:'btn',href:'#editlista='+l.id,text:'Editar lista'}));p.append(nav);
  p.append(ZM.el('h1',{text:l.nome}),ZM.el('p',{class:'lead',text:(l.data?fmtD(l.data)+' · ':'')+l.itens.length+' música(s)'+(l.por?' · por '+l.por:'')}));if(l.obs)p.append(ZM.el('p',{class:'note',text:l.obs}));
  const ol=ZM.el('ol',{class:'lst'});l.itens.forEach((it,i)=>{const m=DB.musicas.find(x=>x.id===it.musica);if(!m)return;const li=ZM.el('li');const a=ZM.el('a',{href:`#m=${m.id}&t=${encodeURIComponent(it.tom||m.tom)}&l=${l.id}&i=${i}`});a.append(ZM.el('b',{text:m.titulo}),ZM.el('span',{text:' · Tom '+(it.tom||m.tom)+(it.obs?' · '+it.obs:'')}));li.append(a);ol.append(li)});p.append(ol);
  if(!l.itens.length)p.append(ZM.el('p',{class:'note',text:'Esta lista ainda não tem músicas.'}));
  if(DB.pode){const ad=ZM.el('div',{class:'row'});if(!DB.musicas.length)ad.append(ZM.el('p',{class:'note',text:'Cadastre primeiro as músicas no repertório ("+ Nova música") e depois adicione aqui.'}),ZM.el('a',{class:'btn',href:'#editar',text:'+ Nova música'}));
    else{const sel=ZM.el('select',{id:'laddv',class:'addsel','aria-label':'Adicionar música à lista'});sel.append(ZM.el('option',{value:'',text:'+ Adicionar música à lista…'}));DB.musicas.slice().sort((a,b)=>a.titulo.localeCompare(b.titulo,'pt')).forEach(m=>sel.append(ZM.el('option',{value:m.id,text:m.titulo+' ('+m.tom+')'+(l.itens.some(i=>i.musica===m.id)?' ✓':'')})));
      sel.addEventListener('change',async()=>{const m=DB.musicas.find(y=>y.id===sel.value);if(!m)return;sel.disabled=true;try{await addToList(l,m);location.hash='l='+l.id;route()}catch(e){alert(e.message);sel.disabled=false}});ad.append(sel,ZM.el('a',{class:'btn',href:'#editlista='+l.id,text:'Mudar ordem e tons'}))}p.append(ad)}
  if(l.itens.length)p.append(ZM.el('a',{class:'btn pri',href:`#m=${l.itens[0].musica}&t=${encodeURIComponent(l.itens[0].tom||'')}&l=${l.id}&i=0`,text:'▶ Começar pela primeira música'}))}

/* monta a sequência da banda a partir dos acordes da cifra: quanto tempo cada acorde dura, andamento e prévia */
function seqBuilder(tx,sq,bp,compasso){const box=ZM.el('details',{class:'cw sqb'});box.append(ZM.el('summary',{text:'🥁 Montar a sequência da banda (tempo de cada acorde)'}));
  const body=ZM.el('div');box.append(body);let itens=[],bus=null,tm=[];
  const DUR=[[.5,'½'],[1,'1'],[2,'2'],[3,'3'],[4,'4']];
  const gerar=()=>{const bars=[];let meio=null;for(const it of itens){let d=it.d;if(meio&&d>=.5){bars.push([meio,it.c]);meio=null;d-=.5}else if(meio){bars.push([meio]);meio=null}
      if(d>=1){bars.push([it.c]);for(let k=1;k<Math.floor(d);k++)bars.push(['%'])}if(d%1)meio=it.c}if(meio)bars.push([meio]);
    return bars.length?'| '+bars.map(b=>b.join(' ')).join(' | ')+' |':''};
  const parar=()=>{tm.forEach(clearTimeout);tm=[];if(bus)bus.stop();bus=null;ouv.textContent='▶ Ouvir'};
  const ouvir=()=>{if(bus)return parar();const bars=[];for(const b of sq.value.split('|')){const t=b.trim();if(!t)continue;if(t==='%'&&bars.length){bars.push(bars[bars.length-1]);continue}const cs=t.split(/\s+/).filter(ZM.isChord);if(cs.length)bars.push(cs)}
    if(!bars.length)return;bus=ZM.bus();ouv.textContent='■ Parar';const bt=+String(compasso()).split('/')[0]||4,sp=60/(+bp.value||72);let t=ZM.now()+.15;
    bars.forEach((cs,i)=>{const each=bt/cs.length;cs.forEach((c,j)=>{let v=[];try{const x=ZM.voicing(c.replace(/[()]/g,'').replace(/M(?=$|\d|\/)/,'maj'),60);v=x.R.concat(x.L)}catch(e){}const t0=t+j*each*sp;v.forEach(n=>ZM.tone(n,t0,each*sp*.95,'piano',.4,bus.d));
        const cur=i;tm.push(setTimeout(()=>{info.textContent='Compasso '+(cur+1)+' de '+bars.length+': '+cs.join(' ')},(t0-ZM.now())*1000))});
      for(let k=0;k<bt;k++)ZM.click(t+k*sp,k===0,bus.d);t+=bt*sp});
    tm.push(setTimeout(()=>{parar();info.textContent='Fim da prévia.'},(t-ZM.now())*1000+200))};
  const chips=ZM.el('div',{class:'sqchips'}),info=ZM.el('p',{class:'note'});
  const ler=()=>{parar();const cs=ZM.cifraAcordes(tx.value);itens=cs.map(c=>({c,d:1}));draw();if(!cs.length)info.textContent='Nenhum acorde encontrado na cifra. Escreva os acordes na linha de cima da letra (ou digite a sequência direto no campo acima).'};
  const draw=()=>{chips.innerHTML='';itens.forEach((it,i)=>{const d=ZM.el('div',{class:'sqc'});const s=ZM.el('select',{'aria-label':'Duração de '+it.c});DUR.forEach(([v,t])=>s.append(ZM.el('option',{value:v,text:t+(v===1?' compasso':' comp.')})));s.value=it.d;
      s.addEventListener('change',()=>{it.d=+s.value;sq.value=gerar()});d.append(ZM.el('b',{text:it.c}),s,ZM.el('button',{type:'button',class:'btn',text:'✕','aria-label':'Tirar '+it.c,onclick:()=>{itens.splice(i,1);draw()}}));chips.append(d)});
    sq.value=gerar();info.textContent=itens.length?'A sequência acima é atualizada sozinha. Toque em Ouvir para conferir o tempo.':''};
  /* bater o andamento: toque no ritmo da música 4 vezes ou mais */
  let taps=[];const tap=ZM.el('button',{type:'button',class:'btn',text:'👆 Bater o andamento',onclick:()=>{const n=performance.now();taps=taps.filter(x=>n-x<3000);taps.push(n);if(taps.length>=3){const ds=taps.slice(1).map((x,i)=>x-taps[i]);bp.value=Math.round(60000/(ds.reduce((a,b)=>a+b)/ds.length));tap.textContent='👆 '+bp.value+' BPM'}else tap.textContent='👆 continue tocando…'}});
  const ouv=ZM.el('button',{type:'button',class:'btn pri',text:'▶ Ouvir',onclick:ouvir});
  body.append(ZM.el('p',{class:'note',text:'1) Toque em "Ler acordes da cifra". 2) Diga quantos compassos cada acorde dura (no louvor lento costuma ser 1 ou 2; ½ = dois acordes no mesmo compasso). 3) Acerte o andamento batendo no ritmo da música e toque em Ouvir. Depois salve a música.'}),
    ZM.el('div',{class:'row'},ZM.el('button',{type:'button',class:'btn',text:'Ler acordes da cifra',onclick:ler}),ZM.el('button',{type:'button',class:'btn',text:'Todos 1 compasso',onclick:()=>{itens.forEach(x=>x.d=1);draw()}}),ZM.el('button',{type:'button',class:'btn',text:'Todos 2 compassos',onclick:()=>{itens.forEach(x=>x.d=2);draw()}}),tap,ouv),chips,info);
  box.addEventListener('toggle',()=>{if(!box.open)parar()});return box}
function editSong(p,m){if(!DB.pode){p.append(ZM.el('p',{text:'Somente professores e coordenação podem editar.'}));return}m=m||{};
  p.append(ZM.el('div',{class:'row'},ZM.el('a',{class:'btn',href:m.id?'#m='+m.id:'#',text:'← Voltar'})),ZM.el('h1',{text:m.id?'Editar música':'Nova música'}));
  const f=ZM.el('form',{class:'form'});const inp=(k,lab,o={})=>{const i=ZM.el(o.tag||'input',Object.assign({id:'f_'+k},o.a||{}));i.value=m[k]??o.d??'';f.append(ZM.el('label',{},lab,i));return i};
  inp('titulo','Título',{a:{required:true,maxlength:120}});inp('autor','Autor / ministério',{a:{maxlength:120}});
  const g=ZM.el('div',{class:'g3'});f.append(g);const sel=(k,lab,opts,d)=>{const s=ZM.el('select',{id:'f_'+k});opts.forEach(([v,t])=>s.append(ZM.el('option',{value:v,text:t})));s.value=m[k]||d;g.append(ZM.el('label',{},lab,s));return s};
  sel('tom','Tom original',TONS.map(t=>[t,t]).concat(TONSm.map(t=>[t,t])),'C');const bp=ZM.el('input',{id:'f_bpm',type:'number',min:30,max:240});bp.value=m.bpm||72;g.append(ZM.el('label',{},'Andamento (BPM)',bp));sel('compasso','Compasso',[['4/4','4/4'],['3/4','3/4'],['2/4','2/4'],['6/8','6/8']],'4/4');sel('estilo','Estilo (banda virtual)',ESTILOS,'balada');
  const tx=inp('cifra','Cifra',{tag:'textarea',a:{rows:16,spellcheck:false,class:'mono'}});
  f.append(ZM.el('p',{class:'note',text:'Cole a cifra como está no site ou no caderno: com os acordes na linha de cima da letra, ou entre colchetes no meio da letra, ex.: [G]Santo, [D]santo. Partes entre colchetes sozinhas na linha viram títulos: [Refrão].'}));
  const sq=inp('sequencia','Sequência para a banda virtual (opcional)',{a:{placeholder:'| G | D | Em | C |  (um acorde por compasso; dois no mesmo compasso: | G D |)'}});
  f.append(seqBuilder(tx,sq,bp,()=>$('#f_compasso').value));
  inp('link','Link de referência (YouTube, etc.)',{a:{type:'url',maxlength:300}});inp('tags','Etiquetas',{a:{placeholder:'louvor, ceia, hino, infantil…',maxlength:200}});inp('obs','Observações',{tag:'textarea',a:{rows:2,maxlength:1000}});
  const prev=ZM.el('div',{class:'cw'});const err=ZM.el('div',{class:'res no',hidden:true});
  const row=ZM.el('div',{class:'row'});row.append(ZM.el('button',{class:'btn pri',text:'Salvar'}),ZM.el('button',{type:'button',class:'btn',text:'Pré-visualizar',onclick:()=>{prev.innerHTML='';prev.append(blocksEl(render(tx.value,0,false)))}}));
  if(m.id)row.append(ZM.el('button',{type:'button',class:'btn',text:'Excluir',onclick:async()=>{if(!confirm('Excluir "'+m.titulo+'"? Ela sai também das listas.'))return;await api('/api/admin/musicas/'+m.id,'DELETE',{});await reload();location.hash=''}}));
  f.append(err,row);p.append(f,prev);
  f.addEventListener('submit',async e=>{e.preventDefault();const b={};for(const k of ['titulo','autor','tom','bpm','compasso','estilo','cifra','sequencia','link','tags','obs'])b[k]=$('#f_'+k).value;
    try{const r=m.id?await api('/api/admin/musicas/'+m.id,'PUT',b):await api('/api/admin/musicas','POST',b);await reload();location.hash='m='+r.id}catch(x){err.textContent=x.message;err.hidden=false}})}
async function reload(){const r=await fetch('/api/repertorio',{credentials:'same-origin'});if(r.ok)DB=await r.json()}

function editList(p,l){if(!DB.pode){p.append(ZM.el('p',{text:'Somente professores e coordenação podem editar.'}));return}l=l||{itens:[]};const it=l.itens.map(x=>Object.assign({},x));
  p.append(ZM.el('div',{class:'row'},ZM.el('a',{class:'btn',href:l.id?'#l='+l.id:'#listas',text:'← Voltar'})),ZM.el('h1',{text:l.id?'Editar lista':'Nova lista'}));
  const f=ZM.el('form',{class:'form'}),nm=ZM.el('input',{id:'ln',required:true,maxlength:120,placeholder:'Ex.: Culto de domingo à noite'}),dt=ZM.el('input',{id:'ld',type:'date'}),ob=ZM.el('textarea',{id:'lo',rows:2,maxlength:1000,placeholder:'Observações para a equipe'});nm.value=l.nome||'';dt.value=l.data||'';ob.value=l.obs||'';
  f.append(ZM.el('label',{},'Nome',nm),ZM.el('label',{},'Data',dt),ZM.el('label',{},'Observações',ob));
  const ol=ZM.el('ol',{class:'lst ed'});const add=ZM.el('select',{id:'la'});add.append(ZM.el('option',{value:'',text:'+ Adicionar música…'}));DB.musicas.forEach(m=>add.append(ZM.el('option',{value:m.id,text:m.titulo+' ('+m.tom+')'})));
  const draw=()=>{ol.innerHTML='';it.forEach((x,i)=>{const m=DB.musicas.find(y=>y.id===x.musica);if(!m)return;const li=ZM.el('li');const ts=ZM.el('select',{'aria-label':'Tom'});const mi=/m$/.test(m.tom);(mi?TONSm:TONS).forEach(t=>ts.append(ZM.el('option',{value:t,text:'Tom '+t})));ts.value=normTom(x.tom||m.tom)||m.tom;ts.addEventListener('change',()=>x.tom=ts.value);
    li.append(ZM.el('b',{text:m.titulo}),ts,ZM.el('button',{type:'button',class:'btn',text:'↑',onclick:()=>{if(i){[it[i-1],it[i]]=[it[i],it[i-1]];draw()}}}),ZM.el('button',{type:'button',class:'btn',text:'↓',onclick:()=>{if(i<it.length-1){[it[i+1],it[i]]=[it[i],it[i+1]];draw()}}}),ZM.el('button',{type:'button',class:'btn',text:'✕',onclick:()=>{it.splice(i,1);draw()}}));ol.append(li)})};
  add.addEventListener('change',()=>{if(add.value){const m=DB.musicas.find(y=>y.id===add.value);it.push({musica:m.id,tom:m.tom});add.value='';draw()}});draw();
  const err=ZM.el('div',{class:'res no',hidden:true}),row=ZM.el('div',{class:'row'},ZM.el('button',{class:'btn pri',text:'Salvar lista'}));
  if(l.id)row.append(ZM.el('button',{type:'button',class:'btn',text:'Excluir lista',onclick:async()=>{if(!confirm('Excluir a lista "'+l.nome+'"?'))return;await api('/api/admin/listas/'+l.id,'DELETE',{});await reload();location.hash='listas'}}));
  f.append(ZM.el('h3',{text:'Músicas, na ordem do culto'}),ol,add,err,row);p.append(f);
  f.addEventListener('submit',async e=>{e.preventDefault();const b={nome:nm.value,data:dt.value,obs:ob.value,itens:it};try{const r=l.id?await api('/api/admin/listas/'+l.id,'PUT',b):await api('/api/admin/listas','POST',b);await reload();location.hash='l='+r.id}catch(x){err.textContent=x.message;err.hidden=false}})}

window.ZMRep={render,chordsOf,isChord,isChordLine};
window.zmPlaying=()=>!!scrollT;
load();
})();
