/* Zenith Music — gravar e enviar ao professor */
(function(){
const $=q=>document.querySelector(q);let rec=null,chunks=[],blob=null,t0=0,tick=null,stream=null,an=null,raf=null;
const fmtT=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const MIME=['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(m))||'';
async function init(){const p=$('#pl');p.append(ZM.el('h1',{text:'Enviar gravação ao professor'}),ZM.el('p',{class:'lead',text:'Grave você tocando ou cantando e envie para o seu professor ouvir e comentar. Ótimo para tarefas e para a parte prática das provas.'}));
  if(!window.MediaRecorder){p.append(ZM.el('p',{class:'res no',text:'Este navegador não consegue gravar áudio. Atualize o navegador ou use o Chrome/Safari mais recente.'}));return}
  let T=[];try{T=(await fetch('/api/tarefas').then(r=>r.json())).filter(t=>!t.feita)}catch(e){}
  const tit=ZM.el('input',{id:'gt',maxlength:120,placeholder:'Ex.: Escala de Dó a 80 BPM'}),ts=ZM.el('select',{id:'gtar'});ts.append(ZM.el('option',{value:'',text:'Não é de uma tarefa'}));T.forEach(t=>ts.append(ZM.el('option',{value:t.id,text:'Tarefa: '+t.titulo})));
  const box=ZM.el('div',{class:'recbox'});const btn=ZM.el('button',{class:'recb',id:'rb','aria-label':'Gravar'});btn.innerHTML='<span></span>';const tm=ZM.el('div',{class:'big',id:'rt',text:'0:00'}),cv=ZM.el('canvas',{class:'wave',height:80});
  box.append(btn,tm,cv,ZM.el('p',{class:'note',id:'rn',text:'Toque no botão vermelho para começar. Deixe o celular a uns 50 cm do instrumento.'}));
  const prev=ZM.el('div',{id:'prev',hidden:true});const au=ZM.el('audio',{controls:true,id:'pa'});const send=ZM.el('button',{class:'btn pri',text:'Enviar ao professor'}),again=ZM.el('button',{class:'btn',text:'Gravar de novo'});const msg=ZM.el('div',{class:'res',hidden:true});
  prev.append(au,ZM.el('div',{class:'row'},send,again));
  p.append(ZM.el('div',{class:'form'},ZM.el('label',{},'Título',tit),ZM.el('label',{},'É de uma tarefa?',ts)),box,prev,msg,ZM.el('h2',{text:'Minhas gravações',style:'font-size:22px'}),ZM.el('div',{id:'lista'}));
  btn.addEventListener('click',()=>rec&&rec.state==='recording'?stopRec():startRec());again.addEventListener('click',()=>{prev.hidden=true;blob=null;msg.hidden=true});
  send.addEventListener('click',async()=>{if(!blob)return;send.disabled=true;send.textContent='Enviando…';const dur=Math.round((performance.now()-t0)/1000);
    try{const r=await fetch('/api/gravacoes?titulo='+encodeURIComponent(tit.value||'Gravação')+'&tarefa='+encodeURIComponent(ts.value)+'&dur='+(au.duration&&isFinite(au.duration)?Math.round(au.duration):dur),{method:'POST',headers:{'Content-Type':blob.type.split(';')[0]},body:blob});const j=await r.json();if(!r.ok)throw new Error(j.erro);
      msg.className='res ok';msg.textContent='Enviado! Seu professor vai ouvir e comentar.';msg.hidden=false;prev.hidden=true;blob=null;tit.value='';lista()}catch(e){msg.className='res no';msg.textContent=e.message||'Não consegui enviar.';msg.hidden=false}send.disabled=false;send.textContent='Enviar ao professor'});
  lista()}
async function startRec(){try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}})}catch(e){alert('Não consegui usar o microfone. Permita o acesso nas configurações do navegador.');return}
  chunks=[];rec=new MediaRecorder(stream,MIME?{mimeType:MIME,audioBitsPerSecond:96000}:{});rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);rec.onstop=()=>{blob=new Blob(chunks,{type:rec.mimeType||MIME||'audio/webm'});$('#pa').src=URL.createObjectURL(blob);$('#prev').hidden=false;stream.getTracks().forEach(t=>t.stop());cancelAnimationFrame(raf)};
  rec.start(1000);t0=performance.now();$('#rb').classList.add('on');$('#rn').textContent='Gravando… toque de novo para parar (máximo de 20 minutos).';tick=setInterval(()=>{const s=(performance.now()-t0)/1000;$('#rt').textContent=fmtT(s);if(s>1200)stopRec()},250);
  const ac=ZM.ac(),src=ac.createMediaStreamSource(stream);an=ac.createAnalyser();an.fftSize=1024;src.connect(an);const buf=new Float32Array(1024),cv=document.querySelector('.wave'),cx=cv.getContext('2d');
  const draw=()=>{raf=requestAnimationFrame(draw);an.getFloatTimeDomainData(buf);const W=cv.width=cv.clientWidth,H=cv.height;cx.clearRect(0,0,W,H);cx.strokeStyle='#e23b2e';cx.lineWidth=2;cx.beginPath();for(let i=0;i<buf.length;i+=4){const x=i/buf.length*W,y=H/2+buf[i]*H*.9;i?cx.lineTo(x,y):cx.moveTo(x,y)}cx.stroke()};draw()}
function stopRec(){if(rec&&rec.state==='recording')rec.stop();clearInterval(tick);$('#rb').classList.remove('on');$('#rn').textContent='Ouça abaixo. Se gostou, envie ao professor.'}
async function lista(){const el=$('#lista');let L=[];try{L=await fetch('/api/gravacoes').then(r=>r.json())}catch(e){}el.innerHTML='';if(!L.length){el.append(ZM.el('p',{class:'note',text:'Nenhuma gravação enviada ainda.'}));return}
  for(const g of L){const c=ZM.el('div',{class:'card2'});c.append(ZM.el('b',{text:g.titulo}),ZM.el('small',{text:new Date(g.criado).toLocaleString('pt-BR')+(g.dur?' · '+fmtT(g.dur):'')+(g.comentarios.length?' · '+g.comentarios.length+' comentário(s)':g.visto?' · ouvida pelo professor':' · aguardando o professor')}));
    const a=ZM.el('audio',{controls:true,preload:'none',src:'/api/gravacoes/'+g.id+'/audio'});c.append(a);
    for(const k of g.comentarios)c.append(ZM.el('div',{class:'com'},ZM.el('b',{text:k.por+(k.nota?' · '+'★'.repeat(k.nota)+'☆'.repeat(5-k.nota):'')}),ZM.el('span',{text:k.texto})));
    c.append(ZM.el('button',{class:'btn',text:'Apagar',onclick:async()=>{if(!confirm('Apagar esta gravação?'))return;await fetch('/api/gravacoes/'+g.id,{method:'DELETE'});lista()}}));el.append(c)}}
window.zmPlaying=()=>rec&&rec.state==='recording';
init();
})();
