'use strict';
/* Zenith Music — backup completo automático na nuvem: Google Drive, Dropbox, OneDrive (OAuth 2),
   armazenamento compatível com S3 (AWS Signature V4, envio em partes) e WebDAV. Sem dependências.
   Chaves e senhas ficam em DATA/nuvem.json (fora dos backups). */
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto'), http = require('http'), https = require('https');

/* endereços dos provedores (os testes trocam por servidores simulados) */
const E = {
  gAuth: 'https://accounts.google.com/o/oauth2/v2/auth', gToken: 'https://oauth2.googleapis.com/token', gApi: 'https://www.googleapis.com', gUp: 'https://www.googleapis.com/upload',
  dAuth: 'https://www.dropbox.com/oauth2/authorize', dToken: 'https://api.dropboxapi.com/oauth2/token', dApi: 'https://api.dropboxapi.com', dCont: 'https://content.dropboxapi.com',
  oAuth: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize', oToken: 'https://login.microsoftonline.com/common/oauth2/v2.0/token', oApi: 'https://graph.microsoft.com/v1.0'
};
/* só para testes automatizados: aponta os provedores para um servidor simulado */
if (process.env.ZM_NUVEM_TESTE) for (const k of Object.keys(E)) E[k] = E[k].replace(/^https:\/\/([^/]+)/, (x, h) => process.env.ZM_NUVEM_TESTE + '/' + h);
const NOMES = { google: 'Google Drive', dropbox: 'Dropbox', onedrive: 'OneDrive', s3: 'Armazenamento S3', webdav: 'WebDAV (Nextcloud e outros)' };

/* ---------- HTTP ---------- */
function req(url, o = {}) {
  return new Promise((ok, no) => {
    const u = new URL(url), mod = u.protocol === 'http:' ? http : https, h = Object.assign({}, o.headers || {});
    if (Buffer.isBuffer(o.body) || typeof o.body === 'string') h['Content-Length'] = Buffer.byteLength(o.body);
    const r = mod.request(u, { method: o.method || 'GET', headers: h }, res => { const ch = []; res.on('data', d => ch.push(d)); res.on('end', () => { const b = Buffer.concat(ch); let j = null; try { j = JSON.parse(b.toString()); } catch (e) {} ok({ status: res.statusCode, headers: res.headers, body: b, json: j, text: b.toString() }); }); });
    r.on('error', no); r.setTimeout(o.timeout || 120000, () => r.destroy(new Error('tempo esgotado falando com o provedor')));
    if (o.stream) o.stream.pipe(r); else r.end(o.body);
  });
}
const form = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&');
const erroDe = (r, onde) => { const m = (r.json && (r.json.error_description || (r.json.error && (r.json.error.message || r.json.error_summary || r.json.error)) || r.json.error_summary)) || (r.text || '').replace(/<[^>]+>/g, ' ').trim().slice(0, 200); return new Error(onde + ': ' + r.status + (m ? ' — ' + (typeof m === 'string' ? m : JSON.stringify(m)) : '')); };
async function lerParte(fd, pos, n) { const b = Buffer.alloc(n); const { bytesRead } = await fd.read(b, 0, n, pos); return b.subarray(0, bytesRead); }

