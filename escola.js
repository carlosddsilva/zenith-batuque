/* Zenith Music — biblioteca comum das páginas de estudo:
   sons sintetizados, nomes de notas, diagramas de acorde, pauta, microfone (altura e ataques) e registro de treinos. */
(function(){
const ZM = window.ZM = {};
const NB = ['Dó','Dó♯','Ré','Ré♯','Mi','Fá','Fá♯','Sol','Sol♯','Lá','Lá♯','Si'];
const NL = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const NF = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
ZM.NB = NB; ZM.NL = NL; ZM.NF = NF;
ZM.nome = (m, cifra) => (cifra ? NL : NB)[((m % 12) + 12) % 12];
ZM.nomeOit = m => NB[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
ZM.A4 = 440;
ZM.mf = m => ZM.A4 * Math.pow(2, (m - 69) / 12);
ZM.fm = f => 69 + 12 * Math.log2(f / ZM.A4);
ZM.rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
ZM.pick = a => a[Math.floor(Math.random() * a.length)];
ZM.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- áudio ---------- */
let ac = null, out = null;
ZM.ac = () => {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    out = ac.createGain(); out.gain.value = .8; out.connect(comp); comp.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
};
ZM.out = () => (ZM.ac(), out);
ZM.now = () => ZM.ac().currentTime;
const ksCache = new Map();
function pluckBuf(f) {
  const k = Math.round(f * 10); if (ksCache.has(k)) return ksCache.get(k);
  const sr = ac.sampleRate, len = Math.floor(sr * 2.2), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0);
  const N = Math.max(2, Math.round(sr / f)), ring = new Float32Array(N);
  for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
  let p = 0, prev = 0;
  for (let i = 0; i < len; i++) { const v = ring[p]; const nv = .996 * .5 * (v + prev); prev = v; ring[p] = nv; d[i] = v; p = (p + 1) % N; }
  ksCache.set(k, b); return b;
}
/* toca uma nota: tipo 'piano' | 'violao' | 'orgao' | 'seno' */
ZM.tone = (m, t, dur = .8, tipo = 'piano', vel = .8, dest) => {
  ZM.ac(); t = t || ac.currentTime + .01; const f = ZM.mf(m), g = ac.createGain(); g.connect(dest || out);
  if (tipo === 'violao') {
    const s = ac.createBufferSource(); s.buffer = pluckBuf(f); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, f * 9);
    s.connect(lp); lp.connect(g); g.gain.setValueAtTime(vel * .9, t); g.gain.setTargetAtTime(0, t + Math.max(.3, dur), .25); s.start(t); s.stop(t + dur + 1.5); return;
  }
  const H = tipo === 'orgao' ? [[1, .6], [2, .35], [3, .2], [4, .12]] : tipo === 'seno' ? [[1, 1]] : [[1, .7], [2, .28], [3, .12], [4, .07], [5, .04]];
  for (const [h, a] of H) { const o = ac.createOscillator(); o.frequency.value = f * h * (1 + (h - 1) * .0007); const og = ac.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 1.2); }
  if (tipo === 'piano') { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * .5, t + .006); g.gain.setTargetAtTime(vel * .22, t + .01, .25); g.gain.setTargetAtTime(0, t + dur, .18); }
  else { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * .32, t + .03); g.gain.setValueAtTime(vel * .32, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + .08); }
};
ZM.chordPlay = (ms, t, dur = 1.4, tipo = 'piano', arp = 0, dest) => ms.forEach((m, i) => ZM.tone(m, (t || ZM.now() + .02) + i * arp, dur, tipo, .55, dest));
ZM.click = (t, forte, dest) => {
  ZM.ac(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = forte ? 1600 : 1000; o.connect(g); g.connect(dest || out);
  g.gain.setValueAtTime(forte ? .9 : .55, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); o.start(t); o.stop(t + .06);
};
/* canal de som que pode ser cortado na hora (notas já agendadas param de tocar) */
ZM.bus = () => { ZM.ac(); const g = ac.createGain(); g.connect(out); let vivo = true;
  return { d: g, stop() { if (!vivo) return; vivo = false; const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .04); setTimeout(() => { try { g.disconnect() } catch (e) {} }, 120) } } };
