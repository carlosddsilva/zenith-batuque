/* Zenith Music — motor da Escola de teclado.
   A página define ITEMS e CATS antes de carregar este arquivo.
   Texto da aula: compassos separados por " | "; cada evento é  dur:DIREITA/ESQUERDA
   dur: w h q e s (com "." = pontuado, "t" = tercina). Notas: C4, F#3, Bb3 unidas por "+",
   "@n" = dedo. "-" = mão parada, "=" = segura o que estava tocando, "r" = pausa geral.
   "[C]" antes do evento = cifra mostrada naquele ponto. */
(function(){
const $=q=>document.querySelector(q);
const DUR={w:4,h:2,q:1,e:.5,s:.25};
const PCX={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const NM=s=>{const m=/^([A-G])([#b]?)(-?\d)$/.exec(s);if(!m)throw new Error('nota inválida: '+s);return (+m[3]+1)*12+PCX[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)};
function durOf(t){const m=/^([whqes])(\.?)(t?)$/.exec(t);if(!m)throw new Error('duração inválida: '+t);let d=DUR[m[1]];if(m[2])d*=1.5;if(m[3])d*=2/3;return d}
function hand(s){if(s==='-'||s==='')return{k:'off'};if(s==='=')return{k:'hold'};return{k:'on',n:s.split('+').map(x=>{const [nn,f]=x.split('@');return{m:NM(nn),f:f?+f:0}})}}
function parse(txt){const bars=txt.trim().split(/\s+\|\s+/);const ev=[];let T=0;
  bars.forEach((b,bi)=>{let lab=null,bt=0;b.trim().split(/\s+/).forEach(tok=>{const c=/^\[(.+)\]$/.exec(tok);if(c){lab=c[1];return}
    const i=tok.indexOf(':'),d=durOf(tok.slice(0,i)),body=tok.slice(i+1);let R,L;if(body==='r'){R={k:'off'};L={k:'off'}}else{const [a,bb]=body.split('/');R=hand(a);L=hand(bb===undefined?'-':bb)}
    ev.push({T,d,bi,R,L,lab});lab=null;T+=d;bt+=d});ev.length&&(ev[ev.length-1].barEnd=true);bars[bi]={len:bt}});
  /* duração de cada ataque = até a próxima mudança daquela mão */
  for(const h of ['R','L'])ev.forEach((e,i)=>{if(e[h].k!=='on')return;let d=e.d;for(let j=i+1;j<ev.length&&ev[j][h].k==='hold';j++)d+=ev[j].d;e[h].dur=d});
  /* notas soando em cada evento (para o desenho) */
  let cur={R:[],L:[]};ev.forEach(e=>{for(const h of ['R','L']){if(e[h].k==='on')cur[h]=e[h].n;else if(e[h].k==='off')cur[h]=[]}e.sR=cur.R;e.sL=cur.L});
  return{ev,bars,tot:T}}
window.ZMT={parse,NM};
if(typeof ITEMS==='undefined')return;

let DONE={},BPMX={};try{DONE=JSON.parse(localStorage.getItem('zm-tc-done')||'{}');BPMX=JSON.parse(localStorage.getItem('zm-tc-bpm')||'{}')}catch(e){}
const svDone=()=>{try{localStorage.setItem('zm-tc-done',JSON.stringify(DONE));localStorage.setItem('zm-tc-bpm',JSON.stringify(BPMX))}catch(e){}};
let cat='intro',item=null,SEQ=null,playing=false,timer=null,raf=null,t0=0,spb=.6,lastK=-1,BPB=4;
let timbre='piano';try{timbre=localStorage.getItem('zm-tc-timbre')||'piano'}catch(e){}
const IC={play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>',stop:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h12v12H6z"/></svg>'};
const NB=ZM.NB;const nome=m=>NB[((m%12)+12)%12];

/* ---------- teclado ---------- */
const WK=[0,2,4,5,7,9,11],isB=m=>[1,3,6,8,10].includes(((m%12)+12)%12);
let KLO=48,KHI=83,KW=26;
function kbSvg(lo,hi){KLO=lo;KHI=hi;const wx={};let x=0;for(let m=lo;m<=hi;m++)if(!isB(m)){wx[m]=x;x+=KW}const W=x,H=150;
  let g=`<svg class="kb" viewBox="0 0 ${W} ${H+26}" style="min-width:${Math.min(W*1.25,1400)}px" role="img" aria-label="Teclado">`;
  g+=`<g id="klab"></g>`;
  for(let m=lo;m<=hi;m++)if(!isB(m))g+=`<g class="k w" id="k${m}" data-m="${m}"><rect x="${wx[m]+1}" y="24" width="${KW-2}" height="${H}" rx="4"/><text class="kn" x="${wx[m]+KW/2}" y="${H+16}" text-anchor="middle">${m%12===0?'Dó'+(Math.floor(m/12)-1):''}</text><text class="kf" x="${wx[m]+KW/2}" y="${H+2}" text-anchor="middle"></text></g>`;
  for(let m=lo;m<=hi;m++)if(isB(m)){const xx=wx[m-1]+KW-8;g+=`<g class="k b" id="k${m}" data-m="${m}"><rect x="${xx}" y="24" width="16" height="${H*.62}" rx="3"/><text class="kf" x="${xx+8}" y="${24+H*.62-8}" text-anchor="middle"></text></g>`}
  return g+'</svg>'}
const kx=m=>{const el=document.getElementById('k'+m);if(!el)return null;const r=el.querySelector('rect');return +r.getAttribute('x')+(+r.getAttribute('width'))/2};
function kbBox(lo,hi){const w=ZM.el('div',{class:'kbw',id:'kbw'});w.innerHTML=kbSvg(lo,hi);
  w.addEventListener('pointerdown',e=>{const k=e.target.closest('.k');if(!k)return;const m=+k.dataset.m;ZM.tone(m,ZM.eventTime(e),.9,timbre,.8);press([m],[]);setTimeout(()=>press([],[]),300);if(window.onKey)window.onKey(m)});return w}
function press(R,L,F={},next=[]){document.querySelectorAll('.kb .k.r,.kb .k.l,.kb .k.nx').forEach(k=>{k.classList.remove('r','l','nx');const f=k.querySelector('.kf');if(f)f.textContent=''});
  const lab=$('#klab');let lg='';
  for(const [arr,c] of [[L,'l'],[R,'r']])for(const m of arr){const k=document.getElementById('k'+m);if(!k)continue;k.classList.add(c);const f=k.querySelector('.kf');if(f&&F[m])f.textContent=F[m];const x=kx(m);lg+=`<g class="tag ${c}"><rect x="${x-17}" y="2" width="34" height="18" rx="9"/><text x="${x}" y="15" text-anchor="middle">${nome(m)}</text></g>`}
  for(const m of next){const k=document.getElementById('k'+m);if(k&&!k.classList.contains('r')&&!k.classList.contains('l'))k.classList.add('nx')}
  if(lab)lab.innerHTML=lg;
  /* mantém as notas tocadas visíveis quando o teclado rola */
  const w=$('#kbw'),all=R.concat(L);if(w&&all.length&&w.scrollWidth>w.clientWidth+4){const sv=w.querySelector('svg'),k=sv.getBoundingClientRect().width/sv.viewBox.baseVal.width,xs=all.map(kx).filter(x=>x!==null);if(xs.length){const a=Math.min(...xs)*k,b=Math.max(...xs)*k,vw=w.clientWidth;if(a<w.scrollLeft+30||b>w.scrollLeft+vw-30)w.scrollTo({left:Math.max(0,(a+b)/2-vw/2),behavior:'smooth'})}}}

/* ---------- navegação ---------- */
function renderCats(){const el=$('#cats');el.innerHTML='';for(const [k,t] of CATS){const bt=ZM.el('button',{role:'tab','aria-selected':String(k===cat),text:t});bt.addEventListener('click',()=>{location.hash=['intro','leitura','mapa'].includes(k)?k:(ITEMS.find(i=>i.cat===k)||{}).id});el.append(bt)}}
function renderItems(){const el=$('#its');el.innerHTML='';const L=ITEMS.filter(i=>i.cat===cat);el.hidden=!L.length;for(const i of L){const bt=ZM.el('button',{'aria-pressed':String(item===i),onclick:()=>location.hash=i.id});bt.innerHTML=`<span class="lv">${i.nivel}</span><span><b></b><small>${i.meta?(BPMX[i.id]||i.bpm)+' → '+i.meta+' BPM':i.bpm+' BPM'}</small></span>${DONE[i.id]?'<span class="ok">✓</span>':''}`;bt.querySelector('b').textContent=i.nome;el.append(bt)}}
function route(){stop();scStop();const h=decodeURIComponent(location.hash.slice(1));item=ITEMS.find(i=>i.id===h)||null;cat=item?item.cat:(CATS.some(c=>c[0]===h)?h:'intro');if(!item&&!['intro','leitura','mapa'].includes(cat))item=ITEMS.find(i=>i.cat===cat);
  renderCats();renderItems();if(cat==='intro')renderIntro();else if(cat==='leitura')renderLeitura();else if(cat==='mapa')renderMapa();else renderItem();if(innerWidth<1100&&h)setTimeout(()=>$('#pl').scrollIntoView({block:'start'}),30)}
addEventListener('hashchange',route);
function renderIntro(){const p=$('#pl'),I=INTRO;p.innerHTML='';p.append(ZM.el('h1',{text:I.titulo}),ZM.el('p',{class:'lead',text:I.lead}));
  const c=ZM.el('div',{class:'cmp'});for(const [t,x] of I.cards)c.append(ZM.el('div',{},ZM.el('h3',{text:t}),ZM.el('p',{text:x})));p.append(c);
  p.append(ZM.el('h3',{text:'Toque nas teclas para ouvir',style:'font-size:17px'}),kbBox(48,84));
  const r=ZM.el('div',{class:'row'});I.botoes.forEach(([hh,t],k)=>r.append(ZM.el('a',{class:'btn'+(k?'':' pri'),href:hh,text:t})));p.append(r)}

/* ---------- aula ---------- */
function renderItem(){const p=$('#pl'),it=item;p.innerHTML='';if(!it)return;SEQ=parse(it.seq);BPB=it.bpb||4;
  const isel=ZM.el('select',{class:'isel','aria-label':'Aula'});ITEMS.filter(i=>i.cat===it.cat).forEach(i=>isel.append(ZM.el('option',{value:i.id,text:i.nome+(DONE[i.id]?' ✓':'')})));isel.value=it.id;isel.addEventListener('change',()=>location.hash=isel.value);p.append(isel);
  p.append(ZM.el('div',{class:'meta'},ZM.el('span',{text:CATS.find(c=>c[0]===it.cat)[1]}),ZM.el('span',{text:'Nível '+it.nivel}),ZM.el('span',{text:(it.bpb||4)+'/4'}),...(it.maos?[ZM.el('span',{text:it.maos})]:[])),ZM.el('h1',{text:it.nome}),ZM.el('p',{class:'lead',text:it.desc}));
  const ul=ZM.el('ul',{class:'dicas'});it.dicas.forEach(d=>ul.append(ZM.el('li',{text:d})));p.append(ul);
  const c=ZM.el('div',{class:'ctl'}),pb=ZM.el('button',{class:'playb',id:'pb','aria-label':'Tocar'});pb.innerHTML=IC.play;pb.addEventListener('click',()=>playing?stop():play());
  const bpm=ZM.el('input',{type:'number',id:'bpm',min:30,max:220,value:BPMX[it.id]||it.bpm,style:'width:84px'});
  const tm=ZM.el('select',{id:'tim'});[['piano','Piano'],['orgao','Órgão']].forEach(([v,t])=>tm.append(ZM.el('option',{value:v,text:t})));tm.value=timbre;tm.addEventListener('change',()=>{timbre=tm.value;try{localStorage.setItem('zm-tc-timbre',timbre)}catch(e){}});
  const met=ZM.el('input',{type:'checkbox',id:'met'});met.checked=it.cat==='exerc'||it.cat==='escalas'||it.cat==='fund';const lp=ZM.el('input',{type:'checkbox',id:'loop'});lp.checked=true;
  const sr=ZM.el('input',{type:'checkbox',id:'somR'});sr.checked=true;const sl=ZM.el('input',{type:'checkbox',id:'somL'});sl.checked=true;
  c.append(pb,ZM.el('label',{class:'lbl'},'Andamento ',bpm,' BPM'),ZM.el('label',{class:'lbl'},'Som ',tm),ZM.el('label',{class:'lbl'},met,' Metrônomo'),ZM.el('label',{class:'lbl'},lp,' Repetir'),
    ZM.el('label',{class:'lbl',title:'Desligue para tocar você mesmo esta mão'},sr,' Som da mão direita'),ZM.el('label',{class:'lbl',title:'Desligue para tocar você mesmo esta mão'},sl,' Som da mão esquerda'));
  if(it.meta){const up=ZM.el('input',{type:'checkbox',id:'subir'});c.append(ZM.el('label',{class:'lbl'},up,' Subir 4 BPM a cada volta'))}
  bpm.addEventListener('change',()=>{bpm.value=Math.max(30,Math.min(220,+bpm.value||it.bpm));if(playing){stop();play()}});p.append(c);
  if(it.meta){const pr=ZM.el('div',{class:'prog'});pr.innerHTML=`<b>Meta: ${it.meta} BPM</b><span class="note">Seu andamento atual: <b id="curb">${BPMX[it.id]||it.bpm}</b> BPM.</span>`;const ok=ZM.el('button',{class:'btn ok',text:'Toquei sem erro neste andamento'});
    ok.addEventListener('click',()=>{const v=+$('#bpm').value;BPMX[it.id]=Math.min(it.meta,v+4);if(v>=it.meta)DONE[it.id]=1;svDone();ZM.treino(TREINO,v>=it.meta?1:0,1,Math.min(100,Math.round(v/it.meta*100)),it.id+'@'+v);$('#bpm').value=BPMX[it.id];$('#curb').textContent=BPMX[it.id];ok.textContent=v>=it.meta?'Meta alcançada! ✓':'Ótimo! Próximo andamento: '+BPMX[it.id]+' BPM';renderItems()});pr.append(ok);p.append(pr)}
  else{const ok=ZM.el('button',{class:'btn '+(DONE[it.id]?'ok':''),text:DONE[it.id]?'✓ Já consigo tocar':'Já consigo tocar'});ok.addEventListener('click',()=>{DONE[it.id]=DONE[it.id]?0:1;svDone();ok.textContent=DONE[it.id]?'✓ Já consigo tocar':'Já consigo tocar';ok.className='btn '+(DONE[it.id]?'ok':'');if(DONE[it.id])ZM.treino(TREINO,1,1,100,it.id+'@'+$('#bpm').value);renderItems()});c.append(ok)}
  /* teclado na região usada pela aula */
  let lo=127,hi=0;for(const e of SEQ.ev)for(const h of ['R','L'])if(e[h].k==='on')for(const n of e[h].n){lo=Math.min(lo,n.m);hi=Math.max(hi,n.m)}
  lo=Math.floor(Math.min(lo,60)/12)*12;hi=Math.max(Math.ceil((hi+1)/12)*12-1,lo+23);if(hi-lo<35){hi=Math.min(108,lo+35)}
  p.append(ZM.el('h3',{text:'No teclado',style:'font-size:17px'}),kbBox(lo,hi),ZM.el('div',{class:'legend'}));p.lastChild.innerHTML='<span><b style="color:var(--red)">■</b> mão direita</span><span><b style="color:#2f6fd6">■</b> mão esquerda</span><span><b>Número na tecla</b>: dedo (1 = polegar … 5 = mínimo)</span><span><b>Contorno tracejado</b>: próxima nota</span>';
  p.append(ZM.el('h3',{text:'Roteiro',style:'font-size:17px'}),ZM.el('div',{class:'rot',id:'rot'}));drawRot();
  if(SEQ.ev[0])showEv(0,true)}
function drawRot(){const el=$('#rot');el.innerHTML='';let bar=null,bi=-1;
  SEQ.ev.forEach((e,i)=>{if(e.bi!==bi){bi=e.bi;bar=ZM.el('div',{class:'bar'});bar.append(ZM.el('span',{class:'bn',text:String(bi+1)}));el.append(bar)}
    const c=ZM.el('div',{class:'ev',id:'e'+i,style:'flex:'+e.d+' 1 0'});
    const lab=ZM.el('div',{class:'cf',text:e.lab||''});
    const nm=h=>e[h].k==='on'?e[h].n.map(n=>nome(n.m)).join(' '):e[h].k==='hold'?'—':'·';
    c.append(lab,ZM.el('div',{class:'hr',text:nm('R')}),ZM.el('div',{class:'hl',text:nm('L')}));bar.append(c)})}
function showEv(k,quiet){const e=SEQ.ev[k];if(!e)return;const F={};for(const h of ['R','L'])if(e[h].k==='on')for(const n of e[h].n)if(n.f)F[n.m]=n.f;
  const nx=SEQ.ev[(k+1)%SEQ.ev.length],next=[];if(nx)for(const h of ['R','L'])if(nx[h].k==='on')for(const n of nx[h].n)next.push(n.m);
  press(e.sR.map(n=>n.m),e.sL.map(n=>n.m),F,quiet?[]:next);
  document.querySelectorAll('#rot .on').forEach(x=>x.classList.remove('on'));const c=document.getElementById('e'+k);if(c&&!quiet)c.classList.add('on')}
function play(){const it=item;if(!it)return;const ac=ZM.ac();playing=true;$('#pb').innerHTML=IC.stop;spb=60/(+$('#bpm').value||it.bpm);const cnt=BPB;t0=ac.currentTime+.15+cnt*spb;for(let k=0;k<cnt;k++)ZM.click(t0-(cnt-k)*spb,k===0);
  let i=0,lap=0,lb=-1;const EV=SEQ.ev,TOT=SEQ.tot;
  timer=setInterval(()=>{const now=ac.currentTime;
    while(true){const e=EV[i],at=t0+(lap*TOT+e.T)*spb;if(at>now+.2)break;
      if(at>=now-.03)for(const h of ['R','L']){if(e[h].k!=='on'||!$(h==='R'?'#somR':'#somL').checked)continue;for(const n of e[h].n)ZM.tone(n.m,at,Math.max(.12,e[h].dur*spb*.96),timbre,h==='L'?.62:.72)}
      i++;if(i>=EV.length){i=0;lap++;if(!$('#loop').checked){setTimeout(stop,(at-now)*1000+900);clearInterval(timer);break}const up=$('#subir');if(up&&up.checked&&it.meta){const nb=Math.min(it.meta,+$('#bpm').value+4);$('#bpm').value=nb;const tl=t0+lap*TOT*spb;spb=60/nb;t0=tl-lap*TOT*spb}}}
    if($('#met').checked){const bt=Math.floor((now+.2-t0)/spb);if(bt>=0&&bt!==lb){lb=bt;ZM.click(t0+bt*spb,(bt%BPB)===0)}}},25);
  const loop=()=>{if(!playing)return;raf=requestAnimationFrame(loop);const t=(ac.currentTime-t0)/spb;if(t<0)return;const tt=((t%TOT)+TOT)%TOT;let k=0;while(k+1<EV.length&&EV[k+1].T<=tt+1e-6)k++;if(k!==lastK){lastK=k;showEv(k)}};loop()}
function stop(){playing=false;clearInterval(timer);cancelAnimationFrame(raf);lastK=-1;const pb=$('#pb');if(pb)pb.innerHTML=IC.play;document.querySelectorAll('#rot .on').forEach(x=>x.classList.remove('on'));if(SEQ&&SEQ.ev[0]&&$('#kbw'))showEv(0,true)}
window.zmPlaying=()=>playing||!!SC;

/* ---------- leitura ---------- */
let QZ=null;
function renderLeitura(){const p=$('#pl');p.innerHTML='';
  p.append(ZM.el('h1',{text:'Leitura: clave de sol e clave de fá'}),ZM.el('p',{class:'lead',text:'No piano, a mão direita lê a clave de sol (pauta de cima) e a mão esquerda lê a clave de fá (pauta de baixo). O Dó central fica entre as duas pautas. Aparece uma nota e você toca a tecla certa.'}));
  const c=ZM.el('div',{class:'cmp'});[['Clave de sol','As linhas, de baixo para cima: Mi, Sol, Si, Ré, Fá. Os espaços: Fá, Lá, Dó, Mi. O Dó central fica numa linha suplementar abaixo da pauta.'],['Clave de fá','As linhas, de baixo para cima: Sol, Si, Ré, Fá, Lá. Os espaços: Lá, Dó, Mi, Sol. O Dó central fica numa linha suplementar acima da pauta.']].forEach(([t,x])=>c.append(ZM.el('div',{},ZM.el('h3',{text:t}),ZM.el('p',{text:x}))));p.append(c);
  const ex=ZM.el('div',{class:'row'});const a=ZM.el('div',{style:'flex:1 1 260px;background:var(--pan);border-radius:12px'}),b=ZM.el('div',{style:'flex:1 1 260px;background:var(--pan);border-radius:12px'});
  a.innerHTML=ZM.staffSvg([60,62,64,65,67,69,71,72].map(m=>({m})),{clave:'sol',w:360,semHaste:true,label:'Clave de sol: Dó a Dó'});b.innerHTML=ZM.staffSvg([48,50,52,53,55,57,59,60].map(m=>({m})),{clave:'fa',w:360,semHaste:true,label:'Clave de fá: Dó a Dó'});ex.append(a,b);p.append(ex);
  const o=ZM.el('div',{class:'ctl'}),cl=ZM.el('select',{id:'qcl'}),nt=ZM.el('select',{id:'qnt'});[['sol','Clave de sol (mão direita)'],['fa','Clave de fá (mão esquerda)'],['ambas','As duas']].forEach(([v,t])=>cl.append(ZM.el('option',{value:v,text:t})));[['1','Só teclas brancas'],['0','Brancas e pretas']].forEach(([v,t])=>nt.append(ZM.el('option',{value:v,text:t})));
  o.append(ZM.el('label',{class:'lbl'},'Pauta ',cl),ZM.el('label',{class:'lbl'},nt),ZM.el('button',{class:'btn pri',text:'Começar (10 notas)',onclick:()=>{QZ={i:0,ok:0};qzNext()}}));p.append(o);
  p.append(ZM.el('div',{class:'qz',id:'qz'},ZM.el('p',{class:'note',text:'Escolha a pauta e comece. Toque a tecla no teclado abaixo.'})),kbBox(36,84));
  window.onKey=m=>{if(!QZ||QZ.lock||QZ.i>=10)return;QZ.lock=true;const ok=m===QZ.m;if(ok)QZ.ok++;$('#qfb').textContent=ok?'Certo! '+ZM.nomeOit(QZ.m):'Era '+ZM.nomeOit(QZ.m)+' (você tocou '+ZM.nomeOit(m)+')';$('#qfb').className='fb '+(ok?'ok':'no');press(ok?[QZ.m]:[QZ.m],[]);QZ.i++;setTimeout(()=>{QZ.lock=false;qzNext()},ok?800:1700)}}
function qzNext(){const q=$('#qz');if(QZ.i>=10){ZM.treino('leiturat',QZ.ok,10,QZ.ok*10,$('#qcl').value);q.innerHTML='';q.append(ZM.el('div',{class:'q',text:QZ.ok+'/10'}),ZM.el('div',{class:'res '+(QZ.ok>=7?'ok':'no'),text:QZ.ok>=9?'Excelente!':QZ.ok>=7?'Muito bem!':'Revise as pautas acima e tente de novo.'}));QZ=null;return}
  const mode=$('#qcl').value,cl=mode==='ambas'?ZM.pick(['sol','fa']):mode,nat=$('#qnt').value==='1';const [a,b]=cl==='sol'?[60,81]:[41,62];const L=[];for(let m=a;m<=b;m++)if(!nat||!isB(m))L.push(m);let m;do{m=ZM.pick(L)}while(QZ.m===m);QZ.m=m;
  q.innerHTML='';const w=ZM.el('div',{style:'width:min(240px,100%);background:var(--pan);border-radius:12px'});w.innerHTML=ZM.staffSvg([{m}],{clave:cl,w:200,semHaste:true});
  q.append(ZM.el('div',{class:'note',text:'Nota '+(QZ.i+1)+' de 10 · acertos: '+QZ.ok+' · clave de '+(cl==='sol'?'sol':'fá')}),w,ZM.el('div',{class:'fb',id:'qfb'}))}

/* ---------- mapa de acordes e escalas ---------- */
const TIPOS=[['','Maior'],['m','Menor'],['7','Com sétima (7)'],['maj7','Com sétima maior (7M)'],['m7','Menor com sétima (m7)'],['sus4','Suspenso (sus4 / 4)'],['add9','Com nona (add9 / 2)'],['6','Com sexta (6)'],['dim','Diminuto (°)'],['aug','Aumentado (+)'],['m7b5','Meio-diminuto (m7(♭5))']];
const ESC=[['maior','Escala maior',[0,2,4,5,7,9,11,12]],['menor','Menor natural',[0,2,3,5,7,8,10,12]],['harm','Menor harmônica',[0,2,3,5,7,8,11,12]],['pentaM','Pentatônica maior',[0,2,4,7,9,12]],['pentam','Pentatônica menor',[0,3,5,7,10,12]],['blues','Blues',[0,3,5,6,7,10,12]]];
let SC=null;function scStop(){if(SC){SC.forEach(clearTimeout);SC=null}}
function renderMapa(){const p=$('#pl');p.innerHTML='';window.onKey=null;
  p.append(ZM.el('h1',{text:'Mapa de acordes e escalas'}),ZM.el('p',{class:'lead',text:'Escolha a nota e o tipo de acorde para ver as teclas, ouvir e entender como ele é formado. Embaixo, veja e ouça qualquer escala.'}));
  const c=ZM.el('div',{class:'ctl'}),rt=ZM.el('select',{id:'mr'}),tp=ZM.el('select',{id:'mt'}),iv=ZM.el('select',{id:'mi'});
  ZM.NL.forEach((n,i)=>rt.append(ZM.el('option',{value:i,text:n+' ('+NB[i]+')'})));TIPOS.forEach(([v,t])=>tp.append(ZM.el('option',{value:v,text:t})));[['0','Posição fundamental'],['1','1ª inversão'],['2','2ª inversão'],['3','3ª inversão']].forEach(([v,t])=>iv.append(ZM.el('option',{value:v,text:t})));
  c.append(ZM.el('label',{class:'lbl'},'Nota ',rt),ZM.el('label',{class:'lbl'},'Tipo ',tp),ZM.el('label',{class:'lbl'},iv),ZM.el('button',{class:'btn pri',text:'▶ Ouvir',onclick:()=>showChord(true)}));p.append(c);
  p.append(ZM.el('div',{class:'chinfo',id:'chi'}),kbBox(36,84));
  [rt,tp,iv].forEach(x=>x.addEventListener('change',()=>showChord(true)));
  const c2=ZM.el('div',{class:'ctl'}),er=ZM.el('select',{id:'er'}),et=ZM.el('select',{id:'et'});ZM.NL.forEach((n,i)=>er.append(ZM.el('option',{value:i,text:n+' ('+NB[i]+')'})));ESC.forEach(([v,t])=>et.append(ZM.el('option',{value:v,text:t})));
  c2.append(ZM.el('label',{class:'lbl'},'Escala de ',er),ZM.el('label',{class:'lbl'},et),ZM.el('button',{class:'btn pri',id:'eplay',text:'▶ Tocar a escala',onclick:playScale}));
  p.append(ZM.el('h2',{text:'Escalas',style:'font-size:22px'}),c2,ZM.el('p',{class:'note',id:'esn'}));showChord(false)}
function chordNotes(){const r=+$('#mr').value,t=$('#mt').value,ch=ZM.parseChord(ZM.NL[r]+t);let b=60+r;if(b>66)b-=12;let ns=ch.iv.map(x=>b+x);const inv=Math.min(+$('#mi').value,ns.length-1);for(let k=0;k<inv;k++)ns.push(ns.shift()+12);if(ns[0]>64)ns=ns.map(x=>x-12);return{ch,ns,L:36+ch.bass+(ch.bass<5?12:0)}}
function showChord(sound){const {ch,ns,L}=chordNotes(),Ln=L;press(ns,[Ln]);const IVN={0:'tônica',2:'2ª/9ª',3:'3ª menor',4:'3ª maior',5:'4ª',6:'5ª diminuta',7:'5ª justa',8:'5ª aumentada',9:'6ª',10:'7ª menor',11:'7ª maior',14:'9ª'};
  $('#chi').innerHTML='';const NBF=['Dó','Ré♭','Ré','Mi♭','Mi','Fá','Sol♭','Sol','Lá♭','Lá','Si♭','Si'],flat=[1,3,6,8,10].includes((ch.root+0)%12)||ZM.usaBemol(ZM.NF[ch.root]),nmI=x=>([3,6,8,10].includes(x%12)||flat?NBF:NB)[(ch.root+x)%12];
  $('#chi').append(ZM.el('b',{text:ch.name}),ZM.el('span',{text:' = '+ch.iv.map(x=>nmI(x)+' ('+(IVN[x]||x)+')').join(' + ')}),ZM.el('div',{class:'note',text:'Mão direita: '+ns.map(m=>nmI(((m-ch.root)%12+12)%12)).join(' – ')+' · mão esquerda: '+(flat?NBF:NB)[Ln%12]}));
  if(sound){const t=ZM.now()+.03;ZM.tone(Ln,t,1.4,timbre,.6);ns.forEach(m=>ZM.tone(m,t,1.4,timbre,.55))}}
function playScale(){scStop();const r=+$('#er').value,e=ESC.find(x=>x[0]===$('#et').value),base=60+r-(r>6?12:0),up=e[2].map(x=>base+x),seq=up.concat(up.slice(0,-1).reverse()),sp=.32,t=ZM.now()+.05;
  $('#esn').textContent=e[1]+' de '+NB[r]+': '+up.slice(0,-1).map(nome).join(' – ');SC=seq.map((m,i)=>{ZM.tone(m,t+i*sp,sp*.95,timbre,.7);return setTimeout(()=>press([m],[],{},seq[i+1]!==undefined?[seq[i+1]]:[]),(i*sp+.05)*1000)});SC.push(setTimeout(()=>{press([],[]);SC=null},seq.length*sp*1000+300))}
route();
})();
