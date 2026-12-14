'use strict';
/* Zenith Music — recursos de acompanhamento: gravações para o professor, aulas/chamada/avisos das
   turmas, provas por nível, medalhas e placar, e avisos no celular (Web Push, sem dependências). */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), https = require('https');

module.exports = function (C) {
  const { db, save, send, readJson, clean, isProf, profAlunos, profTurmas, DATA, today, daysAgo, streak, tasksFor, trilhaResumo, sha, marca } = C;
  for (const k of ['gravacoes', 'aulas', 'avisos']) if (!Array.isArray(db[k])) db[k] = [];
  if (!db.push || typeof db.push !== 'object') db.push = {};
  const GDIR = path.join(DATA, 'gravacoes'); fs.mkdirSync(GDIR, { recursive: true });
  const nomeDe = id => (db.users.find(z => z.id === id) || {}).nome || '';
  const turmasDe = uid => db.turmas.filter(t => (t.alunos || []).includes(uid));
  const podeTurma = (u, t) => u.papel === 'admin' || (isProf(u) && t.professor === u.id);
  const podeAluno = (u, id) => u.papel === 'admin' || (isProf(u) && profAlunos(u).has(id));
  const readRaw = (req, max) => new Promise((ok, no) => { const ch = []; let n = 0; req.on('data', d => { n += d.length; if (n > max) { no(new Error('Arquivo grande demais.')); req.destroy(); } else ch.push(d); }); req.on('end', () => ok(Buffer.concat(ch))); req.on('error', no); });

  /* ================= avisos no celular (Web Push: VAPID + aes128gcm) ================= */
  const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const VF = path.join(DATA, 'vapid.json'); let V;
  try { V = JSON.parse(fs.readFileSync(VF, 'utf8')); } catch (e) {
    const k = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }), jw = k.privateKey.export({ format: 'jwk' });
    V = { jwk: jw, pub: b64u(Buffer.concat([Buffer.from([4]), unb64u(jw.x), unb64u(jw.y)])) }; fs.writeFileSync(VF, JSON.stringify(V)); }
  const vKey = crypto.createPrivateKey({ key: V.jwk, format: 'jwk' });
  function vapidJwt(aud) { const h = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })), c = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:avisos@zenithsolution.app' }));
    const sig = crypto.sign('sha256', Buffer.from(h + '.' + c), { key: vKey, dsaEncoding: 'ieee-p1363' }); return h + '.' + c + '.' + b64u(sig); }
  const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
  /* criptografia da mensagem (RFC 8291 / 8188) */
  function encrypt(sub, payload) {
    const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth), e = crypto.createECDH('prime256v1'); e.generateKeys();
    const asPub = e.getPublicKey(), secret = e.computeSecret(uaPub), salt = crypto.randomBytes(16);
    const ikm = hmac(hmac(auth, secret), Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub, Buffer.from([1])]));
    const prk = hmac(salt, ikm), cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16), nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
    const ci = crypto.createCipheriv('aes-128-gcm', cek, nonce), ct = Buffer.concat([ci.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), ci.final(), ci.getAuthTag()]);
    const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head[20] = asPub.length;
    return Buffer.concat([head, asPub, ct]); }
  function pushOne(uid, sub, msg) { return new Promise(ok => { try {
    const u = new URL(sub.endpoint), body = encrypt(sub, JSON.stringify(msg));
    const rq = https.request(u, { method: 'POST', headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', 'Content-Length': body.length, TTL: 86400, Urgency: 'normal', Authorization: 'vapid t=' + vapidJwt(u.origin) + ', k=' + V.pub } }, r => {
      r.resume(); if (r.statusCode === 404 || r.statusCode === 410) { db.push[uid] = (db.push[uid] || []).filter(s => s.endpoint !== sub.endpoint); save(); } ok(r.statusCode); });
    rq.on('error', () => ok(0)); rq.setTimeout(10000, () => { rq.destroy(); ok(0); }); rq.end(body); } catch (e) { ok(0); } }); }
  function push(uids, msg) { for (const id of new Set(uids)) for (const s of db.push[id] || []) pushOne(id, s, msg); }

  /* ================= provas por nível ================= */
  const PROVA_INST = { violao: 'Violão', guitarra: 'Guitarra', contrabaixo: 'Contrabaixo', bateria: 'Bateria', teclado: 'Teclado', canto: 'Canto', teoria: 'Teoria musical', cavaquinho: 'Cavaquinho', ukulele: 'Ukulele', flauta: 'Flauta doce' };
  const NIVEIS = { 1: 'Iniciante', 2: 'Intermediário', 3: 'Avançado' };
  const SO_TEORIA = ['teoria'];
  const provaKey = (i, n) => i + '-' + n;
  function provasDe(uid) { const a = db.atividades[uid] = db.atividades[uid] || {}; a.provas = a.provas || {}; return a.provas; }
  function provaStatus(uid) { const P = provasDe(uid); const out = [];
    for (const [i, nm] of Object.entries(PROVA_INST)) for (const n of [1, 2, 3]) { const x = P[provaKey(i, n)] || {}; out.push({ inst: i, instrumento: nm, nivel: n, nomeNivel: NIVEIS[n], teoria: x.teoria || null, nota: x.nota || null, pratica: SO_TEORIA.includes(i) ? 'dispensada' : (x.pratica || null), praticaPor: x.praticaPor || '', aprovada: x.aprovada || null }); }
    return out; }
  function fecha(uid, k) { const x = provasDe(uid)[k]; const i = k.split('-')[0]; if (x.teoria && (x.pratica || SO_TEORIA.includes(i)) && !x.aprovada) { x.aprovada = new Date().toISOString(); return true; } return false; }

  /* ================= medalhas e placar ================= */
  function recorde(uid) { const P = db.practice[uid] || {}, ks = Object.keys(P).filter(k => P[k].total >= 60).sort(); let best = 0, run = 0, prev = null;
    for (const k of ks) { const d = new Date(k + 'T12:00:00Z'); run = prev && (d - prev) / 864e5 === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; } return Math.max(best, streak(uid)); }
  function medalhas(uid) {
    const P = db.practice[uid] || {}, a = db.atividades[uid] || {}, total = Object.values(P).reduce((s, d) => s + (d.total || 0), 0), rec = recorde(uid);
    const lic = trilhaResumo(uid).reduce((n, t) => n + t.feitas, 0), trl = trilhaResumo(uid).filter(t => t.concluida).length, trn = Object.values(a.treinos || {}).reduce((n, t) => n + (t.vezes || 0), 0);
    const prv = Object.values(a.provas || {}).filter(x => x.aprovada).length, grav = db.gravacoes.filter(g => g.uid === uid).length;
    const pres = db.aulas.filter(x => (x.presenca || {})[uid] === 'P').length, tdone = Object.values(db.taskDone).filter(D => D[uid]).length;
    const M = [['primeiro', '🎵', 'Primeiro dia', 'Estudou pela primeira vez', total > 0], ['seq3', '🔥', '3 dias seguidos', 'Estudou 3 dias sem parar', rec >= 3], ['seq7', '🔥', 'Uma semana', '7 dias seguidos de estudo', rec >= 7], ['seq30', '🏆', 'Um mês firme', '30 dias seguidos de estudo', rec >= 30],
      ['h10', '⏱️', '10 horas', '10 horas de estudo no app', total >= 36000], ['h50', '⏱️', '50 horas', '50 horas de estudo no app', total >= 180000], ['lic10', '📘', '10 lições', '10 lições de trilha concluídas', lic >= 10], ['trilha', '🎓', 'Trilha completa', 'Concluiu uma trilha inteira', trl >= 1],
      ['trn50', '🎯', '50 treinos', '50 exercícios e testes feitos', trn >= 50], ['prova', '🏅', 'Aprovado', 'Passou numa prova de nível', prv >= 1], ['grav', '🎙️', 'Primeira gravação', 'Enviou uma gravação ao professor', grav >= 1], ['pres10', '✅', 'Presente!', '10 presenças nas aulas', pres >= 10], ['tar10', '📝', 'Tarefeiro', '10 tarefas concluídas', tdone >= 10]];
    return { seguidos: streak(uid), recorde: rec, totalMin: Math.round(total / 60), lista: M.map(([id, ic, nome, desc, ok]) => ({ id, icone: ic, nome, desc, ganha: !!ok })) }; }
  function placar(uid) { return turmasDe(uid).filter(t => t.placar).map(t => ({ turma: t.nome, lista: (t.alunos || []).map(id => { let s = 0; const P = db.practice[id] || {}; for (let i = 0; i < 7; i++) { const d = P[daysAgo(i)]; if (d) s += d.total || 0; } return { nome: (nomeDe(id) || '').split(' ')[0], min: Math.round(s / 60), eu: id === uid }; }).sort((a, b) => b.min - a.min).slice(0, 10) })); }

  /* ================= aulas (chamada) e avisos ================= */
  function freq(uid, turma) { const A = db.aulas.filter(x => x.turma === turma && x.data <= today() && Object.keys(x.presenca || {}).length); const t = A.length, p = A.filter(x => ['P', 'J'].includes((x.presenca || {})[uid])).length; return { presentes: p, total: t, faltas: A.filter(x => (x.presenca || {})[uid] === 'F').length }; }

  /* aviso de prazo: uma vez por dia, tarefas que vencem amanhã */
  setInterval(() => { try { const h = new Date(Date.now() - 4 * 3600e3).getUTCHours(); if (h < 9 || db.config.pushPrazo === today()) return; db.config.pushPrazo = today(); save();
    const am = daysAgo(-1); for (const t of db.tasks.filter(t => t.prazo === am)) { const D = db.taskDone[t.id] || {}; const alvo = C.taskAlvo(t).filter(id => !D[id]); push(alvo, { title: 'Tarefa para amanhã', body: t.titulo, url: '/' }); } } catch (e) { console.error(e); } }, 15 * 60e3);

  /* ================= rotas ================= */
  async function api(req, res, p, m, u) {
    /* --- push --- */
    if (p === '/api/push/chave' && m === 'GET') return send(res, 200, { chave: V.pub, ativo: (db.push[u.id] || []).length });
    if (p === '/api/push/assinar' && (m === 'POST' || m === 'DELETE')) { const b = await readJson(req, 5000); const ok = b && typeof b.endpoint === 'string' && /^https:\/\//.test(b.endpoint) && b.keys && b.keys.p256dh && b.keys.auth;
      if (!ok) return send(res, 400, { erro: 'Assinatura inválida.' }); const L = (db.push[u.id] || []).filter(s => s.endpoint !== b.endpoint);
      if (m === 'POST') L.push({ endpoint: b.endpoint.slice(0, 800), keys: { p256dh: String(b.keys.p256dh).slice(0, 200), auth: String(b.keys.auth).slice(0, 100) }, em: new Date().toISOString() });
      db.push[u.id] = L.slice(-5); save(); return send(res, 200, { ok: true, ativo: db.push[u.id].length }); }
    if (p === '/api/push/teste' && m === 'POST') { push([u.id], { title: 'Avisos ligados ✓', body: 'Você vai receber aqui as tarefas, os avisos da turma e os comentários do professor.', url: '/' }); return send(res, 200, { ok: true }); }

    /* --- gravações do aluno --- */
    if (p === '/api/gravacoes' && m === 'POST') {
      const q = new URL(req.url, 'http://x').searchParams, mime = String(req.headers['content-type'] || '').split(';')[0];
      if (!/^audio\/(webm|ogg|mp4|mpeg|aac|x-m4a|wav)$/.test(mime)) return send(res, 400, { erro: 'Formato de áudio não aceito.' });
      if (db.gravacoes.filter(g => g.uid === u.id).length >= 60) return send(res, 400, { erro: 'Você já tem 60 gravações. Apague algumas antigas para enviar novas.' });
      let buf; try { buf = await readRaw(req, 25 * 1024 * 1024); } catch (e) { return send(res, 413, { erro: 'Gravação grande demais (máximo de 25 MB, uns 20 minutos).' }); }
      if (buf.length < 500) return send(res, 400, { erro: 'A gravação ficou vazia.' });
      const id = crypto.randomUUID(), ext = { webm: 'webm', ogg: 'ogg', mp4: 'm4a', 'x-m4a': 'm4a', aac: 'aac', mpeg: 'mp3', wav: 'wav' }[mime.split('/')[1]];
      fs.writeFileSync(path.join(GDIR, id + '.' + ext), buf);
      const tar = db.tasks.find(t => t.id === q.get('tarefa'));
      const g = { id, uid: u.id, titulo: clean(q.get('titulo') || 'Gravação', 120), arquivo: id + '.' + ext, mime, tam: buf.length, dur: Math.max(0, Math.min(7200, Math.round(+q.get('dur') || 0))), tarefa: tar ? tar.id : '', criado: new Date().toISOString(), comentarios: [], visto: false };
      db.gravacoes.push(g); save();
      const profs = new Set(turmasDe(u.id).map(t => t.professor).filter(Boolean)); if (!profs.size) db.users.filter(z => z.papel === 'admin').forEach(z => profs.add(z.id));
      push([...profs], { title: 'Nova gravação de ' + u.nome.split(' ')[0], body: g.titulo, url: '/admin#gravacoes' });
      return send(res, 200, g); }
    if (p === '/api/gravacoes' && m === 'GET') return send(res, 200, db.gravacoes.filter(g => g.uid === u.id).sort((a, b) => b.criado.localeCompare(a.criado)));
    const ga = /^\/api\/gravacoes\/([\w-]+)(\/audio)?$/.exec(p);
    if (ga) { const g = db.gravacoes.find(x => x.id === ga[1]); if (!g || !(g.uid === u.id || podeAluno(u, g.uid))) return send(res, 404, { erro: 'Gravação não encontrada.' });
      if (ga[2] && m === 'GET') { const f = path.join(GDIR, g.arquivo); let st; try { st = fs.statSync(f); } catch (e) { return send(res, 404, { erro: 'Arquivo não encontrado.' }); }
        const rg = /bytes=(\d*)-(\d*)/.exec(req.headers.range || ''); const H = { 'Content-Type': g.mime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=3600' };
        if (rg) { const a = rg[1] ? +rg[1] : 0, b = rg[2] ? Math.min(+rg[2], st.size - 1) : st.size - 1; res.writeHead(206, { ...H, 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Content-Length': b - a + 1 }); fs.createReadStream(f, { start: a, end: b }).pipe(res); }
        else { res.writeHead(200, { ...H, 'Content-Length': st.size }); fs.createReadStream(f).pipe(res); } return true; }
      if (!ga[2] && m === 'DELETE') { if (g.uid !== u.id && u.papel !== 'admin') return send(res, 403, { erro: 'Só quem gravou pode apagar.' }); try { fs.unlinkSync(path.join(GDIR, g.arquivo)); } catch (e) {} db.gravacoes.splice(db.gravacoes.indexOf(g), 1); save(); return send(res, 200, { ok: true }); } }

    /* --- agenda do aluno: próximas aulas, avisos e frequência --- */
    if (p === '/api/agenda' && m === 'GET') { const T = u.papel === 'aluno' ? turmasDe(u.id) : isProf(u) ? profTurmas(u) : db.turmas; const ids = new Set(T.map(t => t.id));
      return send(res, 200, { proximas: db.aulas.filter(a => ids.has(a.turma) && a.data >= today()).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)).slice(0, 8).map(a => ({ data: a.data, hora: a.hora, tema: a.tema, turma: (T.find(t => t.id === a.turma) || {}).nome })),
        avisos: db.avisos.filter(a => a.turma === 'todos' || ids.has(a.turma)).sort((a, b) => b.criado.localeCompare(a.criado)).slice(0, 15).map(a => ({ id: a.id, texto: a.texto, criado: a.criado, por: a.por, turma: a.turma === 'todos' ? 'Todos' : (T.find(t => t.id === a.turma) || {}).nome })),
        frequencia: u.papel === 'aluno' ? T.map(t => ({ turma: t.nome, ...freq(u.id, t.id) })) : [] }); }

    /* --- provas do aluno --- */
    if (p === '/api/provas' && m === 'GET') return send(res, 200, provaStatus(u.id));
    const pv = /^\/api\/provas\/(\w+)\/([123])\/teoria$/.exec(p);
    if (pv && m === 'POST') { if (!PROVA_INST[pv[1]]) return send(res, 404, { erro: 'Prova não encontrada.' }); const b = await readJson(req); const ac = Math.max(0, +b.acertos || 0), tt = Math.max(1, +b.total || 1), nota = Math.round(ac / tt * 100);
      const k = provaKey(pv[1], pv[2]), x = provasDe(u.id)[k] = provasDe(u.id)[k] || {}; x.tentativas = (x.tentativas || 0) + 1; x.ultima = nota;
      if (nota >= 70 && (!x.nota || nota > x.nota)) { x.nota = nota; x.teoria = x.teoria || new Date().toISOString(); }
      const fechou = fecha(u.id, k); save();
      if (nota >= 70 && !x.aprovada) { const profs = turmasDe(u.id).map(t => t.professor).filter(Boolean); push(profs, { title: u.nome.split(' ')[0] + ' passou na teoria', body: PROVA_INST[pv[1]] + ' — ' + NIVEIS[pv[2]] + ': falta a parte prática.', url: '/admin#provas' }); }
      return send(res, 200, { nota, passou: nota >= 70, aprovada: x.aprovada || null, fechou }); }
    const cp = /^\/api\/certificado\/prova-(\w+)-([123])$/.exec(p);
    if (cp && m === 'GET') { const q = new URL(req.url, 'http://x').searchParams.get('aluno'), alvo = q && (u.papel === 'admin' || podeAluno(u, q)) ? db.users.find(z => z.id === q) : u;
      const x = alvo && (provasDe(alvo.id)[provaKey(cp[1], cp[2])] || {}); if (!x || !x.aprovada) return send(res, 403, { erro: 'Esta prova ainda não foi aprovada.' });
      return send(res, 200, { nome: alvo.nome, trilha: 'Prova de nível ' + NIVEIS[cp[2]] + ' — ' + PROVA_INST[cp[1]], instrumento: PROVA_INST[cp[1]], tipo: 'prova', nivel: NIVEIS[cp[2]], nota: x.nota, pratica: x.praticaPor || '', data: x.aprovada, codigo: sha(alvo.id + cp[1] + cp[2] + x.aprovada).slice(0, 10).toUpperCase(), ...marca() }); }

    /* --- medalhas e placar --- */
    if (p === '/api/conquistas' && m === 'GET') return send(res, 200, { ...medalhas(u.id), placar: placar(u.id) });

    /* ================= painel (professor / coordenação) ================= */
    if (!p.startsWith('/api/admin/') || (u.papel !== 'admin' && !isProf(u))) return false;
    if (p === '/api/admin/gravacoes' && m === 'GET') return send(res, 200, db.gravacoes.filter(g => podeAluno(u, g.uid)).sort((a, b) => b.criado.localeCompare(a.criado)).map(g => ({ ...g, aluno: nomeDe(g.uid), tarefaTitulo: (db.tasks.find(t => t.id === g.tarefa) || {}).titulo || '' })));
    const gc = /^\/api\/admin\/gravacoes\/([\w-]+)\/(comentario|visto)$/.exec(p);
    if (gc && m === 'POST') { const g = db.gravacoes.find(x => x.id === gc[1]); if (!g || !podeAluno(u, g.uid)) return send(res, 404, { erro: 'Gravação não encontrada.' });
      if (gc[2] === 'visto') { g.visto = true; save(); return send(res, 200, g); }
      const b = await readJson(req); const tx = clean(b.texto, 2000); if (!tx) return send(res, 400, { erro: 'Escreva o comentário.' });
      g.comentarios.push({ id: crypto.randomUUID(), por: u.nome, texto: tx, nota: [1, 2, 3, 4, 5].includes(+b.nota) ? +b.nota : null, em: new Date().toISOString() }); g.visto = true; save();
      push([g.uid], { title: 'O professor comentou sua gravação', body: g.titulo + ': ' + tx.slice(0, 120), url: '/gravar.html' }); return send(res, 200, g); }

    const ta = /^\/api\/admin\/turmas\/([\w-]+)\/(aulas|avisos)$/.exec(p);
    if (ta) { const T = db.turmas.find(t => t.id === ta[1]); if (!T || !podeTurma(u, T)) return send(res, 404, { erro: 'Turma não encontrada.' });
      if (ta[2] === 'aulas' && m === 'GET') return send(res, 200, { aulas: db.aulas.filter(a => a.turma === T.id).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora)), frequencia: (T.alunos || []).map(id => ({ id, nome: nomeDe(id), ...freq(id, T.id) })), avisos: db.avisos.filter(a => a.turma === T.id).sort((a, b) => b.criado.localeCompare(a.criado)) });
      if (ta[2] === 'aulas' && m === 'POST') { const b = await readJson(req); if (!/^\d{4}-\d{2}-\d{2}$/.test(b.data || '')) return send(res, 400, { erro: 'Escolha a data da aula.' });
        const reps = Math.max(1, Math.min(26, +b.repetir || 1)), out = [];
        for (let k = 0; k < reps; k++) { const d = new Date(b.data + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7 * k); const a = { id: crypto.randomUUID(), turma: T.id, data: d.toISOString().slice(0, 10), hora: /^\d{2}:\d{2}$/.test(b.hora || '') ? b.hora : '', tema: clean(b.tema, 200), obs: clean(b.obs, 1000), presenca: {}, criada: new Date().toISOString() }; db.aulas.push(a); out.push(a); }
        save(); return send(res, 200, out); }
      if (ta[2] === 'avisos' && m === 'POST') { const b = await readJson(req); const tx = clean(b.texto, 1000); if (!tx) return send(res, 400, { erro: 'Escreva o aviso.' });
        const a = { id: crypto.randomUUID(), turma: T.id, texto: tx, criado: new Date().toISOString(), por: u.nome }; db.avisos.push(a); save(); push(T.alunos || [], { title: 'Aviso — ' + T.nome, body: tx.slice(0, 160), url: '/' }); return send(res, 200, a); } }
    if (p === '/api/admin/avisos' && m === 'POST' && u.papel === 'admin') { const b = await readJson(req); const tx = clean(b.texto, 1000); if (!tx) return send(res, 400, { erro: 'Escreva o aviso.' });
      const a = { id: crypto.randomUUID(), turma: 'todos', texto: tx, criado: new Date().toISOString(), por: u.nome }; db.avisos.push(a); save(); push(db.users.filter(z => z.papel === 'aluno').map(z => z.id), { title: 'Aviso da escola', body: tx.slice(0, 160), url: '/' }); return send(res, 200, a); }
    const au = /^\/api\/admin\/(aulas|avisos)\/([\w-]+)$/.exec(p);
    if (au) { const L = db[au[1]], i = L.findIndex(x => x.id === au[2]); if (i < 0) return send(res, 404, { erro: 'Não encontrado.' }); const x = L[i], T = db.turmas.find(t => t.id === x.turma);
      if (!(u.papel === 'admin' || (T && podeTurma(u, T)))) return send(res, 403, { erro: 'Sem permissão.' });
      if (m === 'DELETE') { L.splice(i, 1); save(); return send(res, 200, { ok: true }); }
      if (m === 'PUT' && au[1] === 'aulas') { const b = await readJson(req, 50000); if (b.data && /^\d{4}-\d{2}-\d{2}$/.test(b.data)) x.data = b.data; if (b.hora !== undefined) x.hora = /^\d{2}:\d{2}$/.test(b.hora) ? b.hora : ''; if (b.tema !== undefined) x.tema = clean(b.tema, 200); if (b.obs !== undefined) x.obs = clean(b.obs, 1000);
        if (b.presenca && typeof b.presenca === 'object') { x.presenca = {}; for (const [k, v] of Object.entries(b.presenca)) if (T && (T.alunos || []).includes(k) && ['P', 'F', 'J'].includes(v)) x.presenca[k] = v; }
        save(); return send(res, 200, x); } }

    if (p === '/api/admin/provas' && m === 'GET') { const al = db.users.filter(z => z.papel === 'aluno' && podeAluno(u, z.id)); const out = [];
      for (const z of al) for (const s of provaStatus(z.id)) if (s.teoria || s.aprovada) out.push({ aluno: z.id, nome: z.nome, ...s });
      return send(res, 200, out.sort((a, b) => (a.aprovada ? 1 : 0) - (b.aprovada ? 1 : 0) || a.nome.localeCompare(b.nome, 'pt-BR'))); }
    if (p === '/api/admin/provas/pratica' && m === 'POST') { const b = await readJson(req); if (!PROVA_INST[b.inst] || ![1, 2, 3].includes(+b.nivel) || !podeAluno(u, b.aluno)) return send(res, 400, { erro: 'Dados inválidos.' });
      const k = provaKey(b.inst, b.nivel), x = provasDe(b.aluno)[k] = provasDe(b.aluno)[k] || {};
      if (b.ok) { x.pratica = new Date().toISOString(); x.praticaPor = u.nome; x.obsPratica = clean(b.obs || '', 500); } else { delete x.pratica; delete x.praticaPor; delete x.aprovada; }
      const fechou = fecha(b.aluno, k); save(); if (fechou) push([b.aluno], { title: 'Parabéns! Você foi aprovado 🎉', body: PROVA_INST[b.inst] + ' — ' + NIVEIS[b.nivel] + '. Seu certificado já está liberado.', url: '/provas.html' });
      return send(res, 200, { ok: true, aprovada: x.aprovada || null }); }
    return false;
  }
  return { api, push, _encrypt: encrypt, _jwt: vapidJwt, _pub: V.pub, normalizeKeys: ['gravacoes', 'aulas', 'avisos', 'push'], PROVA_INST, NIVEIS };
};
