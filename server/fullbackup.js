'use strict';
/* Zenith Music — backup completo: dados + arquivos da Biblioteca + gravações dos alunos num único
   ZIP (formato ZIP64, sem compressão: áudio e PDF já são comprimidos). Gerado em fluxo, sem montar
   o arquivo inteiro na memória, e restaurável pelo painel. Sem dependências. */
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto');

/* ---------- CRC-32 ---------- */
const CRC = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c; }
const crc32 = (buf, c = -1) => { for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return c; };

/* ---------- escritor ZIP64 em fluxo ---------- */
function u64(n) { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; }
async function writeZip(out, entries) {
  /* entries: [{ name, file? , data? }] ; out: stream gravável */
  let off = 0; const cd = [];
  let fail = null; out.on('error', e => { fail = e; }); out.on('close', () => { if (!fail) fail = new Error('conexão fechada'); });
  const put = b => { if (fail) return Promise.reject(fail); off += b.length; if (out.write(b)) return Promise.resolve(); return new Promise((ok, no) => { const d = () => { out.off('close', c); ok(); }, c = () => { out.off('drain', d); no(fail || new Error('conexão fechada')); }; out.once('drain', d); out.once('close', c); }); };
  for (const e of entries) {
    const nm = Buffer.from(e.name, 'utf8'), start = off;
    /* cabeçalho local: tamanhos no descritor (bit 3) e extra ZIP64 */
    const lx = Buffer.concat([Buffer.from([1, 0, 16, 0]), u64(0), u64(0)]);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(45, 4); lh.writeUInt16LE(0x0808, 6); lh.writeUInt16LE(0, 8);
    lh.writeUInt32LE(0, 10); lh.writeUInt32LE(0, 14); lh.writeUInt32LE(0xffffffff, 18); lh.writeUInt32LE(0xffffffff, 22); lh.writeUInt16LE(nm.length, 26); lh.writeUInt16LE(lx.length, 28);
    await put(Buffer.concat([lh, nm, lx]));
    /* CRC nativo do Node 22 (bem mais rápido); se não houver, usa a tabela */
    const ZC = require('zlib').crc32; let crc = ZC ? 0 : -1, size = 0; const up = b => { crc = ZC ? ZC(b, crc) : crc32(b, crc); };
    if (e.data) { up(e.data); size = e.data.length; await put(e.data); }
    else { for await (const ch of fs.createReadStream(e.file, { highWaterMark: 1 << 20 })) { up(ch); size += ch.length; await put(ch); } }
    crc = ZC ? crc >>> 0 : (crc ^ -1) >>> 0;
    const dd = Buffer.alloc(24); dd.writeUInt32LE(0x08074b50, 0); dd.writeUInt32LE(crc, 4); dd.writeBigUInt64LE(BigInt(size), 8); dd.writeBigUInt64LE(BigInt(size), 16); await put(dd);
    cd.push({ nm, crc, size, start });
  }
  const cdStart = off;
  for (const c of cd) {
    const x = Buffer.concat([Buffer.from([1, 0, 24, 0]), u64(c.size), u64(c.size), u64(c.start)]);
    const h = Buffer.alloc(46); h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(45, 4); h.writeUInt16LE(45, 6); h.writeUInt16LE(0x0808, 8); h.writeUInt16LE(0, 10); h.writeUInt32LE(0, 12);
    h.writeUInt32LE(c.crc, 16); h.writeUInt32LE(0xffffffff, 20); h.writeUInt32LE(0xffffffff, 24); h.writeUInt16LE(c.nm.length, 28); h.writeUInt16LE(x.length, 30); h.writeUInt32LE(0xffffffff, 42);
    await put(Buffer.concat([h, c.nm, x]));
  }
  const cdSize = off - cdStart, z64 = off;
  const e64 = Buffer.alloc(56); e64.writeUInt32LE(0x06064b50, 0); e64.writeBigUInt64LE(44n, 4); e64.writeUInt16LE(45, 12); e64.writeUInt16LE(45, 14);
  e64.writeBigUInt64LE(BigInt(cd.length), 24); e64.writeBigUInt64LE(BigInt(cd.length), 32); e64.writeBigUInt64LE(BigInt(cdSize), 40); e64.writeBigUInt64LE(BigInt(cdStart), 48);
  const loc = Buffer.alloc(20); loc.writeUInt32LE(0x07064b50, 0); loc.writeBigUInt64LE(BigInt(z64), 8); loc.writeUInt32LE(1, 16);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(0xffff, 8); end.writeUInt16LE(0xffff, 10); end.writeUInt32LE(0xffffffff, 12); end.writeUInt32LE(0xffffffff, 16);
  await put(Buffer.concat([e64, loc, end]));
  return off;
}

