FROM node:22-alpine

LABEL org.opencontainers.image.title="Zenith Music" \
      org.opencontainers.image.description="Academia de música em PWA com cadastro de alunos" \
      org.opencontainers.image.source="https://github.com/carlosddsilva/zenith-batuque"

ENV NODE_ENV=production PORT=8080 PUBLIC_DIR=/app/public DATA_DIR=/data TZ=America/Cuiaba
WORKDIR /app

COPY server ./server
COPY index.html harpa.html campo.html penta.html trilha.html afinador.html ouvido.html certificado.html biblioteca.html violao-ritmos.html guitarra.html violao-escola.html bateria-escola.html contrabaixo.html teclado-escola.html teclado.js canto.html canto.js repertorio.html repertorio.js banda.html banda.js teoria.html teoria.js infantil.html infantil.js ministerio.html ministerio.js flauta.html flauta.js cavaquinho.html ukulele.html provas.html provas.js provas-page.js gravar.html gravar.js cordas.js cordas.css harpa-core.js escola.js escola.css trilhas.json manifest.json sw.js icon.svg ./public/
COPY harpa ./public/harpa
COPY ritmos-violao ./public/ritmos-violao
COPY pdfjs ./public/pdfjs

RUN mkdir -p /data && chown -R node:node /data
USER node
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "server/server.js"]
