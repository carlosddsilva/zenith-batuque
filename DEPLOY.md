# Deploy no Portainer

O app é estático: um container Nginx serve as páginas, os 640 MIDIs e as partituras.

## 1. Criar a stack

Portainer → **Stacks** → **Add stack** → **Repository**

| Campo | Valor |
|---|---|
| Name | `zenith-batuque` |
| Repository URL | `https://github.com/carlosddsilva/zenith-batuque` |
| Repository reference | `refs/heads/main` |
| Compose path | `docker-compose.yml` |
| Authentication | ligado: usuário do GitHub + Personal Access Token (o repositório é privado; o token precisa de leitura do repositório) |

Variáveis de ambiente (opcionais; os padrões já servem se o seu Traefik usar esses nomes):

| Variável | Padrão | Uso |
|---|---|---|
| `BATUQUE_DOMAIN` | `music.zenithsolution.app` | domínio |
| `TRAEFIK_NETWORK` | `traefik` | rede externa do Traefik |
| `TRAEFIK_ENTRYPOINT_HTTPS` | `websecure` | entrypoint 443 |
| `TRAEFIK_ENTRYPOINT_HTTP` | `web` | entrypoint 80 (redireciona para HTTPS) |
| `TRAEFIK_CERTRESOLVER` | `letsencrypt` | certresolver do Let's Encrypt |
| `BATUQUE_VERSION` | `1.1.0` | nome da imagem gerada |

Clique em **Deploy the stack**. O Portainer clona o repositório, constrói a imagem e o Traefik publica em `https://music.zenithsolution.app` com certificado automático.

## 2. DNS

Crie um registro **A** `music.zenithsolution.app` apontando para o IP do servidor do Traefik (no Cloudflare, deixe em "DNS only" até o certificado sair).

## 3. Atualizar

Depois de cada push na `main`: Portainer → stack → **Pull and redeploy** (marque *Re-pull image and redeploy*).
Para automatizar, ative **GitOps updates** na stack (polling, por exemplo a cada 5 minutos).

Sempre que mudar arquivos do app, aumente a versão do cache em `sw.js` (`const C='batuque-vN'`) para os aparelhos dos alunos receberem a versão nova.

## 4. Conferir

```bash
curl -I http://IP_DO_SERVIDOR:8085/                      # 200
curl -I http://IP_DO_SERVIDOR:8085/harpa/midi/001.mid    # Content-Type: audio/midi
curl -I -H "Range: bytes=0-99" http://IP_DO_SERVIDOR:8085/harpa/piano.pdf   # 206 Partial Content
```
