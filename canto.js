/* Zenith Music — Escola de canto: aquecimento, afinação pelo microfone, intervalos, escalas,
   extensão vocal, segunda voz e saúde vocal. Usa ZM (escola.js). */
(function(){
const $=q=>document.querySelector(q);
const NB=ZM.NB,nome=m=>NB[((Math.round(m)%12)+12)%12],nomeO=m=>ZM.nomeOit(Math.round(m));
/* ---------- tipo de voz ---------- */
const VOZES={baixo:['Baixo / barítono (voz masculina grave)',41,64,48],tenor:['Tenor (voz masculina aguda)',48,69,53],contralto:['Contralto (voz feminina grave)',53,74,57],soprano:['Soprano (voz feminina aguda)',60,81,62],crianca:['Criança',60,77,62]};
let voz='tenor';try{voz=localStorage.getItem('zm-voz')||'tenor'}catch(e){}
const V=()=>VOZES[voz];
let EXT=null;try{EXT=JSON.parse(localStorage.getItem('zm-voz-ext')||'null')}catch(e){}

/* ---------- microfone e gráfico da voz ---------- */
let MIC=null,micRaf=null,sung=null,hist=[],listeners=new Set();
async function micOn(){if(MIC)return MIC;try{MIC=await ZM.mic(8192)}catch(e){alert('Não consegui usar o microfone. Permita o acesso ao microfone nas configurações do navegador e tente de novo.');throw e}
  const sr=ZM.ac().sampleRate;
  const loop=()=>{micRaf=requestAnimationFrame(loop);MIC.an.getFloatTimeDomainData(MIC.buf);const r=ZM.pitchHQ(MIC.buf,sr,70,1100,.25);
    let m=null;if(r.f&&r.conf>.7){hist.push(ZM.fm(r.f));if(hist.length>5)hist.shift();const s=[...hist].sort((a,b)=>a-b);m=s[s.length>>1]}else hist=[];
    sung=m;const lv=$('#lvl');if(lv)lv.style.width=Math.min(100,r.rms*700)+'%';for(const fn of listeners)fn(m,ZM.now())};
  loop();document.querySelectorAll('.micb').forEach(b=>{b.textContent='🎤 Microfone ligado';b.disabled=true});return MIC}
function micBtn(){const b=ZM.el('button',{class:'btn micb',text:MIC?'🎤 Microfone ligado':'🎤 Ligar o microfone'});b.disabled=!!MIC;b.addEventListener('click',()=>micOn().catch(()=>{}));return b}

/* gráfico: faixas-alvo (amarelas) e a linha da voz (verde quando afinada) */
function Trace(host,o={}){const cv=ZM.el('canvas',{class:'trace',height:280});host.append(cv);const ctx=cv.getContext('2d');const S={targets:[],pts:[],win:o.win||8,lo:48,hi:72,raf:0,tol:.5};
  S.setRange=(a,b)=>{S.lo=Math.floor(a)-2;S.hi=Math.ceil(b)+2;if(S.hi-S.lo<12){const c=(S.lo+S.hi)/2;S.lo=Math.floor(c-6);S.hi=Math.ceil(c+6)}};
  S.add=(m,t)=>{S.pts.push({m,t});if(S.pts.length>2000)S.pts.splice(0,500)};
  const fn=(m,t)=>{if(m!==null){let mm=m;if(S.octFree&&S.cur!==undefined){while(mm-S.cur>6)mm-=12;while(S.cur-mm>6)mm+=12}S.add(mm,t)}};listeners.add(fn);
  S.draw=()=>{S.raf=requestAnimationFrame(S.draw);const dpr=Math.min(2,devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;if(cv.width!==W*dpr){cv.width=W*dpr;cv.height=H*dpr}ctx.setTransform(dpr,0,0,dpr,0,0);
    const now=ZM.now(),t0=now-S.win*.62,t1=t0+S.win,X=t=>44+(t-t0)/(t1-t0)*(W-50),Y=m=>H-8-(m-S.lo)/(S.hi-S.lo)*(H-16);
    const dark=matchMedia('(prefers-color-scheme: dark)').matches;ctx.clearRect(0,0,W,H);
    for(let m=S.lo;m<=S.hi;m++){const y=Y(m),nat=!ZM.acid(m);ctx.strokeStyle=nat?(dark?'#33333b':'#e6e3db'):(dark?'#26262c':'#f1efe9');ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(44,y);ctx.lineTo(W,y);ctx.stroke();if(nat){ctx.fillStyle=dark?'#9a9aa3':'#77756e';ctx.font='700 11px Archivo,sans-serif';ctx.fillText(NB[m%12]+(Math.floor(m/12)-1),2,y+4)}}
    ctx.strokeStyle='#e23b2e55';ctx.beginPath();ctx.moveTo(X(now),0);ctx.lineTo(X(now),H);ctx.stroke();
    for(const g of S.targets){if(g.t1<t0||g.t0>t1)continue;const y=Y(g.m),x0=X(g.t0),x1=X(g.t1);ctx.fillStyle=g.hit>.6?'#2e9e6a':g.ghost?(dark?'#55555e':'#cfcbc0'):'#f2b41b';ctx.globalAlpha=g.ghost?.55:.85;ctx.beginPath();ctx.roundRect(x0,y-(H/(S.hi-S.lo))*.42,Math.max(4,x1-x0-2),(H/(S.hi-S.lo))*.84,6);ctx.fill();ctx.globalAlpha=1;
      if(g.lab&&x1-x0>24){ctx.fillStyle='#151515';ctx.font='800 11px Archivo,sans-serif';ctx.fillText(g.lab,x0+5,y+4)}}
    ctx.lineWidth=3.5;ctx.lineCap='round';let prev=null;for(const p of S.pts){if(p.t<t0){prev=null;continue}const x=X(p.t),y=Y(p.m);const tg=S.targets.find(g=>!g.ghost&&p.t>=g.t0&&p.t<=g.t1);ctx.strokeStyle=tg&&Math.abs(p.m-tg.m)<S.tol?'#2e9e6a':'#e23b2e';
      if(prev&&p.t-prev.t<.12){ctx.beginPath();ctx.moveTo(X(prev.t),Y(prev.m));ctx.lineTo(x,y);ctx.stroke()}else{ctx.beginPath();ctx.arc(x,y,1.8,0,7);ctx.stroke()}prev=p}
    if(sung!==null){ctx.fillStyle='#e23b2e';ctx.font='900 13px Archivo,sans-serif';ctx.fillText(nomeO(sung),W-60,16)}};
  S.draw();S.stop=()=>{cancelAnimationFrame(S.raf);listeners.delete(fn)};return S}

/* avaliação de um exercício guiado: % do tempo afinado dentro de cada faixa */
function scoreTargets(S){let tot=0,ok=0;for(const g of S.targets){if(g.ghost)continue;const P=S.pts.filter(p=>p.t>=g.t0+.12&&p.t<=g.t1);tot++;const h=P.length?P.filter(p=>Math.abs(p.m-g.m)<S.tol).length/P.length:0;g.hit=h;if(h>.6)ok++}return{tot,ok}}

/* ---------- navegação ---------- */
let cat='intro',cleanup=[];const done=()=>{cleanup.forEach(f=>{try{f()}catch(e){}});cleanup=[]};
function renderCats(){const el=$('#cats');el.innerHTML='';for(const [k,t] of CATS){const bt=ZM.el('button',{role:'tab','aria-selected':String(k===cat),text:t});bt.addEventListener('click',()=>location.hash=k);el.append(bt)}}
function route(){done();const h=decodeURIComponent(location.hash.slice(1));cat=CATS.some(c=>c[0]===h)?h:'intro';renderCats();const p=$('#pl');p.innerHTML='';VIEWS[cat](p);if(innerWidth<1100&&h)setTimeout(()=>p.scrollIntoView({block:'start'}),30)}
addEventListener('hashchange',route);
function vozSel(onch){const s=ZM.el('select',{id:'voz'});for(const [k,v] of Object.entries(VOZES))s.append(ZM.el('option',{value:k,text:v[0]}));s.value=voz;s.addEventListener('change',()=>{voz=s.value;try{localStorage.setItem('zm-voz',voz)}catch(e){}onch&&onch()});return ZM.el('label',{class:'lbl'},'Minha voz ',s)}
function head(p,t,lead){p.append(ZM.el('h1',{text:t}),ZM.el('p',{class:'lead',text:lead}))}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- telas ---------- */
const VIEWS={};
VIEWS.intro=p=>{head(p,'Escola de canto','Cante com o microfone ligado e veja na tela, em tempo real, se a sua voz está na nota certa. Aquecimento guiado, afinação, intervalos, escalas, segunda voz e cuidados com a voz.');
  const c=ZM.el('div',{class:'cmp'});[['Como funciona','O app toca a nota no piano e desenha uma faixa amarela. Quando você canta, aparece uma linha: verde se está afinada, vermelha se está fora.'],['Fone ou alto-falante baixo','Se possível use fone de ouvido, ou deixe o volume baixo: assim o microfone ouve só a sua voz.'],['Ambiente','Lugar silencioso, celular a uns 30 cm da boca. Cante uma vogal aberta ("á" ou "ô") com voz firme.'],['Escolha sua voz','Homem com voz grave: baixo/barítono. Homem com voz mais aguda: tenor. Mulher com voz grave: contralto. Mulher com voz aguda: soprano. Não sabe? Faça o teste de extensão.'],['Respiração','Respire pelo nariz enchendo a barriga (não os ombros) e solte o ar devagar enquanto canta. É a base de tudo.'],['Sem forçar','Se doer ou arranhar, pare. Canto bem treinado não dói. Beba água e aqueça sempre antes.']].forEach(([t,x])=>c.append(ZM.el('div',{},ZM.el('h3',{text:t}),ZM.el('p',{text:x}))));
  p.append(c,ZM.el('div',{class:'ctl'},vozSel(),micBtn(),ZM.el('div',{class:'lvlw'},ZM.el('div',{id:'lvl'}))));
  const tw=ZM.el('div',{class:'tracew'});p.append(ZM.el('h3',{text:'Teste a sua voz: cante qualquer nota',style:'font-size:17px'}),tw);const S=Trace(tw);S.setRange(V()[1],V()[2]);cleanup.push(S.stop);
  const r=ZM.el('div',{class:'row'});[['#aquec','Começar pelo aquecimento'],['#extensao','Descobrir minha extensão'],['#afinar','Treinar afinação'],['#saude','Cuidados com a voz']].forEach(([hh,t],k)=>r.append(ZM.el('a',{class:'btn'+(k?'':' pri'),href:hh,text:t})));p.append(r)};

/* aquecimento guiado: padrão sobe meio tom a cada repetição */
const PADROES=[['5n','Cinco notas (1-2-3-4-5-4-3-2-1) em "ma"',[0,2,4,5,7,5,4,2,0],'ma'],['arp','Arpejo (1-3-5-8-5-3-1) em "ô"',[0,4,7,12,7,4,0],'ô'],['trill','Vibração de lábios (brrr) em 1-3-5-3-1',[0,4,7,4,0],'brrr'],['esc','Escala de uma oitava em "mi-mé-má-mó-mu"',[0,2,4,5,7,9,11,12,11,9,7,5,4,2,0],'mi'],['stac','Staccato (ha-ha-ha) 1-3-5-8',[0,4,7,12,7,4,0],'ha'],['hum','Boca fechada (hum) 1-2-3-2-1',[0,2,4,2,0],'hum']];
VIEWS.aquec=p=>{head(p,'Aquecimento vocal guiado','O app toca um pequeno desenho de notas e sobe meio tom a cada repetição, depois volta. Cante junto, sem forçar: se ficar alto demais para você, pare ali.');
  const c=ZM.el('div',{class:'ctl'}),ps=ZM.el('select',{id:'pad'});PADROES.forEach(([k,t])=>ps.append(ZM.el('option',{value:k,text:t})));const bpm=ZM.el('input',{type:'number',id:'abpm',min:50,max:160,value:96,style:'width:76px'}),rep=ZM.el('input',{type:'number',id:'arep',min:2,max:12,value:6,style:'width:64px'});
  const go=ZM.el('button',{class:'btn pri',id:'ago',text:'▶ Começar'});c.append(vozSel(),ZM.el('label',{class:'lbl'},'Exercício ',ps),ZM.el('label',{class:'lbl'},bpm,' BPM'),ZM.el('label',{class:'lbl'},'Subir ',rep,' vezes'),micBtn(),go);p.append(c);
  const info=ZM.el('div',{class:'big',id:'ainfo',text:'Escolha o exercício e toque em Começar.'});const tw=ZM.el('div',{class:'tracew'});p.append(info,tw,ZM.el('div',{class:'lvlw'},ZM.el('div',{id:'lvl'})));const S=Trace(tw,{win:10});S.setRange(V()[3]-2,V()[3]+19);cleanup.push(S.stop);
  let timers=[],run=false,bus=null;const stopAll=()=>{timers.forEach(clearTimeout);timers=[];if(bus)bus.stop();bus=null;run=false;go.textContent='▶ Começar'};cleanup.push(stopAll);
  go.addEventListener('click',()=>{if(run){stopAll();S.targets=[];info.textContent='Aquecimento parado. Toque em Começar para recomeçar.';return}stopAll();bus=ZM.bus();run=true;go.textContent='■ Parar';const P=PADROES.find(x=>x[0]===ps.value),sp=60/(+bpm.value||96)/(P[2].length>9?2:1)*(P[0]==='stac'?1:1),n=Math.max(2,+rep.value||6),start=V()[3];
    const keys=[];for(let k=0;k<n;k++)keys.push(start+k);for(let k=n-2;k>=0;k--)keys.push(start+k);S.targets=[];S.pts=[];S.setRange(start-2,start+n+Math.max(...P[2])+1);
    let t=ZM.now()+.3;keys.forEach((k,ri)=>{ZM.chordPlay([k-12,k-12+4,k-12+7],t,sp*1.6,'piano',0,bus.d);t+=sp*2;P[2].forEach((x,i)=>{const d=P[0]==='stac'?sp*.5:sp*.92;ZM.tone(k+x,t,d,'piano',.55,bus.d);S.targets.push({m:k+x,t0:t,t1:t+d,lab:i===0?P[3]:''});t+=sp});t+=sp;
      timers.push(setTimeout(()=>{if(run)info.textContent=`Repetição ${ri+1} de ${keys.length} · tom de ${NB[k%12]}`},(t-ZM.now()-sp*(P[2].length+3))*1000))});
    timers.push(setTimeout(()=>{const r=scoreTargets(S);info.textContent=`Aquecimento concluído! Notas afinadas: ${r.ok} de ${r.tot}.`;if(MIC)ZM.treino('canto',r.ok,r.tot,Math.round(r.ok/Math.max(1,r.tot)*100),'aquec-'+P[0]);stopAll()},(t-ZM.now())*1000+300))})};

/* cante a nota / intervalo: segurar afinado por 1 s */
function holdGame(p,o){const box=ZM.el('div',{class:'qz'});const tw=ZM.el('div',{class:'tracew'});const meter=ZM.el('div',{class:'meter'},ZM.el('div',{class:'mz'}),ZM.el('div',{class:'mn',id:'mn'}));const fill=ZM.el('div',{class:'hold'},ZM.el('div',{id:'hold'}));
  p.append(box,meter,fill,tw,ZM.el('div',{class:'lvlw'},ZM.el('div',{id:'lvl'})));const S=Trace(tw);S.setRange(V()[1],V()[2]);S.tol=.3;cleanup.push(S.stop);
  let G=null;const end=()=>{const ok=G.res.filter(Boolean).length;ZM.treino(o.treino,ok,G.n,ok*10,o.nivel());box.innerHTML='';box.append(ZM.el('div',{class:'q',text:ok+'/'+G.n}),ZM.el('div',{class:'res '+(ok>=7?'ok':'no'),text:ok>=9?'Excelente afinação!':ok>=7?'Muito bem!':'Continue treinando: comece pelas notas do meio da sua voz.'}),ZM.el('button',{class:'btn pri',text:'De novo',onclick:start}));G=null};
  const next=async()=>{if(!G)return;if(G.i>=G.n)return end();const q=o.make();G.q=q;G.acc=0;G.t=ZM.now();box.innerHTML='';box.append(ZM.el('div',{class:'note',text:`${G.i+1} de ${G.n} · acertos ${G.res.filter(Boolean).length}`}),ZM.el('div',{class:'q',text:q.pergunta}),ZM.el('div',{class:'note',text:q.dica||''}),ZM.el('button',{class:'btn',text:'🔁 Ouvir de novo',onclick:()=>q.tocar(ZM.now()+.05)}),ZM.el('button',{class:'btn',text:'Pular',onclick:()=>res(false)}));
    S.targets=q.targets(ZM.now()+.05);S.cur=q.alvo;q.tocar(ZM.now()+.05);G.wait=ZM.now()+q.espera};
  const res=ok=>{if(!G||G.lock)return;G.lock=true;G.res.push(ok);$('#hold').style.width='0';const fb=ZM.el('div',{class:'res '+(ok?'ok':'no'),text:ok?'Afinado! ✓':'Era '+nomeO(G.q.alvo)});box.append(fb);if(!ok)ZM.tone(G.q.alvo,ZM.now()+.05,1,'piano',.7);G.i++;setTimeout(()=>{if(G){G.lock=false;next()}},ok?900:1700)};
  const fn=(m,t)=>{const mn=$('#mn');if(!G||!G.q||G.lock){if(mn)mn.style.left='50%';return}if(t<G.wait)return;let d=null;if(m!==null){d=m-G.q.alvo;if(o.oitava()){d=((d+6)%12+12)%12-6}}
    if(mn&&d!==null)mn.style.left=(50+Math.max(-50,Math.min(50,d*50)))+'%';
    if(d!==null&&Math.abs(d)<.3){G.acc+=1/60}else G.acc=Math.max(0,G.acc-1/120);$('#hold').style.width=Math.min(100,G.acc/1*100)+'%';
    if(G.acc>=1)res(true);else if(t-G.t>G.q.espera+8)res(false)};listeners.add(fn);cleanup.push(()=>listeners.delete(fn));
  const start=async()=>{try{await micOn()}catch(e){return}G={i:0,n:10,res:[]};next()};
  box.append(ZM.el('p',{class:'note',text:o.intro}),ZM.el('button',{class:'btn pri',text:'Começar (10 rodadas)',onclick:start}))}
VIEWS.afinar=p=>{head(p,'Cante a nota','O app toca uma nota; você canta e segura até a barra encher (1 segundo dentro da nota). O ponteiro mostra se você está acima ou abaixo.');
  const oc=ZM.el('input',{type:'checkbox',id:'oit'});oc.checked=true;const nat=ZM.el('input',{type:'checkbox',id:'nat'});nat.checked=true;
  p.append(ZM.el('div',{class:'ctl'},vozSel(),ZM.el('label',{class:'lbl'},nat,' Só notas naturais'),ZM.el('label',{class:'lbl'},oc,' Aceitar a mesma nota em outra oitava'),micBtn()));
  holdGame(p,{treino:'canto',nivel:()=>voz,oitava:()=>$('#oit').checked,intro:'Ligue o microfone e toque em Começar.',
    make:()=>{const [,a,b]=V();const L=[];for(let m=a+2;m<=b-3;m++)if(!$('#nat').checked||!ZM.acid(m))L.push(m);const m=ZM.pick(L);return{alvo:m,pergunta:'Cante: '+NB[m%12],dica:'Nota '+nomeO(m),espera:1.1,tocar:t=>ZM.tone(m,t,1.1,'piano',.8),targets:t=>[{m,t0:t+1.1,t1:t+12}]}}})};
const INTS=[[2,'2ª maior'],[3,'3ª menor'],[4,'3ª maior'],[5,'4ª justa'],[7,'5ª justa'],[9,'6ª maior'],[12,'oitava']];
VIEWS.intervalos=p=>{head(p,'Cante o intervalo','O app toca a primeira nota e você canta a segunda: uma 3ª, uma 5ª, uma oitava… acima ou abaixo. É a base para cantar a segunda voz.');
  const dir=ZM.el('select',{id:'idir'});[['up','Acima'],['down','Abaixo'],['both','Acima e abaixo']].forEach(([v,t])=>dir.append(ZM.el('option',{value:v,text:t})));
  const ck=ZM.el('div',{class:'chips',id:'ich'});INTS.forEach(([s,t])=>{const b=ZM.el('button',{'aria-pressed':String([4,7,12].includes(s)),text:t});b.dataset.s=s;b.addEventListener('click',()=>b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')==='true'?'false':'true'));ck.append(b)});
  p.append(ZM.el('div',{class:'ctl'},vozSel(),ZM.el('label',{class:'lbl'},'Direção ',dir),micBtn()),ck,ZM.el('div',{class:'cmp'},ZM.el('div',{},ZM.el('h3',{text:'Truques para lembrar'}),ZM.el('p',{text:'3ª maior: o começo de "When the saints go marching in" (Dó–Mi). 4ª justa: o começo da Marcha Nupcial ("Lá vem a noi-va"). 5ª justa: "Brilha, bri-lha" (Dó–Sol). Oitava: "So-mewhere over the rainbow" ou o grito "Ô-ô".'}))));
  holdGame(p,{treino:'cantoint',nivel:()=>voz,oitava:()=>false,intro:'Escolha os intervalos, ligue o microfone e comece.',
    make:()=>{const on=[...document.querySelectorAll('#ich button[aria-pressed=true]')].map(b=>+b.dataset.s);const S=on.length?on:[4,7,12];const s=ZM.pick(S),dd=$('#idir').value,up=dd==='up'||(dd==='both'&&Math.random()<.5);const [,a,b]=V();let base=ZM.rnd(a+2+(up?0:s),b-2-(up?s:0));const alvo=base+(up?s:-s);const nm=INTS.find(x=>x[0]===s)[1];
      return{alvo,pergunta:'Cante a '+nm+' '+(up?'acima':'abaixo'),dica:'Primeira nota: '+nomeO(base),espera:1.3,tocar:t=>ZM.tone(base,t,1.2,'piano',.8),targets:t=>[{m:base,t0:t,t1:t+1.2,ghost:true,lab:NB[base%12]},{m:alvo,t0:t+1.3,t1:t+12}]}}})};

/* escalas guiadas */
const ESCS=[['maior','Escala maior (Dó Ré Mi…)',[0,2,4,5,7,9,11,12]],['menor','Escala menor natural',[0,2,3,5,7,8,10,12]],['penta','Pentatônica maior',[0,2,4,7,9,12]],['arp','Arpejo maior (1-3-5-8)',[0,4,7,12]],['tercas','Escala maior em terças',[0,4,2,5,4,7,5,9,7,11,9,12]]];
const SOLF=['Dó','Ré','Mi','Fá','Sol','Lá','Si'];
VIEWS.escalas=p=>{head(p,'Cante a escala','O app mostra as notas na tela e toca junto. Cante cada nota na hora em que a faixa amarela passa pela linha vermelha. No fim você vê quantas notas ficaram afinadas.');
  const es=ZM.el('select',{id:'esc'});ESCS.forEach(([k,t])=>es.append(ZM.el('option',{value:k,text:t})));const bpm=ZM.el('input',{type:'number',id:'ebpm',min:40,max:140,value:70,style:'width:76px'});const gd=ZM.el('input',{type:'checkbox',id:'guia'});gd.checked=true;const go=ZM.el('button',{class:'btn pri',text:'▶ Começar'});
  p.append(ZM.el('div',{class:'ctl'},vozSel(),ZM.el('label',{class:'lbl'},es),ZM.el('label',{class:'lbl'},bpm,' BPM'),ZM.el('label',{class:'lbl'},gd,' Piano tocando junto'),micBtn(),go));
  const info=ZM.el('div',{class:'big',text:'Escolha a escala e comece.'}),tw=ZM.el('div',{class:'tracew'});p.append(info,tw,ZM.el('div',{class:'lvlw'},ZM.el('div',{id:'lvl'})));const S=Trace(tw,{win:9});S.setRange(V()[3],V()[3]+12);cleanup.push(S.stop);
  let tm=[],bus=null;const parar=()=>{tm.forEach(clearTimeout);tm=[];if(bus)bus.stop();bus=null;go.textContent='▶ Começar'};cleanup.push(parar);
  go.addEventListener('click',async()=>{if(bus){parar();S.targets=[];info.textContent='Parado. Toque em Começar para recomeçar.';return}try{await micOn()}catch(e){return}parar();bus=ZM.bus();const B=bus;go.textContent='■ Parar';const E=ESCS.find(x=>x[0]===es.value),sp=60/(+bpm.value||70),st0=V()[3],base=st0%12<=6?st0-st0%12:st0+12-st0%12;
    const seq=E[2].concat(E[2].slice(0,-1).reverse());S.targets=[];S.pts=[];S.setRange(base-1,base+Math.max(...E[2])+1);let t=ZM.now()+sp*4+.2;for(let k=0;k<4;k++)ZM.click(ZM.now()+.2+k*sp,k===0,B.d);
    seq.forEach(x=>{const m=base+x,dia=(ZM.dia(m)-ZM.dia(base)+70)%7;if(gd.checked)ZM.tone(m,t,sp*.9,'piano',.45,B.d);S.targets.push({m,t0:t,t1:t+sp*.92,lab:ZM.acid(m)?NB[m%12]:SOLF[(ZM.dia(m)%7+7)%7]});t+=sp});
    info.textContent='Escala de '+NB[base%12]+' · cante "'+SOLF.join(' ')+'"…';
    tm.push(setTimeout(()=>{const r=scoreTargets(S);info.textContent=`Notas afinadas: ${r.ok} de ${r.tot}.`+(r.ok/r.tot>=.8?' Muito bem!':' Tente mais devagar.');ZM.treino('canto',r.ok,r.tot,Math.round(r.ok/r.tot*100),'esc-'+E[0]);if(bus===B){bus=null;go.textContent='▶ Começar'}},(t-ZM.now())*1000+300))})};

/* extensão vocal */
VIEWS.extensao=p=>{head(p,'Descubra a sua extensão vocal','Cante a nota mais grave que você consegue com conforto, segure 1 segundo. Depois a mais aguda, também sem forçar. O app sugere o seu tipo de voz.');
  const out=ZM.el('div',{class:'res',id:'exr'});if(EXT)out.textContent='Último teste: de '+nomeO(EXT[0])+' a '+nomeO(EXT[1])+'.';
  const step=ZM.el('div',{class:'big',text:'Ligue o microfone e toque em Começar.'}),go=ZM.el('button',{class:'btn pri',text:'Começar'});const tw=ZM.el('div',{class:'tracew'});
  p.append(ZM.el('div',{class:'ctl'},micBtn(),go),step,tw,ZM.el('div',{class:'lvlw'},ZM.el('div',{id:'lvl'})),out);const S=Trace(tw,{win:10});S.setRange(40,84);cleanup.push(S.stop);
  let st=null;const fn=m=>{if(!st||m===null)return;const r=Math.round(m);if(st.last===r)st.cnt++;else{st.last=r;st.cnt=0}if(st.cnt>45){if(st.fase==='grave'){st.lo=st.lo===null?r:Math.min(st.lo,r)}else{st.hi=st.hi===null?r:Math.max(st.hi,r)}st.cnt=0;step.textContent=(st.fase==='grave'?'Mais grave registrada: ':'Mais aguda registrada: ')+nomeO(st.fase==='grave'?st.lo:st.hi)+' — tente ir um pouco mais '+(st.fase==='grave'?'grave':'agudo')+' ou toque em Próximo.'}};
  listeners.add(fn);cleanup.push(()=>listeners.delete(fn));
  go.addEventListener('click',async()=>{try{await micOn()}catch(e){return}
    if(!st){st={fase:'grave',lo:null,hi:null,cnt:0};step.textContent='1) Cante a sua nota MAIS GRAVE confortável e segure.';go.textContent='Próximo: nota aguda'}
    else if(st.fase==='grave'){st.fase='agudo';st.cnt=0;step.textContent='2) Agora a nota MAIS AGUDA confortável (sem gritar) e segure.';go.textContent='Ver resultado'}
    else{if(st.lo===null||st.hi===null){step.textContent='Não consegui registrar as duas notas. Tente de novo segurando cada uma por 1 segundo.';st=null;go.textContent='Começar';return}
      const lo=st.lo,hi=st.hi,mid=(lo+hi)/2;let k=mid<52?'baixo':mid<58?'tenor':mid<63?'contralto':'soprano';EXT=[lo,hi];try{localStorage.setItem('zm-voz-ext',JSON.stringify(EXT))}catch(e){}
      out.className='res ok';out.textContent=`Sua extensão: de ${nomeO(lo)} a ${nomeO(hi)} (${hi-lo} semitons, ${(hi-lo)/12>=1.5?'muito boa':'boa para começar'}). Sugestão: ${VOZES[k][0]}. Isso é só uma indicação: confirme com o seu professor.`;
      voz=k;try{localStorage.setItem('zm-voz',voz)}catch(e){}ZM.treino('canto',1,1,100,'extensao '+nomeO(lo)+'-'+nomeO(hi));st=null;go.textContent='Refazer o teste';step.textContent='Pronto!'}})};

/* segunda voz */
const MELS={brilha:['Brilha, brilha, estrelinha',[[0,1],[0,1],[7,1],[7,1],[9,1],[9,1],[7,2],[5,1],[5,1],[4,1],[4,1],[2,1],[2,1],[0,2]]],ode:['Ode à Alegria',[[4,1],[4,1],[5,1],[7,1],[7,1],[5,1],[4,1],[2,1],[0,1],[0,1],[2,1],[4,1],[4,1.5],[2,.5],[2,2]]]};
const MAJ=[0,2,4,5,7,9,11];const terca=(x,up)=>{const oc=Math.floor(x/12),pc=((x%12)+12)%12,i=MAJ.indexOf(pc);if(i<0)return x+(up?4:-3);const j=i+(up?2:-2);return oc*12+Math.floor(j/7)*12+MAJ[((j%7)+7)%7]};
VIEWS.voz2=p=>{head(p,'Segunda voz (terças)','O app canta a melodia (faixas cinza) e você canta a segunda voz uma terça acima ou abaixo (faixas amarelas). É assim que se faz o "dueto" e o backing vocal.');
  const ms=ZM.el('select',{id:'mel'});for(const [k,[t]] of Object.entries(MELS))ms.append(ZM.el('option',{value:k,text:t}));const pos=ZM.el('select',{id:'pos'});[['up','Terça acima'],['down','Terça abaixo']].forEach(([v,t])=>pos.append(ZM.el('option',{value:v,text:t})));
  const bpm=ZM.el('input',{type:'number',id:'mbpm',min:40,max:140,value:72,style:'width:76px'}),go=ZM.el('button',{class:'btn pri',text:'▶ Começar'}),gd=ZM.el('input',{type:'checkbox',id:'g2'});gd.checked=true;
  p.append(ZM.el('div',{class:'ctl'},vozSel(),ZM.el('label',{class:'lbl'},ms),ZM.el('label',{class:'lbl'},pos),ZM.el('label',{class:'lbl'},bpm,' BPM'),ZM.el('label',{class:'lbl'},gd,' Tocar a segunda voz baixinho (guia)'),micBtn(),go));
  const info=ZM.el('div',{class:'big',text:'Primeiro ouça com o guia ligado; depois desligue e cante sozinho.'}),tw=ZM.el('div',{class:'tracew'});p.append(info,tw,ZM.el('div',{class:'lvlw'},ZM.el('div',{id:'lvl'})));const S=Trace(tw,{win:10});cleanup.push(S.stop);
  let tm=[],bus=null;const parar=()=>{tm.forEach(clearTimeout);tm=[];if(bus)bus.stop();bus=null;go.textContent='▶ Começar'};cleanup.push(parar);
  go.addEventListener('click',async()=>{if(bus){parar();S.targets=[];info.textContent='Parado. Toque em Começar para recomeçar.';return}try{await micOn()}catch(e){return}parar();bus=ZM.bus();const B=bus;go.textContent='■ Parar';const M=MELS[ms.value][1],sp=60/(+bpm.value||72),up=pos.value==='up',base=V()[3]-(up?0:-4);S.targets=[];S.pts=[];
    let t=ZM.now()+sp*4+.2;for(let k=0;k<4;k++)ZM.click(ZM.now()+.2+k*sp,k===0,B.d);let lo=99,hi=0;
    for(const [x,d] of M){const m=base+x,v2=base+terca(x,up);ZM.tone(m,t,d*sp*.92,'piano',.6,B.d);if(gd.checked)ZM.tone(v2,t,d*sp*.92,'piano',.22,B.d);S.targets.push({m,t0:t,t1:t+d*sp*.95,ghost:true},{m:v2,t0:t,t1:t+d*sp*.95});lo=Math.min(lo,m,v2);hi=Math.max(hi,m,v2);t+=d*sp}
    S.setRange(lo,hi);tm.push(setTimeout(()=>{const r=scoreTargets(S);info.textContent=`Segunda voz afinada em ${r.ok} de ${r.tot} notas.`;ZM.treino('canto',r.ok,r.tot,Math.round(r.ok/r.tot*100),'voz2-'+ms.value);if(bus===B){bus=null;go.textContent='▶ Começar'}},(t-ZM.now())*1000+300))})};

/* saúde vocal e respiração */
VIEWS.saude=p=>{head(p,'Cuidados com a voz e respiração','A voz é um instrumento que mora no corpo. Pequenos hábitos fazem muita diferença no ministério.');
  const c=ZM.el('div',{class:'cmp'});[['Água','Beba água ao longo do dia, não só na hora de cantar. Água em temperatura ambiente é melhor do que gelada antes de cantar.'],['Aqueça sempre','5 a 10 minutos de aquecimento antes do ensaio e do culto. Comece pelo meio da voz e vá subindo aos poucos.'],['Não grite','Gritar, sussurrar forte e pigarrear machucam as pregas vocais. Para chamar alguém, aproxime-se.'],['Descanse','Depois de cultos longos, fale pouco por um tempo. Dormir bem é o melhor remédio para a voz.'],['Postura','Pés firmes, joelhos soltos, coluna alongada, ombros relaxados e queixo reto. O microfone vai até a boca, não a boca até o microfone.'],['Sinal de alerta','Rouquidão por mais de 15 dias, dor ou perda de voz: procure um otorrinolaringologista ou fonoaudiólogo.']].forEach(([t,x])=>c.append(ZM.el('div',{},ZM.el('h3',{text:t}),ZM.el('p',{text:x}))));p.append(c);
  p.append(ZM.el('h2',{text:'Exercício de respiração 4 – 4 – 8',style:'font-size:22px'}),ZM.el('p',{class:'note',text:'Inspire pelo nariz em 4 tempos enchendo a barriga, segure 4, e solte o ar em "sss" em 8 tempos, sem deixar acabar antes. Faça 5 vezes.'}));
  const circ=ZM.el('div',{class:'breath'},ZM.el('div',{class:'bc',id:'bc'}),ZM.el('div',{class:'bt',id:'bt',text:'Pronto?'}));const go=ZM.el('button',{class:'btn pri',text:'▶ Começar (5 ciclos)'});p.append(circ,go);let tm=[];cleanup.push(()=>tm.forEach(clearTimeout));
  go.addEventListener('click',()=>{tm.forEach(clearTimeout);tm=[];let t=0;const bc=$('#bc'),bt=$('#bt');for(let c=0;c<5;c++){[['Inspire…',4,1.35],['Segure…',4,1.35],['Solte em "sss"…',8,.75]].forEach(([tx,s,sc])=>{tm.push(setTimeout(()=>{bt.textContent=tx+' ('+(c+1)+'/5)';bc.style.transition=`transform ${s}s ease-in-out`;bc.style.transform=`scale(${sc})`;for(let k=0;k<s;k++)tm.push(setTimeout(()=>ZM.click(ZM.now()+.01,k===0),k*1000))},t*1000));t+=s})}
    tm.push(setTimeout(()=>{bt.textContent='Muito bem!';ZM.treino('canto',1,1,100,'respiracao')},t*1000))})};

const CATS=[['intro','Primeiros passos'],['aquec','Aquecimento'],['afinar','Cante a nota'],['intervalos','Intervalos'],['escalas','Escalas'],['voz2','Segunda voz'],['extensao','Minha extensão'],['saude','Saúde e respiração']];
window.zmPlaying=()=>!!MIC;
route();
})();
