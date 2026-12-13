# Zenith Batuque

Academia de música em PWA: ritmos de bateria com backing tracks, simulador de bateria, teclado, violão e guitarra, e uma escola de hinos da Harpa Cristã.

## Módulos

| Página | O que faz |
|---|---|
| `index.html` | 46 ritmos (rock, brasileiros, groove, latinos, gospel, jazz/blues), andamento, viradas, backing track com baixo e levadas de harmonia por instrumento, modos Bateria / Teclado / Violão / Guitarra |
| `harpa.html` | Escola Harpa Cristã: 640 hinos em MIDI, vozes separadas, velocidade e tom, cifra automática, teclado com notas caindo, violão, partituras em PDF, trilha de 5 níveis e progresso |
| `campo.html` | Campo harmônico de todas as tonalidades maiores e menores (natural, harmônica, melódica), funções, cadências, dominantes secundárias e treino |
| `penta.html` | Pentatônicas maiores e menores para guitarra e violão: 5 desenhos, backing tracks, exercícios e exemplos de solo em tablatura |

Todos os sons são sintetizados no navegador (Web Audio API). Não há dependências de build.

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
  piano.pdf  bateria.pdf  contrabaixo.pdf  violao.pdf
```

## Rodar localmente

```bash
python3 -m http.server 8080
# abra http://localhost:8080
```

O service worker e a leitura das partituras exigem HTTP (não funciona abrindo o arquivo direto).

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
