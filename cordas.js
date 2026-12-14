/* Zenith Music — motor das escolas de cordas (guitarra e violão):
   (também contrabaixo de 4 cordas: CFG.cordas, CFG.tun)
   tablatura que toca, braço animado, metas de andamento e mapa do braço.
   A página define CFG, ITEMS e CATS antes de carregar este arquivo. */
const $=q=>document.querySelector(q);
const NS=CFG.cordas||6,TUN=CFG.tun||[0,64,59,55,50,45,40];/* índice = corda (1 = mais aguda) */
let LPK=10;
/* ============ tablatura: leitura do texto ============ */
const DUR={w:4,h:2,q:1,e:.5,s:.25};
function parseTab(txt){
  const bars=[];for(const mtxt of txt.split('|')){const ev=[];let t=0;
    for(const tok of mtxt.trim().split(/\s+/).filter(Boolean)){const [d,notes]=tok.split(':');let dd=DUR[d[0]];if(d.includes('.'))dd*=1.5;if(d.includes('t'))dd*=2/3;
      const e={t,d:dd,n:[]};if(d.slice(1).includes('d'))e.str='d';else if(d.slice(1).includes('u'))e.str='u';
      if(notes!=='r')for(const nt of notes.split('+')){const m=/^(\d)\/(x|\d+)(.*)$/.exec(nt);if(!m)continue;const o={s:+m[1],f:m[2]==='x'?null:+m[2],x:m[2]==='x'};const tc=m[3].replace(/@([PimaTo])/,(q,f)=>{o.dedo=f;return''});
        if(tc.includes('M'))o.pm=1;if(/h/.test(tc))o.h=1;if(/p/.test(tc))o.p=1;if(tc.includes('S'))o.sl=1;if(tc.includes('~'))o.vib=1;const b=/b(\d)/.exec(tc);if(b)o.b=+b[1];if(/r/.test(tc))o.r=1;e.n.push(o)}
      ev.push(e);t+=dd}
    bars.push({ev,len:Math.round(t*1000)/1000})}
  return bars;
}
/* ============ som da guitarra ============ */
let AMP=null;
function amp(){
  const ac=ZM.ac();if(AMP)return AMP;
  const inp=ac.createGain(),pre=ac.createGain(),sh=ac.createWaveShaper(),cab=ac.createBiquadFilter(),mid=ac.createBiquadFilter(),post=ac.createGain(),dly=ac.createDelay(1),fb=ac.createGain(),wet=ac.createGain(),dry=ac.createGain(),clean=ac.createGain();
  cab.type='lowpass';cab.frequency.value=5200;cab.Q.value=.7;mid.type='peaking';mid.frequency.value=800;mid.gain.value=3;
  inp.connect(clean);inp.connect(pre);pre.connect(sh);sh.connect(post);clean.connect(cab);post.connect(cab);cab.connect(mid);mid.connect(dry);dry.connect(ZM.out());
  mid.connect(dly);dly.connect(fb);fb.connect(dly);dly.connect(wet);wet.connect(ZM.out());dly.delayTime.value=.36;fb.gain.value=.38;wet.gain.value=0;
  AMP={inp,pre,sh,cab,mid,post,clean,wet,dly,fb};setTimbre(CFG.timbres[0][0]);return AMP;
}
function curve(k){const n=2048,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=(1+k)*x/(1+k*Math.abs(x))}return c}
function setTimbre(t){const a=AMP;if(!a)return;a.mid.frequency.value=800;a.mid.gain.value=3;a.mid.Q.value=1;LPK=10;
  if(t==='baixo'||t==='palheta'||t==='slap'){/* contrabaixo: limpo + um pouco de saturação para aparecer em alto-falante pequeno */a.clean.gain.value=1;a.pre.gain.value=1.2;a.sh.curve=curve(3);a.post.gain.value=.35;
    if(t==='baixo'){a.cab.frequency.value=2200;a.mid.frequency.value=110;a.mid.gain.value=5;LPK=12}else if(t==='palheta'){a.cab.frequency.value=4500;a.mid.frequency.value=900;a.mid.gain.value=4;LPK=26}else{a.cab.frequency.value=7500;a.mid.frequency.value=500;a.mid.gain.value=-6;a.mid.Q.value=.7;LPK=45}return}
  if(t==='nylon'||t==='aco'){a.clean.gain.value=1;a.pre.gain.value=0;a.post.gain.value=0;a.cab.frequency.value=t==='nylon'?3000:7000;a.mid.frequency.value=220;a.mid.gain.value=5;return}if(t==='limpo'){a.clean.gain.value=1;a.pre.gain.value=0;a.post.gain.value=0;a.cab.frequency.value=5200}else{a.clean.gain.value=0;a.pre.gain.value=t==='dist'?6:2.5;a.sh.curve=curve(t==='dist'?60:12);a.post.gain.value=t==='dist'?.22:.36;a.cab.frequency.value=t==='dist'?3800:4400}}
function setEco(on,bpm){if(!AMP)return;AMP.wet.gain.value=on?.32:0;AMP.dly.delayTime.value=Math.min(.9,on?60/bpm*.75:.36)}
const KS=new Map();
function ksBuf(f){const k=Math.round(f*4);if(KS.has(k))return KS.get(k);const ac=ZM.ac(),sr=ac.sampleRate,len=Math.floor(sr*3),b=ac.createBuffer(1,len,sr),d=b.getChannelData(0),N=Math.max(2,Math.round(sr/f)),r=new Float32Array(N);
  for(let i=0;i<N;i++)r[i]=Math.random()*2-1;let p=0,pr=0;for(let i=0;i<len;i++){const v=r[p];r[p]=.9975*.5*(v+pr);pr=v;d[i]=v;p=(p+1)%N}KS.set(k,b);return b}