ZM.drum = (peca, t, dest, vel = 1) => {
  ZM.ac(); const g0 = ac.createGain(); g0.gain.value = vel; g0.connect(dest || out); const g = ac.createGain(); g.connect(g0);
  if (peca === 'tom') { const o = ac.createOscillator(); o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(110, t + .2); o.connect(g); g.gain.setValueAtTime(.8, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); o.start(t); o.stop(t + .45); return; }
  if (peca === 'prato') { const L = 1.2, b = ac.createBuffer(1, ac.sampleRate * L, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5000; s.connect(f); f.connect(g); g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + L); s.start(t); return; }
  if (peca === 'bumbo') { const o = ac.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + .12); o.connect(g); g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.start(t); o.stop(t + .4); return; }
  const len = peca === 'caixa' ? .2 : .06, b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = peca === 'caixa' ? 'bandpass' : 'highpass'; f.frequency.value = peca === 'caixa' ? 1800 : 7000;
  s.connect(f); f.connect(g); g.gain.setValueAtTime(peca === 'caixa' ? .8 : .35, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.start(t);
  if (peca === 'caixa') { const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = 190; o.connect(og); og.connect(g0); og.gain.setValueAtTime(.4, t); og.gain.exponentialRampToValueAtTime(.001, t + .1); o.start(t); o.stop(t + .12); }
};
/* converte o horário de um toque na tela para o relógio do áudio */
ZM.eventTime = ev => {
  ZM.ac();
  if (ac.getOutputTimestamp) { const ts = ac.getOutputTimestamp(); if (ts.performanceTime) return ts.contextTime + ((ev && ev.timeStamp ? ev.timeStamp : performance.now()) - ts.performanceTime) / 1000; }
  return ac.currentTime;
};

