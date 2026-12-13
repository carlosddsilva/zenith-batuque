FROM nginx:1.27-alpine

LABEL org.opencontainers.image.title="Zenith Batuque" \
      org.opencontainers.image.description="Academia de música em PWA" \
      org.opencontainers.image.source="https://github.com/carlosddsilva/zenith-batuque"

# mime.types padrão continua valendo; o default.conf é trocado pelo nosso
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf

WORKDIR /usr/share/nginx/html
RUN rm -f index.html 50x.html
COPY index.html harpa.html campo.html penta.html harpa-core.js manifest.json sw.js icon.svg ./
COPY harpa ./harpa

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