function pluck(m,t,dur,o={}){
  const ac=ZM.ac(),A=amp(),f=ZM.mf(m),src=ac.createBufferSource(),g=ac.createGain(),lp=ac.createBiquadFilter();src.buffer=ksBuf(f);
  lp.type='lowpass';lp.frequency.value=o.pm?Math.min(900,f*3):Math.min(9000,f*LPK);src.connect(lp);lp.connect(g);g.connect(A.inp);
  const vel=(o.leg?.55:o.x?.5:.85)*(o.vel||1);g.gain.setValueAtTime(vel,t);
  const end=t+(o.pm?.14:o.x?.05:dur);g.gain.setTargetAtTime(0,end,o.pm||o.x?.03:.08);
  const pr=src.playbackRate;pr.setValueAtTime(o.slFrom?Math.pow(2,(o.slFrom-m)/12):1,t);
  if(o.slFrom)pr.exponentialRampToValueAtTime(1,t+Math.min(.12,dur*.5));
  if(o.b){const up=Math.pow(2,o.b/12);if(o.r){pr.setValueAtTime(1,t);pr.exponentialRampToValueAtTime(up,t+Math.min(.18,dur*.4));pr.setValueAtTime(up,t+dur*.6);pr.exponentialRampToValueAtTime(1,t+dur*.95)}else{pr.setValueAtTime(1,t);pr.exponentialRampToValueAtTime(up,t+Math.min(.2,dur*.5))}}
  else if(o.rel){pr.setValueAtTime(Math.pow(2,o.rel/12),t);pr.exponentialRampToValueAtTime(1,t+Math.min(.18,dur*.5))}
  if(o.vib){const lfo=ac.createOscillator(),lg=ac.createGain();lfo.frequency.value=5.5;lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(.012,t+.25);lfo.connect(lg);lg.connect(pr);lfo.start(t);lfo.stop(end+.3)}
  src.start(t);src.stop(end+.6);
}

