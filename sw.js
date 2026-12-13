const C='batuque-v25';
const STATIC=['icon.svg','harpa-core.js','escola.js','escola.css','trilhas.json'];
const MIDI=Array.from({length:640},(_,i)=>'harpa/midi/'+String(i+1).padStart(3,'0')+'.mid');
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all([...STATIC,'harpa/indice.json',...MIDI].map(u=>c.add(u).catch(()=>{})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||r.headers.has('range'))return;
  // login, painel, API e partituras: sempre direto no servidor (controle de acesso)
  if(u.pathname.startsWith('/api/')||u.pathname==='/login'||u.pathname.startsWith('/admin')||u.pathname==='/manifest.json'||u.pathname.startsWith('/marca/')||u.pathname.startsWith('/midia/')||u.pathname.startsWith('/ritmos-violao/')||u.pathname.endsWith('.pdf'))return;
  // páginas: servidor primeiro (respeita bloqueio e vencimento); sem internet, usa a cópia salva
  if(r.mode==='navigate'||u.pathname.endsWith('.html')||u.pathname==='/'||u.pathname==='/conta.js'||u.pathname==='/sw.js'){
    e.respondWith(fetch(r).then(res=>{if(res.ok&&res.type==='basic'&&!res.redirected){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r).then(m=>m||caches.match('/'))));
    return;
  }
  // MIDIs e arquivos estáticos: cópia salva primeiro
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok&&res.type==='basic'){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})));
});
