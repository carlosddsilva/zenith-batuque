/* Núcleo da Escola Harpa Cristã: leitura de MIDI, separação de vozes, cifra automática e nível */
const HC=(()=>{
const NS=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const NF=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const NSH=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
function parse(buf){
  const d=new Uint8Array(buf);let p=0;
  const u32=()=>((d[p++]<<24)|(d[p++]<<16)|(d[p++]<<8)|d[p++])>>>0,u16=()=>(d[p++]<<8)|d[p++];
  const id=()=>String.fromCharCode(d[p],d[p+1],d[p+2],d[p+3]);
  if(id()!=='MThd')throw new Error('Arquivo não é MIDI');
  p=4;const hl=u32();u16();const ntr=u16(),div=u16();p=8+hl;
  const tempos=[],tss=[],kss=[],notes=[];let maxTk=0;
  for(let t=0;t<ntr&&p+8<=d.length;){
    const cid=id();p+=4;const len=u32();const end=Math.min(p+len,d.length);
    if(cid!=='MTrk'){p=end;continue}
    t++;let tk=0,rs=0;const on=new Map();
    const vlq=()=>{let v=0,b;do{b=d[p++];v=(v<<7)|(b&127)}while(b&128&&p<end);return v};
    while(p<end){
      tk+=vlq();const st=d[p];
      if(st===0xFF){p++;const ty=d[p++],l=vlq();
        if(ty===0x51&&l>=3)tempos.push({tk,us:(d[p]<<16)|(d[p+1]<<8)|d[p+2]});
        else if(ty===0x58&&l>=2)tss.push({tk,n:d[p],d:2**d[p+1]});
        else if(ty===0x59&&l>=2)kss.push({tk,sf:(d[p]<<24)>>24,mi:d[p+1]});
        p+=l;if(ty===0x2F)break;continue}
      if(st===0xF0||st===0xF7){p++;p+=vlq();continue}
      if(st&0x80){rs=st;p++}
      const ty=rs&0xF0,ch=rs&15;
      if(ty===0xC0||ty===0xD0){p++;continue}
      const a=d[p++],b=d[p++];
      if(ty===0x90&&b>0){const k=ch*128+a;if(!on.has(k))on.set(k,[]);on.get(k).push({tk,v:b})}
      else if(ty===0x80||ty===0x90){const q=on.get(ch*128+a);if(q&&q.length){const s=q.shift();if(tk>s.tk){notes.push({tk:s.tk,dt:tk-s.tk,n:a,v:s.v,ch});maxTk=Math.max(maxTk,tk)}}}
    }
    p=end;
  }
  notes.sort((x,y)=>x.tk-y.tk||x.n-y.n);
  tempos.sort((x,y)=>x.tk-y.tk);
  if(!tempos.length||tempos[0].tk>0)tempos.unshift({tk:0,us:500000});
  // mapa de tempo: tick -> segundos
  const seg=[];let sec=0;
  tempos.forEach((t,i)=>{if(i)sec+=(t.tk-tempos[i-1].tk)*tempos[i-1].us/1e6/div;seg.push({tk:t.tk,s:sec,us:t.us})});
  const t2s=tk=>{let i=seg.length-1;while(i>0&&seg[i].tk>tk)i--;const g=seg[i];return g.s+(tk-g.tk)*g.us/1e6/div};
  const ts=tss[0]||{n:4,d:4},ks=kss[0]||null;
  const comp=ts.d===8&&ts.n%3===0&&ts.n>3;
  const beatTk=comp?div*1.5:div*4/ts.d, barTk=div*4*ts.n/ts.d;
  const bars=Math.max(1,Math.ceil((maxTk-1)/barTk));
  for(const n of notes){n.s=t2s(n.tk);n.du=t2s(n.tk+n.dt)-n.s}
  // vozes: S = mais aguda soando no ataque, B = mais grave, M = meio
  for(let i=0;i<notes.length;i++){
    const x=notes[i];let hi=true,lo=true;
    for(let j=i-1;j>=0&&j>=i-24;j--){const y=notes[j];if(y.tk+y.dt>x.tk+2&&y.tk<=x.tk){if(y.n>x.n)hi=false;if(y.n<x.n)lo=false}}
    for(let j=i+1;j<notes.length&&notes[j].tk-x.tk<=2;j++){const y=notes[j];if(y.n>x.n)hi=false;if(y.n<x.n)lo=false}
    x.vo=hi&&lo?(x.n>=58?'S':'B'):hi?'S':lo?'B':'M';
  }
  const key=ks?{sf:ks.sf,mi:ks.mi,pc:((ks.sf*7)%12+12+(ks.mi?9:0))%12}:guessKey(notes);
  const beats=[];for(let b=0;b*beatTk<bars*barTk;b++){const tk=b*beatTk;beats.push({tk,s:t2s(tk),bar:tk%barTk===0})}
  const bar0=[];for(let m=0;m<=bars;m++)bar0.push(t2s(m*barTk));
  const chords=detectChords(notes,beatTk,barTk,bars,key);
  for(const c of chords)c.s=t2s(c.tk);
  const bpm=Math.round(60e6/tempos[0].us*(comp?2/3:ts.d/4));
  return{div,ts,comp,key,notes,beats,bars,barTk,beatTk,bar0,chords,bpm,end:t2s(maxTk),t2s};
}
function guessKey(notes){
  const w=new Array(12).fill(0);for(const n of notes)w[n.n%12]+=n.dt;
  const maj=[0,2,4,5,7,9,11];let best=0,bs=-1;
  for(let k=0;k<12;k++){const s=maj.reduce((a,i)=>a+w[(k+i)%12],0)+w[k]*.5;if(s>bs){bs=s;best=k}}
  const sf=[0,-5,2,-3,4,-1,6,1,-4,3,-2,5][best];return{sf,mi:0,pc:best};
}
const TPL=[['',[0,4,7]],['m',[0,3,7]],['7',[0,4,7,10]],['m7',[0,3,7,10]],['°',[0,3,6]]];
function detectChords(notes,beatTk,barTk,bars,key){
  const scale=[0,2,4,5,7,9,11].map(i=>(key.pc+(key.mi?3:0)+i)%12);
  const out=[];let j=0;const total=bars*barTk;
  for(let a=0;a<total;a+=beatTk){
    const b=a+beatTk,w=new Array(12).fill(0);let bass=null,bassTk=1e9,sum=0;
    while(j<notes.length&&notes[j].tk+notes[j].dt<=a-barTk*2)j++;
    for(let i=j;i<notes.length&&notes[i].tk<b;i++){
      const x=notes[i],o=Math.min(b,x.tk+x.dt)-Math.max(a,x.tk);if(o<=0)continue;
      const wt=o*(x.vo==='B'?1.4:1);w[x.n%12]+=wt;sum+=wt;
      if(bass===null||x.n<bass||(x.n===bass&&x.tk<bassTk)){bass=x.n;bassTk=x.tk}
    }
    if(sum<beatTk*.3){out.push(null);continue}
    let best=null,bs=-1e9;
    for(let r=0;r<12;r++)for(const [q,iv] of TPL){
      if(iv.length===4&&w[(r+iv[3])%12]<sum*.18)continue;
      let s=0;for(let k=0;k<12;k++){const inC=iv.includes((k-r+12)%12);s+=inC?w[k]:-.6*w[k]}
      if(!w[r])s-=sum*.3;
      if(bass!==null&&bass%12===r)s+=sum*.12;
      if(scale.includes(r))s+=sum*.05;
      if(iv.length===4)s-=sum*.08;
      if(q==='°')s-=sum*.06;
      if(s>bs){bs=s;best={root:r,q,iv}}
    }
    best.bass=bass%12;out.push(best);
  }
  const key2=c=>c?c.root+c.q:'';
  for(let i=1;i<out.length-1;i++)if(out[i]&&out[i-1]&&out[i+1]&&key2(out[i-1])===key2(out[i+1])&&key2(out[i])!==key2(out[i-1]))out[i]={...out[i-1],bass:out[i].bass};
  const res=[];let prev=null;
  out.forEach((c,i)=>{
    const tk=Math.round(i*beatTk);
    if(!c){return}
    const nm=c.root+c.q+'/'+c.bass;
    if(!prev||prev.k!==nm){prev={k:nm};res.push({tk,root:c.root,q:c.q,iv:c.iv,bass:c.bass})}
  });
  return res;
}
function name(c,tr,flats){
  const N=flats?NF:NS,r=(c.root+tr+120)%12,b=(c.bass+tr+120)%12;
  let s=N[r]+c.q;if(b!==r&&c.iv.some(i=>(c.root+i)%12===c.bass))s+='/'+N[b];return s;
}
function isFlat(key,tr){const pc=(key.pc+tr+120)%12;return key.mi?[2,7,0,5,10,3].includes(pc):[5,10,3,8,1].includes(pc)}
function keyName(key,tr){const pc=(key.pc+tr+120)%12;return(isFlat(key,tr)?NF:NS)[pc]+(key.mi?'m':'')}
function stats(m){
  const mel=m.notes.filter(n=>n.vo==='S'),dur=Math.max(1,m.end);
  const names=new Set(m.chords.map(c=>c.root+c.q));
  const sc=[0,2,4,5,7,9,11].map(i=>(m.key.pc+(m.key.mi?3:0)+i)%12);
  const acc=m.notes.filter(n=>!sc.includes(n.n%12)).length/Math.max(1,m.notes.length);
  return{nps:mel.length/dur,distinct:names.size,changes:m.chords.length/Math.max(1,m.bars),sf:Math.abs(m.key.sf),acc};
}
return{parse,name,keyName,isFlat,stats,NS,NF};
})();
if(typeof module!=='undefined')module.exports=HC;
