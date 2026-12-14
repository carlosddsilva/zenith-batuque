/* Zenith Music — musicalização infantil: jogos curtos, botões grandes, estrelas. */
(function(){
const $=q=>document.querySelector(q);
const CORES=[['Dó','#e53935',60],['Ré','#fb8c00',62],['Mi','#fdd835',64],['Fá','#43a047',65],['Sol','#1e88e5',67],['Lá','#5e35b1',69],['Si','#d81b60',71],['Dó','#e53935',72]];
const JOGOS=[['palmas','👏','Ritmo com palmas','Escute e bata palmas igual'],['cores','🌈','Notas com cores','Toque as cores e siga a música'],['agudo','🐘','Grave ou agudo?','Elefante ou passarinho?'],['forte','🦁','Forte ou fraco?','Leão ou gatinho?'],['rapido','🐇','Rápido ou devagar?','Coelho ou tartaruga?'],['inst','🎹','Qual instrumento?','Adivinhe quem está tocando']];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let alive=0;
function home(){const p=$('#pl');p.innerHTML='';p.append(ZM.el('h1',{text:'Musicalização infantil 🎈'}),ZM.el('p',{class:'lead',text:'Jogos curtinhos para crianças aprenderem a ouvir: ritmo, notas, grave e agudo, forte e fraco, rápido e devagar. Use com o som ligado!'}));
  const g=ZM.el('div',{class:'jg'});for(const [k,ic,t,d] of JOGOS){const a=ZM.el('a',{class:'jb',href:'#'+k});a.append(ZM.el('span',{class:'ic',text:ic}),ZM.el('b',{text:t}),ZM.el('small',{text:d}));g.append(a)}p.append(g,ZM.el('p',{class:'note',text:'Para pais e professores: cada jogo tem 8 rodadas e mostra estrelas no final. As crianças ganham confiança repetindo os jogos várias vezes.'}))}
function shell(t){const p=$('#pl');p.innerHTML='';p.append(ZM.el('div',{class:'row'},ZM.el('a',{class:'btn',href:'#',text:'← Jogos'})),ZM.el('h1',{text:t}));const st=ZM.el('div',{class:'stars',id:'stars'}),box=ZM.el('div',{class:'stage',id:'stage'});p.append(st,box);return box}
function stars(ok,n){$('#stars').textContent='⭐'.repeat(ok)+'☆'.repeat(Math.max(0,n-ok))}
function fim(box,ok,n,jogo){ZM.treino('infantil',ok,n,Math.round(ok/n*100),jogo);box.innerHTML='';const s=ok>=n-1?3:ok>=n/2?2:1;box.append(ZM.el('div',{class:'big',text:'⭐'.repeat(s)}),ZM.el('div',{class:'msg',text:s===3?'Parabéns! Você é demais!':s===2?'Muito bem!':'Vamos tentar de novo?'}),ZM.el('button',{class:'kb pri',text:'Jogar de novo',onclick:()=>route()}));
  if(s===3){const t=ZM.now()+.05;[60,64,67,72].forEach((m,i)=>ZM.tone(m,t+i*.12,.4,'piano',.7))}}
/* escolha entre duas figuras */
async function duas(titulo,A,B,toca,n=8){const id=++alive,box=shell(titulo);let ok=0;
  for(let i=0;i<n;i++){if(id!==alive)return;stars(ok,n);const ans=Math.random()<.5?0:1;box.innerHTML='';const msg=ZM.el('div',{class:'msg',text:'Escute…'});const row=ZM.el('div',{class:'two'});
    const mk=([ic,t],k)=>{const b=ZM.el('button',{class:'pick'});b.append(ZM.el('span',{text:ic}),ZM.el('b',{text:t}));b.disabled=true;b.dataset.k=k;row.append(b);return b};const bs=[mk(A,0),mk(B,1)];
    const again=ZM.el('button',{class:'kb',text:'🔁 Ouvir de novo',onclick:()=>toca(ans)});box.append(msg,row,again);await toca(ans);if(id!==alive)return;msg.textContent='Qual é?';bs.forEach(b=>b.disabled=false);
    const r=await new Promise(res=>bs.forEach(b=>b.addEventListener('click',()=>res(+b.dataset.k),{once:true})));bs.forEach(b=>b.disabled=true);
    if(r===ans){ok++;bs[r].classList.add('ok');msg.textContent='Isso! 🎉';const t=ZM.now()+.02;ZM.tone(72,t,.15,'piano',.5);ZM.tone(76,t+.12,.2,'piano',.5)}else{bs[r].classList.add('no');bs[ans].classList.add('ok');msg.textContent='Quase! Era '+[A,B][ans][1]}
    stars(ok,n);await sleep(1300)}fim(box,ok,n,titulo)}
const G={
 agudo:()=>duas('Grave ou agudo?',['🐘','Grave'],['🐦','Agudo'],async a=>{const m=a?ZM.rnd(76,86):ZM.rnd(38,48);ZM.tone(m,ZM.now()+.05,1,'piano',.8);await sleep(1100)}),
 forte:()=>duas('Forte ou fraco?',['🦁','Forte'],['🐱','Fraco'],async a=>{const t=ZM.now()+.05,m=ZM.pick([60,64,67]);for(let k=0;k<3;k++)ZM.tone(m,t+k*.35,.3,'piano',a?.12:1);await sleep(1300)}),
 rapido:()=>duas('Rápido ou devagar?',['🐇','Rápido'],['🐢','Devagar'],async a=>{const t=ZM.now()+.05,sp=a?.16:.6,n=a?10:4;for(let k=0;k<n;k++)ZM.tone(60+[0,2,4,5,7,9,7,5,4,2][k%10],t+k*sp,sp*.9,'piano',.7);await sleep(n*sp*1000+300)}),
 inst:async()=>{const id=++alive,box=shell('Qual instrumento?'),I=[['🎹','Piano',t=>ZM.chordPlay([60,64,67,72],t,1.2,'piano',.12)],['🎸','Violão',t=>[52,55,59,64,67].forEach((m,i)=>ZM.tone(m,t+i*.03,1.4,'violao',.6))],['🥁','Bateria',t=>{['bumbo','chimbal','caixa','chimbal','bumbo','chimbal','caixa','prato'].forEach((p2,i)=>ZM.drum(p2,t+i*.22))}],['⛪','Órgão',t=>ZM.chordPlay([60,64,67],t,1.4,'orgao',0)],['🪈','Flauta',t=>[72,74,76,79].forEach((m,i)=>ZM.tone(m,t+i*.3,.28,'seno',.6))]];let ok=0;const n=8;
   for(let i=0;i<n;i++){if(id!==alive)return;stars(ok,n);const a=ZM.rnd(0,I.length-1);box.innerHTML='';const msg=ZM.el('div',{class:'msg',text:'Escute…'}),g=ZM.el('div',{class:'five'});const bs=I.map(([ic,t],k)=>{const b=ZM.el('button',{class:'pick'});b.append(ZM.el('span',{text:ic}),ZM.el('b',{text:t}));b.dataset.k=k;g.append(b);return b});
     box.append(msg,g,ZM.el('button',{class:'kb',text:'🔁 Ouvir de novo',onclick:()=>I[a][2](ZM.now()+.05)}));I[a][2](ZM.now()+.05);await sleep(1500);if(id!==alive)return;msg.textContent='Quem tocou?';
     const r=await new Promise(res=>bs.forEach(b=>b.addEventListener('click',()=>res(+b.dataset.k),{once:true})));if(r===a){ok++;bs[r].classList.add('ok');msg.textContent='Isso! 🎉'}else{bs[r].classList.add('no');bs[a].classList.add('ok');msg.textContent='Era o '+I[a][1]}stars(ok,n);await sleep(1400)}fim(box,ok,n,'inst')},
 cores:()=>{++alive;const box=shell('Notas com cores');const MEL=[['Brilha, brilha, estrelinha',[0,0,4,4,5,5,4,3,3,2,2,1,1,0]],['Escala subindo e descendo',[0,1,2,3,4,5,6,7,6,5,4,3,2,1,0]],['Parabéns (começo)',[4,4,5,4,7,6]]];
   const xil=ZM.el('div',{class:'xil'});const bars=CORES.map(([n,c,m],i)=>{const b=ZM.el('button',{class:'bar',style:`background:${c};height:${190-i*12}px`});b.append(ZM.el('b',{text:n}));b.addEventListener('pointerdown',e=>{ZM.tone(m,ZM.eventTime?ZM.eventTime(e):ZM.now(),.9,'piano',.85);b.classList.add('hit');setTimeout(()=>b.classList.remove('hit'),180);if(seq&&i===seq[pos]){pos++;next()}});xil.append(b);return b});
   let seq=null,pos=0;const msg=ZM.el('div',{class:'msg',text:'Toque nas cores para fazer música! Ou escolha uma música para seguir:'}),ms=ZM.el('div',{class:'row'});
   const next=()=>{bars.forEach(b=>b.classList.remove('glow'));if(!seq)return;if(pos>=seq.length){msg.textContent='Você tocou a música inteira! ⭐⭐⭐';ZM.treino('infantil',1,1,100,'cores');seq=null;return}bars[seq[pos]].classList.add('glow')};
   MEL.forEach(([t,s])=>ms.append(ZM.el('button',{class:'kb',text:'🎵 '+t,onclick:()=>{seq=s;pos=0;msg.textContent='Toque a cor que está brilhando!';next()}})));box.append(msg,xil,ms)},
 palmas:async()=>{const id=++alive,box=shell('Ritmo com palmas');const PAT=[[0,1,2,3],[0,2],[0,1,2],[0,.5,1,2],[0,1,1.5,2],[0,.5,1,1.5,2],[0,1.5,2,3],[0,.5,1,2,3]];let ok=0;const n=6,sp=.6;
   for(let i=0;i<n;i++){if(id!==alive)return;stars(ok,n);const pat=PAT[Math.min(PAT.length-1,i+ZM.rnd(0,2))];box.innerHTML='';const msg=ZM.el('div',{class:'msg',text:'👂 Escute o ritmo…'}),vis=ZM.el('div',{class:'dots'});
     for(let k=0;k<4;k++)vis.append(ZM.el('span',{class:'dot'}));const big=ZM.el('button',{class:'clap',text:'👏'});big.disabled=true;box.append(msg,vis,big);
     let t=ZM.now()+.3;for(let k=0;k<4;k++)ZM.click(t+k*sp,k===0);t+=4*sp;for(const b of pat)ZM.drum('caixa',t+b*sp);await sleep((t-ZM.now()+4*sp)*1000);if(id!==alive)return;
     msg.textContent='Agora você! (1, 2, 3, 4… e bata)';const t1=ZM.now()+.1;for(let k=0;k<4;k++)ZM.click(t1+k*sp,k===0);const st=t1+4*sp,taps=[];big.disabled=false;
     const tap=e=>{e.preventDefault();const tt=ZM.now();if(tt>st-.25&&tt<st+4*sp){taps.push((tt-st)/sp);ZM.drum('caixa',tt);big.classList.add('hit');setTimeout(()=>big.classList.remove('hit'),120)}};big.addEventListener('pointerdown',tap);
     await sleep((st-ZM.now()+4*sp+.2)*1000);big.removeEventListener('pointerdown',tap);big.disabled=true;if(id!==alive)return;
     const hit=pat.filter(b=>taps.some(x=>Math.abs(x-b)<.28)).length,extra=Math.max(0,taps.length-pat.length),good=hit===pat.length&&extra===0;if(good)ok++;
     msg.textContent=good?'Perfeito! 🎉':hit>=pat.length-1?'Quase! Faltou pouquinho.':'Vamos ouvir de novo na próxima!';stars(ok,n);await sleep(1500)}fim(box,ok,n,'palmas')}};
function route(){alive++;const h=location.hash.slice(1);if(G[h])G[h]();else home();scrollTo(0,0)}
addEventListener('hashchange',route);route();
})();
