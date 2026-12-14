'use strict';
/* Zenith Music — servidor do app com cadastro de alunos e controle de acesso.
   Sem dependências externas: Node 22 (http, crypto, fs). Dados em DATA_DIR/db.json. */
const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');

const PORT = +process.env.PORT || 8080;
const PUBLIC = path.resolve(process.env.PUBLIC_DIR || path.join(__dirname, '..'));
const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
const DBF = path.join(DATA, 'db.json');
const SESSION_DAYS = 30;
const HERE = __dirname;

/* ---------------- banco (arquivo JSON com gravação atômica) ---------------- */
fs.mkdirSync(DATA, { recursive: true });
let db = { users: [], sessions: [], progress: {}, practice: {}, tasks: [], taskDone: {}, atividades: {}, config: {}, midia: { colecoes: [], itens: [] }, turmas: [] };
try { db = { ...db, ...JSON.parse(fs.readFileSync(DBF, 'utf8')) }; } catch (e) { /* primeiro uso */ }
for (const k of ['progress', 'practice', 'taskDone', 'atividades', 'config']) if (!db[k] || typeof db[k] !== 'object') db[k] = {};
if (!Array.isArray(db.tasks)) db.tasks = [];
if (!db.midia || !Array.isArray(db.midia.colecoes)) db.midia = { colecoes: [], itens: [] };
if (!Array.isArray(db.turmas)) db.turmas = [];
if (!Array.isArray(db.musicas)) db.musicas = [];
if (!Array.isArray(db.listas)) db.listas = [];
let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    const tmp = DBF + '.tmp';
    await fsp.writeFile(tmp, JSON.stringify(db));
    await fsp.rename(tmp, DBF);
  }, 150);
}
function flushSync() { try { fs.writeFileSync(DBF + '.tmp', JSON.stringify(db)); fs.renameSync(DBF + '.tmp', DBF); } catch (e) {} }
process.on('SIGTERM', () => { flushSync(); process.exit(0); });
process.on('SIGINT', () => { flushSync(); process.exit(0); });

const admins = () => db.users.filter(u => u.papel === 'admin');
let SETUP_CODE = null;
function ensureSetupCode() {
  if (admins().length) { SETUP_CODE = null; return; }
  if (!SETUP_CODE) SETUP_CODE = String(crypto.randomInt(100000, 999999));
  console.log('================================================');
  console.log(' Nenhum administrador cadastrado.');
  console.log(' Abra /login e use o código de configuração: ' + SETUP_CODE);
  console.log('================================================');
}

