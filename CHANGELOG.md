# Changelog

## v5.2.7 — Cifras com tablatura e leitura no celular
- **Tablatura**: as linhas da tab aparecem num bloco que rola de lado, sem quebrar; a banda virtual ignora a tab e não conta duas vezes os acordes escritos em cima dela (já estão na linha [Solo]/[Interlúdio]).
- Linhas como `[Intro] D D4 D` e `( Em7 G D A )` viram título + acordes, trocam de tom e entram na banda.
- **No celular**, a cifra quebra a linha entre palavras com cada acorde em cima da palavra certa: nenhum acorde fica cortado na direita e a palavra não é partida no meio.

## v5.2.6 — Cifras coladas de PDF ou sites
- A leitura dos acordes ignora caracteres invisíveis e espaços especiais que vêm junto ao copiar de PDF, Word ou sites, e aceita ♯, ♭ e º. Ao salvar, a cifra é limpa desses caracteres.

## v5.2.5 — Montar a sequência da banda pela cifra
- No editor da música, **"Montar a sequência da banda"**: lê os acordes da cifra (acordes na linha de cima da letra, sem precisar de colchetes) e você escolhe quantos compassos cada um dura (½, 1, 2, 3 ou 4). A sequência é escrita sozinha.
- **Bater o andamento**: toque no ritmo da música e o BPM é calculado.
- **Ouvir**: prévia com piano e metrônomo para conferir o tempo antes de salvar.
- Na banda virtual, quando a música não tem sequência montada, aparece o aviso de que o tempo é aproximado, com o link para montar.

## v5.2.4 — Banda virtual lê mais formatos de cifra
- A banda agora reconhece acordes em linhas com rótulo de parte (`[Intro] A9 E/G#`, `Refrão: C G/B Am`, `Solo - Em C`) e com marca de repetição (`(2x)`, `x3`), comuns em cifras copiadas da internet.
- Música sem acordes: a página da música avisa no lugar do botão "Tocar com a banda", e o Play da banda mostra o que preencher em vez de não fazer nada.

## v5.2.3 — Repertório: adicionar músicas em listas já criadas
- Na página da lista, novo campo **"+ Adicionar música à lista"**, que salva na hora (antes era preciso entrar em "Editar lista").
- Na página de cada música, **"+ Adicionar a uma lista"**, já no tom escolhido. Músicas que já estão na lista aparecem com ✓.
- Se ainda não houver músicas cadastradas, a lista avisa e mostra o botão "+ Nova música".

## v5.2.2 — Correção na Escola de canto
- **Parar** agora corta o som na hora no Aquecimento, nas Escalas e na Segunda voz (antes as notas já agendadas continuavam tocando).
- Tocar em **Começar** de novo não sobrepõe mais dois exercícios: o anterior é encerrado antes. Escalas e Segunda voz ganharam o botão Parar.

## v5.2.1 — Páginas públicas de privacidade e termos
- Novas páginas `/privacidade` e `/termos`, abertas sem login (exigidas pelo Google para publicar o app do backup no Google Drive).

## v5.2.0 — Backup automático na nuvem
- Painel › Backup › **Backup automático na nuvem**: o servidor envia sozinho o backup completo (dados + Biblioteca + gravações) para **Google Drive**, **Dropbox**, **OneDrive**, qualquer armazenamento **S3** (Backblaze B2, Cloudflare R2, Wasabi, Amazon S3, iDrive e2, MinIO) ou **WebDAV** (Nextcloud, ownCloud, Koofr).
- Frequência **diária** (de madrugada) ou **semanal**; escolha quantas cópias manter (4, 8, 12 ou 30); as mais antigas são apagadas sozinhas.
- Passo a passo de configuração de cada provedor na própria tela, com o endereço de retorno pronto para copiar. Google, Dropbox e OneDrive conectam com um clique depois de criado o app; o sistema só enxerga a própria pasta de backups.
- Botões **Testar conexão** (mostra a conta e o espaço livre) e **Enviar backup agora**, com barra de progresso. Envio em partes, retomável, para arquivos grandes.
- Se um envio falhar, a coordenação recebe aviso no celular e o servidor tenta de novo em 6 horas; o erro aparece no painel.
- As senhas e chaves da nuvem ficam num arquivo separado no servidor (`nuvem.json`), legível só pelo app, e **não** entram nos backups.

