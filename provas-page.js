/* Zenith Music — página das provas por nível */
(function(){
const $=q=>document.querySelector(q),P=window.ZMProvas;
const INST=[['violao','Violão','violao'],['guitarra','Guitarra','guitarra'],['contrabaixo','Contrabaixo','contrabaixo'],['bateria','Bateria','bateria'],['teclado','Teclado','teclado'],['canto','Canto','canto'],['teoria','Teoria musical',null],['cavaquinho','Cavaquinho','cavaquinho'],['ukulele','Ukulele','ukulele'],['flauta','Flauta doce','flauta']];
let ST=[],ME={};
const fmt=d=>d?new Date(d).toLocaleDateString('pt-BR'):'';
async function load(){try{const [a,b]=await Promise.all([fetch('/api/provas').then(r=>r.json()),fetch('/api/me').then(r=>r.json())]);ST=a;ME=b}catch(e){}home()}
function home(){const p=$('#pl');p.innerHTML='';
  p.append(ZM.el('h1',{text:'Provas por nível'}),ZM.el('p',{class:'lead',text:'Cada instrumento tem provas de nível Iniciante, Intermediário e Avançado. A parte teórica é aqui no app (10 questões, aprova com 70%). A parte prática você apresenta ao professor, que marca no painel. Com as duas aprovadas, o certificado fica liberado.'}));
  const mods=new Set(ME.modulos||[]);const g=ZM.el('div',{class:'grid'});
  for(const [k,nm,mod] of INST){if(mod&&ME.papel==='aluno'&&!mods.has(mod))continue;const nv=P.niveis(k);if(!nv.length)continue;const card=ZM.el('div',{class:'card2'});card.append(ZM.el('h3',{text:nm}));
    for(const n of nv){const s=ST.find(x=>x.inst===k&&x.nivel===n)||{};const row=ZM.el('div',{class:'lv'});const st=s.aprovada?'✅ Aprovado':s.teoria?(s.pratica==='dispensada'?'✅':'⏳ Teoria '+s.nota+'% · falta a prática'):'—';
      row.append(ZM.el('b',{text:P.NIV[n]}),ZM.el('span',{class:'st',text:st}));
      if(s.aprovada)row.append(ZM.el('a',{class:'btn ok',href:'certificado.html?t=prova-'+k+'-'+n,text:'Certificado'}));else row.append(ZM.el('button',{class:'btn'+(s.teoria?'':' pri'),text:s.teoria?'Refazer teoria':'Fazer a prova',onclick:()=>prova(k,nm,n)}));
      card.append(row)}g.append(card)}
  p.append(g)}
function prova(k,nm,n){const p=$('#pl'),Q=P.montar(k,n);let i=0,ok=0;const ans=[];
  const show=()=>{p.innerHTML='';p.append(ZM.el('div',{class:'row'},ZM.el('button',{class:'btn',text:'← Sair da prova',onclick:home})),ZM.el('h1',{text:nm+' — '+P.NIV[n]}));
    if(i>=Q.length)return fim();const q=Q[i];const bar=ZM.el('div',{class:'pbar'},ZM.el('div',{style:'width:'+(i/Q.length*100)+'%'}));
    p.append(bar,ZM.el('p',{class:'note',text:'Questão '+(i+1)+' de '+Q.length}),ZM.el('h2',{class:'qq',text:q.p}));const o=ZM.el('div',{class:'opts'});
    q.o.forEach((t,j)=>{const b=ZM.el('button',{class:'opt',text:t});b.addEventListener('click',()=>{if(o.dataset.done)return;o.dataset.done=1;const certo=j===q.c;if(certo)ok++;ans.push({p:q.p,certa:q.o[q.c],sua:t,certo});b.classList.add(certo?'ok':'no');o.children[q.c].classList.add('ok');setTimeout(()=>{i++;show()},certo?700:1500)});o.append(b)});p.append(o)};
  const fim=async()=>{const nota=Math.round(ok/Q.length*100);let r={};try{r=await fetch('/api/provas/'+k+'/'+n+'/teoria',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({acertos:ok,total:Q.length})}).then(x=>x.json())}catch(e){}
    try{ST=await fetch('/api/provas').then(x=>x.json())}catch(e){}
    p.append(ZM.el('div',{class:'res '+(nota>=70?'ok':'no'),text:`Você acertou ${ok} de ${Q.length} (${nota}%). `+(nota>=70?(r.aprovada?'Aprovado! O certificado está liberado.':'Parte teórica aprovada!'):'Faltou pouco: revise e tente de novo.')}));
    if(nota>=70&&!r.aprovada&&k!=='teoria'){const ul=ZM.el('ul',{class:'dicas'});(P.PRATICA[k]||{})[n].forEach(t=>ul.append(ZM.el('li',{text:t})));p.append(ZM.el('h3',{text:'Agora a parte prática: apresente ao seu professor'}),ul,ZM.el('p',{class:'note',text:'Dica: grave você tocando e envie pela página "Enviar gravação" para o professor avaliar.'}),ZM.el('a',{class:'btn',href:'gravar.html',text:'🎙️ Enviar gravação'}))}
    if(r.aprovada)p.append(ZM.el('a',{class:'btn ok',href:'certificado.html?t=prova-'+k+'-'+n,text:'Ver certificado'}));
    const rv=ZM.el('details',{},ZM.el('summary',{text:'Ver as respostas'}));const ol=ZM.el('ol',{class:'rev'});ans.forEach(a=>ol.append(ZM.el('li',{class:a.certo?'ok':'no'},ZM.el('b',{text:a.p}),ZM.el('span',{text:(a.certo?'✓ ':'✗ Sua resposta: '+a.sua+' · Certa: ')+a.certa}))));rv.append(ol);p.append(rv,ZM.el('button',{class:'btn pri',text:'Voltar às provas',onclick:home}))};
  show()}
load();
})();