/* ============ desenho da tablatura ============ */
const SPC=13,TOP=30;
function drawTab(bars,W){
  const U=Math.max(46,Math.min(80,(W-40)/9)),rows=[];let row=[],x=30;
  bars.forEach((b,bi)=>{const w=b.len*U+26;if(row.length&&x+w>W-4){rows.push(row);row=[];x=30}row.push({b,bi,x,w});x+=w});if(row.length)rows.push(row);
  const RH=TOP+(NS-1)*SPC+44;let g='',pos=[];const Y=(r,s)=>r*RH+TOP+(s-1)*SPC;
  rows.forEach((row,ri)=>{const y0=Y(ri,1),y6=Y(ri,NS),end=row[row.length-1].x+row[row.length-1].w;
    for(let s=1;s<=NS;s++)g+=`<line class="ln" x1="4" x2="${end}" y1="${Y(ri,s)}" y2="${Y(ri,s)}"/>`;
    {const hh=(NS-1)*SPC-11,st=hh/3;g+=`<rect x="7" y="${y0+6}" width="14" height="${hh}" class="nb"/><text class="tb" x="14" y="${y0+6+st*.5+4}" text-anchor="middle">T</text><text class="tb" x="14" y="${y0+6+st*1.5+4}" text-anchor="middle">A</text><text class="tb" x="14" y="${y0+6+st*2.5+4}" text-anchor="middle">B</text>`}
    g+=`<line class="bl" x1="4" x2="4" y1="${y0}" y2="${y6}"/>`;
    for(const c of row){g+=`<line class="bl" x1="${c.x+c.w}" x2="${c.x+c.w}" y1="${y0}" y2="${y6}"/>`;
      const prev={};
      c.b.ev.forEach((e,ei)=>{const ex=c.x+14+e.t*U,id=`e${c.bi}_${ei}`;pos.push({bi:c.bi,ei,x:ex,row:ri});let gg=`<g id="${id}">`;
        if(!e.n.length){gg+=`<rect x="${ex-4}" y="${y6+12}" width="8" height="4" class="bm"/>`}
        if(e.str)gg+=`<text class="tk" x="${ex}" y="${y0-14}" text-anchor="middle" style="font-size:16px;font-weight:900;fill:var(--red)">${e.str==='d'?'↓':'↑'}</text>`;
        for(const n of e.n){const y=Y(ri,n.s),lab=n.x?'×':String(n.f)+(n.b?'':'');const w=lab.length*8+6;
          gg+=`<rect class="nb" x="${ex-w/2}" y="${y-8}" width="${w}" height="16" rx="3"/><text class="nt" x="${ex}" y="${y+4.5}" text-anchor="middle">${lab}</text>`;
          const pv=prev[n.s];
          if((n.h||n.p)&&pv)gg+=`<path class="ar" d="M${pv+6} ${y-9} Q${(pv+ex)/2} ${y-20} ${ex-6} ${y-9}"/><text class="tk" x="${(pv+ex)/2}" y="${y-17}" text-anchor="middle">${n.h?'H':'P'}</text>`;
          if(n.sl&&pv)gg+=`<line class="ar" x1="${pv+7}" y1="${y+5}" x2="${ex-7}" y2="${y-5}"/>`;
          if(n.b){gg+=`<path class="ar" d="M${ex+6} ${y} Q${ex+16} ${y} ${ex+16} ${y0-12}" marker-end="url(#tah)"/><text class="tk" x="${ex+16}" y="${y0-17}" text-anchor="middle">${n.b===2?'1 tom':'½'}</text>`}
          if(n.r)gg+=`<path class="ar" d="M${ex+18} ${y0-10} Q${ex+28} ${y0-10} ${ex+28} ${y-2}" marker-end="url(#tah)"/>`;
          if(n.vib)gg+=`<path class="ar" d="M${ex-8} ${y0-12} q3 -4 6 0 t6 0 t6 0 t6 0"/>`;
          if(n.pm)gg+=`<text class="tk" x="${ex}" y="${y0-6}" text-anchor="middle">PM</text>`;
          if(n.dedo)gg+=`<text class="tk" x="${ex+9}" y="${y-6}" style="fill:var(--red)">${n.dedo==='o'?'P':n.dedo}</text>`;
          prev[n.s]=ex}
        // haste rítmica
        if(e.n.length){gg+=`<line class="st" x1="${ex}" x2="${ex}" y1="${y6+9}" y2="${y6+(e.d>=2?18:28)}"/>`}
        gg+='</g>';g+=gg});
      // vigas por tempo
      const groups={};c.b.ev.forEach(e=>{if(e.d<1&&e.n.length){const k=Math.floor(e.t+1e-6);(groups[k]=groups[k]||[]).push(e)}});
      for(const k in groups){const L=groups[k];const xs=L.map(e=>c.x+14+e.t*U);if(L.length>1){g+=`<rect class="bm" x="${xs[0]}" y="${y6+26}" width="${xs[xs.length-1]-xs[0]+1.3}" height="3"/>`;if(L.every(e=>e.d<=.25))g+=`<rect class="bm" x="${xs[0]}" y="${y6+21}" width="${xs[xs.length-1]-xs[0]+1.3}" height="3"/>`}
        else g+=`<path class="ar" d="M${xs[0]} ${y6+28} q6 -4 7 -10"/>`;
        if(L.some(e=>Math.abs(e.d*3-Math.round(e.d*3))<1e-6&&Math.abs(e.d*2-Math.round(e.d*2))>1e-6))g+=`<text class="tk" x="${(xs[0]+xs[xs.length-1])/2}" y="${y6+40}" text-anchor="middle">3</text>`}
    }});
  const H=rows.length*RH+6;
  return{svg:`<svg class="tab" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tablatura"><defs><marker id="tah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>${g}</svg>`,pos};
}
/* ============ braço de 22 casas ============ */
const NF=CFG.NF||22,NX0=96,NW=1130,SP=NS<=5?42:30,NB=26+(NS-1)*SP+18,NMID=(26+26+(NS-1)*SP)/2;/* NB = fim da madeira */
const fx=f=>NX0+NW*(1-Math.pow(2,-f/12))/(1-Math.pow(2,-NF/12));
const fc=f=>f===0?NX0-22:(fx(f-1)+fx(f))/2;
const SN={0:'Dó',1:'Dó♯',2:'Ré',3:'Ré♯',4:'Mi',5:'Fá',6:'Fá♯',7:'Sol',8:'Sol♯',9:'Lá',10:'Lá♯',11:'Si'};
const sy=s=>26+(s-1)*SP;
function neckSvg(){let g=`<svg class="neck" viewBox="0 0 ${NX0+NW+20} ${NB+12}" role="img" aria-label="Braço do instrumento, ${NF} casas">`;
  g+=`<rect x="2" y="4" width="54" height="${NB-4}" rx="8" fill="#120d0a"/>`;
  for(let s=1;s<=NS;s++)g+=`<text x="7" y="${sy(s)+5}" font-size="13" font-weight="700" fill="#a8977c">${s}ª</text><text x="${NS<=5?30:29}" y="${sy(s)+(NS<=5?8:7)}" font-size="${NS<=5?22:19}" font-weight="900" fill="#ffd27a">${ZM.NL[TUN[s]%12].replace('#','♯')}</text>`;
  g+=`<rect x="${NX0}" y="8" width="${NW}" height="${NB-8}" fill="${CFG.braco||'#2a1f19'}"/>`;
  for(const f of [3,5,7,9,15,17,19,21].filter(f=>f<=NF))g+=`<circle cx="${fc(f)}" cy="${NMID}" r="7" fill="#d9d2c3" opacity=".5"/>`;
  g+=`<circle cx="${fc(12)}" cy="${NMID-(NS>4?30:SP*.5)}" r="7" fill="#d9d2c3" opacity=".5"/><circle cx="${fc(12)}" cy="${NMID+(NS>4?30:SP*.5)}" r="7" fill="#d9d2c3" opacity=".5"/>`;
  g+=`<rect x="${NX0-6}" y="8" width="7" height="${NB-8}" fill="#efe6d2"/>`;
  for(let f=1;f<=NF;f++)g+=`<line x1="${fx(f)}" x2="${fx(f)}" y1="8" y2="${NB}" stroke="#b8b8bf" stroke-width="2"/>`;
  for(const f of [1,3,5,7,9,12,15,17,19,21].filter(f=>f<=NF))g+=`<text x="${fc(f)}" y="${NB+10}" text-anchor="middle" font-size="11" font-weight="800" fill="#b8a98f">${f}</text>`;
  for(let s=1;s<=NS;s++)g+=`<line class="str" data-s="${s}" x1="${NX0-40}" x2="${NX0+NW}" y1="${sy(s)}" y2="${sy(s)}" stroke="#e8e2d2" stroke-width="${NS<=5?1.6+(s-1)*.6:.7+(s-1)*.38}"/>`;
  g+='<g id="nwin"></g><g id="npos"></g><g id="ntrail"></g><g id="nnext"></g><g id="nmap"></g><g id="nnow"></g><g id="nhz"></g></svg>';return g}
/* braço com os nomes das cordas sempre visíveis (quando o braço rola no celular, os nomes ficam presos à esquerda) */
function mkNeck(){const box=ZM.el('div',{class:'neckbox'}),nw=ZM.el('div',{class:'neckw',id:'neckw'}),lab=ZM.el('div',{class:'strlab','aria-hidden':'true'});nw.innerHTML=neckSvg();
  for(let s=1;s<=NS;s++){const d=ZM.el('span',{});d.innerHTML='<small>'+s+'ª</small>'+ZM.NL[TUN[s]%12].replace('#','♯');d.title=s+'ª corda: '+SN[TUN[s]%12];lab.append(d)}
  box.append(nw,lab);const place=()=>{const sv=nw.querySelector('svg');if(!sv)return;const k=sv.getBoundingClientRect().height/(NB+12);[...lab.children].forEach((d,i)=>d.style.top=(sy(i+1)*k-11)+'px');lab.classList.toggle('on',nw.scrollLeft>NX0*k*.6)};
  nw.addEventListener('scroll',place,{passive:true});new ResizeObserver(place).observe(nw);setTimeout(place,30);return box}