## v5.1.0 — Backup completo (dados + arquivos)
- Novo **backup completo em .zip** no painel (aba Backup): cadastros, progresso, turmas, repertório, aulas, **arquivos da Biblioteca** e **gravações dos alunos** num único arquivo. Gerado em fluxo (sem ocupar memória) e no formato ZIP64, que aceita bibliotecas com mais de 4 GB; abre em qualquer programa de ZIP.
- **Restaurar backup completo**: envio em partes com barra de progresso; "Substituir tudo" (para recuperar o servidor) ou "Mesclar" (só traz o que falta). Antes de restaurar, o servidor guarda uma cópia dos dados atuais.
- **Cópia automática semanal fora do volume de dados** (opcional): com a variável `BACKUP_DIR` apontando para outra pasta (outro disco, pasta sincronizada), o servidor grava sozinho um backup completo por semana e mantém os 4 últimos.
- **Lembrete**: o painel do administrador avisa quando o último backup completo baixado tem mais de 7 dias (ou nunca foi baixado).
- Antes, o backup do painel guardava só os dados: os arquivos da Biblioteca e os áudios das gravações ficavam de fora.

## v5.0.0 — Acompanhamento, provas, novos instrumentos e estudo sem internet
- **Gravações para o professor**: o aluno grava pelo app (com visualização do som), envia, opcionalmente ligada a uma tarefa; o professor ouve na aba **Gravações** do painel, comenta e dá nota de 1 a 5 estrelas; o aluno vê os comentários.
- **Aulas, chamada e avisos**: em cada turma, "Aulas e chamada" agenda aulas (com repetição semanal), faz a chamada (presente, falta, justificada), mostra a frequência de cada aluno e envia avisos para a turma. O aluno vê as próximas aulas, os avisos e a frequência em "Meu progresso", e um recado aparece na tela quando chega aviso novo.
- **Provas por nível com certificado**: violão, guitarra, contrabaixo, bateria, teclado, canto, teoria (Iniciante, Intermediário, Avançado), cavaquinho, ukulele e flauta (Iniciante e Intermediário). Parte teórica no app (10 questões sorteadas, aprova com 70%), parte prática aprovada pelo professor na aba **Provas**; certificado liberado na hora.
- **Motivação**: 13 medalhas (dias seguidos, horas de estudo, lições, trilha completa, treinos, prova, gravação, presenças, tarefas), recorde de dias seguidos e **placar da semana** da turma (o professor liga na turma).
- **Teoria musical** em 14 lições com sons, pauta, ciclo de quintas interativo, campo harmônico, transpositor e teste rápido em cada lição.
- **Musicalização infantil**: 6 jogos com estrelas (ritmo com palmas, notas com cores, grave ou agudo, forte ou fraco, rápido ou devagar, qual instrumento).
- **Ministério de louvor**: papéis na equipe, sinais de mão (com teste), dinâmica, roteiro de ensaio, transições entre músicas com calculadora de acorde de passagem, postura e checklist do culto.
- **Novas escolas**: cavaquinho (14 aulas: acordes, centro de samba com abafado, pagode, marchinha, louvor), ukulele (12 aulas) e flauta doce (12 aulas, com o desenho da digitação barroca de cada nota e tabela). Novos módulos de turma: Cavaquinho, Ukulele e Flauta doce.
- **Estudar sem internet**: as páginas do app ficam guardadas no aparelho; na Biblioteca, "Guardar para estudar sem internet" em cada material; nos Ritmos no violão, guardar as 14 gravações; o repertório fica disponível sem internet com a última cópia.
- **Avisos no celular**: o aluno ativa em "Meu progresso"; recebe tarefa nova, aviso da turma, comentário em gravação, aprovação de prova e lembrete de tarefa que vence amanhã. O professor recebe gravação nova e aluno que passou na teoria. (No iPhone, é preciso adicionar o app à Tela de Início.)
- Afinador abre direto no cavaquinho e no ukulele pelos links das escolas. Backup inclui gravações (dados), aulas e avisos. Cache do app v35.

