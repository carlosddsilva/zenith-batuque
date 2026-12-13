/* Mostra o aluno logado e o botão Sair no cabeçalho das páginas do app */
(async()=>{
  let me;
  try{const r=await fetch('/api/me',{credentials:'same-origin'});if(!r.ok)return;me=await r.json()}catch(e){return}
  const bar=document.querySelector('.bar');if(!bar)return;
  const w=document.createElement('div');
  w.style.cssText='display:flex;gap:8px;align-items:center;margin-inline-start:auto';
  const mk=(tag,txt)=>{const e=document.createElement(tag);e.textContent=txt;e.style.cssText='color:#fff;text-decoration:none;font:700 14px Archivo,system-ui,sans-serif;border:2px solid rgba(255,255,255,.55);background:none;border-radius:12px;padding:8px 12px;min-height:44px;display:flex;align-items:center;cursor:pointer';return e};
  const nm=document.createElement('span');nm.textContent=me.nome.split(' ')[0];nm.style.cssText='font:600 14px Archivo,system-ui,sans-serif;opacity:.9';
  w.append(nm);
  if(me.papel==='admin'){const a=mk('a','Admin');a.href='/admin';w.append(a)}
  const s=mk('button','Sair');
  s.addEventListener('click',async()=>{try{await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})}catch(e){}location.href='/login'});
  w.append(s);bar.append(w);
})();