/* animação: dedo que desliza até a nota, rastro, próxima nota e corda vibrando */
const FING=[];
function animNotes(notes,nextNotes,dur){const nn=$('#nnow');if(!nn)return;const ms=Math.max(60,Math.min(160,dur*450));
  notes=notes.filter(n=>!n.x);
  for(let i=0;i<Math.max(notes.length,FING.length);i++){let g=FING[i];if(g&&!nn.contains(g)){FING.length=0;nn.innerHTML='';return animNotes(notes,nextNotes,dur)}
    if(!g){g=document.createElementNS('http://www.w3.org/2000/svg','g');g.setAttribute('class','fing');g.innerHTML='<circle r="15"/><text y="1" text-anchor="middle"></text><text class="nm" y="12" text-anchor="middle"></text>';nn.append(g);FING[i]=g}
    const n=notes[i];if(!n){g.style.opacity=0;continue}
    const x=fc(n.f),y=sy(n.s),first=g.style.opacity!=='1';g.style.transition=first?'none':`transform ${ms}ms cubic-bezier(.3,.7,.3,1), opacity .15s`;g.style.transform=`translate(${x}px,${y}px)`;g.style.opacity=1;
    g.children[1].textContent=n.f;g.children[2].textContent=ZM.NL[(TUN[n.s]+n.f)%12].replace('#','♯');g.classList.remove('hit');void g.getBBox;requestAnimationFrame(()=>g.classList.add('hit'));
    const st=document.querySelector('.neck .str[data-s="'+n.s+'"]');if(st){st.classList.remove('vib');void st.getBBox();st.classList.add('vib')}
    const tr=$('#ntrail');if(tr){const c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('cx',x);c.setAttribute('cy',y);c.setAttribute('r',10);c.setAttribute('class','trail');tr.append(c);setTimeout(()=>c.remove(),900);while(tr.childNodes.length>14)tr.firstChild.remove()}}
  const nx=$('#nnext');if(nx)nx.innerHTML=(nextNotes||[]).filter(n=>!n.x).map(n=>`<circle class="nxt" cx="${fc(n.f)}" cy="${sy(n.s)}" r="14"/>`).join('')}
function clearAnim(){FING.forEach(g=>g.style.opacity=0);['#nnext','#ntrail'].forEach(q=>{const e=$(q);if(e)e.innerHTML=''});document.querySelectorAll('.neck .str.vib').forEach(x=>x.classList.remove('vib'))}

/* ============ página ============ */
let cat='base',item=null,DONE={};try{DONE=JSON.parse(localStorage.getItem('zm-'+CFG.key+'-done')||'{}')}catch(e){}
let BPMX={};try{BPMX=JSON.parse(localStorage.getItem('zm-'+CFG.key+'-bpm')||'{}')}catch(e){}
function renderCats(){const el=$('#cats');el.innerHTML='';for(const [k,t] of CATS){const b=ZM.el('button',{role:'tab','aria-selected':String(k===cat),text:t});b.addEventListener('click',()=>{location.hash=k==='intro'||k==='mapa'?k:(ITEMS.find(i=>i.cat===k)||{}).id});el.append(b)}}
function renderItems(){const el=$('#its');el.innerHTML='';const L=ITEMS.filter(i=>i.cat===cat);el.hidden=!L.length;
  for(const i of L){const b=ZM.el('button',{'aria-pressed':String(item===i),onclick:()=>location.hash=i.id});b.innerHTML=`<span class="lv" title="Nível">${i.nivel}</span><span><b></b><small>${i.meta?(BPMX[i.id]||i.bpm)+' → '+i.meta+' BPM':i.bpm+' BPM'}</small></span>${DONE[i.id]?'<span class="ok">✓</span>':''}`;b.querySelector('b').textContent=i.nome;el.append(b)}}
function route(){stop();if(typeof mapStop==='function')mapStop();const h=decodeURIComponent(location.hash.slice(1));item=ITEMS.find(i=>i.id===h)||null;cat=item?item.cat:(h&&CATS.some(c=>c[0]===h)?h:'intro');if(!item&&!['intro','mapa'].includes(cat))item=ITEMS.find(i=>i.cat===cat);
  renderCats();renderItems();if(cat==='intro')renderIntro();else if(cat==='mapa')renderMapa();else renderItem();if(innerWidth<1100&&h)setTimeout(()=>$('#pl').scrollIntoView({block:'start'}),30)}
addEventListener('hashchange',route);

function renderIntro(){const p=$('#pl'),I=CFG.intro;p.innerHTML='';
  p.append(ZM.el('h1',{text:I.titulo}),ZM.el('p',{class:'lead',text:I.lead}));
  const c=ZM.el('div',{class:'cmp'});for(const [t,x] of I.cards)c.append(ZM.el('div',{},ZM.el('h3',{text:t}),ZM.el('p',{text:x})));
  const r=ZM.el('div',{class:'row'});I.botoes.forEach(([h,t],k)=>r.append(ZM.el('a',{class:'btn'+(k?'':' pri'),href:h,text:t})));p.append(c,r);
}