/* ---------------- senhas e sessões ---------------- */
function hashPass(p) {
  const salt = crypto.randomBytes(16);
  return 's1$' + salt.toString('hex') + '$' + crypto.scryptSync(p, salt, 64).toString('hex');
}
function checkPass(p, stored) {
  try {
    const [, s, h] = stored.split('$');
    const a = crypto.scryptSync(String(p), Buffer.from(s, 'hex'), 64), b = Buffer.from(h, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch (e) { return false; }
}
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
function tempPass() {
  const A = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = ''; for (let i = 0; i < 8; i++) s += A[crypto.randomInt(A.length)];
  return s;
}
const today = () => new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10); // horário de Cuiabá
function expired(u) { return u.papel !== 'admin' && u.validade && u.validade < today(); }

function parseCookies(req) {
  const o = {};
  (req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return o;
}
function isHttps(req) { return (req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https'; }
function setCookie(req, res, val, maxAge) {
  res.setHeader('Set-Cookie', 'zb=' + val + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge + (isHttps(req) ? '; Secure' : ''));
}
function currentUser(req) {
  const tok = parseCookies(req).zb;
  if (!tok) return null;
  const h = sha(tok), s = db.sessions.find(x => x.h === h);
  if (!s || s.exp < Date.now()) return null;
  const u = db.users.find(x => x.id === s.uid);
  if (!u || !u.ativo || expired(u)) return null;
  if (Date.now() - (s.seen || 0) > 5 * 60e3) { s.seen = Date.now(); u.ultimoAcesso = new Date().toISOString(); save(); }
  req.session = s;
  return u;
}
function newSession(req, res, u) {
  const mine = db.sessions.filter(s => s.uid === u.id).sort((a, b) => a.seen - b.seen);
  const max = u.papel === 'admin' ? 10 : Math.max(1, u.maxAparelhos || 2);
  while (mine.length >= max) { const old = mine.shift(); db.sessions = db.sessions.filter(s => s !== old); }
  const tok = crypto.randomBytes(32).toString('base64url');
  db.sessions.push({ h: sha(tok), uid: u.id, criado: Date.now(), seen: Date.now(), exp: Date.now() + SESSION_DAYS * 864e5, ua: String(req.headers['user-agent'] || '').slice(0, 160) });
  u.ultimoAcesso = new Date().toISOString(); u.acessos = (u.acessos || 0) + 1;
  save();
  setCookie(req, res, tok, SESSION_DAYS * 86400);
}
/* ---------------- backup ---------------- */
const BKDIR = path.join(DATA, 'backups');
fs.mkdirSync(BKDIR, { recursive: true });
const KEEP = 30;
function snapshot(motivo) { return { app: 'zenith-batuque', versao: 2, criado: new Date().toISOString(), motivo, users: db.users, progress: db.progress, practice: db.practice, tasks: db.tasks, taskDone: db.taskDone, atividades: db.atividades, config: db.config, midia: db.midia, turmas: db.turmas, musicas: db.musicas, listas: db.listas, gravacoes: db.gravacoes, aulas: db.aulas, avisos: db.avisos }; }
function writeBackup(motivo) {
  const stamp = new Date(Date.now() - 4 * 3600e3).toISOString().replace(/[:T.]/g, '-').slice(0, 23);
  const name = 'backup-' + stamp + '-' + motivo + '.json';
  fs.writeFileSync(path.join(BKDIR, name), JSON.stringify(snapshot(motivo)));
  const all = fs.readdirSync(BKDIR).filter(f => f.endsWith('.json')).sort();
  while (all.length > KEEP) fs.unlinkSync(path.join(BKDIR, all.shift()));
  return name;
}
function listBackups() {
  return fs.readdirSync(BKDIR).filter(f => /^backup-[\w-]+\.json$/.test(f)).sort().reverse().map(f => {
    const st = fs.statSync(path.join(BKDIR, f)); let n = 0;
    try { n = JSON.parse(fs.readFileSync(path.join(BKDIR, f), 'utf8')).users.length; } catch (e) {}
    return { arquivo: f, tamanho: st.size, criado: st.mtime.toISOString(), cadastros: n, motivo: (f.match(/-(diario|manual|antes-restaurar)\.json$/) || [])[1] || '' };
  });
}
function dailyBackup() {
  if (!db.users.length) return;
  const day = today();
  if (!fs.readdirSync(BKDIR).some(f => f.startsWith('backup-' + day) && f.endsWith('-diario.json'))) writeBackup('diario');
}
function validUsers(arr) {
  if (!Array.isArray(arr)) return 'O arquivo não tem a lista de cadastros.';
  const seen = new Set();
  for (const u of arr) {
    if (!u || typeof u !== 'object' || !u.id || !u.login || !u.nome || typeof u.senha !== 'string' || !u.senha.startsWith('s1$')) return 'Há um cadastro incompleto no arquivo.';
    if (seen.has(u.login)) return 'O usuário ' + u.login + ' aparece repetido.';
    seen.add(u.login);
  }
  if (!arr.some(u => u.papel === 'admin' && u.ativo !== false)) return 'O backup não tem nenhum administrador ativo.';
  return null;
}
function restoreUsers(arr, modo, extra) {
  writeBackup('antes-restaurar');
  const pick = u => ({ id: String(u.id), nome: clean(u.nome), login: clean(u.login, 80).toLowerCase(), tel: clean(u.tel, 30), papel: ['admin', 'professor'].includes(u.papel) ? u.papel : 'aluno', instrumentos: Array.isArray(u.instrumentos) ? u.instrumentos.filter(k => MODULOS[k]) : [], criadoPor: u.criadoPor || '', senha: u.senha, ativo: u.ativo !== false, validade: validDate(u.validade || ''), maxAparelhos: Math.min(10, Math.max(1, +u.maxAparelhos || 2)), obs: clean(u.obs, 500), criado: u.criado || new Date().toISOString(), trocarSenha: !!u.trocarSenha, ultimoAcesso: u.ultimoAcesso || null, acessos: +u.acessos || 0 });
  let add = 0;
  if (modo === 'mesclar') {
    for (const u of arr) if (!db.users.some(z => z.login === String(u.login).toLowerCase() || z.id === u.id)) {
      db.users.push(pick(u)); add++;
      if (extra) { if (extra.progress && extra.progress[u.id]) db.progress[u.id] = extra.progress[u.id]; if (extra.practice && extra.practice[u.id]) db.practice[u.id] = extra.practice[u.id]; if (extra.atividades && extra.atividades[u.id]) db.atividades[u.id] = extra.atividades[u.id]; }
    }
    if (extra && Array.isArray(extra.tasks)) for (const t of extra.tasks) if (t && t.id && !db.tasks.some(x => x.id === t.id)) { db.tasks.push(t); if (extra.taskDone && extra.taskDone[t.id]) db.taskDone[t.id] = extra.taskDone[t.id]; }
  } else {
    db.users = arr.map(pick); add = db.users.length;
    const ids = new Set(db.users.map(u => u.id));
    db.sessions = db.sessions.filter(x => ids.has(x.uid));
    if (extra && extra.progress) { db.progress = extra.progress || {}; db.practice = extra.practice || {}; db.tasks = Array.isArray(extra.tasks) ? extra.tasks : []; db.taskDone = extra.taskDone || {}; db.atividades = extra.atividades || {}; if (extra.config && typeof extra.config === 'object') db.config = extra.config; if (extra.midia && Array.isArray(extra.midia.colecoes)) db.midia = extra.midia; if (Array.isArray(extra.turmas)) db.turmas = extra.turmas.filter(t => t && t.id); if (Array.isArray(extra.musicas)) db.musicas = extra.musicas.filter(t => t && t.id); if (Array.isArray(extra.listas)) db.listas = extra.listas.filter(t => t && t.id); for (const k of ['gravacoes', 'aulas', 'avisos']) if (Array.isArray(extra[k])) db[k] = extra[k].filter(t => t && t.id); }
  }
  save(); flushSync();
  return add;
}

/* ---------------- progresso, prática e tarefas ---------------- */
const daysAgo = n => new Date(Date.now() - 4 * 3600e3 - n * 864e5).toISOString().slice(0, 10);
const AREAS = ['ritmos', 'harpa', 'campo', 'penta', 'trilha', 'afinador', 'ouvido', 'biblioteca', 'violao', 'guitarra', 'bateria', 'contrabaixo', 'teclado', 'canto', 'repertorio', 'banda', 'teoria', 'infantil', 'ministerio', 'cavaquinho', 'ukulele', 'flauta', 'provas', 'gravar', 'outros'];

/* trilhas: lidas do trilhas.json público (a lista de lições define quando sai o certificado) */
let TRILHAS = [];
function loadTrilhas() { try { TRILHAS = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'trilhas.json'), 'utf8')).trilhas.map(t => ({ id: t.id, nome: t.nome, instrumento: t.instrumento, licoes: t.licoes.map(l => l.id) })); } catch (e) { TRILHAS = []; } }
loadTrilhas();
const TREINOS = { afinador: 'Afinador', notas: 'Encontre a nota', ritmo: 'Precisão rítmica', intervalos: 'Intervalos', acordes: 'Tipos de acorde', graus: 'Graus da escala', melodia: 'Repita a melodia', leitura: 'Leitura de notas', leiturarit: 'Leitura rítmica', guitarra: 'Exercícios de guitarra', braco: 'Notas no braço (guitarra)', violao: 'Exercícios de violão', bracov: 'Notas no braço (violão)', bateria: 'Exercícios de bateria', leiturabat: 'Leitura de bateria', contrabaixo: 'Exercícios de contrabaixo', teclado: 'Exercícios de teclado', leiturat: 'Leitura no teclado', canto: 'Exercícios de canto', cantoint: 'Intervalos cantados', banda: 'Tocar com a banda virtual', teoria: 'Teoria musical', infantil: 'Musicalização infantil', ministerio: 'Ministério de louvor', cavaquinho: 'Exercícios de cavaquinho', bracocv: 'Notas no braço (cavaquinho)', ukulele: 'Exercícios de ukulele', bracouk: 'Notas no braço (ukulele)', flauta: 'Flauta doce', bracob: 'Notas no braço (contrabaixo)' };
function ativ(uid) { const a = db.atividades[uid] = db.atividades[uid] || {}; a.licoes = a.licoes || {}; a.treinos = a.treinos || {}; a.certificados = a.certificados || {}; return a; }
function trilhaResumo(uid) {
  const a = db.atividades[uid] || {}, L = a.licoes || {};
  return TRILHAS.map(t => { const feitas = t.licoes.filter(id => (L[t.id] || {})[id]).length; return { id: t.id, nome: t.nome, feitas, total: t.licoes.length, concluida: (a.certificados || {})[t.id] || null }; });
}
function semana(uid) { return practiceSum(uid, 7); }
const meta = () => Math.max(10, Math.min(1200, +db.config.metaSemanal || 60));
function marca() {
  const c = db.config || {};
  return { igreja: c.igreja || '', app: c.app || 'Zenith Music', cor: /^#[0-9a-f]{6}$/i.test(c.cor || '') ? c.cor : '#e23b2e', logo: c.logo ? '/marca/logo' : '', boasVindas: c.boasVindas || '', professor: c.professor || '', metaSemanal: meta(), v: c.v || 0 };
}
function practiceSum(uid, days) {
  const P = db.practice[uid] || {}; let t = 0;
  for (let i = 0; i < days; i++) { const d = P[daysAgo(i)]; if (d) t += d.total || 0; }
  return t;
}
function streak(uid) {
  const P = db.practice[uid] || {}; let n = 0, i = (P[daysAgo(0)] && P[daysAgo(0)].total >= 60) ? 0 : 1;
  for (; i < 400; i++) { const d = P[daysAgo(i)]; if (d && d.total >= 60) n++; else break; }
  return n;
}
function tasksFor(uid) { const tm = new Set(db.turmas.filter(t => (t.alunos || []).includes(uid)).map(t => t.id)); return db.tasks.filter(t => t.alvo === 'todos' || (Array.isArray(t.alvo) && t.alvo.includes(uid)) || (Array.isArray(t.turmas) && t.turmas.some(id => tm.has(id)))); }
function taskAlvo(t) { if (t.alvo === 'todos') return db.users.filter(z => z.papel === 'aluno').map(z => z.id); const set = new Set(Array.isArray(t.alvo) ? t.alvo : []); for (const id of t.turmas || []) { const tt = db.turmas.find(x => x.id === id); if (tt) for (const a of tt.alunos || []) set.add(a); } return [...set]; }
function progSummary(u) {
  const pr = db.progress[u.id] || {}, st = pr.st || {}, tk = tasksFor(u.id);
  return {
    id: u.id, nome: u.nome, login: u.login, ultimoAcesso: u.ultimoAcesso || null,
    hoje: practiceSum(u.id, 1), d7: practiceSum(u.id, 7), d30: practiceSum(u.id, 30),
    total: Object.values(db.practice[u.id] || {}).reduce((a, d) => a + (d.total || 0), 0),
    seguidos: streak(u.id),
    aprendidos: Object.values(st).filter(v => v === 'aprendido').length,
    estudando: Object.values(st).filter(v => v === 'estudando').length,
    tarefas: tk.length, feitas: tk.filter(t => (db.taskDone[t.id] || {})[u.id]).length,
    semana: semana(u.id), meta: meta() * 60,
    licoes: trilhaResumo(u.id).reduce((n, t) => n + t.feitas, 0), certificados: trilhaResumo(u.id).filter(t => t.concluida).length
  };
}
const cleanTask = (b, old = {}) => ({
  id: old.id || crypto.randomUUID(), titulo: clean(b.titulo ?? old.titulo, 120), desc: clean(b.desc ?? old.desc, 1500),
  link: (() => { const l = clean(b.link ?? old.link ?? '', 300); return /^\/[\w\-./#?=&%]*$/.test(l) || /^https:\/\//.test(l) ? l : ''; })(),
  prazo: validDate(b.prazo ?? old.prazo ?? ''),
  alvo: b.alvo === undefined ? (old.alvo || 'todos') : b.alvo === 'todos' ? 'todos' : (Array.isArray(b.alvo) ? b.alvo.filter(id => db.users.some(u => u.id === id)).slice(0, 2000) : 'todos'),
  turmas: b.turmas === undefined ? (old.turmas || []) : (Array.isArray(b.turmas) ? b.turmas.filter(id => db.turmas.some(t => t.id === id)) : []),
  criado: old.criado || new Date().toISOString(), por: old.por || b.por || '', autor: old.autor || b.autor || ''
});

function killSessions(uid) { db.sessions = db.sessions.filter(s => s.uid !== uid); save(); }
const pub = u => ({ id: u.id, nome: u.nome, login: u.login, tel: u.tel || '', papel: u.papel, instrumentos: u.instrumentos || [], turmas: db.turmas.filter(t => (t.alunos || []).includes(u.id)).map(t => t.nome), criadoPor: u.criadoPor || '', ativo: u.ativo, validade: u.validade || '', maxAparelhos: u.maxAparelhos || 2, obs: u.obs || '', trocarSenha: !!u.trocarSenha, criado: u.criado, ultimoAcesso: u.ultimoAcesso || null, acessos: u.acessos || 0, aparelhos: db.sessions.filter(s => s.uid === u.id && s.exp > Date.now()).length, expirado: expired(u) });

/* ---------------- limite de tentativas de login ---------------- */
const tries = new Map();
function ip(req) { return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(); }
function limited(req) {
  const k = ip(req), now = Date.now(), t = tries.get(k) || { n: 0, t: now };
  if (now - t.t > 10 * 60e3) { t.n = 0; t.t = now; }
  t.n++; tries.set(k, t);
  return t.n > 10;
}

/* ---------------- utilidades HTTP ---------------- */
function send(res, code, body, headers = {}) {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(code, { 'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(isObj ? JSON.stringify(body) : body);
}
function readJson(req, max = 20000) {
  return new Promise((ok, fail) => {
    if (!/application\/json/.test(req.headers['content-type'] || '')) return fail(new Error('json'));
    let b = ''; req.on('data', c => { b += c; if (b.length > max) { req.destroy(); fail(new Error('grande')); } });
    req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { fail(e); } });
  });
}
const clean = (v, n = 120) => String(v == null ? '' : v).trim().slice(0, n);
const validDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.css': 'text/css; charset=utf-8', '.mid': 'audio/midi', '.midi': 'audio/midi', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
function cacheFor(rel) {
  if (/\.html$/.test(rel) || rel === '/sw.js' || rel === '/harpa/indice.json' || rel === '/conta.js') return 'no-cache';
  if (rel.startsWith('/harpa/')) return 'private, max-age=604800';
  if (rel.startsWith('/midia/')) return 'private, max-age=2592000, immutable';
  return 'private, max-age=3600';
}
async function serveFile(req, res, file, rel) {
  let st;
  try { st = await fsp.stat(file); } catch (e) { return send(res, 404, 'Não encontrado'); }
  if (st.isDirectory()) return serveFile(req, res, path.join(file, 'index.html'), rel.replace(/\/?$/, '/index.html'));
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const etag = '"' + st.size.toString(16) + '-' + st.mtimeMs.toString(16) + '"';
  const h = { 'Content-Type': type, 'Cache-Control': cacheFor(rel), 'ETag': etag, 'Last-Modified': st.mtime.toUTCString(), 'Accept-Ranges': 'bytes' };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, h); return res.end(); }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range) {
    let a = range[1] === '' ? null : +range[1], b = range[2] === '' ? null : +range[2];
    if (a === null) { a = Math.max(0, st.size - b); b = st.size - 1; } else if (b === null || b >= st.size) b = st.size - 1;
    if (a > b || a >= st.size) { res.writeHead(416, { 'Content-Range': 'bytes */' + st.size }); return res.end(); }
    res.writeHead(206, { ...h, 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Content-Length': b - a + 1 });
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(file, { start: a, end: b }).pipe(res);
  }
  res.writeHead(200, { ...h, 'Content-Length': st.size });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

/* ---------------- repertório: músicas com cifra e listas do culto/ensaio ---------------- */
const ESTILOS = ['balada', 'pop', 'rock', 'hino', 'valsa', 'marcha', 'samba', 'baiao', 'gospel', 'seis8'];
const TOM_RE = /^[A-G][#b]?m?$/;
function cleanMusica(b, old = {}, u) {
  if (typeof b.cifra === 'string') b.cifra = b.cifra.replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ').replace(/\t/g, '    ').replace(/♯/g, '#').replace(/♭/g, 'b').replace(/º/g, '°').replace(/\r\n?/g, '\n');
  const g = (k, n, d = '') => clean(b[k] ?? old[k] ?? d, n);
  const tom = String(b.tom ?? old.tom ?? 'C').trim();
  return { id: old.id || crypto.randomUUID(), titulo: g('titulo', 120), autor: g('autor', 120), tom: TOM_RE.test(tom) ? tom : 'C',
    bpm: Math.max(30, Math.min(240, +(b.bpm ?? old.bpm) || 72)), compasso: ['4/4', '3/4', '2/4', '6/8'].includes(b.compasso) ? b.compasso : (old.compasso || '4/4'),
    estilo: ESTILOS.includes(b.estilo) ? b.estilo : (old.estilo || 'balada'),
    cifra: String(b.cifra ?? old.cifra ?? '').replace(/\r/g, '').slice(0, 30000), sequencia: g('sequencia', 3000), tags: g('tags', 200), link: g('link', 300), obs: g('obs', 1000),
    criado: old.criado || new Date().toISOString(), atualizado: new Date().toISOString(), por: old.por || (u && u.nome) || '' };
}
function cleanLista(b, old = {}, u) {
  const itens = (Array.isArray(b.itens) ? b.itens : old.itens || []).filter(i => i && db.musicas.some(m => m.id === i.musica)).slice(0, 60)
    .map(i => ({ musica: i.musica, tom: TOM_RE.test(String(i.tom || '')) ? i.tom : '', obs: clean(i.obs || '', 200) }));
  return { id: old.id || crypto.randomUUID(), nome: clean(b.nome ?? old.nome ?? '', 120), data: /^\d{4}-\d{2}-\d{2}$/.test(b.data || '') ? b.data : (old.data || ''), itens, obs: clean(b.obs ?? old.obs ?? '', 1000),
    criado: old.criado || new Date().toISOString(), por: old.por || (u && u.nome) || '' };
}

/* ---------------- turmas e módulos por instrumento ---------------- */
const MODULOS = {
  violao: { nome: 'Violão', paginas: ['/violao-escola.html', '/violao-ritmos.html'], trilhas: ['violao-iniciante'], inst: ['Violão'] },
  guitarra: { nome: 'Guitarra', paginas: ['/guitarra.html', '/penta.html'], trilhas: ['guitarra-violonista'], inst: ['Guitarra'] },
  bateria: { nome: 'Bateria', paginas: ['/bateria-escola.html'], trilhas: ['bateria-iniciante'], inst: ['Bateria'] },
  teclado: { nome: 'Teclado', paginas: ['/teclado-escola.html'], trilhas: ['teclado-iniciante'], inst: ['Teclado', 'Piano'] },
  contrabaixo: { nome: 'Contrabaixo', paginas: ['/contrabaixo.html'], trilhas: ['contrabaixo-iniciante'], inst: ['Contrabaixo', 'Baixo'] },
  canto: { nome: 'Canto', paginas: ['/canto.html'], trilhas: [], inst: ['Canto', 'Voz'] },
  cavaquinho: { nome: 'Cavaquinho', paginas: ['/cavaquinho.html'], trilhas: [], inst: ['Cavaquinho'] },
  ukulele: { nome: 'Ukulele', paginas: ['/ukulele.html'], trilhas: [], inst: ['Ukulele'] },
  flauta: { nome: 'Flauta doce', paginas: ['/flauta.html'], trilhas: [], inst: ['Flauta', 'Flauta doce'] }
};
const turmasDoAluno = uid => db.turmas.filter(t => (t.alunos || []).includes(uid));
function modsOf(u) {
  if (!u || u.papel !== 'aluno') return Object.keys(MODULOS);
  const T = turmasDoAluno(u.id);
  if (!T.length) return db.config.semTurma === 'restrito' ? [] : Object.keys(MODULOS);
  return [...new Set(T.flatMap(t => t.modulos && t.modulos.length ? t.modulos : [t.instrumento]))].filter(k => MODULOS[k]);
}
function bloqueios(u) { const ok = new Set(modsOf(u)), out = { paginas: [], trilhas: [], inst: [] }; for (const [k, m] of Object.entries(MODULOS)) if (!ok.has(k)) { out.paginas.push(...m.paginas); out.trilhas.push(...m.trilhas); out.inst.push(...m.inst); } return out; }
const pageAllowed = (u, p) => !bloqueios(u).paginas.includes(p);
const trailAllowed = (u, id) => !bloqueios(u).trilhas.includes(id);
const instAllowed = (u, inst) => !bloqueios(u).inst.includes(inst);
const isProf = u => u && u.papel === 'professor';
const profTurmas = u => db.turmas.filter(t => t.professor === u.id);
function profAlunos(u) { const s = new Set(); for (const t of profTurmas(u)) for (const a of t.alunos || []) s.add(a); for (const z of db.users) if (z.criadoPor === u.id && z.papel === 'aluno') s.add(z.id); return s; }
const podeVer = (u, aluno) => u.papel === 'admin' || (isProf(u) && aluno && aluno.papel === 'aluno' && profAlunos(u).has(aluno.id));
function turmaOut(t) { const pr = db.users.find(z => z.id === t.professor); return { ...t, professorNome: pr ? pr.nome : '', modulos: t.modulos && t.modulos.length ? t.modulos : [t.instrumento], alunosLista: (t.alunos || []).map(id => db.users.find(z => z.id === id)).filter(Boolean).map(z => ({ id: z.id, nome: z.nome, login: z.login, ativo: z.ativo, ultimoAcesso: z.ultimoAcesso || null })) }; }
function cleanTurma(b, old = {}, u) {
  const inst = MODULOS[b.instrumento] ? b.instrumento : (old.instrumento || 'violao');
  const mods = Array.isArray(b.modulos) ? b.modulos.filter(k => MODULOS[k]) : (old.modulos || [inst]);
  if (!mods.includes(inst)) mods.unshift(inst);
  return { id: old.id || crypto.randomUUID(), nome: clean(b.nome ?? old.nome, 80), instrumento: inst, modulos: mods, horario: clean(b.horario ?? old.horario ?? '', 120), desc: clean(b.desc ?? old.desc ?? '', 500),
    professor: u.papel === 'admin' ? (db.users.some(z => z.id === b.professor && z.papel !== 'aluno') ? b.professor : (old.professor || u.id)) : (old.professor || u.id),
    alunos: old.alunos || [], placar: b.placar === undefined ? !!old.placar : !!b.placar, criada: old.criada || new Date().toISOString() };
}
const bloqueioHtml = () => '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Módulo não liberado</title><style>body{font:17px/1.5 system-ui,sans-serif;background:#f5f4f0;color:#151515;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px}div{background:#fff;border-radius:20px;padding:28px;max-width:440px;text-align:center}a{display:inline-block;margin-top:14px;background:#e23b2e;color:#fff;padding:12px 18px;border-radius:12px;text-decoration:none;font-weight:800}</style></head><body><div><h1>Este módulo não faz parte das suas turmas</h1><p>Fale com o seu professor se você precisa estudar este instrumento.</p><a href="/">Voltar ao início</a></div></body></html>';

/* ---------------- biblioteca de mídia (arquivos no volume /data/midia, fora da imagem) ---------------- */
const MIDIA = path.join(DATA, 'midia');
fs.mkdirSync(MIDIA, { recursive: true });
const MEXT = { '.mp3': 'audio', '.m4a': 'audio', '.ogg': 'audio', '.wav': 'audio', '.mid': 'midi', '.midi': 'midi', '.pdf': 'pdf' };
const natKey = s => String(s).toLowerCase().replace(/\d+/g, n => n.padStart(8, '0'));
function tituloDe(nome) {
  let t = nome.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^\d{1,4}\s*[-.)]?\s+(?=\S)/, '');
  return t || nome;
}
function addItem(col, nomeOriginal, tmpFile, size) {
  const ext = path.extname(nomeOriginal).toLowerCase(); if (!MEXT[ext]) return null;
  const id = crypto.randomUUID(), dir = path.join(MIDIA, col.id); fs.mkdirSync(dir, { recursive: true });
  const arq = id + ext; fs.renameSync(tmpFile, path.join(dir, arq));
  const it = { id, col: col.id, titulo: clean(tituloDe(path.basename(nomeOriginal)), 160), original: clean(path.basename(nomeOriginal), 200), arquivo: col.id + '/' + arq, tipo: MEXT[ext], tam: size, ordem: natKey(path.basename(nomeOriginal)), criado: new Date().toISOString() };
  db.midia.itens.push(it); return it;
}
/* leitor de zip sem dependências: lê o diretório central e extrai cada arquivo direto para o disco */
function decodeName(buf, utf) {
  if (utf) return buf.toString('utf8');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return buf.toString('latin1'); }
}
async function extractZip(zipPath, col) {
  const fd = await fsp.open(zipPath, 'r'); const added = []; let ignorados = 0;
  try {
    const st = await fd.stat(), tailLen = Math.min(st.size, 65557), tail = Buffer.alloc(tailLen);
    await fd.read(tail, 0, tailLen, st.size - tailLen);
    let e = -1; for (let i = tailLen - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('Arquivo zip inválido.');
    const n = tail.readUInt16LE(e + 10), cdSize = tail.readUInt32LE(e + 12), cdOff = tail.readUInt32LE(e + 16);
    const cd = Buffer.alloc(cdSize); await fd.read(cd, 0, cdSize, cdOff);
    const ents = []; let p = 0;
    for (let i = 0; i < n && p + 46 <= cd.length; i++) {
      if (cd.readUInt32LE(p) !== 0x02014b50) break;
      const flag = cd.readUInt16LE(p + 8), method = cd.readUInt16LE(p + 10), csize = cd.readUInt32LE(p + 20), usize = cd.readUInt32LE(p + 24), nl = cd.readUInt16LE(p + 28), xl = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32), lho = cd.readUInt32LE(p + 42);
      const name = decodeName(cd.subarray(p + 46, p + 46 + nl), flag & 0x800);
      ents.push({ name, method, csize, usize, lho }); p += 46 + nl + xl + cl;
    }
    ents.sort((a, b) => natKey(a.name).localeCompare(natKey(b.name)));
    for (const z of ents) {
      const base = z.name.split(/[\\/]/).pop();
      if (!base || z.name.endsWith('/') || base.startsWith('.') || /__MACOSX/.test(z.name) || !MEXT[path.extname(base).toLowerCase()]) { if (base && !z.name.endsWith('/')) ignorados++; continue; }
      if (z.usize > 400e6 || (z.method !== 0 && z.method !== 8)) { ignorados++; continue; }
      const lh = Buffer.alloc(30); await fd.read(lh, 0, 30, z.lho);
      const start = z.lho + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28), tmp = path.join(MIDIA, '.tmp-' + crypto.randomUUID());
      await new Promise((ok, fail) => {
        const rs = fs.createReadStream(null, { fd: fd.fd, start, end: start + z.csize - 1, autoClose: false }), ws = fs.createWriteStream(tmp);
        const src = z.method === 8 ? rs.pipe(require('zlib').createInflateRaw()) : rs;
        src.on('error', fail); ws.on('error', fail); ws.on('finish', ok); src.pipe(ws);
      });
      const it = addItem(col, base, tmp, fs.statSync(tmp).size); if (it) added.push(it);
    }
  } finally { await fd.close(); }
  return { added, ignorados };
}
const colOut = c => ({ ...c, itens: db.midia.itens.filter(i => i.col === c.id).length, tamanho: db.midia.itens.filter(i => i.col === c.id).reduce((a, i) => a + (i.tam || 0), 0) });
const INSTR = ['Violão', 'Guitarra', 'Contrabaixo', 'Teclado', 'Bateria', 'Canto', 'Teoria', 'Geral'];
const cleanCol = (b, old = {}) => ({ id: old.id || crypto.randomUUID(), nome: clean(b.nome ?? old.nome, 120), desc: clean(b.desc ?? old.desc ?? '', 600), instrumento: INSTR.includes(b.instrumento) ? b.instrumento : (old.instrumento || 'Geral'), visivel: b.visivel === undefined ? (old.visivel !== false) : !!b.visivel, ordem: +b.ordem || old.ordem || Date.now(), criado: old.criado || new Date().toISOString() });
for (const f of fs.readdirSync(MIDIA)) if (f.startsWith('.tmp-')) fs.rm(path.join(MIDIA, f), () => {});

/* ---------------- rotas ---------------- */
const OPEN = new Set(['/login', '/healthz', '/icon.svg', '/manifest.json', '/sw.js', '/api/login', '/api/logout', '/api/setup', '/api/marca', '/marca/logo']);
const wantsHtml = (req, p) => (req.headers.accept || '').includes('text/html') || p === '/' || p.endsWith('.html');

async function api(req, res, p, u) {
  const m = req.method;
  // ---- público ----
  if (p === '/api/setup' && m === 'GET') return send(res, 200, { necessario: admins().length === 0 });
  if (p === '/api/marca' && m === 'GET') return send(res, 200, marca());
  if (p === '/api/setup' && m === 'POST') {
    if (admins().length) return send(res, 403, { erro: 'O administrador já foi criado.' });
    if (limited(req)) return send(res, 429, { erro: 'Muitas tentativas. Aguarde alguns minutos.' });
    const b = await readJson(req);
    if (String(b.codigo || '').trim() !== SETUP_CODE) return send(res, 403, { erro: 'Código de configuração incorreto. Veja os logs do container.' });
    const login = clean(b.login, 80).toLowerCase(), nome = clean(b.nome), senha = String(b.senha || '');
    if (!login || !nome || senha.length < 8) return send(res, 400, { erro: 'Preencha nome, usuário e uma senha com pelo menos 8 caracteres.' });
    const a = { id: crypto.randomUUID(), nome, login, tel: '', papel: 'admin', senha: hashPass(senha), ativo: true, validade: '', criado: new Date().toISOString(), trocarSenha: false };
    db.users.push(a); save(); SETUP_CODE = null;
    newSession(req, res, a);
    return send(res, 200, { ok: true, papel: 'admin' });
  }
  if (p === '/api/login' && m === 'POST') {
    if (limited(req)) return send(res, 429, { erro: 'Muitas tentativas. Aguarde alguns minutos.' });
    const b = await readJson(req);
    const login = clean(b.login, 80).toLowerCase();
    const x = db.users.find(z => z.login === login);
    if (!x || !checkPass(b.senha, x.senha)) return send(res, 401, { erro: 'Usuário ou senha incorretos.' });
    if (!x.ativo) return send(res, 403, { erro: 'Seu acesso está bloqueado. Fale com a escola.' });
    if (expired(x)) return send(res, 403, { erro: 'Seu acesso venceu em ' + x.validade.split('-').reverse().join('/') + '. Fale com a escola para renovar.' });
    tries.delete(ip(req));
    newSession(req, res, x);
    return send(res, 200, { ok: true, papel: x.papel, trocarSenha: !!x.trocarSenha });
  }
  if (p === '/api/logout' && m === 'POST') {
    const tok = parseCookies(req).zb;
    if (tok) { const h = sha(tok); db.sessions = db.sessions.filter(s => s.h !== h); save(); }
    setCookie(req, res, '', 0);
    return send(res, 200, { ok: true });
  }
  // ---- logado ----
  if (!u) return send(res, 401, { erro: 'Faça login.' });
  { const r = await FB.api(req, res, p, m, u); if (r !== false) return; }
  { const r = await NV.api(req, res, p, m, u); if (r !== false) return; }
  { const r = await EXT.api(req, res, p, m, u); if (r !== false) return; }
  if (p === '/api/me' && m === 'GET') return send(res, 200, { nome: u.nome, login: u.login, papel: u.papel, trocarSenha: !!u.trocarSenha, validade: u.validade || '', modulos: modsOf(u), bloqueios: bloqueios(u), instrumentos: u.instrumentos || [],
    turmas: (u.papel === 'aluno' ? turmasDoAluno(u.id) : isProf(u) ? profTurmas(u) : []).map(t => { const pr = db.users.find(z => z.id === t.professor); return { id: t.id, nome: t.nome, instrumento: t.instrumento, horario: t.horario || '', professor: pr ? pr.nome : '' }; }) });
  if (p === '/api/senha' && m === 'POST') {
    const b = await readJson(req);
    if (!checkPass(b.atual, u.senha)) return send(res, 400, { erro: 'A senha atual está incorreta.' });
    if (String(b.nova || '').length < 6) return send(res, 400, { erro: 'A nova senha precisa ter pelo menos 6 caracteres.' });
    u.senha = hashPass(String(b.nova)); u.trocarSenha = false;
    db.sessions = db.sessions.filter(s => s.uid !== u.id || s === req.session); save();
    return send(res, 200, { ok: true });
  }
  if (p === '/api/progresso' && m === 'GET') return send(res, 200, db.progress[u.id] || {});
  if (p === '/api/progresso' && m === 'PUT') {
    const b = await readJson(req, 200000), cur = db.progress[u.id] || {};
    const okKey = k => /^\d{1,3}$/.test(k) && +k >= 1 && +k <= 640;
    const fav = {}, st = {}, t = { ...(cur.t || {}) };
    for (const [k, v] of Object.entries(b.fav || {})) if (okKey(k) && v) fav[k] = 1;
    for (const [k, v] of Object.entries(b.st || {})) if (okKey(k) && (v === 'estudando' || v === 'aprendido')) st[k] = v;
    for (const [k, v] of Object.entries(b.t || {})) if (okKey(k) && +v > 0) t[k] = Math.max(+t[k] || 0, Math.min(+v, 1e7));
    db.progress[u.id] = { fav, st, t, atualizado: Date.now() };
    save();
    return send(res, 200, db.progress[u.id]);
  }
  if (p === '/api/pratica' && m === 'POST') {
    const b = await readJson(req);
    const seg = Math.max(0, Math.min(120, Math.round(+b.seg || 0))), area = AREAS.includes(b.area) ? b.area : 'outros';
    if (seg) {
      const P = db.practice[u.id] = db.practice[u.id] || {}, d = P[today()] = P[today()] || { total: 0, areas: {} };
      d.total += seg; d.areas[area] = (d.areas[area] || 0) + seg;
      const keys = Object.keys(P).sort(); while (keys.length > 400) delete P[keys.shift()];
      save();
    }
    return send(res, 200, { ok: true, hoje: practiceSum(u.id, 1), seguidos: streak(u.id) });
  }
  if (p === '/api/atividades' && m === 'GET') {
    const a = db.atividades[u.id] || {};
    return send(res, 200, { licoes: a.licoes || {}, treinos: a.treinos || {}, certificados: a.certificados || {}, trilhas: trilhaResumo(u.id), semana: semana(u.id), meta: meta() * 60, seguidos: streak(u.id), hoje: practiceSum(u.id, 1) });
  }
  if (p === '/api/ritmos-violao' && m === 'GET') return send(res, 200, { ajustes: db.config.ritmosViolao || {} });
  if (p === '/api/midia' && m === 'GET') {
    const vis = db.midia.colecoes.filter(c => (c.visivel !== false || u.papel === 'admin') && instAllowed(u, c.instrumento)).sort((a, b) => a.ordem - b.ordem);
    const ids = new Set(vis.map(c => c.id)), est = (db.atividades[u.id] || {}).midia || {};
    return send(res, 200, { colecoes: vis.map(colOut), itens: db.midia.itens.filter(i => ids.has(i.col)).sort((a, b) => a.ordem.localeCompare(b.ordem)).map(i => ({ id: i.id, col: i.col, titulo: i.titulo, tipo: i.tipo, url: '/midia/' + i.arquivo, tam: i.tam, estudado: est[i.id] || null })) });
  }
  if (p === '/api/midia/estudado' && m === 'POST') {
    const b = await readJson(req); if (!db.midia.itens.some(i => i.id === b.id)) return send(res, 404, { erro: 'Arquivo não encontrado.' });
    const a = ativ(u.id); a.midia = a.midia || {}; if (b.estudado) a.midia[b.id] = new Date().toISOString(); else delete a.midia[b.id];
    save(); return send(res, 200, { ok: true });
  }
  if (p === '/api/atividades/licao' && m === 'POST') {
    const b = await readJson(req), t = TRILHAS.find(x => x.id === b.trilha);
    if (!t || !t.licoes.includes(b.licao)) return send(res, 400, { erro: 'Lição desconhecida.' });
    if (!trailAllowed(u, t.id)) return send(res, 403, { erro: 'Esta trilha não faz parte das suas turmas.' });
    const a = ativ(u.id), L = a.licoes[t.id] = a.licoes[t.id] || {};
    if (b.feita) L[b.licao] = L[b.licao] || new Date().toISOString(); else delete L[b.licao];
    const completa = t.licoes.every(id => L[id]);
    if (completa && !a.certificados[t.id]) a.certificados[t.id] = new Date().toISOString();
    if (!completa) delete a.certificados[t.id];
    save(); return send(res, 200, { ok: true, licoes: L, concluida: a.certificados[t.id] || null });
  }
  if (p === '/api/atividades/treino' && m === 'POST') {
    const b = await readJson(req); if (!TREINOS[b.tipo]) return send(res, 400, { erro: 'Treino desconhecido.' });
    const tot = Math.max(0, Math.min(500, Math.round(+b.total || 0))), ac = Math.max(0, Math.min(tot, Math.round(+b.acertos || 0))), pts = Math.max(0, Math.min(100, Math.round(+b.pontos || (tot ? ac / tot * 100 : 0))));
    if (!tot) return send(res, 400, { erro: 'Treino vazio.' });
    const a = ativ(u.id), T = a.treinos[b.tipo] = a.treinos[b.tipo] || { vezes: 0, total: 0, acertos: 0, melhor: 0, ultimo: 0, hist: [] };
    T.vezes++; T.total += tot; T.acertos += ac; T.melhor = Math.max(T.melhor, pts); T.ultimo = pts; T.em = new Date().toISOString();
    T.hist = [...(T.hist || []), { d: today(), p: pts, n: clean(b.nivel || '', 30) }].slice(-30);
    save(); return send(res, 200, T);
  }
  const ce = /^\/api\/certificado\/([\w-]+)$/.exec(p);
  if (ce && m === 'GET') {
    const q = new URL(req.url, 'http://x').searchParams.get('aluno'), alvo = q && u.papel === 'admin' ? db.users.find(z => z.id === q) : u;
    const t = TRILHAS.find(x => x.id === ce[1]); if (!t || !alvo) return send(res, 404, { erro: 'Certificado não encontrado.' });
    const data = ((db.atividades[alvo.id] || {}).certificados || {})[t.id];
    if (!data) return send(res, 403, { erro: 'Conclua todas as lições da trilha para liberar o certificado.' });
    const code = sha(alvo.id + t.id + data).slice(0, 10).toUpperCase();
    return send(res, 200, { nome: alvo.nome, trilha: t.nome, instrumento: t.instrumento, licoes: t.licoes.length, data, codigo: code, ...marca() });
  }
  if (p === '/api/repertorio' && m === 'GET') return send(res, 200, { musicas: db.musicas.slice().sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')), listas: db.listas.slice().sort((a, b) => (b.data || '').localeCompare(a.data || '')), pode: u.papel !== 'aluno' });
  if (p === '/api/tarefas' && m === 'GET') {
    return send(res, 200, tasksFor(u.id).map(t => ({ id: t.id, titulo: t.titulo, desc: t.desc, link: t.link, prazo: t.prazo, criado: t.criado, feita: (db.taskDone[t.id] || {})[u.id] || null })).sort((a, b) => (a.feita ? 1 : 0) - (b.feita ? 1 : 0) || (a.prazo || '9').localeCompare(b.prazo || '9')));
  }
  const tf = /^\/api\/tarefas\/([\w-]+)\/feita$/.exec(p);
  if (tf && m === 'POST') {
    const t = tasksFor(u.id).find(x => x.id === tf[1]); if (!t) return send(res, 404, { erro: 'Tarefa não encontrada.' });
    const b = await readJson(req); const D = db.taskDone[t.id] = db.taskDone[t.id] || {};
    if (b.feita) D[u.id] = new Date().toISOString(); else delete D[u.id];
    save(); return send(res, 200, { ok: true });
  }
  // ---- administrador ----
  if (!p.startsWith('/api/admin/')) return send(res, 404, { erro: 'Rota não encontrada.' });
  if (u.papel !== 'admin' && !isProf(u)) return send(res, 403, { erro: 'Somente professores e administradores.' });
  const SO_ADMIN = /^\/api\/admin\/(marca|midia|backup|backups|restaurar|config)(\/|$)/;
  if (isProf(u) && SO_ADMIN.test(p)) return send(res, 403, { erro: 'Somente o administrador pode fazer isso.' });
  if (p === '/api/admin/config' && m === 'PUT') { const b = await readJson(req); if (b.semTurma !== undefined) db.config.semTurma = b.semTurma === 'restrito' ? 'restrito' : 'tudo'; save(); return send(res, 200, { semTurma: db.config.semTurma || 'tudo' }); }
  if (p === '/api/admin/modulos' && m === 'GET') return send(res, 200, { modulos: Object.entries(MODULOS).map(([k, v]) => ({ id: k, nome: v.nome })), semTurma: db.config.semTurma || 'tudo', papel: u.papel, eu: { id: u.id, nome: u.nome, instrumentos: u.instrumentos || [] } });
  if (p === '/api/admin/alunos' && m === 'GET') { const sc = isProf(u) ? profAlunos(u) : null; return send(res, 200, db.users.filter(z => !sc || sc.has(z.id)).map(pub).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))); }
  if (p === '/api/admin/diretorio' && m === 'GET') return send(res, 200, db.users.filter(z => z.papel === 'aluno').map(z => ({ id: z.id, nome: z.nome, login: z.login, turmas: turmasDoAluno(z.id).map(t => t.nome) })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
  /* turmas */
  if (p === '/api/admin/turmas' && m === 'GET') return send(res, 200, (isProf(u) ? profTurmas(u) : db.turmas).map(turmaOut).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
  if (p === '/api/admin/turmas' && m === 'POST') {
    const b = await readJson(req), t = cleanTurma(b, {}, u);
    if (!t.nome) return send(res, 400, { erro: 'Dê um nome para a turma.' });
    if (isProf(u) && (u.instrumentos || []).length && !u.instrumentos.includes(t.instrumento)) return send(res, 403, { erro: 'Você só pode criar turmas dos seus instrumentos.' });
    db.turmas.push(t); save(); return send(res, 200, turmaOut(t));
  }
  /* repertório (professores e coordenação) */
  if (p === '/api/admin/musicas' && m === 'POST') { const b = await readJson(req), x = cleanMusica(b, {}, u); if (!x.titulo) return send(res, 400, { erro: 'Dê um título para a música.' }); db.musicas.push(x); save(); return send(res, 200, x); }
  const mus = /^\/api\/admin\/musicas\/([\w-]+)$/.exec(p);
  if (mus) { const i = db.musicas.findIndex(x => x.id === mus[1]); if (i < 0) return send(res, 404, { erro: 'Música não encontrada.' });
    if (m === 'PUT') { const x = cleanMusica(await readJson(req), db.musicas[i], u); if (!x.titulo) return send(res, 400, { erro: 'Dê um título para a música.' }); db.musicas[i] = x; save(); return send(res, 200, x); }
    if (m === 'DELETE') { const id = db.musicas[i].id; db.musicas.splice(i, 1); for (const l of db.listas) l.itens = l.itens.filter(it => it.musica !== id); save(); return send(res, 200, { ok: true }); } }
  if (p === '/api/admin/listas' && m === 'POST') { const b = await readJson(req), x = cleanLista(b, {}, u); if (!x.nome) return send(res, 400, { erro: 'Dê um nome para a lista.' }); db.listas.push(x); save(); return send(res, 200, x); }
  const lis = /^\/api\/admin\/listas\/([\w-]+)$/.exec(p);
  if (lis) { const i = db.listas.findIndex(x => x.id === lis[1]); if (i < 0) return send(res, 404, { erro: 'Lista não encontrada.' });
    if (m === 'PUT') { const x = cleanLista(await readJson(req), db.listas[i], u); if (!x.nome) return send(res, 400, { erro: 'Dê um nome para a lista.' }); db.listas[i] = x; save(); return send(res, 200, x); }
    if (m === 'DELETE') { db.listas.splice(i, 1); save(); return send(res, 200, { ok: true }); } }
  const tm = /^\/api\/admin\/turmas\/([\w-]+)(\/alunos(?:\/([\w-]+))?)?$/.exec(p);
  if (tm) {
    const i = db.turmas.findIndex(t => t.id === tm[1]); if (i < 0) return send(res, 404, { erro: 'Turma não encontrada.' });
    const T = db.turmas[i]; if (isProf(u) && T.professor !== u.id) return send(res, 403, { erro: 'Esta turma é de outro professor.' });
    if (!tm[2] && m === 'PUT') { const t = cleanTurma(await readJson(req), T, u); if (!t.nome) return send(res, 400, { erro: 'Dê um nome para a turma.' }); db.turmas[i] = t; save(); return send(res, 200, turmaOut(t)); }
    if (!tm[2] && m === 'DELETE') { db.turmas.splice(i, 1); for (const t of db.tasks) if (t.turmas) t.turmas = t.turmas.filter(id => id !== T.id); save(); return send(res, 200, { ok: true }); }
    if (tm[2] && !tm[3] && m === 'POST') { const b = await readJson(req); const ids = (Array.isArray(b.ids) ? b.ids : []).filter(id => db.users.some(z => z.id === id && z.papel === 'aluno')); T.alunos = [...new Set([...(T.alunos || []), ...ids])]; save(); return send(res, 200, turmaOut(T)); }
    if (tm[3] && m === 'DELETE') { T.alunos = (T.alunos || []).filter(id => id !== tm[3]); save(); return send(res, 200, turmaOut(T)); }
  }
  if (p === '/api/admin/resumo' && m === 'GET') {
    const sc = isProf(u) ? profAlunos(u) : null, al = db.users.filter(z => z.papel === 'aluno' && (!sc || sc.has(z.id))), now = Date.now(), em7 = new Date(now - 4 * 3600e3 + 7 * 864e5).toISOString().slice(0, 10);
    return send(res, 200, {
      alunos: al.length, ativos: al.filter(z => z.ativo && !expired(z)).length,
      vencendo: al.filter(z => z.ativo && z.validade && z.validade >= today() && z.validade <= em7).length,
      vencidos: al.filter(z => expired(z)).length,
      online: new Set(db.sessions.filter(s => now - s.seen < 15 * 60e3 && (!sc || sc.has(s.uid))).map(s => s.uid)).size, turmas: (isProf(u) ? profTurmas(u) : db.turmas).length, professores: db.users.filter(z => z.papel === 'professor').length
    });
  }
  if (p === '/api/admin/alunos' && m === 'POST') {
    const b = await readJson(req);
    const login = clean(b.login, 80).toLowerCase(), nome = clean(b.nome);
    if (!nome || !login) return send(res, 400, { erro: 'Informe nome e usuário (e-mail ou telefone).' });
    if (db.users.some(z => z.login === login)) return send(res, 409, { erro: 'Já existe alguém com esse usuário.' });
    const senha = String(b.senha || '') || tempPass();
    const papel = u.papel === 'admin' && ['admin', 'professor'].includes(b.papel) ? b.papel : 'aluno';
    const a = { id: crypto.randomUUID(), nome, login, tel: clean(b.tel, 30), papel, instrumentos: papel === 'professor' && Array.isArray(b.instrumentos) ? b.instrumentos.filter(k => MODULOS[k]) : [], criadoPor: u.id, senha: hashPass(senha), ativo: true, validade: validDate(b.validade), maxAparelhos: Math.min(10, Math.max(1, +b.maxAparelhos || 2)), obs: clean(b.obs, 500), criado: new Date().toISOString(), trocarSenha: true, acessos: 0 };
    db.users.push(a);
    if (b.turma) { const T = db.turmas.find(t => t.id === b.turma && (u.papel === 'admin' || t.professor === u.id)); if (T && papel === 'aluno') T.alunos = [...new Set([...(T.alunos || []), a.id])]; }
    save();
    return send(res, 200, { aluno: pub(a), senha });
  }
  if (p === '/api/admin/progresso' && m === 'GET') return send(res, 200, db.users.filter(z => z.papel === 'aluno' && podeVer(u, z)).map(progSummary).sort((a, b) => b.d7 - a.d7 || a.nome.localeCompare(b.nome, 'pt-BR')));
  const pd = /^\/api\/admin\/progresso\/([\w-]+)$/.exec(p);
  if (pd && m === 'GET') {
    const a = db.users.find(z => z.id === pd[1]); if (!a || !podeVer(u, a)) return send(res, 404, { erro: 'Aluno não encontrado.' });
    const P = db.practice[a.id] || {}, dias = [];
    for (let i = 29; i >= 0; i--) { const d = daysAgo(i); dias.push({ d, s: (P[d] && P[d].total) || 0 }); }
    const areas = {}; for (const d of Object.values(P)) for (const [k, v] of Object.entries(d.areas || {})) areas[k] = (areas[k] || 0) + v;
    const pr = db.progress[a.id] || {};
    return send(res, 200, { ...progSummary(a), dias, areas, hinos: pr.st || {}, favoritos: Object.keys(pr.fav || {}), tempoHinos: pr.t || {},
      trilhas: trilhaResumo(a.id), treinos: Object.entries((db.atividades[a.id] || {}).treinos || {}).map(([k, v]) => ({ tipo: k, nome: TREINOS[k] || k, vezes: v.vezes, melhor: v.melhor, ultimo: v.ultimo, media: v.total ? Math.round(v.acertos / v.total * 100) : 0, em: v.em })),
      tarefasLista: tasksFor(a.id).map(t => ({ titulo: t.titulo, prazo: t.prazo, feita: (db.taskDone[t.id] || {})[a.id] || null })) });
  }
  if (p === '/api/admin/marca' && m === 'PUT') {
    const b = await readJson(req, 900000), c = db.config;
    if (b.igreja !== undefined) c.igreja = clean(b.igreja, 120);
    if (b.app !== undefined) c.app = clean(b.app, 40) || 'Zenith Music';
    if (b.professor !== undefined) c.professor = clean(b.professor, 120);
    if (b.boasVindas !== undefined) c.boasVindas = clean(b.boasVindas, 400);
    if (b.cor !== undefined) c.cor = /^#[0-9a-f]{6}$/i.test(b.cor) ? b.cor.toLowerCase() : '#e23b2e';
    if (b.metaSemanal !== undefined) c.metaSemanal = Math.max(10, Math.min(1200, Math.round(+b.metaSemanal || 60)));
    if (b.logo === '') delete c.logo;
    else if (b.logo !== undefined) { if (!/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(b.logo) || b.logo.length > 700000) return send(res, 400, { erro: 'Envie uma imagem PNG, JPG, WEBP ou SVG de até 500 KB.' }); c.logo = b.logo; }
    c.v = Date.now(); save(); return send(res, 200, marca());
  }
  const rv = /^\/api\/admin\/ritmos-violao\/([\w-]{1,40})$/.exec(p);
  if (rv) {
    const all = db.config.ritmosViolao = db.config.ritmosViolao || {};
    if (m === 'DELETE') { delete all[rv[1]]; save(); return send(res, 200, { ok: true }); }
    if (m === 'PUT') {
      const b = await readJson(req), CODES = ['-', 'P', 'B', 'i', 'm', 'a', 'ima', 'ma', 'Pa', 'Pi', 'D', 'U', 'd'], o = {};
      if (Array.isArray(b.padrao) && b.padrao.length <= 32 && b.padrao.every(c => CODES.includes(c))) o.padrao = b.padrao;
      if (+b.bpm >= 20 && +b.bpm <= 300) o.bpm = Math.round(+b.bpm);
      if (+b.cpa >= 1 && +b.cpa <= 8) o.cpa = Math.round(+b.cpa);
      o.faseDelta = Math.max(-24, Math.min(24, Math.round(+b.faseDelta || 0)));
      o.ajusteMs = Math.max(-2000, Math.min(2000, Math.round(+b.ajusteMs || 0)));
      o.acordesFaixa = clean(b.acordesFaixa || '', 1000);
      all[rv[1]] = o; save(); return send(res, 200, o);
    }
  }
  if (p === '/api/admin/midia/colecao' && m === 'POST') {
    const b = await readJson(req), c = cleanCol(b); if (!c.nome) return send(res, 400, { erro: 'Dê um nome para a coleção.' });
    db.midia.colecoes.push(c); save(); return send(res, 200, colOut(c));
  }
  const mc = /^\/api\/admin\/midia\/colecao\/([\w-]+)$/.exec(p);
  if (mc) {
    const i = db.midia.colecoes.findIndex(c => c.id === mc[1]); if (i < 0) return send(res, 404, { erro: 'Coleção não encontrada.' });
    if (m === 'PUT') { const c = cleanCol(await readJson(req), db.midia.colecoes[i]); if (!c.nome) return send(res, 400, { erro: 'Dê um nome para a coleção.' }); db.midia.colecoes[i] = c; save(); return send(res, 200, colOut(c)); }
    if (m === 'DELETE') { const id = mc[1]; db.midia.itens = db.midia.itens.filter(x => x.col !== id); db.midia.colecoes.splice(i, 1); save(); fs.rm(path.join(MIDIA, id), { recursive: true, force: true }, () => {}); return send(res, 200, { ok: true }); }
  }
  const mu = /^\/api\/admin\/midia\/colecao\/([\w-]+)\/enviar$/.exec(p);
  if (mu && m === 'PUT') {
    const col = db.midia.colecoes.find(c => c.id === mu[1]); if (!col) return send(res, 404, { erro: 'Coleção não encontrada.' });
    const nome = clean(new URL(req.url, 'http://x').searchParams.get('nome') || 'arquivo', 200), ext = path.extname(nome).toLowerCase();
    if (ext !== '.zip' && !MEXT[ext]) return send(res, 400, { erro: 'Tipo de arquivo não aceito. Envie MP3, M4A, OGG, WAV, MIDI, PDF ou um ZIP com eles.' });
    // envio em partes (até 32 MB cada) para não esbarrar em limites de tempo do proxy
    const sp = new URL(req.url, 'http://x').searchParams, up = sp.get('up') || '', pos = +sp.get('pos') || 0, fim = sp.get('fim') === '1';
    if (!/^[\w-]{8,64}$/.test(up)) return send(res, 400, { erro: 'Envio inválido.' });
    const tmpUp = path.join(MIDIA, '.tmp-up-' + up), max = ext === '.zip' ? 2.5e9 : 400e6;
    let cur = 0; try { cur = fs.statSync(tmpUp).size; } catch (e) {}
    if (pos > cur) return send(res, 409, { erro: 'Parte fora de ordem.', pos: cur });
    if (pos < cur) fs.truncateSync(tmpUp, pos);
    if (pos + (+req.headers['content-length'] || 0) > max) { fs.rm(tmpUp, () => {}); return send(res, 413, { erro: 'Arquivo grande demais.' }); }
    await new Promise((ok, fail) => { const ws = fs.createWriteStream(tmpUp, { flags: 'a' }); req.pipe(ws); ws.on('finish', ok); ws.on('error', fail); req.on('aborted', () => { ws.destroy(); fail(new Error('abortado')); }); }).catch(() => null);
    const got = fs.existsSync(tmpUp) ? fs.statSync(tmpUp).size : 0;
    if (!fim) return send(res, 200, { pos: got });
    const f = { tmp: tmpUp, n: got };
    try {
      if (ext === '.zip') { const r = await extractZip(f.tmp, col); fs.rm(f.tmp, () => {}); save(); return send(res, 200, { adicionados: r.added.length, ignorados: r.ignorados }); }
      const it = addItem(col, nome, f.tmp, f.n); save(); return send(res, 200, { adicionados: it ? 1 : 0, ignorados: it ? 0 : 1 });
    } catch (e) { fs.rm(f.tmp, () => {}); save(); return send(res, 400, { erro: e.message || 'Não consegui abrir o arquivo.' }); }
  }
  const mi = /^\/api\/admin\/midia\/item\/([\w-]+)$/.exec(p);
  if (mi) {
    const i = db.midia.itens.findIndex(x => x.id === mi[1]); if (i < 0) return send(res, 404, { erro: 'Arquivo não encontrado.' });
    if (m === 'PUT') { const b = await readJson(req); if (b.titulo !== undefined) db.midia.itens[i].titulo = clean(b.titulo, 160) || db.midia.itens[i].titulo; if (b.ordem !== undefined) db.midia.itens[i].ordem = clean(b.ordem, 80); save(); return send(res, 200, db.midia.itens[i]); }
    if (m === 'DELETE') { const it = db.midia.itens.splice(i, 1)[0]; save(); fs.rm(path.join(MIDIA, it.arquivo), { force: true }, () => {}); return send(res, 200, { ok: true }); }
  }
  if (p === '/api/admin/midia' && m === 'GET') {
    let livre = null; try { const s = fs.statfsSync(MIDIA); livre = s.bavail * s.bsize; } catch (e) {}
    return send(res, 200, { colecoes: db.midia.colecoes.sort((a, b) => a.ordem - b.ordem).map(colOut), itens: db.midia.itens.sort((a, b) => a.ordem.localeCompare(b.ordem)), livre });
  }
  if (p === '/api/admin/tarefas' && m === 'GET') {
    return send(res, 200, db.tasks.filter(t => !isProf(u) || t.autor === u.id).map(t => { const alvo = taskAlvo(t); const D = db.taskDone[t.id] || {};
      return { ...t, total: alvo.length, feitas: alvo.filter(id => D[id]).length, quem: alvo.map(id => { const z = db.users.find(x => x.id === id); return z ? { id, nome: z.nome, feita: D[id] || null } : null; }).filter(Boolean) }; }).sort((a, b) => b.criado.localeCompare(a.criado)));
  }
  if (p === '/api/admin/tarefas' && m === 'POST') {
    const b = await readJson(req);
    if (isProf(u)) { const sc = profAlunos(u); if (b.alvo === 'todos' || b.alvo === undefined) b.alvo = []; if (Array.isArray(b.alvo)) b.alvo = b.alvo.filter(id => sc.has(id)); b.turmas = (b.turmas || []).filter(id => profTurmas(u).some(t => t.id === id)); if (!b.alvo.length && !b.turmas.length) return send(res, 400, { erro: 'Escolha uma turma ou alunos seus.' }); }
    const t = cleanTask({ ...b, por: u.nome, autor: u.id });
    if (!t.titulo) return send(res, 400, { erro: 'Dê um título para a tarefa.' });
    db.tasks.push(t); save(); EXT.push(taskAlvo(t), { title: 'Nova tarefa', body: t.titulo + (t.prazo ? ' · até ' + t.prazo.split('-').reverse().join('/') : ''), url: '/' }); return send(res, 200, t);
  }
  const ta = /^\/api\/admin\/tarefas\/([\w-]+)$/.exec(p);
  if (ta) {
    const i = db.tasks.findIndex(t => t.id === ta[1]); if (i < 0 || (isProf(u) && db.tasks[i].autor !== u.id)) return send(res, 404, { erro: 'Tarefa não encontrada.' });
    if (m === 'PUT') { const b = await readJson(req); if (isProf(u)) { const sc = profAlunos(u); if (b.alvo === 'todos') b.alvo = []; if (Array.isArray(b.alvo)) b.alvo = b.alvo.filter(id => sc.has(id)); if (b.turmas) b.turmas = b.turmas.filter(id => profTurmas(u).some(t => t.id === id)); } const t = cleanTask(b, db.tasks[i]); if (!t.titulo) return send(res, 400, { erro: 'Dê um título para a tarefa.' }); db.tasks[i] = t; save(); return send(res, 200, t); }
    if (m === 'DELETE') { delete db.taskDone[db.tasks[i].id]; db.tasks.splice(i, 1); save(); return send(res, 200, { ok: true }); }
  }
  if (p === '/api/admin/backup' && m === 'GET') {
    const name = 'zenith-music-backup-' + today() + '.json';
    return send(res, 200, snapshot('download'), { 'Content-Disposition': 'attachment; filename="' + name + '"' });
  }
  if (p === '/api/admin/backups' && m === 'GET') return send(res, 200, listBackups());
  if (p === '/api/admin/backups' && m === 'POST') { const f = writeBackup('manual'); return send(res, 200, { arquivo: f }); }
  const bk = /^\/api\/admin\/backups\/(backup-[\w-]+\.json)(\/restaurar)?$/.exec(p);
  if (bk) {
    const file = path.join(BKDIR, bk[1]);
    if (!fs.existsSync(file)) return send(res, 404, { erro: 'Backup não encontrado.' });
    if (!bk[2] && m === 'GET') return send(res, 200, fs.readFileSync(file), { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="zenith-music-' + bk[1] + '"' });
    if (bk[2] && m === 'POST') {
      const b = await readJson(req);
      let data; try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return send(res, 400, { erro: 'Arquivo de backup danificado.' }); }
      const er = validUsers(data.users); if (er) return send(res, 400, { erro: er });
      const n = restoreUsers(data.users, b.modo === 'mesclar' ? 'mesclar' : 'substituir', data);
      return send(res, 200, { ok: true, cadastros: n, voceContinua: db.users.some(z => z.id === u.id) });
    }
  }
  if (p === '/api/admin/restaurar' && m === 'POST') {
    const b = await readJson(req, 25e6);
    const data = b.dados || {};
    if (data.app !== 'zenith-batuque') return send(res, 400, { erro: 'Este arquivo não é um backup do Zenith Music.' });
    const er = validUsers(data.users); if (er) return send(res, 400, { erro: er });
    const n = restoreUsers(data.users, b.modo === 'mesclar' ? 'mesclar' : 'substituir', data);
    return send(res, 200, { ok: true, cadastros: n, voceContinua: db.users.some(z => z.id === u.id) });
  }
  const mm = /^\/api\/admin\/alunos\/([\w-]+)(\/senha|\/sair)?$/.exec(p);
  if (mm) {
    const a = db.users.find(z => z.id === mm[1]);
    if (!a || (isProf(u) && !podeVer(u, a))) return send(res, 404, { erro: 'Cadastro não encontrado.' });
    if (mm[2] === '/senha' && m === 'POST') {
      const senha = tempPass(); a.senha = hashPass(senha); a.trocarSenha = true; killSessions(a.id); save();
      return send(res, 200, { aluno: pub(a), senha });
    }
    if (mm[2] === '/sair' && m === 'POST') { killSessions(a.id); return send(res, 200, { aluno: pub(a) }); }
    if (!mm[2] && m === 'PUT') {
      const b = await readJson(req);
      if ('login' in b) { const l = clean(b.login, 80).toLowerCase(); if (!l) return send(res, 400, { erro: 'Usuário vazio.' }); if (db.users.some(z => z.login === l && z !== a)) return send(res, 409, { erro: 'Já existe alguém com esse usuário.' }); a.login = l; }
      if ('nome' in b) a.nome = clean(b.nome) || a.nome;
      if ('tel' in b) a.tel = clean(b.tel, 30);
      if ('validade' in b) a.validade = validDate(b.validade);
      if ('obs' in b) a.obs = clean(b.obs, 500);
      if ('maxAparelhos' in b) a.maxAparelhos = Math.min(10, Math.max(1, +b.maxAparelhos || 2));
      if ('instrumentos' in b && u.papel === 'admin' && Array.isArray(b.instrumentos)) a.instrumentos = b.instrumentos.filter(k => MODULOS[k]);
      if ('papel' in b && u.papel === 'admin') { const np = ['admin', 'professor'].includes(b.papel) ? b.papel : 'aluno'; if (a.papel === 'admin' && np !== 'admin' && admins().length === 1) return send(res, 400, { erro: 'Precisa existir pelo menos um administrador.' }); a.papel = np; }
      if ('ativo' in b) { if (!b.ativo && a.id === u.id) return send(res, 400, { erro: 'Você não pode bloquear o próprio acesso.' }); a.ativo = !!b.ativo; if (!a.ativo) killSessions(a.id); }
      save();
      return send(res, 200, { aluno: pub(a) });
    }
    if (!mm[2] && m === 'DELETE') {
      if (u.papel !== 'admin') return send(res, 403, { erro: 'Somente o administrador pode excluir cadastros.' });
      if (a.id === u.id) return send(res, 400, { erro: 'Você não pode excluir o próprio cadastro.' });
      if (a.papel === 'admin' && admins().length === 1) return send(res, 400, { erro: 'Precisa existir pelo menos um administrador.' });
      db.users = db.users.filter(z => z !== a); delete db.progress[a.id]; delete db.practice[a.id]; delete db.atividades[a.id]; for (const D of Object.values(db.taskDone)) delete D[a.id]; for (const t of db.turmas) { t.alunos = (t.alunos || []).filter(id => id !== a.id); if (t.professor === a.id) t.professor = ''; } delete db.push[a.id]; db.gravacoes = db.gravacoes.filter(g => g.uid !== a.id); killSessions(a.id); save();
      return send(res, 200, { ok: true });
    }
  }
  return send(res, 404, { erro: 'Rota não encontrada.' });
}

const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' };
const server = http.createServer(async (req, res) => {
  for (const k in SEC) res.setHeader(k, SEC[k]);
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { return send(res, 400, 'Endereço inválido'); }
  try {
    if (p === '/healthz') return send(res, 200, 'ok');
    const u = currentUser(req);
    if (p.startsWith('/api/')) return await api(req, res, p, u);
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Método não permitido');
    if (p === '/marca/logo') {
      const lg = db.config.logo; if (!lg) return send(res, 302, '', { Location: '/icon.svg' });
      const mm = /^data:([^;]+);base64,(.*)$/.exec(lg), buf = Buffer.from(mm[2], 'base64');
      res.writeHead(200, { 'Content-Type': mm[1], 'Content-Length': buf.length, 'Cache-Control': 'no-cache', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" }); return res.end(buf);
    }
    if (p === '/manifest.json') {
      const mk = marca();
      return send(res, 200, { name: mk.app + (mk.igreja ? ' — ' + mk.igreja : ' — academia de música'), short_name: mk.app, start_url: './', display: 'standalone', background_color: '#111113', theme_color: mk.cor, lang: 'pt-BR',
        icons: mk.logo ? [{ src: '/marca/logo?v=' + mk.v, sizes: 'any', type: (/^data:([^;]+)/.exec(db.config.logo) || [])[1] || 'image/png', purpose: 'any' }, { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' }] : [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }] });
    }
    if (p === '/privacidade' || p === '/termos' || p === '/legal.css') return serveFile(req, res, path.join(HERE, p === '/legal.css' ? 'legal.css' : p.slice(1) + '.html'), p === '/legal.css' ? '/legal.css' : p + '.html');
    if (p === '/login' || p === '/login.html') return serveFile(req, res, path.join(HERE, 'login.html'), '/login.html');
    if (p === '/admin' || p === '/admin.html') {
      if (!u) return send(res, 302, '', { Location: '/login?next=/admin' });
      if (u.papel !== 'admin' && !isProf(u)) return send(res, 302, '', { Location: '/' });
      return serveFile(req, res, path.join(HERE, 'admin.html'), '/admin.html');
    }
    if (!OPEN.has(p)) {
      if (!u) return wantsHtml(req, p) ? send(res, 302, '', { Location: '/login' + (p !== '/' ? '?next=' + encodeURIComponent(p) : '') }) : send(res, 401, 'Faça login');
      if (u.trocarSenha && wantsHtml(req, p)) return send(res, 302, '', { Location: '/login?trocar=1' });
    }
    if (p.startsWith('/midia/')) {
      const f = path.normalize(path.join(MIDIA, p.slice(7)));
      if (!f.startsWith(MIDIA + path.sep) || path.basename(f).startsWith('.')) return send(res, 403, 'Proibido');
      return serveFile(req, res, f, p);
    }
    if (p === '/conta.js') return serveFile(req, res, path.join(HERE, 'conta.js'), '/conta.js');
    if (u && u.papel === 'aluno' && !pageAllowed(u, p)) { res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(bloqueioHtml()); }
    const file = path.normalize(path.join(PUBLIC, p === '/' ? 'index.html' : p));
    if (!file.startsWith(PUBLIC + path.sep) && file !== PUBLIC) return send(res, 403, 'Proibido');
    if (path.basename(file).startsWith('.') || /^\/(server|data|deploy|\.git|\.github)(\/|$)/.test(p) || /\.(md|yml|yaml)$|Dockerfile$/.test(p)) return send(res, 404, 'Não encontrado');
    return serveFile(req, res, file, p === '/' ? '/index.html' : p);
  } catch (e) {
    if (e && (e.message === 'json' || e instanceof SyntaxError)) return send(res, 400, { erro: 'Requisição inválida.' });
    console.error(e);
    if (!res.headersSent) send(res, 500, { erro: 'Erro interno.' });
  }
});
const FB = require('./fullbackup.js')({ db, save, send, DATA, snapshot, validUsers, restoreUsers, today });
const EXT = require('./ext.js')({ db, save, send, readJson, clean, isProf, profAlunos, profTurmas, DATA, today, daysAgo, streak, tasksFor, trilhaResumo, taskAlvo, sha, marca });
const NV = require('./nuvem.js')({ db, save, send, readJson, DATA, gerarZip: ws => FB.gerar(ws), aviso: msg => EXT.push(db.users.filter(z => z.papel === 'admin').map(z => z.id), msg) });
server.requestTimeout = 0; server.headersTimeout = 120000;
server.listen(PORT, () => { console.log('Zenith Music ouvindo na porta ' + PORT + ' · dados em ' + DATA); ensureSetupCode(); try { dailyBackup(); } catch (e) { console.error(e); } });
setInterval(() => { try { dailyBackup(); } catch (e) { console.error(e); } }, 3600e3);
