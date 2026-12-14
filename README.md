# Zenith Music

Academia de música em PWA: ritmos de bateria com backing tracks, simulador de bateria, teclado, violão e guitarra, e uma escola de hinos da Harpa Cristã.

## Módulos

| Página | O que faz |
|---|---|
| `index.html` | 46 ritmos (rock, brasileiros, groove, latinos, gospel, jazz/blues), andamento, viradas, backing track com baixo e levadas de harmonia por instrumento, modos Bateria / Teclado / Violão / Guitarra |
| `harpa.html` | Escola Harpa Cristã: 640 hinos em MIDI, vozes separadas, velocidade e tom, cifra automática, teclado com notas caindo, violão, partituras em PDF, trilha de 5 níveis e progresso |
| `campo.html` | Campo harmônico de todas as tonalidades maiores e menores (natural, harmônica, melódica), funções, cadências, dominantes secundárias e treino |
| `penta.html` | Pentatônicas maiores e menores para guitarra e violão: 5 desenhos, backing tracks, exercícios e exemplos de solo em tablatura |

| `/trilha.html` | Trilhas de violão, teclado e bateria com certificado |
| `/afinador.html` | Afinador, encontre a nota e precisão rítmica pelo microfone |
| `/ouvido.html` | Percepção musical e leitura de partitura |
| `/violao-escola.html` | Escola de violão: acordes, batidas, dedilhado, melodias, exercícios, mapa do braço |
| `/provas.html` | Provas por nível (teoria automática + prática aprovada pelo professor) e certificados |
| `/gravar.html` | Gravar e enviar ao professor, ver comentários |
| `/teoria.html` | Teoria musical em 14 lições com testes |
| `/infantil.html` | Musicalização infantil: 6 jogos |
| `/ministerio.html` | Ministério de louvor: papéis, sinais, dinâmica, ensaio, transições, checklists |
| `/cavaquinho.html` `/ukulele.html` `/flauta.html` | Escolas de cavaquinho, ukulele e flauta doce |
| `/teclado-escola.html` | Escola de teclado: fundamentos, acordes e inversões, levadas (hino, valsa, marcha, balada, arpejo, pop, gospel), louvor, escalas, melodias, exercícios, leitura em clave de sol e fá, mapa de acordes |
| `/canto.html` | Escola de canto com microfone: aquecimento guiado, cante a nota, intervalos, escalas, segunda voz, extensão vocal, saúde e respiração |
| `/repertorio.html` | Repertório da igreja: cifras com troca de tom, listas do culto/ensaio, modo apresentação (professores editam) |
| `/banda.html` | Banda virtual: bateria, baixo, teclado e violão tocando a sequência de acordes em 10 estilos |
| `/contrabaixo.html` | Escola de contrabaixo (4 cordas): fundamentos, escalas, arpejos, grooves, baixo no louvor, walking bass, slap e tapping, exercícios e mapa do braço |
| `/bateria-escola.html` | Escola de bateria: rudimentos, grooves, viradas, exercícios e leitura, com bateria animada |
| `/guitarra.html` | Escola de guitarra: tablaturas, base, solo, exercícios e mapa do braço |
| `/violao-ritmos.html` | 14 ritmos de violão do guia com braço animado e a gravação original |
| `/biblioteca.html` | Biblioteca de áudios, MIDIs e PDFs enviados pelo professor |
| `/admin` | Painel do professor: alunos, progresso e tempo de estudo, tarefas, backup |
| `/login` | Entrada dos alunos e troca de senha no primeiro acesso |

Todos os sons são sintetizados no navegador (Web Audio API). O servidor (`server/server.js`) é Node 22 sem dependências: serve o app, controla o acesso e guarda os cadastros em `/data/db.json`.

## Estrutura

```
index.html  harpa.html  campo.html  penta.html
harpa-core.js     leitura de MIDI, separação de vozes, cifra automática
manifest.json     PWA
sw.js             service worker (cache do app e dos 640 MIDIs)
icon.svg
harpa/
  indice.json     quais arquivos de conteúdo existem
  midi/001.mid … 640.mid
  cifras/001.webp … 640.webp   cifra e partitura de cada hino
  piano.pdf  bateria.pdf  contrabaixo.pdf
```

## Rodar localmente

```bash
DATA_DIR=./data node server/server.js
# abra http://localhost:8080 — o código para criar o administrador aparece no terminal
```

## Publicar

Com Docker/Portainer: veja `DEPLOY.md` (stack pronta em `docker-compose.yml`).


Qualquer hospedagem estática com HTTPS (Nginx, Apache, GitHub Pages, Cloudflare Pages). As partituras são lidas por partes (Range requests), o que Nginx e Apache já suportam.

Ao mudar arquivos, aumente a versão em `sw.js` (`const C='batuque-vN'`) para os aparelhos atualizarem o cache.

## Conteúdo da Harpa Cristã

- Se `harpa/indice.json` existir, o app carrega os hinos da pasta `harpa/` e esconde a importação.
- Sem ela, cada usuário importa o .zip dos MIDIs e os PDFs no próprio aparelho (`harpa.html#admin` mostra o botão de importação).
- `harpa/midi/025.mid` do pacote original está vazio; está listado em `semMidi` no `indice.json`.
- As partituras são arranjos de terceiros. Confirme a autorização dos arranjadores e da CPAD antes de distribuir.

## Versões

Ver `CHANGELOG.md`. Cada versão publicada recebe uma tag `vX.Y.Z`.

## Backup

- Painel › Backup › **Baixar backup completo (.zip)**: dados + Biblioteca + gravações. Baixe toda semana e guarde fora do servidor.
- Opcional: defina `BACKUP_DIR` (ex.: `/backup`, montado em outro disco ou pasta sincronizada) para o servidor gravar sozinho um backup completo por semana (mantém os 4 últimos).
- **Backup automático na nuvem** (Painel › Backup): Google Drive, Dropbox, OneDrive, S3 (Backblaze B2, R2, Wasabi, Amazon) ou WebDAV (Nextcloud, Koofr). O passo a passo de cada um está na tela. O endereço de retorno é `https://SEU-DOMINIO/api/nuvem/retorno`; se aparecer errado na tela (por causa do proxy), defina `PUBLIC_URL=https://music.zenithsolution.app`. O envio cria um arquivo temporário do tamanho do backup no volume `/data`, então deixe esse espaço livre.
- Para recuperar: suba o app vazio, crie um administrador provisório e use **Restaurar backup completo**.
