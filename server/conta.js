/* Zenith Music — conta do aluno no cabeçalho: nome, tarefas, tempo de estudo e sair */
(async()=>{
  /* ---- marca da igreja (nome, cor e logo definidos pelo professor) ---- */
  const applyMarca=m=>{if(!m)return;const r=document.documentElement;if(m.cor&&m.cor!=='#e23b2e'){r.style.setProperty('--red',m.cor);const tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content=m.cor}
    if(m.app&&m.app!=='Zenith Music'){document.title=document.title.replace(/Zenith Music/g,m.app);for(const a of document.querySelectorAll('.bar a,.bar small,.bar b'))if(a.children.length===0&&a.textContent.includes('Zenith Music'))a.textContent=a.textContent.replace('Zenith Music',m.app)}
    const bar=document.querySelector('.bar');
    if(m.app&&m.app!=='Zenith Music'&&bar){const br=bar.querySelector('.brand');if(br)for(const n of br.childNodes)if(n.nodeType===3&&n.textContent.includes('Zenith Music'))n.textContent=n.textContent.replace('Zenith Music',m.app)}
    if(m.logo&&bar&&!bar.querySelector('.zm-logo')){const im=document.createElement('img');im.className='zm-logo';im.src=m.logo+'?v='+m.v;im.alt='';im.style.cssText='height:40px;width:auto;max-width:90px;object-fit:contain;border-radius:8px;background:#fff;padding:3px';const br=bar.querySelector('.brand');if(br)br.before(im)}
    const sm=bar&&bar.querySelector('.brand small');if(m.igreja&&sm&&!sm.dataset.zi){sm.dataset.zi=1;sm.textContent=m.igreja+' · '+sm.textContent}};
  try{applyMarca(JSON.parse(localStorage.getItem('zm-marca')||'null'))}catch(e){}
  fetch('/api/marca').then(r=>r.ok?r.json():null).then(m=>{if(!m)return;try{localStorage.setItem('zm-marca',JSON.stringify(m))}catch(e){}applyMarca(m)}).catch(()=>{});
  let me;
  try{const r=await fetch('/api/me',{credentials:'same-origin'});if(!r.ok)return;me=await r.json()}catch(e){return}
  /* módulos fora das turmas do aluno: some os atalhos */
  try{const B=(me.bloqueios&&me.bloqueios.paginas||[]).map(x=>x.replace(/^\//,''));window.ZM_ME=me;
    if(B.length){const hide=()=>document.querySelectorAll('a[href]').forEach(a=>{const h=(a.getAttribute('href')||'').replace(/^\.?\//,'').split(/[?#]/)[0];if(B.includes(h))a.hidden=true,a.style.display='none'});hide();new MutationObserver(hide).observe(document.body,{childList:true,subtree:true})}}catch(e){}
  const bar=document.querySelector('.bar');if(!bar)return;
  const J={'Content-Type':'application/json'};
  const css=document.createElement('style');
  css.textContent=`.zm-w{display:flex;gap:8px;align-items:center;margin-inline-start:auto;flex-wrap:wrap}
.zm-b{color:#fff;text-decoration:none;font:700 14px Archivo,system-ui,sans-serif;border:2px solid rgba(255,255,255,.55);background:none;border-radius:12px;padding:8px 12px;min-height:44px;display:flex;align-items:center;gap:6px;cursor:pointer}
@media(max-width:600px){.zm-w{gap:6px;flex:1 1 100%}.zm-b{min-height:38px;padding:6px 10px;font-size:13px}}
.zm-n{font:600 14px Archivo,system-ui,sans-serif;color:#fff;opacity:.95;display:flex;gap:6px;align-items:center}
.zm-badge{background:#ffcf33;color:#151515;border-radius:999px;min-width:20px;height:20px;padding:0 6px;font-size:12px;display:inline-grid;place-items:center}
.zm-fire{background:rgba(255,255,255,.18);border-radius:999px;padding:2px 9px;font-size:12px;font-weight:800}
dialog.zm-d{border:0;border-radius:20px;padding:0;width:min(560px,calc(100vw - 24px));max-height:85vh;color:#151515;background:#fff;box-shadow:0 20px 60px rgba(0,0,0,.3);font:16px/1.5 Archivo,system-ui,sans-serif}
dialog.zm-d::backdrop{background:rgba(0,0,0,.45)}
.zm-in{padding:22px;display:grid;gap:12px}
.zm-in h2{margin:0;font-size:24px;font-weight:900}
.zm-t{border:1px solid #e3e1da;border-radius:14px;padding:12px 14px;display:grid;gap:6px}
.zm-t.done{opacity:.6}
.zm-t b{font-size:16px}.zm-t p{margin:0;color:#55544f;font-size:14px;white-space:pre-wrap}
.zm-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:13px;color:#66655f}
.zm-row a,.zm-row button{border:1px solid #e3e1da;background:#f5f4f0;border-radius:10px;min-height:38px;padding:0 12px;font-weight:700;color:#151515;text-decoration:none;display:inline-flex;align-items:center;cursor:pointer;font-size:14px}
.zm-row .ok{background:#1f9d6b;border-color:#1f9d6b;color:#fff}
.zm-close{justify-self:end;border:0;background:#151515;color:#fff;border-radius:12px;min-height:44px;padding:0 18px;font-weight:800;cursor:pointer}
.zm-empty{color:#66655f;text-align:center;padding:16px}`;
  document.head.append(css);

  const w=document.createElement('div');w.className='zm-w';
  const nm=document.createElement('button');nm.className='zm-b zm-n';nm.title='Meu progresso';nm.textContent=me.nome.split(' ')[0];
  const fire=document.createElement('span');fire.className='zm-fire';fire.hidden=true;fire.title='Dias seguidos estudando';nm.append(fire);
  const tb=document.createElement('button');tb.className='zm-b';tb.textContent='Tarefas';const badge=document.createElement('span');badge.className='zm-badge';badge.hidden=true;tb.append(badge);
  w.append(nm,tb);
  if(me.papel==='admin'||me.papel==='professor'){const a=document.createElement('a');a.className='zm-b';a.href='/admin';a.textContent=me.papel==='admin'?'Coordenação':'Professor';w.append(a)}
  const s=document.createElement('button');s.className='zm-b';s.textContent='Sair';
  s.addEventListener('click',async()=>{await send();try{await fetch('/api/logout',{method:'POST',headers:J,body:'{}'})}catch(e){}location.href='/login'});
  w.append(s);bar.append(w);

  /* ---- tarefas ---- */
  const dlg=document.createElement('dialog');dlg.className='zm-d';dlg.innerHTML='<div class="zm-in"><h2>Minhas tarefas</h2><div id="zmList"></div><button class="zm-close">Fechar</button></div>';
  document.body.append(dlg);dlg.querySelector('.zm-close').addEventListener('click',()=>dlg.close());
  const fmt=d=>d?d.split('-').reverse().join('/'):'';
  async function loadTasks(){
    let l=[];try{const r=await fetch('/api/tarefas');if(r.ok)l=await r.json()}catch(e){}
    const pend=l.filter(t=>!t.feita).length;badge.textContent=pend;badge.hidden=!pend;
    const box=dlg.querySelector('#zmList');box.innerHTML='';
    if(!l.length){box.innerHTML='<p class="zm-empty">Nenhuma tarefa por enquanto.</p>';return}
    for(const t of l){
      const d=document.createElement('div');d.className='zm-t'+(t.feita?' done':'');
      const b=document.createElement('b');b.textContent=t.titulo;d.append(b);
      if(t.desc){const p=document.createElement('p');p.textContent=t.desc;d.append(p)}
      const row=document.createElement('div');row.className='zm-row';
      if(t.prazo){const sp=document.createElement('span');sp.textContent='Até '+fmt(t.prazo);row.append(sp)}
      if(t.link){const a=document.createElement('a');a.href=t.link;a.textContent='Abrir';row.append(a)}
      const ok=document.createElement('button');ok.textContent=t.feita?'✓ Feita':'Marcar como feita';if(t.feita)ok.className='ok';
      ok.addEventListener('click',async()=>{await fetch('/api/tarefas/'+t.id+'/feita',{method:'POST',headers:J,body:JSON.stringify({feita:!t.feita})});loadTasks()});
      row.append(ok);d.append(row);box.append(d);
    }
  }
  tb.addEventListener('click',()=>{loadTasks();dlg.showModal()});
  loadTasks();

  /* ---- tempo de estudo: conta enquanto a página está aberta e o aluno está tocando ou mexendo ---- */
  const path=location.pathname,area=/harpa/.test(path)?'harpa':/campo/.test(path)?'campo':/penta/.test(path)?'penta':/trilha|certificado/.test(path)?'trilha':/afinador/.test(path)?'afinador':/ouvido/.test(path)?'ouvido':/biblioteca/.test(path)?'biblioteca':/violao-ritmos|violao-escola/.test(path)?'violao':/guitarra/.test(path)?'guitarra':/bateria-escola/.test(path)?'bateria':/contrabaixo/.test(path)?'contrabaixo':/teclado-escola/.test(path)?'teclado':/canto/.test(path)?'canto':/repertorio/.test(path)?'repertorio':/banda/.test(path)?'banda':/teoria/.test(path)?'teoria':/infantil/.test(path)?'infantil':/ministerio/.test(path)?'ministerio':/cavaquinho/.test(path)?'cavaquinho':/ukulele/.test(path)?'ukulele':/flauta/.test(path)?'flauta':/provas/.test(path)?'provas':/gravar/.test(path)?'gravar':'ritmos';
  let acc=0,last=Date.now(),act=Date.now();
  for(const ev of ['pointerdown','keydown','touchstart','wheel'])addEventListener(ev,()=>act=Date.now(),{passive:true});
  setInterval(()=>{
    const now=Date.now(),dt=(now-last)/1000;last=now;
    const playing=typeof window.zmPlaying==='function'&&window.zmPlaying();
    if(document.visibilityState==='visible'&&(playing||now-act<120000))acc+=Math.min(dt,10);
    if(acc>=60)send();
  },5000);
  async function send(){
    if(acc<5)return;const seg=Math.round(Math.min(acc,120));acc=0;
    try{const r=await fetch('/api/pratica',{method:'POST',headers:J,body:JSON.stringify({area,seg}),keepalive:true});if(r.ok){const j=await r.json();showFire(j.seguidos)}}catch(e){}
  }
  function showFire(n){fire.hidden=!n;fire.textContent=n+(n===1?' dia':' dias')}

  /* ---- meu progresso: meta da semana, trilhas, certificados e treinos ---- */
  const pd=document.createElement('dialog');pd.className='zm-d';pd.innerHTML='<div class="zm-in"><h2>Meu progresso</h2><div id="zmP"></div><button class="zm-close">Fechar</button></div>';
  document.body.append(pd);pd.querySelector('.zm-close').addEventListener('click',()=>pd.close());
  const css2=document.createElement('style');css2.textContent=`.zm-ac{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px}.zm-ac a,.zm-ac button{flex:1 1 150px;text-align:center;background:#151515;color:#fff;border:0;border-radius:12px;padding:10px;font:700 14px Archivo,sans-serif;text-decoration:none;cursor:pointer}.zm-ac button:disabled{opacity:.6}
.zm-md{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:6px}.zm-md div{display:grid;justify-items:center;text-align:center;gap:2px;background:#f5f4f0;border-radius:12px;padding:8px 4px;opacity:.38;filter:grayscale(1)}.zm-md div.on{opacity:1;filter:none;background:#fff4d6}.zm-md span{font-size:24px}.zm-md b{font-size:12px}.zm-md small{font-size:10px;color:#66655f}
.zm-av{background:#fff4d6;border-radius:10px;padding:8px 10px;font-size:14px;display:grid;gap:2px;margin:4px 0}.zm-av b{font-size:12px;color:#66655f}.zm-eu{font-weight:800;background:#fff4d6}
.zm-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#ffcf33;margin-left:5px;vertical-align:middle}
.zm-toast{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:60;width:min(520px,calc(100% - 24px));background:#151515;color:#fff;border-radius:16px;padding:12px 44px 12px 14px;display:grid;gap:2px;box-shadow:0 8px 30px rgba(0,0,0,.35);font:500 15px Archivo,sans-serif}.zm-toast b{color:#ffcf33;font-size:13px}.zm-toast button{position:absolute;right:8px;top:8px;width:30px;height:30px;border-radius:50%;border:0;background:#333;color:#fff;cursor:pointer}
.zm-k{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.zm-k div{background:#f5f4f0;border-radius:12px;padding:8px 10px}.zm-k small{display:block;color:#66655f;font-size:12px;font-weight:700}.zm-k b{font-size:22px;font-weight:900}
.zm-pb{height:12px;background:#ecebe5;border-radius:6px;overflow:hidden}.zm-pb i{display:block;height:100%;background:#1f9d6b}
.zm-h{font-size:15px;font-weight:800;margin:4px 0 0}.zm-li{display:flex;justify-content:space-between;gap:8px;align-items:center;font-size:14px;border-bottom:1px solid #eee;padding:6px 0}.zm-li a{color:#151515;font-weight:800}`;document.head.append(css2);
  const fm=s=>{const m=Math.round(s/60);return m<60?m+' min':Math.floor(m/60)+'h'+String(m%60).padStart(2,'0')};
  const TN={afinador:'Afinador',notas:'Encontre a nota',ritmo:'Precisão rítmica',intervalos:'Intervalos',acordes:'Tipos de acorde',graus:'Graus da escala',melodia:'Repita a melodia',leitura:'Leitura de notas',leiturarit:'Leitura rítmica',guitarra:'Exercícios de guitarra',braco:'Notas no braço (guitarra)',violao:'Exercícios de violão',bracov:'Notas no braço (violão)',bateria:'Exercícios de bateria',leiturabat:'Leitura de bateria',contrabaixo:'Exercícios de contrabaixo',teclado:'Exercícios de teclado',leiturat:'Leitura no teclado',canto:'Exercícios de canto',cantoint:'Intervalos cantados',banda:'Tocar com a banda virtual',teoria:'Teoria musical',infantil:'Musicalização infantil',ministerio:'Ministério de louvor',cavaquinho:'Exercícios de cavaquinho',bracocv:'Notas no braço (cavaquinho)',ukulele:'Exercícios de ukulele',bracouk:'Notas no braço (ukulele)',flauta:'Flauta doce',bracob:'Notas no braço (contrabaixo)'};
  nm.addEventListener('click',async()=>{
    const box=pd.querySelector('#zmP');box.innerHTML='<p class="zm-empty">Carregando…</p>';pd.showModal();
    let a;try{const r=await fetch('/api/atividades');a=await r.json()}catch(e){box.innerHTML='<p class="zm-empty">Sem conexão agora.</p>';return}
    const pct=Math.min(100,Math.round(a.semana/a.meta*100));
    let h=`<div class="zm-k"><div><small>Hoje</small><b>${fm(a.hoje)}</b></div><div><small>7 dias</small><b>${fm(a.semana)}</b></div><div><small>Dias seguidos</small><b>${a.seguidos}</b></div></div>
    <div class="zm-h">Meta da semana: ${fm(a.meta)} ${pct>=100?'✓':''}</div><div class="zm-pb"><i style="width:${pct}%"></i></div><div style="font-size:13px;color:#66655f">${pct>=100?'Meta cumprida! Continue assim.':'Faltam '+fm(Math.max(0,a.meta-a.semana))+' nos últimos 7 dias.'}</div>
    <div class="zm-h">Trilhas</div>`;
    if((me.turmas||[]).length&&me.papel==='aluno'){const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));h=h.replace('<div class="zm-h">Trilhas</div>','<div class="zm-h">Minhas turmas</div>'+me.turmas.map(t=>'<div class="zm-li"><b>'+esc(t.nome)+'</b><span>'+esc([t.professor,t.horario].filter(Boolean).join(' · '))+'</span></div>').join('')+'<div class="zm-h">Trilhas</div>')}
    const BT=(me.bloqueios&&me.bloqueios.trilhas)||[];
    for(const t of a.trilhas.filter(t=>!BT.includes(t.id)))h+=`<div class="zm-li"><a href="/trilha.html#${t.id}">${t.nome}</a><span>${t.feitas}/${t.total}${t.concluida?' · <a href="/certificado.html?t='+t.id+'">Certificado</a>':''}</span></div>`;
    const tr=Object.entries(a.treinos||{});h+='<div class="zm-h">Treinos</div>';
    if(!tr.length)h+='<div style="font-size:14px;color:#66655f">Faça um treino no Afinador ou na Percepção para ver seus resultados aqui.</div>';
    for(const [k,v] of tr)h+=`<div class="zm-li"><span>${TN[k]||k}</span><span>melhor ${v.melhor} · último ${v.ultimo} · ${v.vezes}x</span></div>`;
    box.innerHTML=h;
    /* atalhos, agenda, medalhas e placar */
    const E=x=>String(x==null?'':x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),dt=d=>d.split('-').reverse().join('/');
    const top=document.createElement('div');top.className='zm-ac';top.innerHTML='<a href="/provas.html">🏅 Provas e certificados</a><a href="/gravar.html">🎙️ Enviar gravação</a><button type="button" id="zmPush">🔔 Avisos no celular</button>';box.prepend(top);pushBtn(top.querySelector('#zmPush'));
    try{const [c,g]=await Promise.all([fetch('/api/conquistas').then(r=>r.json()),fetch('/api/agenda').then(r=>r.json())]);let x='';
      if(g.proximas.length||g.avisos.length||g.frequencia.length){x+='<div class="zm-h">Agenda da turma</div>';for(const a2 of g.proximas.slice(0,4))x+=`<div class="zm-li"><span>${dt(a2.data)}${a2.hora?' '+E(a2.hora):''} · ${E(a2.turma)}</span><span>${E(a2.tema||'Aula')}</span></div>`;
        for(const f of g.frequencia)if(f.total)x+=`<div class="zm-li"><span>Frequência — ${E(f.turma)}</span><span>${Math.round(f.presentes/f.total*100)}% (${f.presentes} de ${f.total})</span></div>`;
        for(const v of g.avisos.slice(0,5))x+=`<div class="zm-av"><b>${E(v.turma)} · ${new Date(v.criado).toLocaleDateString('pt-BR')}</b>${E(v.texto)}</div>`}
      x+=`<div class="zm-h">Conquistas · recorde de ${c.recorde} dia(s) seguido(s)</div><div class="zm-md">`+c.lista.map(m=>`<div class="${m.ganha?'on':''}" title="${E(m.desc)}"><span>${m.icone}</span><b>${E(m.nome)}</b><small>${E(m.desc)}</small></div>`).join('')+'</div>';
      for(const pl of c.placar){x+=`<div class="zm-h">Placar da semana — ${E(pl.turma)}</div>`;pl.lista.forEach((q,i)=>{x+=`<div class="zm-li${q.eu?' zm-eu':''}"><span>${i+1}º ${E(q.nome)}${q.eu?' (você)':''}</span><span>${q.min} min</span></div>`})}
      const d=document.createElement('div');d.innerHTML=x;box.insertBefore(d,box.children[1]||null);
      try{localStorage.setItem('zm-av-visto',g.avisos[0]?g.avisos[0].id:'')}catch(e){}const bd=document.querySelector('.zm-n .zm-dot');if(bd)bd.remove()}catch(e){}
  });
  /* avisos no celular (Web Push) */
  const b64=s=>{const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))};
  async function pushBtn(b){if(!('serviceWorker' in navigator)||!('PushManager' in window)){b.textContent='🔔 Avisos: instale o app na tela inicial';b.disabled=true;return}
    const reg=await navigator.serviceWorker.ready.catch(()=>null);if(!reg){b.disabled=true;return}let sub=await reg.pushManager.getSubscription();const upd=()=>{b.textContent=sub?'🔕 Desligar avisos no celular':'🔔 Ativar avisos no celular'};upd();
    b.addEventListener('click',async()=>{try{if(sub){await fetch('/api/push/assinar',{method:'DELETE',headers:J,body:JSON.stringify(sub.toJSON())});await sub.unsubscribe();sub=null;upd();return}
      const pm=await Notification.requestPermission();if(pm!=='granted'){alert('Os avisos foram bloqueados. Libere as notificações deste site nas configurações do navegador.');return}
      const {chave}=await (await fetch('/api/push/chave')).json();sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(chave)});
      await fetch('/api/push/assinar',{method:'POST',headers:J,body:JSON.stringify(sub.toJSON())});await fetch('/api/push/teste',{method:'POST',headers:J,body:'{}'});upd()}catch(e){alert('Não consegui ativar os avisos neste aparelho. No iPhone, primeiro adicione o app à Tela de Início.')}})}
  /* aviso novo da turma: bolinha no nome e recado na tela */
  if(me.papel==='aluno')try{const g=await (await fetch('/api/agenda')).json();const v=g.avisos[0];let vis='';try{vis=localStorage.getItem('zm-av-visto')||''}catch(e){}
    if(v&&v.id!==vis){const dot=document.createElement('i');dot.className='zm-dot';nm.append(dot);const t=document.createElement('div');t.className='zm-toast';t.innerHTML='<b></b><span></span><button aria-label="Fechar">✕</button>';t.querySelector('b').textContent='Aviso — '+(v.turma||'');t.querySelector('span').textContent=v.texto;
      t.querySelector('button').addEventListener('click',()=>{t.remove();try{localStorage.setItem('zm-av-visto',v.id)}catch(e){}dot.remove()});document.body.append(t)}}catch(e){}
  addEventListener('pagehide',send);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')send()});
  send();
  try{const r=await fetch('/api/pratica',{method:'POST',headers:J,body:'{"seg":0}'});if(r.ok)showFire((await r.json()).seguidos)}catch(e){}
})();