/* ---------- leitor ZIP (aceita ZIP64) ---------- */
async function readZip(file) {
  const fd = await fsp.open(file, 'r');
  try {
    const st = await fd.stat(), tl = Math.min(st.size, 65557 + 20 + 56), tail = Buffer.alloc(tl); await fd.read(tail, 0, tl, st.size - tl);
    let e = -1; for (let i = tl - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('Arquivo ZIP inválido.');
    let n = tail.readUInt16LE(e + 10), cdSize = tail.readUInt32LE(e + 12), cdOff = tail.readUInt32LE(e + 16);
    if (e >= 20 && tail.readUInt32LE(e - 20) === 0x07064b50) { const z = Number(tail.readBigUInt64LE(e - 12)), b = Buffer.alloc(56); await fd.read(b, 0, 56, z);
      if (b.readUInt32LE(0) === 0x06064b50) { n = Number(b.readBigUInt64LE(32)); cdSize = Number(b.readBigUInt64LE(40)); cdOff = Number(b.readBigUInt64LE(48)); } }
    const cd = Buffer.alloc(cdSize); await fd.read(cd, 0, cdSize, cdOff); const out = []; let p = 0;
    for (let i = 0; i < n && p + 46 <= cd.length; i++) {
      if (cd.readUInt32LE(p) !== 0x02014b50) break;
      const method = cd.readUInt16LE(p + 10), nl = cd.readUInt16LE(p + 28), xl = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32);
      let csize = cd.readUInt32LE(p + 20), usize = cd.readUInt32LE(p + 24), lho = cd.readUInt32LE(p + 42);
      const name = cd.subarray(p + 46, p + 46 + nl).toString('utf8'); let x = p + 46 + nl; const xe = x + xl;
      while (x + 4 <= xe) { const id = cd.readUInt16LE(x), sz = cd.readUInt16LE(x + 2); if (id === 1) { let q = x + 4; if (usize === 0xffffffff) { usize = Number(cd.readBigUInt64LE(q)); q += 8; } if (csize === 0xffffffff) { csize = Number(cd.readBigUInt64LE(q)); q += 8; } if (lho === 0xffffffff) { lho = Number(cd.readBigUInt64LE(q)); } } x += 4 + sz; }
      out.push({ name, method, csize, usize, lho }); p = xe + cl;
    }
    const dataStart = async z => { const lh = Buffer.alloc(30); await fd.read(lh, 0, 30, z.lho); return z.lho + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28); };
    return { entries: out, fd, dataStart };
  } catch (err) { await fd.close(); throw err; }
}
async function extractTo(zip, z, dest) { const s = await zip.dataStart(z); await fsp.mkdir(path.dirname(dest), { recursive: true }); const tmp = dest + '.tmp-' + crypto.randomUUID();
  await new Promise((ok, no) => { const rs = fs.createReadStream(null, { fd: zip.fd.fd, start: s, end: s + z.csize - 1, autoClose: false }), src = z.method === 8 ? rs.pipe(require('zlib').createInflateRaw()) : rs, ws = fs.createWriteStream(tmp); src.on('error', no); ws.on('error', no); ws.on('finish', ok); src.pipe(ws); });
  await fsp.rename(tmp, dest); }