## v4.0.0 — Teclado, canto, repertório e banda virtual
- **Escola de teclado** (44 aulas): fundamentos (cinco dedos, mãos juntas, movimento contrário, teclas pretas, ritmo), acordes (maiores, menores, campo harmônico, inversões, condução, tétrades, sus4/add9/7(4), acordes com baixo), levadas (bloco, hino, valsa, marcha, balada, arpejo nas duas mãos, pop, gospel), teclado no louvor (I–V–vi–IV em Sol e Ré, baixo descendo, introdução e final, modulação), escalas e arpejos, melodias (Brilha brilha, Ode à Alegria, Graça Excelsa, Parabéns), exercícios (Hanon, independência, troca rápida, oitavas). Teclado animado com mão direita/esquerda, dedos e próxima nota; roteiro que acompanha; som de piano ou órgão; som de cada mão liga/desliga. Leitura em clave de sol e de fá (teste) e mapa de acordes e escalas.
- **Escola de canto** com o microfone: gráfico em tempo real da voz sobre as notas-alvo, aquecimento guiado (6 exercícios subindo meio tom), cante a nota, intervalos, escalas, segunda voz em terças, teste de extensão vocal com sugestão do tipo de voz, saúde vocal e respiração 4-4-8.
- **Repertório e cifras**: professores e coordenação cadastram músicas colando a cifra (acordes acima da letra ou entre colchetes); qualquer aluno abre, troca o tom (com sugestão de capotraste), aumenta a letra, rola sozinho e apresenta em tela cheia; acordes da música com desenho do violão e notas do teclado. **Listas do culto/ensaio** com o tom de cada música e navegação anterior/próxima.
- **Banda virtual**: bateria, baixo, teclado e violão tocam a sequência de acordes (de uma música do repertório ou digitada) em 10 estilos — balada, pop, rock, hino, valsa, marcha, samba, baião, gospel e louvor 6/8 — com troca de tom, volume por instrumento e "Eu toco…" para desligar o seu.
- Turmas: os módulos Teclado e Canto passam a liberar/bloquear as novas escolas. Repertório e banda são para todos.
- Biblioteca comum: leitura e transposição de qualquer cifra, montagem de acordes no piano e detector de altura ajustável para voz. Backup inclui músicas e listas. Cache do app v34.

## v3.9.2 — Afinador mais preciso e estável
- Nova detecção de altura no afinador: janela que cobre pelo menos 2 ciclos da nota (antes era curta demais para o Mi grave do baixo e do violão) e refino em resolução total.
- O ataque da palhetada é descartado; o resultado é a média de 0,6 s de leituras, sem as que fogem da curva (oitava errada, ruído).
- Ponteiro com movimento suave e troca de corda só quando a nota muda de verdade.
- "Afinada ✓" só com ±3 cents estáveis por alguns instantes; mostra os cents com uma casa decimal.
- Nova opção **Resposta**: Estável (padrão, mais precisa), Normal ou Rápida, guardada no aparelho.
- Em som simulado de corda, a oscilação do ponteiro caiu de ±20–30 cents para ±0,4–2 cents. Cache do app v33.

## v3.9.1 — Desenho da bateria
- Bateria da página inicial: o bumbo passa a ficar na frente dos tons 1 e 2 (antes o tom 2 aparecia por cima do aro do bumbo). Cache do app v32.

## v3.9.0 — Nomes das cordas, frases com pentatônica e braço animado
- **Nome das cordas antes do primeiro traste** (ex.: 1ª G, 2ª D, 3ª A, 4ª E no baixo) em contrabaixo, guitarra e violão. No celular, quando o braço rola, os nomes ficam presos à esquerda.
- **Braço animado** ao tocar uma aula: o dedo desliza até a próxima nota com o nome da nota acima dele, a corda tocada vibra, a próxima nota aparece tracejada e as notas anteriores deixam um rastro que some.
- **Mapa do braço**: escolha a posição da escala (ex.: as 5 posições da pentatônica), veja a região destacada e toque "Tocar a posição" para ouvir e ver a escala subindo e descendo, no andamento que quiser.
- Contrabaixo: nova parte **Frases e pentatônica** com 13 aulas: as 5 posições da pentatônica de Lá, ligando as posições pelo braço, motivo, pergunta e resposta, sequências de 3 (tercinas) e de 4, frase de blues, preenchimento com pentatônica maior no louvor e "Agora é sua vez" (groove com compassos em silêncio para o aluno criar).
- Trilha de contrabaixo aponta para as novas aulas. Cache do app v31.

