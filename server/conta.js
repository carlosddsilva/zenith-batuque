/* Zenith Music — conta do aluno no cabeçalho: nome, tarefas, tempo de estudo e sair */
(async()=>{
  let me;
  try{const r=await fetch('/api/me',{credentials:'same-origin'});if(!r.ok)return;me=await r.json()}catch(e){return}
  const bar=document.querySelector('.bar');if(!bar)return;
  const J={'Content-Type':'application/json'};
  const css=document.createElement('style');
  css.textContent=`.zm-w{display:flex;gap:8px;align-items:center;margin-inline-start:auto;flex-wrap:wrap}
.zm-b{color:#fff;text-decoration:none;font:700 14px Archivo,system-ui,sans-serif;border:2px solid rgba(255,255,255,.55);background:none;border-radius:12px;padding:8px 12px;min-height:44px;display:flex;align-items:center;gap:6px;cursor:pointer}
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
  const nm=document.createElement('span');nm.className='zm-n';nm.textContent=me.nome.split(' ')[0];
  const fire=document.createElement('span');fire.className='zm-fire';fire.hidden=true;fire.title='Dias seguidos estudando';nm.append(fire);
  const tb=document.createElement('button');tb.className='zm-b';tb.textContent='Tarefas';const badge=document.createElement('span');badge.className='zm-badge';badge.hidden=true;tb.append(badge);
  w.append(nm,tb);
  if(me.papel==='admin'){const a=document.createElement('a');a.className='zm-b';a.href='/admin';a.textContent='Professor';w.append(a)}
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
  const path=location.pathname,area=/harpa/.test(path)?'harpa':/campo/.test(path)?'campo':/penta/.test(path)?'penta':'ritmos';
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
  addEventListener('pagehide',send);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')send()});
  send();
  try{const r=await fetch('/api/pratica',{method:'POST',headers:J,body:'{"seg":0}'});if(r.ok)showFire((await r.json()).seguidos)}catch(e){}
})();