/* ---- item com tablatura ---- */
let BPB=4,BARS=[],POS=[],FLAT=[],TOT=0,playing=false,timer=null,raf=null,t0=0,spb=.5,loopN=0,lastI=-1;
const IC={play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>',stop:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h12v12H6z"/></svg>'};
function renderItem(){
  const p=$('#pl'),it=item;p.innerHTML='';if(!it)return;
  BARS=parseTab(it.tab);{const L=BARS.map(b=>Math.round(b.len));BPB=L.sort((a,b)=>L.filter(x=>x===b).length-L.filter(x=>x===a).length)[0]||4}FLAT=[];let off=0;BARS.forEach((b,bi)=>{b.ev.forEach((e,ei)=>FLAT.push({...e,T:off+e.t,bi,ei}));off+=b.len});TOT=off;
  const isel=ZM.el('select',{class:'isel','aria-label':'Aula'});ITEMS.filter(i=>i.cat===it.cat).forEach(i=>isel.append(ZM.el('option',{value:i.id,text:i.nome+(DONE[i.id]?' ✓':'')})));isel.value=it.id;isel.addEventListener('change',()=>location.hash=isel.value);p.append(isel);
  p.append(ZM.el('div',{class:'meta'},ZM.el('span',{text:(CATS.find(c=>c[0]===it.cat)||[,''])[1]}),ZM.el('span',{text:'Nível '+it.nivel}),ZM.el('span',{text:'Som: '+((CFG.timbres.find(t=>t[0]===it.timbre)||CFG.timbres[0])[1])+(it.eco?' + eco':'')})),ZM.el('h1',{text:it.nome}),ZM.el('p',{class:'lead',text:it.desc}));
  const ul=ZM.el('ul',{class:'dicas'});it.dicas.forEach(d=>ul.append(ZM.el('li',{text:d})));p.append(ul);
  // controles
  const c=ZM.el('div',{class:'ctl'}),pb=ZM.el('button',{class:'playb',id:'pb','aria-label':'Tocar'});pb.innerHTML=IC.play;pb.addEventListener('click',()=>playing?stop():play());
  const bpm=ZM.el('input',{type:'number',id:'bpm',min:30,max:240,value:BPMX[it.id]||it.bpm,style:'width:84px'});
  const tm=ZM.el('select',{id:'tim'});for(const [v,t] of CFG.timbres)tm.append(ZM.el('option',{value:v,text:t}));tm.value=it.timbre||CFG.timbres[0][0];
  const eco=ZM.el('input',{type:'checkbox',id:'eco'});eco.checked=!!it.eco;const met=ZM.el('input',{type:'checkbox',id:'met'});met.checked=it.cat==='exerc'||!!it.met;
  const lp=ZM.el('input',{type:'checkbox',id:'loop'});lp.checked=true;
  c.append(pb,ZM.el('label',{class:'lbl'},'Andamento ',bpm,' BPM'),ZM.el('label',{class:'lbl'},'Timbre ',tm),ZM.el('label',{class:'lbl'},eco,' Eco'),ZM.el('label',{class:'lbl'},met,' Metrônomo'),ZM.el('label',{class:'lbl'},lp,' Repetir'));
  if(it.meta){const up=ZM.el('input',{type:'checkbox',id:'subir'});c.append(ZM.el('label',{class:'lbl'},up,' Subir 4 BPM a cada volta'))}
  bpm.addEventListener('change',()=>{const v=Math.max(30,Math.min(240,+bpm.value||it.bpm));bpm.value=v;if(playing){stop();play()}});
  tm.addEventListener('change',()=>{amp();setTimbre(tm.value)});eco.addEventListener('change',()=>{amp();setEco(eco.checked,+bpm.value)});
  p.append(c);
  if(it.meta){const pr=ZM.el('div',{class:'prog'});const cur=BPMX[it.id]||it.bpm;pr.innerHTML=`<b>Meta: ${it.meta} BPM</b><span class="note">Seu andamento atual: <b id="curb">${cur}</b> BPM.</span>`;
    const ok=ZM.el('button',{class:'btn ok',text:'Toquei sem erro neste andamento'});ok.addEventListener('click',()=>{const v=+$('#bpm').value;BPMX[it.id]=Math.min(it.meta,v+4);if(v>=it.meta)DONE[it.id]=1;try{localStorage.setItem('zm-'+CFG.key+'-bpm',JSON.stringify(BPMX));localStorage.setItem('zm-'+CFG.key+'-done',JSON.stringify(DONE))}catch(e){}
      ZM.treino(CFG.treino,v>=it.meta?1:0,1,Math.min(100,Math.round(v/it.meta*100)),it.id+'@'+v);$('#bpm').value=BPMX[it.id];$('#curb').textContent=BPMX[it.id];ok.textContent=v>=it.meta?'Meta alcançada! ✓':'Ótimo! Próximo andamento: '+BPMX[it.id]+' BPM';renderItems()});
    pr.append(ok);p.append(pr)}
  else{const ok=ZM.el('button',{class:'btn '+(DONE[it.id]?'ok':''),text:DONE[it.id]?'✓ Já consigo tocar':'Já consigo tocar'});ok.addEventListener('click',()=>{DONE[it.id]=DONE[it.id]?0:1;try{localStorage.setItem('zm-'+CFG.key+'-done',JSON.stringify(DONE))}catch(e){}ok.textContent=DONE[it.id]?'✓ Já consigo tocar':'Já consigo tocar';ok.className='btn '+(DONE[it.id]?'ok':'');if(DONE[it.id])ZM.treino(CFG.treino,1,1,100,it.id+'@'+$('#bpm').value);renderItems()});c.append(ok)}
  // tablatura
  const tw=ZM.el('div',{class:'tabw',id:'tabw'});p.append(ZM.el('h3',{text:'Tablatura',style:'font-size:17px'}),tw);drawTabNow();
  p.append(ZM.el('div',{class:'legend',html:''}));p.lastChild.innerHTML='<span><b>Linhas</b>: cordas (em cima a 1ª, a mais fina)</span><span><b>Números</b>: casa a apertar (0 = solta)</span><span><b>×</b>: corda abafada</span><span><b>H / P</b>: hammer-on / pull-off</span><span><b>/</b>: slide</span><span><b>Seta</b>: bend (½ ou 1 tom) e volta</span><span><b>~</b>: vibrato</span><span><b>PM</b>: palm mute</span><span><b>Hastes</b>: ritmo — viga simples = colcheia, dupla = semicolcheia, 3 = tercina</span>';
  FING.length=0;p.append(ZM.el('h3',{text:'No braço '+(CFG.doInst||'da guitarra'),style:'font-size:17px'}),mkNeck());
  // posições usadas
  const used=new Map();for(const e of FLAT)for(const n of e.n)if(!n.x)used.set(n.s+':'+n.f,n);let g='';for(const [k] of used){const [s,f]=k.split(':').map(Number);g+=`<circle class="pos" cx="${fc(f)}" cy="${sy(s)}" r="11"/>`}$('#npos').innerHTML=g;
  const fr=[...used.values()].map(n=>n.f).filter(f=>f>0);if(fr.length)setTimeout(()=>{const x=fc(Math.min(...fr)),el=$('#neckw');if(el)el.scrollLeft=Math.max(0,x/(NX0+NW+20)*el.scrollWidth-60)},50);
}
let drawW=0;function drawTabNow(){const tw=$('#tabw');if(!tw)return;drawW=tw.clientWidth-12;const r=drawTab(BARS,Math.max(300,drawW));tw.innerHTML=r.svg;POS=r.pos;lastI=-1}
addEventListener('resize',()=>{const tw=$('#tabw');if(tw&&Math.abs(tw.clientWidth-12-drawW)>30)drawTabNow()});
function noteOpts(e,n,i){const o={pm:n.pm,x:n.x,b:n.b,r:n.r,vib:n.vib};if(n.h||n.p)o.leg=1;if(n.sl){for(let k=i-1;k>=0;k--){const pn=FLAT[k].n.find(q=>q.s===n.s);if(pn){o.slFrom=TUN[n.s]+pn.f;break}}}
  if(!n.b&&!n.h&&!n.p&&!n.sl){const pe=FLAT[i-1];const pn=pe&&pe.n.find(q=>q.s===n.s&&q.f===n.f&&q.b&&!q.r);if(pn&&n.r)o.rel=pn.b}
  if(n.r&&!n.b){for(let k=i-1;k>=0;k--){const pn=FLAT[k].n.find(q=>q.s===n.s);if(pn){if(pn.b)o.rel=pn.b;break}}delete o.r}
  return o}