/* ---------- harmonia: ler, transpor e montar acordes a partir da cifra ---------- */
const PCN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
ZM.pcOf = n => { const m = /^([A-G])([#b♯♭]?)/.exec(n || ''); if (!m) return -1; return (PCN[m[1]] + (m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0) + 12) % 12; };
/* lê a cifra: devolve {root, iv (intervalos), bass, q (qualidade), name} ou null */
ZM.parseChord = name => {
  const m = /^([A-G][#b♯♭]?)([^/\s]*)(?:\/([A-G][#b♯♭]?))?$/.exec((name || '').trim()); if (!m) return null;
  const root = ZM.pcOf(m[1]); let q = m[2].replace(/[()]/g, '').replace('M7', 'maj7').replace('7M', 'maj7').replace('°', 'dim').replace('ø', 'm7b5').replace('+', 'aug');
  let iv;
  const minor = /^m(?!aj)/.test(q), base = minor ? [0, 3, 7] : [0, 4, 7];
  if (/^dim7?/.test(q)) iv = q.startsWith('dim7') ? [0, 3, 6, 9] : [0, 3, 6];
  else if (/^aug/.test(q)) iv = [0, 4, 8];
  else if (/m7b5|m7\(?b5/.test(q)) iv = [0, 3, 6, 10];
  else iv = base.slice();
  if (/sus4|^4$|^7?sus$|^74|^7\(?4/.test(q.replace(/^m/, ''))) iv = [0, 5, 7].concat(iv.filter(x => x > 7));
  if (/sus2/.test(q)) iv = [0, 2, 7];
  if (/maj7/.test(q)) iv.push(11); else if (/7/.test(q) && !/dim7|m7b5/.test(q)) iv.push(10);
  if (/^m?(9|11|13)/.test(q) && !iv.includes(10) && !iv.includes(11)) iv.push(10);
  if (/6/.test(q) && !/b6/.test(q)) iv.push(9);
  if (/9|add9|2(?!.*sus)/.test(q.replace('sus2', ''))) iv.push(14);
  if (/11/.test(q)) iv.push(17);
  if (/b5/.test(q) && !/m7b5/.test(q)) iv = iv.map(x => x === 7 ? 6 : x);
  if (/#5|5#/.test(q)) iv = iv.map(x => x === 7 ? 8 : x);
  iv = [...new Set(iv)].sort((a, b) => a - b);
  return { root, iv, bass: m[3] ? ZM.pcOf(m[3]) : root, q, name: name.trim() };
};
/* transpõe a cifra n semitons; flat = usar bemóis */
ZM.transpose = (name, n, flat) => {
  const sh = r => { const pc = (ZM.pcOf(r) + n + 120) % 12; return (flat ? NF : NL)[pc]; };
  return String(name).replace(/^([A-G][#b♯♭]?)/, r => sh(r)).replace(/\/([A-G][#b♯♭]?)/, (x, r) => '/' + sh(r));
};
/* tons que costumam ser escritos com bemol */
ZM.usaBemol = tom => ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm'].includes(tom);
/* notas do acorde no piano: mão direita perto de `centro`, mão esquerda com o baixo */
ZM.voicing = (ch, centro = 64, inv) => {
  if (typeof ch === 'string') ch = ZM.parseChord(ch); if (!ch) return { R: [], L: [] };
  const pcs = ch.iv.filter(x => x < 12).map(x => (ch.root + x) % 12).concat(ch.iv.filter(x => x >= 12).map(x => (ch.root + x) % 12));
  let best = null;
  for (let s = centro - 8; s <= centro + 4; s++) { if (!pcs.includes(((s % 12) + 12) % 12)) continue;
    const R = [s]; for (let k = 1; k < 12 && R.length < Math.min(4, pcs.length); k++) { const m = s + k; if (pcs.includes(m % 12) && !R.some(x => x % 12 === m % 12)) R.push(m); }
    const avg = R.reduce((a, b) => a + b, 0) / R.length, sc = Math.abs(avg - centro) + (R.length < Math.min(3, pcs.length) ? 50 : 0);
    if (!best || sc < best[0]) best = [sc, R]; }
  let L = 36 + ch.bass; if (L > 47) L -= 12;
  return { R: best ? best[1] : [], L: [L], bass: L };
};
/* acorde de violão em notas (para a banda virtual): usa o desenho conhecido ou monta um em posição aberta */
ZM.guitarVoicing = ch => { if (typeof ch === 'string') ch = ZM.parseChord(ch); if (!ch) return [];
  const nm = ZM.NL[ch.root] + (ch.iv.includes(3) && !ch.iv.includes(4) ? 'm' : '') + (ch.iv.includes(10) ? '7' : '');
  if (ZM.ACORDES[nm] && ch.bass === ch.root) return ZM.chordMidis(nm);
  const v = ZM.voicing(ch, 58); return [40 + ((ch.bass - 4 + 12) % 12)].concat(v.R); };

/* reconhece cifras escritas no texto e extrai a ordem dos acordes de uma música */
ZM.CH_RE = /^[A-G][#b]?(?:maj|min|m|M|dim|aug|sus|add|°|ø|\+|-)*(?:\d{1,2})?(?:M|maj|sus\d?|add\d{1,2}|\d{1,2}|\([#b+\-]?\d{1,2}(?:[,/][#b+\-]?\d{1,2})*\)|[#b+\-]\d{1,2})*(?:\/[A-G][#b]?)?$/;
ZM.isChord = t => ZM.CH_RE.test(t) && !!ZM.parseChord(t.replace(/[()]/g, '').replace(/M(?=$|\d|\/)/, 'maj'));
/* limpa caracteres invisíveis e símbolos que vêm de PDF, Word ou sites (♯ ♭ º, espaços especiais) */
ZM.normCifra = c => String(c || '').replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').replace(/[\u00a0\u2000-\u200a\u202f\u3000\t]/g, ' ').replace(/♯/g, '#').replace(/♭/g, 'b').replace(/º/g, '°').replace(/\r\n?/g, '\n');
ZM.cifraAcordes = cifra => { const out = [], LS = ZM.normCifra(cifra).split('\n'), TAB = x => /^\s*[A-Ga-g][#b]?\s*\|[-0-9hpbr\/\\~x|() ]{6,}/.test(x);
  for (let li = 0; li < LS.length; li++) { const l = LS[li];
    if (TAB(l)) continue;
    /* acordes escritos em cima de uma tablatura repetem o que já está na linha [Solo]/[Interlúdio]: não conta duas vezes */
    { let k = li + 1; while (k < LS.length && !LS[k].trim()) k++; if (k < LS.length && TAB(LS[k])) continue; }
    if (/^\s*\[[^\]]+\]\s*$/.test(l) && !ZM.isChord(l.trim().slice(1, -1))) continue;
    const br = [...l.matchAll(/\[([^\]]+)\]/g)].map(m => m[1]).filter(ZM.isChord);
    if (br.length) { out.push(...br); continue; }
    /* tira rótulos de parte ("[Intro]", "Refrão:", "Solo -") e marcas de repetição ("(2x)", "x3") antes de ler os acordes */
    let ln = l.replace(/^\s*\[[^\]]*\]\s*/, m => ZM.isChord(m.trim().slice(1, -1)) ? m : ' ').replace(/^\s*[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9 ]{1,24}\s*[:\-–]\s+/, m => ZM.isChord(m.replace(/[:\-–\s]/g, '')) ? m : ' ').replace(/\(?\b[x×]?\d{1,2}\s?[x×]\)?|\(?\b[x×]\d{1,2}\b\)?/gi, ' ');
    const t = ln.trim().split(/\s+/).map(x => { const o = (x.match(/\(/g) || []).length, c = (x.match(/\)/g) || []).length; return o === c ? x : x.replace(/^\(+/, '').replace(/\)+$/, '') }).filter(Boolean); if (t.length && t.every(x => ZM.isChord(x) || /^[|%x\-–/.]+$/.test(x)) && t.some(ZM.isChord)) out.push(...t.filter(ZM.isChord)); }
  return out.filter((c, i) => i === 0 || c !== out[i - 1]); };

/* ---------- acordes de violão ---------- */
/* casas da 6ª (Mi grave) para a 1ª corda; -1 = não tocar; dedos 0 = solta */
ZM.ACORDES = {
  'C': { c: [-1, 3, 2, 0, 1, 0], d: [0, 3, 2, 0, 1, 0] }, 'D': { c: [-1, -1, 0, 2, 3, 2], d: [0, 0, 0, 1, 3, 2] },
  'Dm': { c: [-1, -1, 0, 2, 3, 1], d: [0, 0, 0, 2, 3, 1] }, 'E': { c: [0, 2, 2, 1, 0, 0], d: [0, 2, 3, 1, 0, 0] },
  'Em': { c: [0, 2, 2, 0, 0, 0], d: [0, 2, 3, 0, 0, 0] }, 'F': { c: [1, 3, 3, 2, 1, 1], d: [1, 3, 4, 2, 1, 1], pestana: 1 },
  'Fsimp': { c: [-1, -1, 3, 2, 1, 1], d: [0, 0, 3, 2, 1, 1], nome: 'F (simplificado)' }, 'G': { c: [3, 2, 0, 0, 0, 3], d: [2, 1, 0, 0, 0, 3] },
  'A': { c: [-1, 0, 2, 2, 2, 0], d: [0, 0, 1, 2, 3, 0] }, 'Am': { c: [-1, 0, 2, 2, 1, 0], d: [0, 0, 2, 3, 1, 0] },
  'B7': { c: [-1, 2, 1, 2, 0, 2], d: [0, 2, 1, 3, 0, 4] }, 'E7': { c: [0, 2, 0, 1, 0, 0], d: [0, 2, 0, 1, 0, 0] },
  'A7': { c: [-1, 0, 2, 0, 2, 0], d: [0, 0, 2, 0, 3, 0] }, 'D7': { c: [-1, -1, 0, 2, 1, 2], d: [0, 0, 0, 2, 1, 3] },
  'G7': { c: [3, 2, 0, 0, 0, 1], d: [3, 2, 0, 0, 0, 1] }, 'C7': { c: [-1, 3, 2, 3, 1, 0], d: [0, 3, 2, 4, 1, 0] },
  'Bm': { c: [-1, 2, 4, 4, 3, 2], d: [0, 1, 3, 4, 2, 1], pestana: 2 },
  'Gm': { c: [3, 5, 5, 3, 3, 3], d: [1, 3, 4, 1, 1, 1], pestana: 3 }, 'C#m': { c: [-1, 4, 6, 6, 5, 4], d: [0, 1, 3, 4, 2, 1], pestana: 4 },
  'F#m': { c: [2, 4, 4, 2, 2, 2], d: [1, 3, 4, 1, 1, 1], pestana: 2 }, 'Bb': { c: [-1, 1, 3, 3, 3, 1], d: [0, 1, 2, 3, 4, 1], pestana: 1 }
};
ZM.TUNING = [40, 45, 50, 55, 59, 64];
ZM.chordMidis = n => { const a = ZM.ACORDES[n]; return a ? a.c.map((f, i) => f < 0 ? null : ZM.TUNING[i] + f).filter(x => x !== null) : []; };
ZM.chordSvg = n => {
  const a = ZM.ACORDES[n]; if (!a) return '';
  const minF = Math.min(...a.c.filter(f => f > 0)), base = Math.max(...a.c) > 4 ? minF : 1, W = 132, H = 172, x0 = 22, y0 = 46, dx = 18, dy = 24;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="zm-ch" role="img" aria-label="Acorde ${a.nome || n}"><text x="${W / 2}" y="15" text-anchor="middle" class="t">${a.nome || n}</text>`;
  for (let i = 0; i < 6; i++) s += `<line x1="${x0 + i * dx}" y1="${y0}" x2="${x0 + i * dx}" y2="${y0 + 5 * dy}" class="l"/>`;
  for (let j = 0; j <= 5; j++) s += `<line x1="${x0}" y1="${y0 + j * dy}" x2="${x0 + 5 * dx}" y2="${y0 + j * dy}" class="${j === 0 && base === 1 ? 'nut' : 'l'}"/>`;
  if (base > 1) s += `<text x="${x0 + 5 * dx + 6}" y="${y0 + dy * .7}" class="b">${base}ª</text>`;
  if (a.pestana) { const ff = a.pestana - base + 1; s += `<rect x="${x0 - 6}" y="${y0 + (ff - .5) * dy - 7}" width="${5 * dx + 12}" height="14" rx="7" class="dot"/>`; }
  a.c.forEach((f, i) => {
    const x = x0 + i * dx;
    if (f < 0) s += `<text x="${x}" y="${y0 - 8}" text-anchor="middle" class="o">×</text>`;
    else if (f === 0) s += `<circle cx="${x}" cy="${y0 - 12}" r="5" class="op"/>`;
    else if (!(a.pestana && f === a.pestana && a.d[i] === 1)) { const y = y0 + (f - base + .5) * dy; s += `<circle cx="${x}" cy="${y}" r="8.5" class="dot"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" class="f">${a.d[i] || ''}</text>`; }
  });
  return s + '</svg>';
};

/* ---------- pauta ---------- */
/* índice diatônico: C4 = 28 (oitava*7 + letra) */
const DIA = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], ACI = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
ZM.dia = m => Math.floor(m / 12 - 1) * 7 + DIA[((m % 12) + 12) % 12];
ZM.acid = m => ACI[((m % 12) + 12) % 12];
ZM.diaMidi = d => { const o = Math.floor(d / 7), l = ((d % 7) + 7) % 7; return (o + 1) * 12 + [0, 2, 4, 5, 7, 9, 11][l]; };
ZM.LETRA = ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'];
function clef(tipo, x, y, s) {
  if (tipo === 'sol') {
    const P = (a, b) => (x + a * s).toFixed(1) + ',' + (y + b * s).toFixed(1);
    return `<path class="zm-clef" d="M${P(.35, -4.3)} C${P(1.5, -3.3)} ${P(1.3, -1.7)} ${P(-.6, -.4)} C${P(-1.7, .4)} ${P(-1.35, 1.8)} ${P(.1, 1.85)} C${P(1.35, 1.9)} ${P(1.6, .35)} ${P(.55, -.2)} C${P(-.25, -.6)} ${P(-.85, .3)} ${P(-.2, .85)} M${P(.35, -4.3)} C${P(-.5, -3.2)} ${P(-.2, -1)} ${P(.15, 3.4)} C${P(.2, 4.4)} ${P(-1, 4.5)} ${P(-1.05, 3.7)}" fill="none" stroke-width="${(s * .2).toFixed(1)}" stroke-linecap="round"/><circle class="zm-clefd" cx="${x - .72 * s}" cy="${y + 3.68 * s}" r="${.38 * s}"/>`;
  }
  const P = (a, b) => (x + a * s).toFixed(1) + ',' + (y + b * s).toFixed(1);
  return `<circle class="zm-clefd" cx="${x - .7 * s}" cy="${y - .15 * s}" r="${.36 * s}"/><path class="zm-clef" d="M${P(-1, -.2)} C${P(-1, -1.3)} ${P(1.05, -1.4)} ${P(1.05, .15)} C${P(1.05, 1.6)} ${P(-.1, 2.7)} ${P(-1.05, 3.05)}" fill="none" stroke-width="${(s * .22).toFixed(1)}" stroke-linecap="round"/><circle class="zm-clefd" cx="${x + 1.55 * s}" cy="${y - .5 * s}" r="${.17 * s}"/><circle class="zm-clefd" cx="${x + 1.55 * s}" cy="${y + .5 * s}" r="${.17 * s}"/>`;
}
/* desenha notas na pauta; notas = [{m, cor}] ; clave 'sol' | 'fa' */
ZM.staffSvg = (notas, o = {}) => {
  const s = o.s || 12, cl = o.clave || 'sol', W = o.w || 320, top = o.top || 5 * s, H = top + 4 * s + 5 * s;
  const bottomD = cl === 'sol' ? 30 : 18, bot = top + 4 * s; let g = '';
  for (let i = 0; i < 5; i++) g += `<line x1="4" x2="${W - 4}" y1="${top + i * s}" y2="${top + i * s}" class="zm-sl"/>`;
  g += clef(cl, 4 + 2 * s, cl === 'sol' ? top + 3 * s : top + s, s);
  const x0 = 4 + 5 * s, step = notas.length > 1 ? Math.min(5 * s, (W - x0 - 2 * s) / notas.length) : 0;
  notas.forEach((n, i) => {
    const d = ZM.dia(n.m) - (n.sust === false ? 0 : 0), x = notas.length > 1 ? x0 + s * 1.5 + i * step : (x0 + W) / 2, y = bot - (d - bottomD) * s / 2, c = n.cor ? ` style="fill:${n.cor};stroke:${n.cor}"` : '';
    for (let k = bottomD - 2; k >= d; k -= 2) if ((bottomD - k) % 2 === 0) g += `<line x1="${x - s * 1.1}" x2="${x + s * 1.1}" y1="${bot - (k - bottomD) * s / 2}" y2="${bot - (k - bottomD) * s / 2}" class="zm-sl"/>`;
    for (let k = bottomD + 10; k <= d; k += 2) g += `<line x1="${x - s * 1.1}" x2="${x + s * 1.1}" y1="${bot - (k - bottomD) * s / 2}" y2="${bot - (k - bottomD) * s / 2}" class="zm-sl"/>`;
    if (ZM.acid(n.m)) g += `<text x="${x - s * 1.6}" y="${y + s * .45}" class="zm-acc" font-size="${s * 1.5}"${c}>♯</text>`;
    const up = d < bottomD + 4;
    g += `<ellipse cx="${x}" cy="${y}" rx="${s * .66}" ry="${s * .46}" transform="rotate(-20 ${x} ${y})" class="zm-nh"${c}/>`;
    if (!o.semHaste) g += `<line x1="${up ? x + s * .6 : x - s * .6}" x2="${up ? x + s * .6 : x - s * .6}" y1="${y}" y2="${up ? y - 3.4 * s : y + 3.4 * s}" class="zm-st"${c}/>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="zm-staff" role="img" aria-label="${o.label || 'Pauta'}">${g}</svg>`;
};

/* ---------- microfone ---------- */
ZM.mic = async (fft = 4096) => {
  ZM.ac();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const src = ac.createMediaStreamSource(stream), an = ac.createAnalyser(); an.fftSize = fft; src.connect(an);
  return { stream, src, an, buf: new Float32Array(an.fftSize), stop() { stream.getTracks().forEach(t => t.stop()); try { src.disconnect(); } catch (e) {} } };
};
/* detecção de altura (YIN) — devolve frequência em Hz ou 0 */
ZM.pitch = (buf, sr, fmin = 60, fmax = 1300) => {
  let rms = 0; for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i]; rms = Math.sqrt(rms / buf.length);
  if (rms < .008) return { f: 0, rms };
  const tMin = Math.floor(sr / fmax), tMax = Math.min(Math.floor(sr / fmin), buf.length - 1024), W = Math.min(1024, buf.length - tMax);
  const d = new Float32Array(tMax + 2); let run = 0; d[0] = 1;
  for (let t = 1; t <= tMax + 1; t++) { let s = 0; for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + t]; s += x * x; } run += s; d[t] = run ? s * t / run : 1; }
  let tau = -1;
  for (let t = Math.max(2, tMin); t <= tMax; t++) if (d[t] < .13) { while (t + 1 <= tMax && d[t + 1] < d[t]) t++; tau = t; break; }
  if (tau < 0) { let mi = 1, mt = -1; for (let t = Math.max(2, tMin); t <= tMax; t++) if (d[t] < mi) { mi = d[t]; mt = t; } if (mi > .3) return { f: 0, rms }; tau = mt; }
  const a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a - 2 * b + c, sh = den ? (a - c) / (2 * den) : 0;
  return { f: sr / (tau + sh), rms, conf: 1 - b };
};
/* detecção de altura de precisão para o afinador: reduz a taxa de amostragem (mais rápido e
   janela que cobre pelo menos 2 ciclos mesmo no Mi grave do baixo), YIN com limiar mais rígido */
ZM.pitchHQ = (buf, sr, fmin = 60, fmax = 1400, thr = .12) => {
  let rms = 0; for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i]; rms = Math.sqrt(rms / buf.length);
  if (rms < .006) return { f: 0, rms, conf: 0 };
  const D = fmin < 50 ? 4 : 2, n = Math.floor(buf.length / D), x = new Float32Array(n);
  for (let i = 0, k = 0; i < n; i++) { let s = 0; for (let j = 0; j < D; j++) s += buf[k++]; x[i] = s / D; }
  const sr2 = sr / D, tMin = Math.max(2, Math.floor(sr2 / fmax)), tMax = Math.min(Math.ceil(sr2 / fmin) + 2, Math.floor(n / 3));
  const W = Math.min(n - tMax - 1, Math.max(2 * tMax, 1024));
  const d = new Float32Array(tMax + 2); let run = 0; d[0] = 1;
  for (let t = 1; t <= tMax + 1; t++) { let s = 0; for (let i = 0; i < W; i++) { const v = x[i] - x[i + t]; s += v * v; } run += s; d[t] = run ? s * t / run : 1; }
  let tau = -1;
  for (let t = tMin; t <= tMax; t++) if (d[t] < thr) { while (t + 1 <= tMax && d[t + 1] < d[t]) t++; tau = t; break; }
  if (tau < 0) { if (thr < .2) return { f: 0, rms, conf: 0 }; let mi = 1; for (let t = tMin; t <= tMax; t++) if (d[t] < mi) { mi = d[t]; tau = t; } if (mi > thr + .12) return { f: 0, rms, conf: 0 }; }
  const conf = 1 - d[tau];
  /* refino na resolução original: diferença bruta (sem normalizar) em volta do período achado */
  const T0 = tau * D, W0 = Math.min(buf.length - T0 - D - 3, W * D), lo = Math.max(2, T0 - D - 1), hi = T0 + D + 1, e = {};
  for (let t = lo - 1; t <= hi + 1; t++) { let s2 = 0; for (let i = 0; i < W0; i++) { const v = buf[i] - buf[i + t]; s2 += v * v; } e[t] = s2; }
  let bt = lo; for (let t = lo; t <= hi; t++) if (e[t] < e[bt]) bt = t;
  const a = e[bt - 1], b = e[bt], c = e[bt + 1], den = a - 2 * b + c, sh = den > 0 ? Math.max(-.5, Math.min(.5, (a - c) / (2 * den))) : 0;
  return { f: sr / (bt + sh), rms, conf };
};
/* ataques (palmas, batidas, notas) pelo microfone com precisão de amostra; cb(tempoNoRelogioDoAudio) */
const WK = `class O extends AudioWorkletProcessor{constructor(){super();this.slow=1e-4;this.last=-1;this.port.onmessage=e=>{this.th=e.data.th||6};this.th=6}
process(i){const x=i[0]&&i[0][0];if(!x)return true;let e=0;for(let k=0;k<x.length;k++)e+=x[k]*x[k];e/=x.length;
const t=currentTime;if(e>this.slow*this.th&&e>2e-4&&t-this.last>.09){let k=0;const lim=Math.sqrt(this.slow*this.th);while(k<x.length&&Math.abs(x[k])<lim)k++;this.last=t+k/sampleRate;this.port.postMessage({t:this.last,e})}
this.slow=this.slow*.97+e*.03;return true}}registerProcessor('zm-onset',O)`;
ZM.onsets = async (mic, cb) => {
  if (!ac.audioWorklet) throw new Error('sem worklet');
  if (!ZM._wk) { ZM._wk = ac.audioWorklet.addModule(URL.createObjectURL(new Blob([WK], { type: 'text/javascript' }))); }
  await ZM._wk;
  const n = new AudioWorkletNode(ac, 'zm-onset'); n.port.onmessage = e => cb(e.data.t, e.data.e);
  const sink = ac.createGain(); sink.gain.value = 0; mic.src.connect(n); n.connect(sink); sink.connect(ac.destination);
  return { node: n, stop() { try { mic.src.disconnect(n); n.disconnect(); } catch (e) {} } };
};
ZM.latencia = () => { try { return +(localStorage.getItem('zm-lat') || 0); } catch (e) { return 0; } };
ZM.setLatencia = v => { try { localStorage.setItem('zm-lat', String(v)); } catch (e) {} };

/* ---------- registro de treinos ---------- */
ZM.treino = async (tipo, acertos, total, pontos, nivel) => {
  try { const r = await fetch('/api/atividades/treino', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo, acertos, total, pontos, nivel }) }); return r.ok ? r.json() : null; } catch (e) { return null; }
};
ZM.atividades = async () => { try { const r = await fetch('/api/atividades'); return r.ok ? r.json() : null; } catch (e) { return null; } };
ZM.$ = (q, el) => (el || document).querySelector(q);
ZM.el = (tag, attrs, ...kids) => { const e = document.createElement(tag); for (const k in attrs || {}) { if (k === 'class') e.className = attrs[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); } for (const c of kids) if (c != null) e.append(c); return e; };
})();
