/* Zenith Music — banda virtual: bateria, baixo, teclado e violão sintetizados tocando uma
   sequência de acordes (digitada ou de uma música do repertório), em vários estilos. */
(function(){
const $=q=>document.querySelector(q);
/* estilos: bpb = tempos por compasso, sub = divisões por tempo; bateria em grade; baixo/teclado/violão em [passo, duração, extra] */
const X=s=>s.replace(/\s/g,'');
const EST={
 balada:{nome:'Balada / louvor',bpb:4,sub:4,bpm:72,
  D:{K:X('x... .... x.x. ....'),S:X('.... x... .... x...'),H:X('x.x. x.x. x.x. x.x.')},
  B:[[0,6,0],[6,2,0],[8,6,7],[14,2,12]],P:[[0,6],[6,2],[8,8]],G:[[0,'d',4],[6,'d',2],[8,'u',2],[10,'u',2],[12,'d',2],[14,'u',2]]},
 pop:{nome:'Pop',bpb:4,sub:4,bpm:96,
  D:{K:X('x... ..x. x... ....'),S:X('.... x... .... x...'),H:X('x.x. x.x. x.x. x.x.')},
  B:[[0,3,0],[3,3,0],[6,2,0],[8,3,0],[11,3,0],[14,2,7]],P:[[0,3],[3,3],[8,3],[11,3],[14,2]],G:[[0,'d',2],[2,'d',2],[4,'u',2],[6,'u',2],[8,'d',2],[10,'u',2],[12,'d',2],[14,'u',2]]},
 rock:{nome:'Rock',bpb:4,sub:4,bpm:112,
  D:{K:X('x... ..x. x.x. ....'),S:X('.... x... .... x...'),H:X('x.x. x.x. x.x. x.x.')},
  B:[[0,2,0],[2,2,0],[4,2,0],[6,2,0],[8,2,0],[10,2,0],[12,2,0],[14,2,0]],P:[[0,8],[8,8]],G:[[0,'d',2],[2,'d',2],[4,'d',2],[6,'d',2],[8,'d',2],[10,'d',2],[12,'d',2],[14,'d',2]]},
 hino:{nome:'Hino 4/4',bpb:4,sub:4,bpm:84,
  D:{K:X('x... .... x... ....'),S:X('.... x... .... x...'),H:X('x... x... x... x...')},
  B:[[0,8,0],[8,8,7]],P:[[0,4],[4,4],[8,4],[12,4]],G:[[0,'d',4],[4,'d',4],[8,'d',4],[12,'d',4]]},
 valsa:{nome:'Valsa / hino 3/4',bpb:3,sub:4,bpm:96,
  D:{K:X('x... .... ....'),S:X('.... x... x...'),H:X('x... x... x...')},
  B:[[0,12,0]],P:[[4,4],[8,4]],G:[[0,'d',4],[4,'d',4],[8,'u',4]]},
 marcha:{nome:'Marcha 2/4',bpb:2,sub:4,bpm:100,
  D:{K:X('x... ....'),S:X('..x. x.x.'),H:X('x.x. x.x.')},
  B:[[0,4,0],[4,4,-5]],P:[[2,2],[6,2]],G:[[0,'d',2],[2,'u',2],[4,'d',2],[6,'u',2]]},
 samba:{nome:'Samba',bpb:2,sub:4,bpm:92,
  D:{K:X('x..x x..x'),S:X('..x. .x.x'),H:X('xxxx xxxx')},
  B:[[0,3,0],[3,1,-5],[4,4,-5]],P:[[0,1],[2,1],[3,1],[5,1],[6,1]],G:[[0,'d',1],[2,'u',1],[3,'d',1],[5,'u',1],[6,'d',1],[7,'u',1]]},
 baiao:{nome:'Baião',bpb:2,sub:4,bpm:96,
  D:{K:X('x..x ..x.'),S:X('.... x...'),H:X('x.xx x.xx')},
  B:[[0,3,0],[3,3,7],[6,2,12]],P:[[0,3],[3,3],[6,2]],G:[[0,'d',3],[3,'d',3],[6,'u',2]]},
 gospel:{nome:'Gospel',bpb:4,sub:4,bpm:80,
  D:{K:X('x... ..x. ..x. ....'),S:X('.... x... .... x..x'),H:X('x.xx x.xx x.xx x.xx')},
  B:[[0,3,0],[3,1,12],[6,2,0],[8,2,7],[10,2,10],[12,2,12],[14,2,-1]],P:[[0,6],[6,2],[10,2],[12,4]],G:[[0,'d',4],[6,'u',2],[10,'u',2],[12,'d',4]]},
 seis8:{nome:'Louvor 6/8',bpb:2,sub:3,bpm:60,
  D:{K:X('x.. ...'),S:X('... x..'),H:X('xxx xxx')},
  B:[[0,3,0],[3,2,7],[5,1,12]],P:[[0,3],[3,3]],G:[[0,'d',1],[1,'u',1],[2,'d',1],[3,'d',1],[4,'u',1],[5,'u',1]]}};
const ORD=['balada','pop','rock','hino','valsa','marcha','samba','baiao','gospel','seis8'];

let DB={musicas:[]},seq=[],playing=false,timer=null,raf=null,T0=0,spb=.6,G={},lastBar=-1;
const PART=[['bat','Bateria'],['bai','Baixo'],['tec','Teclado'],['vio','Violão']];
let MIX={bat:[.9,1],bai:[.9,1],tec:[.6,1],vio:[.6,1]};try{Object.assign(MIX,JSON.parse(localStorage.getItem('zm-bd-mix')||'{}'))}catch(e){}
const svMix=()=>{try{localStorage.setItem('zm-bd-mix',JSON.stringify(MIX))}catch(e){}};
function gains(){const ac=ZM.ac();for(const [k] of PART){if(!G[k]){G[k]=ac.createGain();G[k].connect(ZM.out())}G[k].gain.value=MIX[k][1]?MIX[k][0]:0}}

/* "| G | D/F# Em | % | C |" → compassos com acordes */
function parseSeq(txt){const bars=[];for(let b of String(txt).split('|')){b=b.trim();if(!b)continue;if(b==='%'){if(bars.length)bars.push(bars[bars.length-1].slice());continue}const cs=b.split(/\s+/).filter(t=>ZM.isChord(t)||t==='.');if(!cs.length)continue;bars.push(cs)}return bars}
function transp(bars,n,flat){return bars.map(b=>b.map(c=>c==='.'?c:ZM.transpose(c,n,flat)))}

function sched(bar,t,st){const E=EST[st],sp=spb/E.sub,nst=E.bpb*E.sub;const chords=bar.filter(c=>c!=='.'),per=nst/bar.length;
  const chordAt=s=>{let k=Math.min(bar.length-1,Math.floor(s/per));while(k>0&&bar[k]==='.')k--;return bar[k]};
  /* bateria */
  for(const [pc,pat] of Object.entries(E.D))for(let s=0;s<pat.length;s++)if(pat[s]==='x'){const at=t+s*sp;if(pc==='K')ZM.drum('bumbo',at,G.bat,1);else if(pc==='S')ZM.drum('caixa',at,G.bat,.9);else ZM.drum('chimbal',at,G.bat,s%E.sub===0?.8:.5)}
  /* baixo */
  for(const [s,len,iv] of E.B){const c=ZM.parseChord(chordAt(s));if(!c)continue;const low=pc=>28+((pc-4+12)%12),rt=low(c.root);
    const fifth=c.iv.includes(7)?7:c.iv.includes(6)?6:c.iv.includes(8)?8:7,sev=c.iv.includes(11)?11:10;
    let m=iv===0?low(c.bass):rt+(iv===7?fifth:iv===-5?fifth-12:iv===10?sev:iv);while(m<28)m+=12;while(m>52)m-=12;
    ZM.tone(m,t+s*sp,len*sp*.92,'violao',.95,G.bai);ZM.tone(m,t+s*sp,len*sp*.85,'seno',.5,G.bai)}
  /* teclado */
  const tim=$('#ktim')?$('#ktim').value:'piano';for(const [s,len] of E.P){const c=chordAt(s);const v=ZM.voicing(c,62);for(const m of v.R)ZM.tone(m,t+s*sp,len*sp*.9,tim,.42,G.tec)}
  /* violão: batida com as cordas defasadas */
  for(const [s,dir,len] of E.G){const v=ZM.guitarVoicing(chordAt(s));const ns=dir==='d'?v:v.slice().reverse().slice(0,4);ns.forEach((m,i)=>ZM.tone(m,t+s*sp+i*.011,len*sp*.95,'violao',dir==='d'?.5:.35,G.vio))}}

function play(){if(!seq.length){const v=$('#vazio');v.hidden=false;v.style.color='var(--red,#c0392b)';v.style.fontWeight='700';v.scrollIntoView({block:'center',behavior:'smooth'});return}const ac=ZM.ac();gains();const st=$('#est').value,E=EST[st];playing=true;$('#pb').innerHTML=IC.stop;spb=60/(+$('#bpm').value||E.bpm);
  const bl=E.bpb*spb,cnt=E.bpb;T0=ac.currentTime+.15+cnt*spb*(st==='seis8'?1:1);for(let k=0;k<cnt;k++)ZM.click(T0-(cnt-k)*spb,k===0);
  let next=0;timer=setInterval(()=>{const now=ac.currentTime;while(T0+next*bl<now+.25){const i=next%seq.length;if(next>=seq.length&&!$('#loop').checked){setTimeout(stop,(T0+next*bl-now)*1000+300);clearInterval(timer);break}
      sched(seq[i],T0+next*bl,st);if(i===0&&$('#crash').checked)ZM.drum('prato',T0+next*bl,G.bat,.7);next++}},25);
  const loop=()=>{if(!playing)return;raf=requestAnimationFrame(loop);const t=(ac.currentTime-T0)/bl;if(t<0){$('#now').textContent='…';$('#beat').textContent='Contagem';return}const b=Math.floor(t),i=b%seq.length,bt=Math.floor((t-b)*E.bpb);
    $('#beat').textContent='Compasso '+(i+1)+' de '+seq.length+' · tempo '+(bt+1);if(b!==lastBar){lastBar=b;const cur=seq[i].filter(c=>c!=='.'),nx=seq[(i+1)%seq.length].filter(c=>c!=='.');$('#now').textContent=cur.join('  ');$('#nxt').textContent='Próximo: '+nx.join(' ');document.querySelectorAll('#grade .on').forEach(x=>x.classList.remove('on'));const c=document.getElementById('g'+i);if(c){c.classList.add('on');c.scrollIntoView({block:'nearest',inline:'nearest'})}}};loop()}
function stop(){playing=false;clearInterval(timer);cancelAnimationFrame(raf);lastBar=-1;const pb=$('#pb');if(pb)pb.innerHTML=IC.play;document.querySelectorAll('#grade .on').forEach(x=>x.classList.remove('on'));if($('#beat'))$('#beat').textContent='Parado';if(minutos()>=1)ZM.treino('banda',1,1,100,$('#est').value)}
let tStart=0;const minutos=()=>tStart?(performance.now()-tStart)/60000:0;
window.zmPlaying=()=>playing;
const IC={play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>',stop:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h12v12H6z"/></svg>'};

function rebuild(){const src=$('#src').value,n=+$('#tr').value||0;let bars;let orig='C';
  if(src==='manual')bars=parseSeq($('#seqt').value);else{const m=DB.musicas.find(x=>x.id===src);if(!m){bars=[]}else{orig=m.tom;bars=m.sequencia?parseSeq(m.sequencia):ZM.cifraAcordes(m.cifra).map(c=>[c]);if(!$('#est').dataset.user)$('#est').value=m.estilo||'balada';if(!$('#bpm').dataset.user)$('#bpm').value=m.bpm||EST[$('#est').value].bpm}}
  const tomAlvo=ZM.transpose(orig,n,false);seq=transp(bars,n,ZM.usaBemol(ZM.transpose(orig.replace(/m$/,''),n,true)));$('#tomv').textContent=n?('Tom: '+ZM.transpose(orig,n,ZM.usaBemol(ZM.transpose(orig.replace(/m$/,''),n,true)))+' ('+(n>0?'+':'')+n+')'):'Tom original'+(src==='manual'?'':': '+orig);
  const g=$('#grade');g.innerHTML='';seq.forEach((b,i)=>{const d=ZM.el('div',{class:'gb',id:'g'+i});d.append(ZM.el('small',{text:String(i+1)}),ZM.el('b',{text:b.filter(c=>c!=='.').join(' ')||'—'}));g.append(d)});
  {const m=src!=='manual'&&DB.musicas.find(x=>x.id===src),an=$('#auton');if(an){an.hidden=!(m&&!m.sequencia&&seq.length);an.innerHTML='';if(!an.hidden)an.append('Tempo aproximado: cada acorde da cifra virou 1 compasso. Para acertar a duração de cada acorde, abra a música no ',ZM.el('a',{href:'repertorio.html#editar='+m.id,text:'Repertório › Editar › Montar a sequência da banda'}),'.')}}
  $('#vazio').hidden=!!seq.length;if(playing){stop();play()}}

async function init(){const p=$('#pl');
  try{const r=await fetch('/api/repertorio',{credentials:'same-origin'});if(r.ok)DB=await r.json()}catch(e){}
  p.append(ZM.el('h1',{text:'Banda virtual'}),ZM.el('p',{class:'lead',text:'Escolha uma música do repertório ou digite os acordes, o estilo e o andamento: bateria, baixo, teclado e violão tocam juntos. Desligue o seu instrumento e toque com a banda.'}));
  const c=ZM.el('div',{class:'ctl'}),src=ZM.el('select',{id:'src'});src.append(ZM.el('option',{value:'manual',text:'Digitar os acordes'}));DB.musicas.forEach(m=>src.append(ZM.el('option',{value:m.id,text:m.titulo+' ('+m.tom+')'})));
  const est=ZM.el('select',{id:'est'});ORD.forEach(k=>est.append(ZM.el('option',{value:k,text:EST[k].nome})));const bpm=ZM.el('input',{type:'number',id:'bpm',min:40,max:200,value:72,style:'width:80px'});
  const trs=ZM.el('select',{id:'tr'});for(let k=-6;k<=6;k++)trs.append(ZM.el('option',{value:k,text:(k>0?'+':'')+k+(k?(Math.abs(k)>1?' semitons':' semitom'):' (original)')}));trs.value=0;
  const lp=ZM.el('input',{type:'checkbox',id:'loop'});lp.checked=true;const cr=ZM.el('input',{type:'checkbox',id:'crash'});cr.checked=true;
  const pb=ZM.el('button',{class:'playb',id:'pb','aria-label':'Tocar'});pb.innerHTML=IC.play;pb.addEventListener('click',()=>{if(playing)stop();else{tStart=performance.now();play()}});
  c.append(pb,ZM.el('label',{class:'lbl'},'Música ',src),ZM.el('label',{class:'lbl'},'Estilo ',est),ZM.el('label',{class:'lbl'},bpm,' BPM'),ZM.el('label',{class:'lbl'},'Mudar o tom ',trs),ZM.el('label',{class:'lbl'},lp,' Repetir'),ZM.el('label',{class:'lbl'},cr,' Prato no começo'));p.append(c);
  const ta=ZM.el('textarea',{id:'seqt',rows:3,class:'seqt',placeholder:'| G | D/F# | Em | C |'});ta.value=localStorage.getItem('zm-bd-seq')||'| G | D/F# | Em | C | G | D | C | C |';
  const man=ZM.el('div',{id:'manw'},ZM.el('label',{class:'lbl',style:'display:grid;gap:4px'},'Acordes (um compasso entre barras; dois acordes no mesmo compasso: | G D |; repetir o anterior: | % |)',ta));p.append(man);
  const mix=ZM.el('div',{class:'mix'});for(const [k,t] of PART){const on=ZM.el('input',{type:'checkbox'});on.checked=!!MIX[k][1];const vol=ZM.el('input',{type:'range',min:0,max:1.2,step:.05,value:MIX[k][0]});
    const upd=()=>{MIX[k]=[+vol.value,on.checked?1:0];svMix();if(G[k])G[k].gain.value=MIX[k][1]?MIX[k][0]:0};on.addEventListener('change',upd);vol.addEventListener('input',upd);
    const box=ZM.el('div',{class:'mx'},ZM.el('label',{class:'lbl'},on,' '+t),vol);if(k==='tec'){const tm=ZM.el('select',{id:'ktim'});[['piano','Piano'],['orgao','Órgão']].forEach(([v,x])=>tm.append(ZM.el('option',{value:v,text:x})));box.append(tm)}mix.append(box)}
  const eu=ZM.el('select',{id:'eu'});[['','Eu toco…'],['bat','Bateria'],['bai','Baixo'],['tec','Teclado'],['vio','Violão'],['voz','Canto (deixar todos)']].forEach(([v,t])=>eu.append(ZM.el('option',{value:v,text:t})));
  eu.addEventListener('change',()=>{for(const [k] of PART){const box=[...mix.children][PART.findIndex(x=>x[0]===k)];const cb=box.querySelector('input[type=checkbox]');cb.checked=k!==eu.value;cb.dispatchEvent(new Event('change'))}});
  p.append(ZM.el('h3',{text:'Instrumentos',style:'font-size:17px'}),ZM.el('div',{class:'row'},eu,ZM.el('span',{class:'note',text:'Escolha o seu instrumento para desligá-lo e tocar junto.'})),mix);
  const disp=ZM.el('div',{class:'disp'},ZM.el('div',{class:'now',id:'now',text:'–'}),ZM.el('div',{class:'nxt',id:'nxt'}),ZM.el('div',{class:'beat',id:'beat',text:'Parado'}),ZM.el('div',{class:'note',id:'tomv'}));p.append(disp);
  p.append(ZM.el('div',{class:'grade',id:'grade'}),ZM.el('p',{class:'note',id:'auton',hidden:true}),ZM.el('p',{class:'note',id:'vazio',text:'Nenhum acorde encontrado nesta música. No repertório, abra a música, toque em Editar e preencha a cifra (com os acordes) ou o campo "Sequência para a banda virtual", por exemplo: | G | D | Em | C |. Ou escolha "Digitar os acordes" acima.',hidden:true}));
  src.addEventListener('change',()=>{man.hidden=src.value!=='manual';trs.value=0;delete est.dataset.user;delete bpm.dataset.user;rebuild()});
  est.addEventListener('change',()=>{est.dataset.user=1;bpm.value=EST[est.value].bpm;if(playing){stop();play()}});bpm.addEventListener('change',()=>{bpm.dataset.user=1;bpm.value=Math.max(40,Math.min(200,+bpm.value||72));if(playing){stop();play()}});
  trs.addEventListener('change',rebuild);ta.addEventListener('input',()=>{try{localStorage.setItem('zm-bd-seq',ta.value)}catch(e){}rebuild()});
  /* vindo do repertório: #m=<id>&t=<tom> */
  const h={};location.hash.slice(1).split('&').forEach(kv=>{const [k,v]=kv.split('=');if(k)h[k]=decodeURIComponent(v||'')});
  if(h.m&&DB.musicas.some(x=>x.id===h.m)){src.value=h.m;man.hidden=true;const m=DB.musicas.find(x=>x.id===h.m);if(h.t){let d=((ZM.pcOf(h.t)-ZM.pcOf(m.tom))%12+12)%12;if(d>6)d-=12;trs.value=d}}
  rebuild()}
window.ZMBanda={EST,parseSeq};
init();
})();