function play(){
  const it=item;if(!it)return;const ac=ZM.ac();amp();setTimbre($('#tim').value);setEco($('#eco').checked,+$('#bpm').value);
  playing=true;$('#pb').innerHTML=IC.stop;spb=60/(+$('#bpm').value||it.bpm);const count=BPB;t0=ac.currentTime+.15+count*spb;loopN=0;
  for(let k=0;k<count;k++)ZM.click(t0-(count-k)*spb,k===0);
  let i=0,lap=0;
  timer=setInterval(()=>{const now=ac.currentTime;
    while(true){const e=FLAT[i];const at=t0+(lap*TOT+e.T)*spb;if(at>now+.2)break;
      if(at>=now-.03){const ord=e.str?e.n.slice().sort((a,b)=>e.str==='d'?b.s-a.s:a.s-b.s):e.n;ord.forEach((n,k)=>{const tt=at+(e.str?k*.014:0);if(n.x){pluck(TUN[n.s]+5,tt,.05,{x:1});return}pluck(TUN[n.s]+n.f,tt,Math.max(.12,e.d*spb*.98),{...noteOpts(e,n,i),vel:e.str==='u'?.7:1})})}
      i++;if(i>=FLAT.length){i=0;lap++;if(!$('#loop').checked){setTimeout(stop,(at-now+e.d*spb)*1000+200);clearInterval(timer);break}
        const up=$('#subir');if(up&&up.checked&&item.meta){const nb=Math.min(item.meta,+$('#bpm').value+4);$('#bpm').value=nb;const tl=t0+lap*TOT*spb;spb=60/nb;t0=tl-lap*TOT*spb}}}
    if($('#met').checked){const bt=Math.floor((now+.2-t0)/spb);if(bt>=0&&bt!==play.lb){play.lb=bt;ZM.click(t0+bt*spb,(bt%BPB)===0)}}},25);
  const loop=()=>{if(!playing)return;raf=requestAnimationFrame(loop);const t=(ac.currentTime-t0)/spb;if(t<0)return;const tt=((t%TOT)+TOT)%TOT;let k=0;while(k+1<FLAT.length&&FLAT[k+1].T<=tt+1e-6)k++;if(k!==lastI){lastI=k;highlight(k)}};loop();
}
function highlight(k){document.querySelectorAll('.tab .on').forEach(x=>x.classList.remove('on'));const e=FLAT[k];const el=document.getElementById('e'+e.bi+'_'+e.ei);if(el)el.classList.add('on');
  const nxt=FLAT[(k+1)%FLAT.length];animNotes(e.n,nxt&&nxt!==e?nxt.n:[],e.d*spb);
  const nw=$('#neckw');if(nw&&e.n.length&&nw.scrollWidth>nw.clientWidth+4){const k=nw.scrollWidth/(NX0+NW+20),xs=e.n.filter(n=>!n.x).map(n=>fc(n.f)*k);if(xs.length){const lo=Math.min(...xs),hi=Math.max(...xs);if(lo<nw.scrollLeft+30||hi>nw.scrollLeft+nw.clientWidth-30)nw.scrollTo({left:Math.max(0,(lo+hi)/2-nw.clientWidth/2),behavior:'smooth'})}}}
function stop(){playing=false;clearInterval(timer);cancelAnimationFrame(raf);play.lb=-1;const pb=$('#pb');if(pb)pb.innerHTML=IC.play;document.querySelectorAll('.tab .on').forEach(x=>x.classList.remove('on'));clearAnim()}
window.zmPlaying=()=>playing;