## v3.8.0 — Escola de contrabaixo
- Nova **Escola de contrabaixo** (4 cordas, Mi Lá Ré Sol, 20 casas) com 46 aulas do iniciante ao avançado, todas com tablatura que toca, braço animado e metas de andamento:
  - Fundamentos (7): cordas soltas com i/m, figuras rítmicas, abafar, notas naturais, um dedo por casa, oitava, tônica e quinta.
  - Escalas (8): maior em Dó e Sol, menor natural, pentatônicas, blues, maior em duas oitavas, dórico e mixolídio.
  - Arpejos (4): tríades, arpejos na progressão, tétrades (7M, m7, 7, m7♭5), duas oitavas.
  - Grooves e estilos (10): rock/louvor, balada, oitavas, hino 4/4, valsa 3/4, marcha 2/4, samba, baião, gospel, funk.
  - Baixo no louvor (4): base G–D–Em–C, baixo descendo (D/F♯), dinâmica verso/refrão, preenchimentos.
  - Walking bass (3): 1-3-5 + aproximação, blues de 12 compassos em Fá, ii–V–I.
  - Técnicas avançadas (5): ligados, notas fantasmas, slap (T/P), slap com fantasma e hammer, tapping.
  - Exercícios (5) e Mapa do braço com escalas, arpejos e modos, e teste de notas.
- Timbres de baixo: dedos, palheta e slap.
- Trilha **Contrabaixo do zero** (12 lições com checklist e teste).
- O módulo Contrabaixo das turmas passa a liberar/bloquear a escola e a trilha de contrabaixo.
- Afinador abre direto no contrabaixo pelo link "Afinar o baixo".
- O motor das escolas de cordas agora aceita qualquer número de cordas e afinação; guitarra e violão continuam iguais.
- Cache do app v30.

## v3.7.0 — Leitor de PDF na Biblioteca
- PDFs abrem dentro da própria página da Biblioteca, com todas as páginas em sequência e sempre a partir da página 1 (antes abriam em outra aba, às vezes no meio do arquivo).
- As páginas se ajustam à largura da tela (celular, tablet e computador) e só são desenhadas quando chegam perto da tela, para não pesar em PDFs grandes.
- Barra com "Página X de N", zoom − / +, Ajustar, Tela cheia e Baixar / imprimir.
- Leitor pdf.js 6.2 incluído no app (pasta pdfjs, licença Apache 2.0), sem depender de internet externa. Cache do app v29.

## v3.6.1 — Correção no painel
- Corrigido: o administrador não conseguia criar nem editar cadastros, nem usar "+ Novo aluno" dentro da turma (o painel travava ao abrir a janela de cadastro).

## v3.6.0 — Professores e turmas por instrumento
- Novo tipo de conta **Professor**, com os instrumentos que ensina. A coordenação (administrador) cria professores em "+ Novo cadastro".
- Aba **Turmas** no painel: cada turma tem nome, instrumento, horário, professor e os módulos liberados (ex.: turma de violão que também estuda guitarra).
- O professor cria as próprias turmas (só dos instrumentos dele), cadastra alunos direto na turma ou adiciona alunos já cadastrados, e tira da turma.
- O professor vê só os próprios alunos, o progresso deles e as tarefas que ele criou; não vê Biblioteca, Igreja nem Backup, e não exclui cadastros.
- Professor de violão/guitarra não vê as turmas nem os alunos do professor de bateria, e vice-versa.
- O aluno acessa só os módulos das turmas em que está: aluno de violão e guitarra não vê nem abre a Escola de bateria (aviso "módulo não liberado"), e as trilhas e a Biblioteca seguem os mesmos módulos.
- Tarefas podem ser enviadas para turmas inteiras.
- "Meu progresso" do aluno mostra as turmas, o professor e o horário.
- Coordenação escolhe o que aluno sem turma vê: tudo (padrão, nada muda para quem já usa) ou só os módulos gerais.
- Backup e restauração incluem turmas e professores. Cache do app v28.