/* ---------- AWS Signature V4 ---------- */
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const hm = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
function sigv4({ method, url, headers = {}, payloadHash = 'UNSIGNED-PAYLOAD', region, accessKey, secretKey, service = 's3', now = new Date() }) {
  const u = new URL(url), amz = now.toISOString().replace(/[:-]|\.\d{3}/g, ''), day = amz.slice(0, 8);
  const H = Object.assign({}, headers, { host: u.host, 'x-amz-date': amz, 'x-amz-content-sha256': payloadHash });
  const keys = Object.keys(H).map(k => k.toLowerCase()).sort(), hv = {}; for (const k of Object.keys(H)) hv[k.toLowerCase()] = String(H[k]).trim().replace(/\s+/g, ' ');
  const cpath = u.pathname.split('/').map(s => enc(decodeURIComponent(s))).join('/') || '/';
  const q = [...u.searchParams.entries()].map(([k, v]) => [enc(k), enc(v)]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1).map(([k, v]) => k + '=' + v).join('&');
  const creq = [method, cpath, q, keys.map(k => k + ':' + hv[k] + '\n').join(''), keys.join(';'), payloadHash].join('\n');
  const scope = day + '/' + region + '/' + service + '/aws4_request', sts = ['AWS4-HMAC-SHA256', amz, scope, sha256(creq)].join('\n');
  const kS = hm(hm(hm(hm('AWS4' + secretKey, day), region), service), 'aws4_request'), sig = crypto.createHmac('sha256', kS).update(sts).digest('hex');
  const out = {}; for (const k of Object.keys(H)) if (k !== 'host') out[k] = H[k];
  out.Authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${keys.join(';')}, Signature=${sig}`; return { headers: out, signature: sig };
}

module.exports = function (C) {
  const { db, save, send, readJson, DATA, gerarZip, aviso } = C;
  const SF = path.join(DATA, 'nuvem.json');
  let S = {}; try { S = JSON.parse(fs.readFileSync(SF, 'utf8')); } catch (e) {}
  const salvarS = () => { fs.writeFileSync(SF, JSON.stringify(S), { mode: 0o600 }); };
  const N = () => (db.config.nuvem = db.config.nuvem || { provedor: '', ativo: false, freq: 'semanal', manter: 8, status: {} });
  const st = x => { Object.assign(N().status, x); save(); };

  /* ---------- OAuth (Google, Dropbox, OneDrive) ---------- */
  const OA = {
    google: () => ({ auth: E.gAuth, token: E.gToken, scope: 'https://www.googleapis.com/auth/drive.file', extra: { access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' } }),
    dropbox: () => ({ auth: E.dAuth, token: E.dToken, scope: '', extra: { token_access_type: 'offline' } }),
    onedrive: () => ({ auth: E.oAuth, token: E.oToken, scope: 'offline_access Files.ReadWrite.AppFolder User.Read', extra: {} })
  };
  async function token(p) {
    const c = S[p] || {}; if (!c.refresh) throw new Error('Conta não conectada. Toque em "Conectar".');
    if (c.access && c.expira > Date.now() + 60e3) return c.access;
    const o = OA[p](), r = await req(o.token, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'refresh_token', refresh_token: c.refresh, client_id: c.clientId, client_secret: c.clientSecret, scope: p === 'onedrive' ? o.scope : undefined }) });
    if (r.status !== 200 || !r.json || !r.json.access_token) throw erroDe(r, 'Renovar acesso');
    c.access = r.json.access_token; c.expira = Date.now() + (r.json.expires_in || 3600) * 1000; if (r.json.refresh_token) c.refresh = r.json.refresh_token; S[p] = c; salvarS(); return c.access;
  }
  const auth = async p => ({ Authorization: 'Bearer ' + await token(p) });

  /* ---------- provedores ---------- */
  const PASTA = 'Zenith Music - Backups', P = {};
  P.google = {
    async pasta() { const c = S.google; if (c.pasta) { const r = await req(E.gApi + '/drive/v3/files/' + c.pasta + '?fields=id,trashed', { headers: await auth('google') }); if (r.status === 200 && !r.json.trashed) return c.pasta; }
      const r = await req(E.gApi + '/drive/v3/files?fields=id', { method: 'POST', headers: { ...await auth('google'), 'Content-Type': 'application/json' }, body: JSON.stringify({ name: PASTA, mimeType: 'application/vnd.google-apps.folder' }) });
      if (r.status !== 200) throw erroDe(r, 'Criar a pasta no Google Drive'); c.pasta = r.json.id; salvarS(); return c.pasta; },
    async enviar(file, nome, size, prog) { const pasta = await this.pasta();
      const r0 = await req(E.gUp + '/drive/v3/files?uploadType=resumable', { method: 'POST', headers: { ...await auth('google'), 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/zip', 'X-Upload-Content-Length': String(size) }, body: JSON.stringify({ name: nome, parents: [pasta] }) });
      if (r0.status !== 200 || !r0.headers.location) throw erroDe(r0, 'Iniciar envio ao Google Drive'); const loc = r0.headers.location, CH = 32 * 1024 * 1024, fd = await fsp.open(file, 'r');
      try { let pos = 0; while (pos < size) { const b = await lerParte(fd, pos, Math.min(CH, size - pos)); let r, t = 0;
          for (;;) { r = await req(loc, { method: 'PUT', headers: { 'Content-Range': `bytes ${pos}-${pos + b.length - 1}/${size}` }, body: b }).catch(e => ({ status: 0, text: e.message })); if (r.status === 308 || r.status === 200 || r.status === 201 || ++t > 4) break; await new Promise(z => setTimeout(z, 3000 * t)); }
          if (![200, 201, 308].includes(r.status)) throw erroDe(r, 'Enviar parte ao Google Drive'); pos += b.length; prog(pos); } } finally { await fd.close(); } },
    async listar() { const pasta = await this.pasta(); const r = await req(E.gApi + '/drive/v3/files?' + form({ q: `'${pasta}' in parents and trashed=false`, fields: 'files(id,name,size,createdTime)', pageSize: 200 }), { headers: await auth('google') }); if (r.status !== 200) throw erroDe(r, 'Listar backups no Google Drive'); return r.json.files.map(f => ({ id: f.id, nome: f.name, tam: +f.size || 0 })); },
    async apagar(f) { const r = await req(E.gApi + '/drive/v3/files/' + f.id, { method: 'DELETE', headers: await auth('google') }); if (![200, 204, 404].includes(r.status)) throw erroDe(r, 'Apagar backup antigo'); },
    async testar() { const r = await req(E.gApi + '/drive/v3/about?fields=user(emailAddress),storageQuota', { headers: await auth('google') }); if (r.status !== 200) throw erroDe(r, 'Google Drive'); await this.pasta(); const q = r.json.storageQuota || {}; return 'Conectado como ' + (r.json.user || {}).emailAddress + (q.limit ? ' · espaço livre: ' + ((q.limit - q.usage) / 1e9).toFixed(1) + ' GB' : '') + ' · pasta "' + PASTA + '"'; }
  };
  const dArg = o => JSON.stringify(o).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  P.dropbox = {
    async enviar(file, nome, size, prog) { const CH = 32 * 1024 * 1024, fd = await fsp.open(file, 'r'); let sid = null, pos = 0;
      try { while (pos < size || !sid) { const b = await lerParte(fd, pos, Math.min(CH, size - pos)); let r;
          if (!sid) { r = await req(E.dCont + '/2/files/upload_session/start', { method: 'POST', headers: { ...await auth('dropbox'), 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': dArg({ close: false }) }, body: b }); if (r.status !== 200) throw erroDe(r, 'Iniciar envio ao Dropbox'); sid = r.json.session_id; }
          else { r = await req(E.dCont + '/2/files/upload_session/append_v2', { method: 'POST', headers: { ...await auth('dropbox'), 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': dArg({ cursor: { session_id: sid, offset: pos }, close: false }) }, body: b }); if (r.status !== 200) throw erroDe(r, 'Enviar parte ao Dropbox'); }
          pos += b.length; prog(pos); if (!b.length) break; }
        const r = await req(E.dCont + '/2/files/upload_session/finish', { method: 'POST', headers: { ...await auth('dropbox'), 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': dArg({ cursor: { session_id: sid, offset: pos }, commit: { path: '/backups/' + nome, mode: 'add', autorename: true, mute: true } }) }, body: Buffer.alloc(0) });
        if (r.status !== 200) throw erroDe(r, 'Concluir envio ao Dropbox'); } finally { await fd.close(); } },
    async listar() { const r = await req(E.dApi + '/2/files/list_folder', { method: 'POST', headers: { ...await auth('dropbox'), 'Content-Type': 'application/json' }, body: JSON.stringify({ path: '/backups' }) });
      if (r.status === 409) return []; if (r.status !== 200) throw erroDe(r, 'Listar backups no Dropbox'); return r.json.entries.filter(e => e['.tag'] === 'file').map(e => ({ id: e.path_lower, nome: e.name, tam: e.size || 0 })); },
    async apagar(f) { const r = await req(E.dApi + '/2/files/delete_v2', { method: 'POST', headers: { ...await auth('dropbox'), 'Content-Type': 'application/json' }, body: JSON.stringify({ path: f.id }) }); if (![200, 409].includes(r.status)) throw erroDe(r, 'Apagar backup antigo'); },
    async testar() { const r = await req(E.dApi + '/2/users/get_current_account', { method: 'POST', headers: { ...await auth('dropbox'), 'Content-Type': 'application/json' }, body: 'null' }); if (r.status !== 200) throw erroDe(r, 'Dropbox'); return 'Conectado como ' + r.json.email + ' · pasta "/backups" do app'; }
  };
  P.onedrive = {
    async enviar(file, nome, size, prog) { const r0 = await req(E.oApi + '/me/drive/special/approot:/backups/' + encodeURIComponent(nome) + ':/createUploadSession', { method: 'POST', headers: { ...await auth('onedrive'), 'Content-Type': 'application/json' }, body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'rename' } }) });
      if (r0.status !== 200 || !r0.json.uploadUrl) throw erroDe(r0, 'Iniciar envio ao OneDrive'); const CH = 32 * 327680, fd = await fsp.open(file, 'r');
      try { let pos = 0; while (pos < size) { const b = await lerParte(fd, pos, Math.min(CH, size - pos)); let r, t = 0;
          for (;;) { r = await req(r0.json.uploadUrl, { method: 'PUT', headers: { 'Content-Range': `bytes ${pos}-${pos + b.length - 1}/${size}` }, body: b }).catch(e => ({ status: 0, text: e.message })); if ([200, 201, 202].includes(r.status) || ++t > 4) break; await new Promise(z => setTimeout(z, 3000 * t)); }
          if (![200, 201, 202].includes(r.status)) throw erroDe(r, 'Enviar parte ao OneDrive'); pos += b.length; prog(pos); } } finally { await fd.close(); } },
    async listar() { const r = await req(E.oApi + '/me/drive/special/approot:/backups:/children?$select=id,name,size&$top=200', { headers: await auth('onedrive') }); if (r.status === 404) return []; if (r.status !== 200) throw erroDe(r, 'Listar backups no OneDrive'); return r.json.value.map(f => ({ id: f.id, nome: f.name, tam: f.size || 0 })); },
    async apagar(f) { const r = await req(E.oApi + '/me/drive/items/' + f.id, { method: 'DELETE', headers: await auth('onedrive') }); if (![200, 204, 404].includes(r.status)) throw erroDe(r, 'Apagar backup antigo'); },
    async testar() { const r = await req(E.oApi + '/me/drive?$select=owner,quota', { headers: await auth('onedrive') }); if (r.status !== 200) throw erroDe(r, 'OneDrive'); const q = r.json.quota || {}; return 'Conectado como ' + (((r.json.owner || {}).user || {}).displayName || 'conta Microsoft') + (q.remaining ? ' · espaço livre: ' + (q.remaining / 1e9).toFixed(1) + ' GB' : '') + ' · pasta Aplicativos/…/backups'; }
  };
  const s3c = () => { const c = S.s3 || {}; if (!c.endpoint || !c.bucket || !c.accessKey || !c.secretKey) throw new Error('Preencha endereço, bucket e as chaves de acesso.'); return c; };
  const s3url = (c, key, q) => c.endpoint.replace(/\/+$/, '') + '/' + c.bucket + (key ? '/' + key.split('/').map(enc).join('/') : '') + (q ? '?' + q : '');
  async function s3(method, key, q, body, extra = {}) { const c = s3c(), url = s3url(c, key, q), b = body || Buffer.alloc(0);
    const { headers } = sigv4({ method, url, headers: extra, payloadHash: sha256(b), region: c.region || 'us-east-1', accessKey: c.accessKey, secretKey: c.secretKey }); return req(url, { method, headers, body: b }); }
  P.s3 = {
    pre: () => ((S.s3 || {}).prefixo || 'zenith-music/').replace(/^\/+/, ''),
    async enviar(file, nome, size, prog) { const key = this.pre() + nome; let r = await s3('POST', key, 'uploads=', Buffer.alloc(0), { 'Content-Type': 'application/zip' });
      if (r.status !== 200) throw erroDe(r, 'Iniciar envio (S3)'); const id = (/<UploadId>([^<]+)<\/UploadId>/.exec(r.text) || [])[1]; if (!id) throw new Error('O provedor não devolveu o UploadId.');
      const CH = 32 * 1024 * 1024, fd = await fsp.open(file, 'r'), parts = [];
      try { let pos = 0, n = 1; while (pos < size || n === 1) { const b = await lerParte(fd, pos, Math.min(CH, size - pos)); let t = 0;
          for (;;) { r = await s3('PUT', key, 'partNumber=' + n + '&uploadId=' + enc(id), b).catch(e => ({ status: 0, text: e.message })); if (r.status === 200 || ++t > 4) break; await new Promise(z => setTimeout(z, 3000 * t)); }
          if (r.status !== 200) { await s3('DELETE', key, 'uploadId=' + enc(id), Buffer.alloc(0)).catch(() => {}); throw erroDe(r, 'Enviar parte (S3)'); }
          parts.push('<Part><PartNumber>' + n + '</PartNumber><ETag>' + String(r.headers.etag || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '</ETag></Part>'); pos += b.length; n++; prog(pos); if (!b.length) break; }
        r = await s3('POST', key, 'uploadId=' + enc(id), Buffer.from('<CompleteMultipartUpload>' + parts.join('') + '</CompleteMultipartUpload>'), { 'Content-Type': 'application/xml' });
        if (r.status !== 200 || /<Error>/.test(r.text)) throw erroDe(r, 'Concluir envio (S3)'); } finally { await fd.close(); } },
    async listar() { const r = await s3('GET', '', 'list-type=2&prefix=' + enc(this.pre()), Buffer.alloc(0)); if (r.status !== 200) throw erroDe(r, 'Listar backups (S3)');
      return [...r.text.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].map(m => { const k = (/<Key>([^<]+)<\/Key>/.exec(m[1]) || [])[1] || ''; return { id: k.replace(/&amp;/g, '&'), nome: k.split('/').pop(), tam: +((/<Size>(\d+)<\/Size>/.exec(m[1]) || [])[1] || 0) }; }); },
    async apagar(f) { const r = await s3('DELETE', f.id, '', Buffer.alloc(0)); if (![200, 204, 404].includes(r.status)) throw erroDe(r, 'Apagar backup antigo (S3)'); },
    async testar() { await this.listar(); const c = S.s3; return 'Acesso ao bucket "' + c.bucket + '" confirmado · pasta "' + this.pre() + '"'; }
  };
  const dav = () => { const c = S.webdav || {}; if (!c.url || !c.usuario) throw new Error('Preencha o endereço e o usuário do WebDAV.'); return { base: c.url.replace(/\/*$/, '/'), h: { Authorization: 'Basic ' + Buffer.from(c.usuario + ':' + (c.senha || '')).toString('base64') } }; };
  P.webdav = {
    async enviar(file, nome, size, prog) { const { base, h } = dav(); await req(base, { method: 'MKCOL', headers: h }).catch(() => {}); let sent = 0; const rs = fs.createReadStream(file); rs.on('data', d => { sent += d.length; prog(sent); });
      const r = await req(base + encodeURIComponent(nome), { method: 'PUT', headers: { ...h, 'Content-Type': 'application/zip', 'Content-Length': size }, stream: rs, timeout: 6 * 3600e3 }); if (![200, 201, 204].includes(r.status)) throw erroDe(r, 'Enviar ao WebDAV'); },
    async listar() { const { base, h } = dav(); const r = await req(base, { method: 'PROPFIND', headers: { ...h, Depth: '1', 'Content-Type': 'application/xml' }, body: '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:getcontentlength/></d:prop></d:propfind>' });
      if (r.status === 404) return []; if (r.status !== 207) throw erroDe(r, 'Listar backups (WebDAV)');
      return [...r.text.matchAll(/<(?:\w+:)?href>([^<]+)<\/(?:\w+:)?href>/g)].map(m => decodeURIComponent(m[1])).filter(x => /\.zip$/i.test(x)).map(x => ({ id: x, nome: x.split('/').pop(), tam: 0 })); },
    async apagar(f) { const { base, h } = dav(); const r = await req(base + encodeURIComponent(f.nome), { method: 'DELETE', headers: h }); if (![200, 204, 404].includes(r.status)) throw erroDe(r, 'Apagar backup antigo (WebDAV)'); },
    async testar() { const { base, h } = dav(); await req(base, { method: 'MKCOL', headers: h }).catch(() => {}); const r = await req(base, { method: 'PROPFIND', headers: { ...h, Depth: '0' } }); if (r.status !== 207) throw erroDe(r, 'WebDAV'); return 'Pasta ' + base + ' acessível'; }
  };

  /* ---------- envio ---------- */
  let rodando = false;
  async function enviar(motivo) {
    if (rodando) return; const n = N(), p = n.provedor; if (!P[p]) return; rodando = true;
    const stamp = new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 19).replace('T', '-').replace(/:/g, ''), nome = 'zenith-music-completo-' + stamp + '.zip', tmp = path.join(DATA, '.nuvem-' + stamp + '.zip');
    st({ rodando: true, fase: 'Preparando o backup…', progresso: 0, tentativa: new Date().toISOString(), motivo });
    try {
      const ws = fs.createWriteStream(tmp); await gerarZip(ws); await new Promise(ok => ws.end(ok)); const size = fs.statSync(tmp).size;
      st({ fase: 'Enviando para ' + NOMES[p] + '…', tamanho: size }); let last = 0;
      await P[p].enviar(tmp, nome, size, pos => { const pc = Math.floor(pos / size * 100); if (pc !== last) { last = pc; n.status.progresso = pc; } });
      st({ fase: 'Apagando cópias antigas…', progresso: 100 }); let apagados = 0;
      try { const L = (await P[p].listar()).filter(f => /^zenith-music-completo-.*\.zip$/.test(f.nome)).sort((a, b) => a.nome.localeCompare(b.nome)); const keep = Math.max(1, Math.min(60, +n.manter || 8));
        while (L.length > keep) { await P[p].apagar(L.shift()); apagados++; } } catch (e) { console.error('limpeza nuvem:', e.message); }
      st({ rodando: false, fase: '', ok: true, erro: '', ultimo: new Date().toISOString(), arquivo: nome, apagados }); console.log('Backup na nuvem (' + NOMES[p] + '): ' + nome);
    } catch (e) { console.error('Backup na nuvem falhou:', e.message); st({ rodando: false, fase: '', ok: false, erro: e.message, falhou: new Date().toISOString() });
      if (aviso) aviso({ title: 'Backup na nuvem falhou', body: NOMES[p] + ': ' + e.message.slice(0, 140), url: '/admin#backup' });
    } finally { rodando = false; fs.rm(tmp, () => {}); }
  }
  /* agenda: confere a cada 30 min; envia de madrugada (2h–5h) no diário, ou a cada 7 dias no semanal; após falha, tenta de novo em 6 h */
  function agenda() { const n = N(); if (!n.ativo || !P[n.provedor] || rodando || !db.users.length) return; const s = n.status || {}, agora = Date.now(), h = new Date(agora - 4 * 3600e3).getUTCHours();
    if (s.falhou && agora - new Date(s.falhou) < 6 * 3600e3) return; const ult = s.ultimo ? agora - new Date(s.ultimo) : Infinity;
    if (n.freq === 'diario' ? (ult > 20 * 3600e3 && (h >= 2 && h < 6 || ult > 30 * 3600e3)) : ult > 6.8 * 864e5) enviar('automatico'); }
  setInterval(agenda, 30 * 60e3); setTimeout(agenda, 5 * 60e3);
  for (const f of fs.readdirSync(DATA)) if (f.startsWith('.nuvem-')) fs.rm(path.join(DATA, f), () => {});

  /* ---------- rotas (só administrador) ---------- */
  const base = req0 => process.env.PUBLIC_URL ? process.env.PUBLIC_URL.replace(/\/+$/, '') : ((req0.headers['x-forwarded-proto'] || (req0.socket.encrypted ? 'https' : 'http')).split(',')[0] + '://' + (req0.headers['x-forwarded-host'] || req0.headers.host));
  const pub = r => { const n = N(), c = k => S[k] || {}; return { provedor: n.provedor, ativo: !!n.ativo, freq: n.freq, manter: n.manter, status: { ...n.status, rodando }, redirect: base(r) + '/api/nuvem/retorno', nomes: NOMES,
    cfg: { google: { clientId: c('google').clientId || '', temSegredo: !!c('google').clientSecret, conectado: !!c('google').refresh }, dropbox: { clientId: c('dropbox').clientId || '', temSegredo: !!c('dropbox').clientSecret, conectado: !!c('dropbox').refresh },
      onedrive: { clientId: c('onedrive').clientId || '', temSegredo: !!c('onedrive').clientSecret, conectado: !!c('onedrive').refresh }, s3: { endpoint: c('s3').endpoint || '', region: c('s3').region || '', bucket: c('s3').bucket || '', accessKey: c('s3').accessKey || '', prefixo: c('s3').prefixo || 'zenith-music/', temSegredo: !!c('s3').secretKey },
      webdav: { url: c('webdav').url || '', usuario: c('webdav').usuario || '', temSegredo: !!c('webdav').senha } } }; };
  const T = (v, n = 300) => String(v == null ? '' : v).trim().slice(0, n);
  async function api(r, res, p, m, u) {
    if (!(p.startsWith('/api/admin/nuvem') || p === '/api/nuvem/retorno')) return false;
    if (u.papel !== 'admin') return send(res, 403, { erro: 'Somente o administrador.' });
    if (p === '/api/admin/nuvem' && m === 'GET') return send(res, 200, pub(r));
    if (p === '/api/admin/nuvem' && m === 'PUT') { const b = await readJson(r, 20000), n = N();
      if (b.provedor !== undefined) n.provedor = P[b.provedor] ? b.provedor : ''; if (b.ativo !== undefined) n.ativo = !!b.ativo; if (b.freq) n.freq = b.freq === 'diario' ? 'diario' : 'semanal'; if (b.manter) n.manter = Math.max(1, Math.min(60, +b.manter || 8));
      const c = b.cfg || {}, set = (k, campo, v, n2) => { if (v !== undefined && v !== '') { S[k] = S[k] || {}; S[k][campo] = T(v, n2); } };
      for (const k of ['google', 'dropbox', 'onedrive']) if (c[k]) { const old = S[k] || {}; if (c[k].clientId !== undefined && T(c[k].clientId) !== (old.clientId || '')) { S[k] = { clientId: T(c[k].clientId), clientSecret: old.clientSecret }; } set(k, 'clientSecret', c[k].clientSecret); }
      if (c.s3) { for (const f of ['endpoint', 'region', 'bucket', 'accessKey', 'prefixo']) if (c.s3[f] !== undefined) { S.s3 = S.s3 || {}; S.s3[f] = T(c.s3[f]); } set('s3', 'secretKey', c.s3.secretKey); if (S.s3 && S.s3.endpoint && !/^https?:\/\//.test(S.s3.endpoint)) S.s3.endpoint = 'https://' + S.s3.endpoint; }
      if (c.webdav) { for (const f of ['url', 'usuario']) if (c.webdav[f] !== undefined) { S.webdav = S.webdav || {}; S.webdav[f] = T(c.webdav[f], 500); } set('webdav', 'senha', c.webdav.senha); }
      salvarS(); save(); return send(res, 200, pub(r)); }
    if (p === '/api/admin/nuvem/conectar' && m === 'POST') { const b = await readJson(r); const k = b.provedor; if (!OA[k]) return send(res, 400, { erro: 'Provedor inválido.' }); const c = S[k] || {};
      if (!c.clientId || !c.clientSecret) return send(res, 400, { erro: 'Preencha o ID do cliente e o segredo e salve antes de conectar.' });
      const state = crypto.randomBytes(16).toString('hex'); S.oauth = { state, provedor: k, redirect: base(r) + '/api/nuvem/retorno', em: Date.now() }; salvarS(); const o = OA[k]();
      return send(res, 200, { url: o.auth + '?' + form({ client_id: c.clientId, redirect_uri: S.oauth.redirect, response_type: 'code', scope: o.scope || undefined, state, ...o.extra }) }); }
    if (p === '/api/nuvem/retorno' && m === 'GET') { const q = new URL(r.url, 'http://x').searchParams, o = S.oauth || {}, volta = (ok, msg) => send(res, 302, '', { Location: '/admin?nuvem=' + (ok ? 'ok' : 'erro') + '&msg=' + encodeURIComponent(msg) + '#backup' });
      if (!o.state || q.get('state') !== o.state || Date.now() - o.em > 30 * 60e3) return volta(false, 'Conexão expirada. Tente conectar de novo.');
      if (q.get('error')) return volta(false, q.get('error_description') || q.get('error'));
      const k = o.provedor, c = S[k], t = OA[k](); const tr = await req(t.token, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: o.redirect, client_id: c.clientId, client_secret: c.clientSecret }) }).catch(e => ({ status: 0, text: e.message }));
      if (tr.status !== 200 || !tr.json || !tr.json.access_token) return volta(false, erroDe(tr, 'Trocar o código').message);
      if (!tr.json.refresh_token && !c.refresh) return volta(false, 'O provedor não liberou acesso permanente. No Google, remova o acesso do app em myaccount.google.com/permissions e conecte de novo.');
      Object.assign(c, { access: tr.json.access_token, expira: Date.now() + (tr.json.expires_in || 3600) * 1000 }); if (tr.json.refresh_token) c.refresh = tr.json.refresh_token; delete S.oauth; salvarS();
      const n = N(); n.provedor = k; save(); return volta(true, NOMES[k] + ' conectado.'); }
    if (p === '/api/admin/nuvem/testar' && m === 'POST') { const n = N(); if (!P[n.provedor]) return send(res, 400, { erro: 'Escolha e salve um provedor.' }); try { return send(res, 200, { ok: true, msg: await P[n.provedor].testar() }); } catch (e) { return send(res, 400, { erro: e.message }); } }
    if (p === '/api/admin/nuvem/enviar' && m === 'POST') { if (!P[N().provedor]) return send(res, 400, { erro: 'Escolha e salve um provedor.' }); if (rodando) return send(res, 409, { erro: 'Já existe um envio em andamento.' }); enviar('manual'); return send(res, 200, { iniciado: true }); }
    if (p === '/api/admin/nuvem/desconectar' && m === 'POST') { const b = await readJson(r); if (S[b.provedor]) { delete S[b.provedor].refresh; delete S[b.provedor].access; if (['s3', 'webdav'].includes(b.provedor)) delete S[b.provedor]; salvarS(); } return send(res, 200, pub(r)); }
    return false;
  }
  return { api, enviar, _E: E, _sigv4: sigv4, _S: () => S };
};
