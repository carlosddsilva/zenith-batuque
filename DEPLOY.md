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

Variáveis de ambiente (opcionais):

| Variável | Padrão | Uso |
|---|---|---|
| `BATUQUE_PORT` | `8085` | porta no servidor |
| `BATUQUE_VERSION` | `1.1.0` | nome da imagem gerada |

Clique em **Deploy the stack**. O Portainer clona o repositório, constrói a imagem (`Dockerfile`) e sobe o container.

## 2. HTTPS (obrigatório para o PWA)

O service worker, a instalação do app e o modo offline só funcionam em HTTPS. Coloque o container atrás do seu proxy reverso:

- **Nginx Proxy Manager:** novo Proxy Host apontando para `IP_DO_SERVIDOR:8085`, com SSL Let's Encrypt.
- **Traefik:** use as labels comentadas no `docker-compose.yml` e remova `ports`.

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