async function readText(zip, z) { const s = await zip.dataStart(z), b = Buffer.alloc(z.csize); await zip.fd.read(b, 0, z.csize, s); return (z.method === 8 ? require('zlib').inflateRawSync(b) : b).toString('utf8'); }

module.exports = function (C) {
  const { db, save, send, DATA, snapshot, validUsers, restoreUsers, today } = C;
  const PASTAS = ['midia', 'gravacoes'];
  /* nomes seguros dentro do ZIP: só letras, números, ponto, traço e sublinhado */
  const SAFE = /^(midia|gravacoes)\/([\w.-]+\/)?[\w.-]+$/;
  function listar() { const L = []; for (const top of PASTAS) { const root = path.join(DATA, top); const walk = (d, rel) => { let it = []; try { it = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
      for (const x of it) { if (x.name.startsWith('.')) continue; const r = rel ? rel + '/' + x.name : x.name, f = path.join(d, x.name); if (x.isDirectory()) { if (!rel) walk(f, r); } else if (/\.tmp-/.test(x.name) === false) { const nm = top + '/' + r; if (SAFE.test(nm)) L.push({ name: nm, file: f, size: fs.statSync(f).size }); } } }; walk(root, ''); } return L; }
  const status = () => { const L = listar(); return { arquivos: L.length, tamanho: L.reduce((a, x) => a + x.size, 0), ultimo: db.config.ultimoBackupCompleto || null, ultimoAuto: db.config.ultimoBackupAuto || null, pastaExterna: !!process.env.BACKUP_DIR }; };
  async function gerar(out) { const L = listar(); const dados = Buffer.from(JSON.stringify(snapshot('completo'))); return writeZip(out, [{ name: 'dados.json', data: dados }, { name: 'LEIA-ME.txt', data: Buffer.from('Backup completo do Zenith Music (' + new Date().toISOString() + ').\r\ndados.json = cadastros, progresso, turmas, repertório etc.\r\nmidia/ = arquivos da Biblioteca.\r\ngravacoes/ = gravações enviadas pelos alunos.\r\nPara restaurar: Painel > Backup > Restaurar backup completo (.zip).\r\n') }, ...L]); }

  /* cópia automática semanal numa pasta externa (BACKUP_DIR), mantendo as 4 últimas */
  async function auto() { const dir = process.env.BACKUP_DIR; if (!dir || !db.users.length) return; const last = db.config.ultimoBackupAuto; if (last && Date.now() - new Date(last) < 6.5 * 864e5) return;
    try { await fsp.mkdir(dir, { recursive: true }); const nm = 'zenith-music-completo-' + today() + '.zip', tmp = path.join(dir, '.' + nm + '.parcial'); const ws = fs.createWriteStream(tmp); await gerar(ws); await new Promise(ok => ws.end(ok)); await fsp.rename(tmp, path.join(dir, nm));
      const all = (await fsp.readdir(dir)).filter(f => /^zenith-music-completo-.*\.zip$/.test(f)).sort(); while (all.length > 4) await fsp.unlink(path.join(dir, all.shift()));
      db.config.ultimoBackupAuto = new Date().toISOString(); save(); console.log('Backup completo salvo em ' + dir + '/' + nm); } catch (e) { console.error('Backup externo falhou:', e.message); } }
  setTimeout(auto, 60e3); setInterval(auto, 3 * 3600e3);

  async function api(req, res, p, m, u) {
    if (u.papel !== 'admin') return false;
    if (p === '/api/admin/backup-completo/status' && m === 'GET') return send(res, 200, status());
    if (p === '/api/admin/backup-completo' && m === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="zenith-music-backup-completo-' + today() + '.zip"', 'Cache-Control': 'no-store' });
      try { await gerar(res); db.config.ultimoBackupCompleto = new Date().toISOString(); save(); } catch (e) { console.error('backup completo:', e); } res.end(); return true; }
    if (p === '/api/admin/backup-completo/restaurar' && m === 'PUT') {
      const sp = new URL(req.url, 'http://x').searchParams, up = sp.get('up') || '', pos = +sp.get('pos') || 0, fim = sp.get('fim') === '1', modo = sp.get('modo') === 'mesclar' ? 'mesclar' : 'substituir';
      if (!/^[\w-]{8,64}$/.test(up)) return send(res, 400, { erro: 'Envio inválido.' });
      const tmp = path.join(DATA, '.restaurar-' + up + '.zip'); let cur = 0; try { cur = fs.statSync(tmp).size; } catch (e) {}
      if (pos > cur) return send(res, 409, { erro: 'Parte fora de ordem.', pos: cur }); if (pos < cur) fs.truncateSync(tmp, pos);
      await new Promise((ok, no) => { const ws = fs.createWriteStream(tmp, { flags: 'a' }); req.pipe(ws); ws.on('finish', ok); ws.on('error', no); req.on('aborted', () => { ws.destroy(); no(new Error('abortado')); }); }).catch(() => null);
      const got = fs.existsSync(tmp) ? fs.statSync(tmp).size : 0; if (!fim) return send(res, 200, { pos: got });
      let zip; try { zip = await readZip(tmp); } catch (e) { fs.rm(tmp, () => {}); return send(res, 400, { erro: 'Não consegui abrir o ZIP: ' + e.message }); }
      try {
        const dj = zip.entries.find(z => z.name === 'dados.json'); if (!dj) throw new Error('Este ZIP não é um backup completo do Zenith Music (falta o dados.json).');
        let data; try { data = JSON.parse(await readText(zip, dj)); } catch (e) { throw new Error('O dados.json está danificado.'); }
        if (data.app !== 'zenith-batuque') throw new Error('Este arquivo não é um backup do Zenith Music.');
        const er = validUsers(data.users); if (er) throw new Error(er);
        let arq = 0, pul = 0;
        for (const z of zip.entries) { if (z.name === 'dados.json' || z.name === 'LEIA-ME.txt') continue; if (!SAFE.test(z.name) || z.name.includes('..')) { pul++; continue; }
          const dest = path.join(DATA, ...z.name.split('/')); if (modo === 'mesclar' && fs.existsSync(dest)) { pul++; continue; } await extractTo(zip, z, dest); arq++; }
        const n = restoreUsers(data.users, modo, data);
        if (modo === 'mesclar') { /* traz também as coleções, itens e gravações que ainda não existem */
          if (data.midia) { for (const c of data.midia.colecoes || []) if (!db.midia.colecoes.some(x => x.id === c.id)) db.midia.colecoes.push(c); for (const it of data.midia.itens || []) if (!db.midia.itens.some(x => x.id === it.id)) db.midia.itens.push(it); }
          for (const k of ['gravacoes', 'musicas', 'listas', 'turmas', 'aulas', 'avisos']) if (Array.isArray(data[k])) for (const x of data[k]) if (x && x.id && !db[k].some(y => y.id === x.id)) db[k].push(x);
        } else { if (data.midia && Array.isArray(data.midia.colecoes)) db.midia = data.midia; }
        save();
        return send(res, 200, { ok: true, cadastros: n, arquivos: arq, ignorados: pul, voceContinua: db.users.some(z => z.id === u.id) });
      } catch (e) { return send(res, 400, { erro: e.message }); }
      finally { await zip.fd.close().catch(() => {}); fs.rm(tmp, () => {}); }
    }
    return false;
  }
  for (const f of fs.readdirSync(DATA)) if (f.startsWith('.restaurar-')) fs.rm(path.join(DATA, f), () => {});
  return { api, status, gerar, _writeZip: writeZip, _readZip: readZip };
};
