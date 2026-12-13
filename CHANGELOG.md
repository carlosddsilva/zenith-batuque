# Changelog

## v2.0.0 — 2026-12-13
- Painel do professor com abas: Alunos, Progresso, Tarefas e Backup
- Progresso dos alunos guardado no servidor: hinos aprendidos/estudando, favoritos e tempo de prática por hino (o aluno não perde ao trocar de aparelho)
- Tempo de estudo diário por área (Ritmos, Harpa, Campo harmônico, Pentatônicas), dias seguidos e gráfico dos últimos 30 dias por aluno
- Filtros: quem não estuda há 7 dias e quem estudou na semana
- Tarefas: o professor passa para todos ou para alunos escolhidos, com prazo e link para a página ou o hino; o aluno vê no botão "Tarefas" e marca como feita
- Contador de dias seguidos no cabeçalho do aluno
- Backup passa a incluir progresso, prática e tarefas

## v1.8.0 — 2026-12-13
- Backing track da tela principal: o seletor de Tom agora tem as 12 tonalidades menores (Cm a Bm), separadas das maiores
- A lista de progressões mostra só as que combinam com o tipo de tom escolhido; ao trocar entre maior e menor, a progressão muda sozinha
- Novas progressões menores: Balada menor i–VI–III–VII, Épico i–VI–VII–i e Blues menor de 12 compassos
- Acordes escritos com sustenidos ou bemóis conforme a armadura (ex.: G#m – F# – E – D#7)

## v1.7.0 — 2026-12-13
- O app passa a se chamar Zenith Music (títulos, cabeçalhos, login, painel, manifesto do PWA, mensagem de acesso por WhatsApp)
- Backups baixados passam a se chamar zenith-music-backup-AAAA-MM-DD.json (backups antigos continuam sendo aceitos)

## v1.6.0 — 2026-12-13
- Pentatônicas: chave "Progressão da escala" no backing track, com três modos que o aluno alterna enquanto a base toca
  - Notas do acorde: acende no braço as notas do acorde atual (notas-alvo), inclusive as que estão fora da escala
  - Escala de cada acorde: mostra a pentatônica maior ou menor de cada acorde da progressão
  - Tocar a escala: a guitarra toca o desenho escolhido subindo e descendo no ritmo da base

## v1.5.0 — 2026-12-13
- Novas progressões com o 6º grau nos backing tracks
  - Ritmos: Anos 50 I–vi–ii–V, Pop vi–IV–I–V, Louvor I–IV–vi–V, Deceptiva I–IV–V–vi, Hino I–IV–I–vi–ii–V7, Menor i–VI–iv–V7, Menor i–iv–VI–V7
  - Pentatônicas (maior): Anos 50, Pop vi–IV–I–V, Deceptiva, Hino; (menor): i–VI–iv–V, i–iv–VI–V, Épico i–VI–VII–i

## v1.4.0 — 2026-12-13
- Harpa Cristã Cifrada: cifra e partitura de cada um dos 640 hinos em imagem própria (harpa/cifras/NNN.webp), recortadas do livro completo
- Aba "Cifra e partitura" mostra só o hino selecionado; arranjos de piano, bateria e contrabaixo mostram só as páginas daquele hino
- Removido o PDF antigo de violão (15 páginas)
- Nomes dos 640 hinos preenchidos a partir do livro cifrado

## v1.3.0 — 2026-12-12
- Backup e restauração no painel administrativo
- Cópia automática diária no servidor (guarda as últimas 30) e cópia manual
- Baixar backup em arquivo .json e restaurar de arquivo ou de uma cópia do servidor
- Restaurar substituindo tudo ou só adicionando quem falta; cópia de segurança automática antes de cada restauração

## v1.2.0 — 2026-12-12
- Servidor próprio (Node 22, sem dependências) no lugar do Nginx
- Acesso só para alunos cadastrados: login, sessão de 30 dias, troca de senha no primeiro acesso
- Painel administrativo em /admin: cadastrar, editar, renovar validade, bloquear, gerar nova senha, desconectar e excluir alunos; envio dos dados por WhatsApp
- Limite de aparelhos por aluno, vencimento do acesso e bloqueio imediato
- Primeiro administrador criado com o código de configuração mostrado nos logs
- Dados em /data/db.json (volume da stack)

## v1.1.0 — 2026-12-12
- Deploy em container: Dockerfile (Nginx), configuração com cache e Range, stack para Portainer com Traefik em music.zenithsolution.app
- GitHub Actions publica a imagem em ghcr.io/carlosddsilva/zenith-batuque a cada push
- DEPLOY.md com o passo a passo da stack

## v1.0.0 — 2026-12-12
- Ritmos de bateria (46) com viradas, backing track e levadas de harmonia por instrumento
- Modos Bateria, Teclado, Violão e Guitarra com simuladores visuais
- Gospel: ritmos de louvor e hino; Escola Harpa Cristã com 640 hinos
- Campo harmônico (maior, menor natural, harmônica e melódica) com funções e treino
- Pentatônicas para guitarra e violão com backing tracks e exemplos de solo
- PWA instalável com cache offline
