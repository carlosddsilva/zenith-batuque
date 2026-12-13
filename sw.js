const C='batuque-v9';
const APP=['./','index.html','harpa.html','campo.html','penta.html','harpa-core.js','manifest.json','icon.svg'];
const MIDI=Array.from({length:640},(_,i)=>'harpa/midi/'+String(i+1).padStart(3,'0')+'.mid');
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all([...APP,'harpa/indice.json',...MIDI].map(u=>c.add(u).catch(()=>{})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  // partituras em PDF: leitura por partes direto do servidor, sem cache
  if(e.request.method!=='GET'||e.request.headers.has('range')||u.pathname.endsWith('.pdf'))return;
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{if(res.ok&&u.origin===location.origin){const cp=res.clone();caches.open(C).then(c=>c.put(e.request,cp))}return res})));
});