## v3.5.0 — 2026-12-13
Escolas de violão e de bateria, no mesmo formato da Escola de guitarra:
- Escola de violão: primeiros passos, acordes (7 aulas, de Em/Am até pestana), batidas (baixo, colcheias, louvor, valsa, marcha), dedilhado (P i m a, 6/8, valsa, polegar alternado, balada), melodias e escalas (Dó e Sol maior, Ode à Alegria, Graça Excelente), exercícios com meta de andamento e mapa do braço de 19 casas com teste
- Tablatura do violão mostra as setas da batida (↓ ↑) e qual dedo toca (P, i, m, a); som de nylon ou aço; o acorde soa "arrastado" na batida, como no violão de verdade
- Escola de bateria: primeiros passos, rudimentos (8), grooves (12: rock, louvor, balada, hino 4/4 e 3/4, 6/8, shuffle, funk, reggae, samba, baião, bossa), viradas (5), exercícios de coordenação com meta de andamento e leitura de partitura com teste
- Bateria desenhada que acende cada peça tocada, partitura de bateria (com acento, nota fantasma, flam, chimbal aberto e mãos R/L) ou grade, metrônomo, repetir e contagem
- As três escolas usam o mesmo motor (cordas.js); trilhas de violão e bateria ganharam links para as aulas
- Correção: a Escola de guitarra parou de funcionar na v3.4.1 por um erro de script; corrigido

## v3.4.1 — 2026-12-13
- Celular e PWA: o braço do violão/guitarra e o teclado não esticam mais a página para o lado; ficam sempre dentro do bloco
- O desenho mostra só as casas (ou teclas) que cabem na tela, em tamanho maior, e desliza com animação até onde está o acorde quando ele muda de casa (por exemplo, power chords e pestanas)
- Em telas largas o braço inteiro continua aparecendo; na guitarra o número de casas visíveis se ajusta à largura
- Nomes das cordas sempre legíveis sobre o braço
- Escola de guitarra: o braço acompanha a nota que está tocando quando ela sai da área visível

## v3.4.0 — 2026-12-13
Guitarra com aula própria:
- Página principal, modo Guitarra: braço de guitarra com 22 casas, marcações e a pentatônica no braço todo, com link para a Escola de guitarra
- Nova "Escola de guitarra" (Academia):
  - Do violão à guitarra: palheta, timbre, abafamento, o papel da guitarra na banda e como ler tablatura
  - Guitarra base: power chords na 6ª e 5ª corda, palm mute, galope, tríades de louvor, arpejo com eco, funk e hino na guitarra
  - Solo: técnicas (hammer-on, pull-off, slide, bend, vibrato), pentatônica de Lá menor, escala de Sol maior e 5 licks
  - Exercícios com meta de andamento: aranha cromática, palhetada alternada, legato, pulo de cordas, sequência de 3, abafado com acentos e troca de power chords; o app guarda o andamento de cada aluno
  - Tablatura que toca: som de guitarra limpo, crunch ou distorção, eco, metrônomo, repetir, contagem, ritmo nas hastes, H/P, slide, bend, vibrato e PM
  - Braço de 22 casas mostrando as notas da tablatura enquanto toca
  - Mapa do braço: escalas (pentatônicas, blues, maior, menor) e todas as notas em qualquer tom, e teste "encontre a nota no braço"
- Nova trilha com certificado: "Guitarra para quem já toca violão" (8 lições)
- Painel do professor mostra os treinos de guitarra e o tempo de estudo em Guitarra e Ritmos no violão

## v3.3.0 — 2026-12-13
- Nova área "Ritmos no violão" (Academia): os 14 ritmos do guia — dedilhado 6/8, arpejo 4/4, valsa, marcha 2/4, valsa em arpejo, guarânia, marcha-rancho, canção, balada, jovem, valsa rancheira, dedilhados nº 2 e nº 3 e country
- Braço do violão animado: mão esquerda com o desenho do acorde e os dedos, aviso do próximo acorde, mão direita com polegar (P), dedos (i, m, a) e batidas ↓ ↑, cordas vibrando
- Contagem do compasso e passo a passo da mão direita acompanhando o som
- "Som do app": o aluno escolhe o tom (9 tonalidades maiores e menores), a sequência de acordes e o andamento
- "Gravação": toca a faixa original do guia com velocidade de 50% a 100%, e a animação segue os tempos da gravação (marcados faixa por faixa)
- Ajustes do professor: editar a batida, andamento, compassos por acorde, sincronia com a faixa e os acordes da gravação, valendo para todos os alunos
- No celular o braço aparece em pé, no tamanho da tela
- Trilha de violão: lições de batida, valsa e marcha com link para a animação

## v3.2.1 — 2026-12-13
- O bloco lateral (Academia e Ritmos) continua acompanhando a rolagem, mas para no fim da área do ritmo e não passa mais por cima dos painéis Backing track, Treino e Mixer

