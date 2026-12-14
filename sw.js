const C='batuque-v39',OFF='zm-off';
const STATIC=['icon.svg','harpa-core.js','escola.js','escola.css','cordas.js','cordas.css','teclado.js','canto.js','repertorio.js','banda.js','provas.js','provas-page.js','gravar.js','teoria.js','infantil.js','flauta.js','pdfjs/pdf.min.mjs','pdfjs/pdf.worker.min.mjs','trilhas.json'];
/* páginas guardadas na instalação: o app abre e as aulas funcionam mesmo sem internet */
const PAGES=['/','index.html','harpa.html','campo.html','penta.html','trilha.html','afinador.html','ouvido.html','biblioteca.html','violao-ritmos.html','guitarra.html','violao-escola.html','bateria-escola.html','contrabaixo.html','teclado-escola.html','canto.html','repertorio.html','banda.html','provas.html','gravar.html','teoria.html','infantil.html','ministerio.html','flauta.html','cavaquinho.html','ukulele.html','conta.js'];
const MIDI=Array.from({length:640},(_,i)=>'harpa/midi/'+String(i+1).padStart(3,'0')+'.mid');
/* só guarda respostas de verdade (nunca o redirecionamento para o login) */
const keep=(c,u)=>fetch(new Request(u,{credentials:'same-origin'})).then(res=>{if(res.ok&&!res.redirected&&res.type==='basic')return c.put(u,res)}).catch(()=>{});
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all([...STATIC,...PAGES,'harpa/indice.json',...MIDI].map(u=>keep(c,u)))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==OFF).map(x=>caches.delete(x)))));self.clients.claim()});
/* responde a um pedido com "Range" a partir de um arquivo guardado (áudio sem internet) */
async function ranged(r,res){const rg=/bytes=(\d*)-(\d*)/.exec(r.headers.get('range')||'');if(!rg)return res;const b=await res.blob(),a=rg[1]?+rg[1]:0,z=rg[2]?Math.min(+rg[2],b.size-1):b.size-1;
  return new Response(b.slice(a,z+1),{status:206,headers:{'Content-Type':res.headers.get('Content-Type')||'application/octet-stream','Content-Range':`bytes ${a}-${z}/${b.size}`,'Content-Length':String(z-a+1),'Accept-Ranges':'bytes'}})}
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return;
  /* mídia da biblioteca e faixas: sempre do servidor; sem internet, usa o que o aluno guardou */
  if(u.pathname.startsWith('/midia/')||u.pathname.startsWith('/ritmos-violao/')){e.respondWith(fetch(r).catch(()=>caches.open(OFF).then(c=>c.match(u.pathname)).then(m=>{if(!m)throw new Error('offline');return ranged(r,m)})));return}
  if(r.headers.has('range'))return;
  // login, painel, API: sempre direto no servidor (controle de acesso)
  if(u.pathname.startsWith('/api/')||u.pathname==='/login'||u.pathname.startsWith('/admin')||u.pathname==='/manifest.json'||u.pathname.startsWith('/marca/')||u.pathname.endsWith('.pdf'))return;
  // páginas: servidor primeiro (respeita bloqueio e vencimento); sem internet, usa a cópia salva
  if(r.mode==='navigate'||u.pathname.endsWith('.html')||u.pathname==='/'||u.pathname==='/conta.js'||u.pathname==='/sw.js'){
    e.respondWith(fetch(r).then(res=>{if(res.ok&&res.type==='basic'&&!res.redirected){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match(u.pathname.replace(/^\//,''))).then(m=>m||caches.match('/'))));
    return;
  }
  // MIDIs e arquivos estáticos: cópia salva primeiro
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok&&res.type==='basic'){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})));
});
/* avisos no celular */
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(x){d={title:'Zenith Music',body:e.data?e.data.text():''}}
  e.waitUntil(self.registration.showNotification(d.title||'Zenith Music',{body:d.body||'',icon:'/icon.svg',badge:'/icon.svg',data:{url:d.url||'/'},tag:d.tag||undefined}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=(e.notification.data||{}).url||'/';
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>{for(const c of L)if('focus' in c){c.navigate(url).catch(()=>{});return c.focus()}return clients.openWindow(url)}))});