/* ---- mapa do braço ---- */
const SCALES={penta:['Pentatônica menor',[0,3,5,7,10]],pentaM:['Pentatônica maior',[0,2,4,7,9]],blues:['Blues',[0,3,5,6,7,10]],maior:['Escala maior',[0,2,4,5,7,9,11]],menor:['Menor natural',[0,2,3,5,7,8,10]],todas:['Todas as notas',[0,1,2,3,4,5,6,7,8,9,10,11]],...(CFG.escalas||{}),nota:['Só uma nota',[0]]};
let MP={sc:'penta',tom:9};try{Object.assign(MP,JSON.parse(localStorage.getItem('zm-'+CFG.key+'-map')||'{}'))}catch(e){}
let QZ=null;
function renderMapa(){
  const p=$('#pl');p.innerHTML='';
  p.append(ZM.el('h1',{text:'Mapa do braço'}),ZM.el('p',{class:'lead',text:'Veja onde estão as notas, as escalas e os arpejos nas '+NF+' casas. A partir da casa 12 as notas se repetem, uma oitava acima. Toque nas notas para ouvir.'}));
  const c=ZM.el('div',{class:'mapc'});const ss=ZM.el('select');for(const k in SCALES)ss.append(ZM.el('option',{value:k,text:SCALES[k][0]}));ss.value=MP.sc;
  const ts=ZM.el('select');ZM.NB.forEach((n,i)=>ts.append(ZM.el('option',{value:i,text:n})));ts.value=MP.tom;
  const sv=()=>{try{localStorage.setItem('zm-'+CFG.key+'-map',JSON.stringify(MP))}catch(e){}};
  ss.addEventListener('change',()=>{MP.sc=ss.value;MP.reg=0;sv();mapStop();drawMap()});ts.addEventListener('change',()=>{MP.tom=+ts.value;MP.reg=0;sv();mapStop();drawMap()});
  const rs=ZM.el('select',{id:'mreg'}),bp=ZM.el('input',{type:'number',id:'mbpm',min:40,max:200,value:MP.bpm||80,style:'width:76px'}),pb=ZM.el('button',{class:'btn pri',id:'mplay',text:'▶ Tocar a posição'});
  rs.addEventListener('change',()=>{MP.reg=+rs.value;sv();mapStop();drawMap()});bp.addEventListener('change',()=>{MP.bpm=Math.max(40,Math.min(200,+bp.value||80));bp.value=MP.bpm;sv()});pb.addEventListener('click',()=>MAPP?mapStop():mapPlay());
  c.append(ZM.el('label',{class:'lbl'},'Mostrar ',ss),ZM.el('label',{class:'lbl'},'Tom / nota ',ts),ZM.el('label',{class:'lbl',id:'mregw'},'Posição ',rs),ZM.el('label',{class:'lbl',id:'mbpmw'},bp,' BPM'),pb);p.append(c);
  FING.length=0;p.append(mkNeck());
  p.append(ZM.el('p',{class:'note',id:'mapInfo'}));
  const qz=ZM.el('div',{class:'qz',id:'qz'});p.append(ZM.el('h2',{text:'Teste: encontre a nota no braço',style:'font-size:22px'}),qz);qzIdle();
  let h='';for(let s=1;s<=NS;s++)for(let f=0;f<=NF;f++)h+=`<rect class="hz" data-s="${s}" data-f="${f}" x="${f?fx(f-1):NX0-34}" y="${sy(s)-SP/2}" width="${f?fx(f)-fx(f-1):34}" height="${SP}"/>`;$('#nhz').innerHTML=h;
  $('#nhz').addEventListener('pointerdown',e=>{const r=e.target.closest('.hz');if(!r)return;const s=+r.dataset.s,f=+r.dataset.f;amp();setTimbre(CFG.timbreMapa||'limpo');setEco(false,90);pluck(TUN[s]+f,ZM.now()+.01,.9,{});if(QZ)qzAnswer(s,f)});
  drawMap();
}
/* posições da escala: janelas de 5 casas que começam em cada nota da escala na corda mais grave */
function regions(){const iv=SCALES[MP.sc][1];if(iv.length<3||iv.length>8)return[];const out=[];for(let f=0;f<=Math.min(NF-4,15);f++){const pc=(TUN[NS]+f)%12;if(!iv.includes((pc-MP.tom+12)%12))continue;const a=Math.max(0,f-1),b=Math.min(NF,a+4);if(!out.some(r=>r[0]===a))out.push([a,b,f])}
  const rf=(MP.tom-TUN[NS]%12+12)%12,by={};for(const r of out){const k=r[2]%12,c=by[k];/* uma posição por nota: a que fica da tônica para cima */const inR=x=>x[2]>=rf-3&&x[2]<=rf+9;if(!c||(!inR(c)&&inR(r)))by[k]=r}
  return Object.values(by).sort((x,y)=>((x[2]-rf+24)%24)-((y[2]-rf+24)%24))}
function regNotes(r){const iv=SCALES[MP.sc][1],L=[];for(let s=NS;s>=1;s--)for(let f=r[0];f<=r[1];f++){const pc=(TUN[s]+f)%12;if(iv.includes((pc-MP.tom+12)%12))L.push({s,f,m:TUN[s]+f})}L.sort((a,b)=>a.m-b.m);return L.filter((n,i)=>!i||n.m!==L[i-1].m)}
let MAPP=null;
function mapPlay(){const R=regions(),r=R[MP.reg];if(!r)return;const L=regNotes(r),seq=L.concat(L.slice(0,-1).reverse());amp();setTimbre(CFG.timbreMapa||'limpo');setEco(false,90);
  const ac=ZM.ac(),sp=60/(MP.bpm||80)/2,t0=ac.currentTime+.12;seq.forEach((n,i)=>pluck(n.m,t0+i*sp,sp*.95,{}));
  MAPP={timers:seq.map((n,i)=>setTimeout(()=>animNotes([n],seq[i+1]?[seq[i+1]]:[],sp),(t0-ac.currentTime+i*sp)*1000))};MAPP.timers.push(setTimeout(mapStop,(t0-ac.currentTime+seq.length*sp)*1000+150));$('#mplay').textContent='■ Parar'}