## v3.2.0 — 2026-12-13
Responsivo em qualquer resolução (testado de 320 px a 2560 px em todas as páginas):
- Largura do conteúdo acompanha a tela: 1240 px até 1600, 1440 px, 1640 px e 1880 px em monitores grandes e 4K
- Página principal: painéis Backing track, Treino e Mixer lado a lado na largura toda; campos que não cabem passam para baixo do nome; Acelerador com os três campos alinhados
- Grade de ritmos: nomes dos instrumentos quebram linha em vez de serem cortados; coluna de nomes se ajusta à tela
- Virada e "Quando" dividem a linha por igual; bateria desenhada não passa da altura da tela
- Academia: blocos se reorganizam conforme a largura da coluna
- Harpa: nomes dos hinos em até 2 linhas (antes eram cortados); campos "Repetir do compasso" não apertam no celular
- Pentatônicas e páginas de estudo: botões de opção em grade uniforme, sem botão sobrando numa linha
- Celular: cabeçalhos mais compactos; painel do professor com indicadores em 2 colunas

## v3.1.2 — 2026-12-13
Revisão das levadas e ritmos:
- Hino marcha 4/4 e Country: violão no "tum-tá" em semínimas — baixo no 1 e 3, acorde no 2 e 4 (antes estava em colcheias, o dobro)
- Samba: violão no estilo tradicional — polegar no baixo em todo tempo e os dedos (pinça) fazendo o teleco-teco do tamborim
- Bossa nova: dedos na batida da bossa (mesma clave do aro: 3+3+4+3+3)
- Baião e forró: violão no 3+3+2 do baião (baixo, acorde no "a" do 1 e no "e" do 2)
- Cha-cha-chá: o "cha-cha-chá" agora cai no 4, no "e" do 4 e no 1, como no ritmo original (conga, violão e teclado)
- Ritmos em 2/4 e 6/8 contam "1 2 · 1 2" nas bolinhas de tempo, em vez de 1 2 3 4

## v3.1.1 — 2026-12-13
- Valsa e hino em 3/4: a levada de violão e guitarra agora é baixo – acorde para baixo – acorde para baixo (B ↓ ↓), sem a batida para cima no 2º tempo

## v3.1.0 — 2026-12-13
- Biblioteca de áudios e exercícios: coleções por instrumento com MP3, MIDI e PDF
- Player de estudo: velocidade de 50% a 125% sem mudar o tom, repetir, trecho A–B, tocar o próximo e "Marcar como estudado"
- MIDI na biblioteca: toca com som de violão, piano ou órgão, mostra rolo de notas, nome das notas e as próximas notas na pauta
- Painel do professor › Biblioteca: criar coleções e enviar arquivos ou ZIP inteiro (até 2,5 GB) em partes de 32 MB, com retomada se a internet cair
- Os arquivos ficam no volume de dados (/data/midia), fora do GitHub e da imagem Docker

## v3.0.0 — 2026-12-13
Academia completa (sem cobrança): progresso, microfone, trilhas, percepção, leitura e modo igreja.
- Tudo da v2.0.0: progresso no servidor, painel do professor com Progresso e Tarefas, dias seguidos
- Afinador pelo microfone (violão, guitarra, baixo, ukulele, cavaquinho e cromático) com ajuste do Lá de referência
- Encontre a nota: o app pede uma nota e escuta se o aluno tocou certo (violão, teclado, baixo ou voz)
- Precisão rítmica: mede em milissegundos se o aluno adianta ou atrasa, por toque na tela ou pelo microfone, com calibração de atraso do aparelho
- Trilhas guiadas com lições, exercícios tocáveis, lista de conferência e teste: Violão Iniciante (12), Teclado Iniciante (10) e Bateria Iniciante (8)
- Certificado de conclusão para imprimir ou salvar em PDF, com nome e logo da igreja e código de verificação
- Percepção musical: intervalos, tipos de acorde, graus da escala e repita a melodia, em 3 níveis
- Leitura de partitura: notas na clave de sol e de fá, e leitura rítmica tocando junto
- Modo igreja: nome da igreja, nome do app, cor, logo, mensagem de boas-vindas, professor e meta semanal
- "Meu progresso" no nome do aluno: meta da semana, trilhas, certificados e resultados dos treinos
- Painel do professor mostra lições, certificados e treinos de cada aluno
- Links diretos para ritmo, modo e andamento (index.html#ritmo=louvor&modo=violao&bpm=72) e para hinos (harpa.html#69)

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