function mapStop(){if(MAPP){MAPP.timers.forEach(clearTimeout);MAPP=null}clearAnim();const b=$('#mplay');if(b)b.textContent='▶ Tocar a posição'}
function drawMap(){const [nm,iv]=SCALES[MP.sc];let g='';
  const R=regions(),rs=$('#mreg');if(rs){rs.innerHTML='';R.forEach((r,i)=>rs.append(ZM.el('option',{value:i,text:(i+1)+'ª — casas '+r[0]+' a '+r[1]})));rs.append(ZM.el('option',{value:-1,text:'Todo o braço'}));if(MP.reg==null||MP.reg>=R.length)MP.reg=0;rs.value=MP.reg;const show=R.length>0;$('#mregw').hidden=!show;$('#mbpmw').hidden=!show;$('#mplay').hidden=!show||MP.reg<0}
  const reg=R.length&&MP.reg>=0?R[MP.reg]:null,inR=(f)=>!reg||(f>=reg[0]&&f<=reg[1]);
  const nw=$('#nwin');if(nw)nw.innerHTML=reg&&!QZ?`<rect class="win" x="${reg[0]?fx(reg[0]-1):NX0-42}" y="6" width="${fx(reg[1])-(reg[0]?fx(reg[0]-1):NX0-42)}" height="${NB-2}" rx="6"/>`:'';const cols=['#ffcf33','#7fd6ae','#9ec5ff','#f4a59d','#d6b4ff','#ffd8a8','#c8f0a0'];
  for(let s=1;s<=NS;s++)for(let f=0;f<=NF;f++){const pc=(TUN[s]+f)%12,d=(pc-MP.tom+12)%12;if(!iv.includes(d))continue;const root=d===0,col=root?'#e23b2e':(MP.sc==='todas'?(ZM.acid(pc)?'#9b9a95':'#e8e2d2'):cols[iv.indexOf(d)%cols.length]);
    g+=`<g class="mp${inR(f)?'':' out'}"><circle cx="${fc(f)}" cy="${sy(s)}" r="12" fill="${col}"/><text x="${fc(f)}" y="${sy(s)+4}" text-anchor="middle" ${root?'style="fill:#fff"':''}>${ZM.NL[pc].replace('#','♯')}</text></g>`}
  $('#nmap').innerHTML=QZ?'':g;$('#mapInfo').textContent=MP.sc==='nota'?'Todos os '+ZM.NB[MP.tom]+' do braço. Repare no desenho de oitava: duas cordas abaixo e duas casas à frente.':nm+' de '+ZM.NB[MP.tom]+': as notas vermelhas são a tônica ('+ZM.NB[MP.tom]+'). Use as tônicas como pontos de referência para ligar os desenhos.'}
function qzIdle(){const q=$('#qz');q.innerHTML='';q.append(ZM.el('p',{class:'note',text:'O app pede uma nota numa corda e você toca na casa certa. 10 perguntas, das casas 0 a 12.'}),ZM.el('button',{class:'btn pri',text:'Começar o teste',onclick:qzStart}))}
function qzStart(){mapStop();QZ={i:0,ok:0};$('#nmap').innerHTML='';const w=$('#nwin');if(w)w.innerHTML='';qzNext()}
function qzNext(){if(QZ.i>=10){const ok=QZ.ok;ZM.treino(CFG.treinoMapa,ok,10,ok*10,'0-12');QZ=null;drawMap();const q=$('#qz');q.innerHTML='';q.append(ZM.el('div',{class:'q',text:ok+'/10'}),ZM.el('div',{class:'res '+(ok>=7?'ok':'no'),text:ok>=9?'Excelente! Você conhece o braço.':ok>=7?'Muito bem!':'Continue treinando: comece pelas notas naturais da '+NS+'ª e da '+(NS-1)+'ª corda.'}),ZM.el('button',{class:'btn pri',text:'Fazer de novo',onclick:qzStart}));return}
  const s=ZM.rnd(1,NS);let pc;do pc=ZM.rnd(0,11);while(ZM.acid(pc)&&Math.random()<.6);QZ.s=s;QZ.pc=pc;QZ.lock=false;const q=$('#qz');q.innerHTML='';
  q.append(ZM.el('div',{class:'note',text:'Pergunta '+(QZ.i+1)+' de 10 · acertos: '+QZ.ok}),ZM.el('div',{class:'q',text:'Toque um '+ZM.NB[pc]+' na '+s+'ª corda'}),ZM.el('div',{class:'note',id:'qfb',text:'Use as casas 0 a 12.'}))}
function qzAnswer(s,f){if(QZ.lock)return;if(s!==QZ.s){$('#qfb').textContent='Essa é a '+s+'ª corda. Procure na '+QZ.s+'ª.';return}
  QZ.lock=true;const ok=(TUN[s]+f)%12===QZ.pc;if(ok)QZ.ok++;const right=(QZ.pc-TUN[s]%12+12)%12;
  $('#nmap').innerHTML=`<g class="mp"><circle cx="${fc(right)}" cy="${sy(s)}" r="11" fill="#1f9d6b"/><text x="${fc(right)}" y="${sy(s)+4}" text-anchor="middle" style="fill:#fff">${right}</text></g>`+(right+12<=NF?`<g class="mp"><circle cx="${fc(right+12)}" cy="${sy(s)}" r="11" fill="#1f9d6b"/><text x="${fc(right+12)}" y="${sy(s)+4}" text-anchor="middle" style="fill:#fff">${right+12}</text></g>`:'');
  $('#qfb').textContent=ok?'Certo! Casa '+f+'.':'Era a casa '+right+(right+12<=NF?' (ou '+(right+12)+')':'')+'.';$('#qfb').style.color=ok?'var(--grn)':'var(--err)';
  QZ.i++;setTimeout(()=>{if(QZ){$('#nmap').innerHTML='';qzNext()}},ok?900:1800)}
route();
