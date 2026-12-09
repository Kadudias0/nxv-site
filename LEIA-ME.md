# NXV — site oficial do universo NXV

Site completo e pronto para publicar com domínio próprio.

## O que o site faz

| Função | Como funciona |
|---|---|
| **Pix de verdade** | O visitante escolhe o valor (R$ 5, 10, 25… ou livre) e o site gera um **QR Code Pix** e o código **copia e cola** no padrão oficial do Banco Central. Funciona em qualquer banco, e o dinheiro cai direto na sua conta. |
| **Personagens clicáveis** | Cada personagem abre um perfil completo (bio, habilidade, atributos) e tem **página própria** para compartilhar, ex.: `seusite.com.br/personagem/kaduzar`. Funciona com toque, setas do teclado e deslizando no celular. |
| **Anúncios clicáveis** | Três formatos: **patrocínio de personagem** (a marca aparece no perfil do personagem), **banner em destaque** e **logo de parceiro**. Cada clique é contado. Você define início e fim de cada anúncio. |
| **Pedidos de anúncio** | O formulário "Anuncie" salva os pedidos no painel (e pode mandar e-mail para você). Com um clique você transforma o pedido em anúncio publicado. |
| **Painel de administração** | Em `/admin`: visitas por dia, pedidos, anúncios, edição dos personagens (com envio da arte oficial), configuração do Pix e aviso no topo do site. |
| **Extras** | Mapa interativo, demonstração do AI Builder, paleta de skins, contador de visitas, página 404, SEO (Google), imagem de compartilhamento para WhatsApp/redes, ícone de app. |

---

## Publicar na internet (passo a passo — Render)

O Render é a forma mais simples. Custa cerca de **US$ 7/mês** (plano Starter + 1 GB de disco para guardar os dados).

1. Crie uma conta em **github.com** e crie um repositório novo (pode ser privado). Envie **todos os arquivos desta pasta** para ele (botão "Add file → Upload files").
2. Crie uma conta em **render.com** e clique em **New → Blueprint**. Escolha o repositório. O Render lê o arquivo `render.yaml` e configura tudo sozinho.
3. Ele vai pedir duas informações:
   - `NXV_ADMIN_PASSWORD` → crie uma **senha forte** para o painel.
   - `NXV_SITE_URL` → o endereço final do site, ex.: `https://www.nxv.com.br`.
4. Clique em **Apply**. Em alguns minutos o site estará no ar num endereço `https://nxv-site.onrender.com`.
5. Abra `https://SEU-ENDERECO/admin`, entre com a senha e vá em **Pix e configurações**:
   preencha tipo de chave, chave, nome e cidade. O painel mostra um QR Code de teste: leia no app do seu banco e confira se aparece o seu nome (não precisa pagar).

### Colocar seu domínio (ex.: nxv.com.br)

1. Compre o domínio (para `.com.br`: **registro.br**; para `.com`: Cloudflare, GoDaddy, Hostinger…).
2. No Render, abra o serviço → **Settings → Custom Domains → Add**, digite `www.seudominio.com.br` e também `seudominio.com.br`.
3. O Render mostra os registros de DNS. Copie-os no painel onde você comprou o domínio (no registro.br: *DNS → Editar zona*). Geralmente é:
   - `www` → tipo **CNAME** → `nxv-site.onrender.com`
   - domínio raiz → tipo **A** → o IP que o Render mostrar
4. Espere de alguns minutos até algumas horas. O **HTTPS (cadeado)** é ativado automaticamente e de graça.
5. Atualize a variável `NXV_SITE_URL` no Render para o domínio novo.

### Outras hospedagens

Funciona em qualquer lugar que rode Python ou Docker (Railway, Fly.io, VPS, etc.):

- **Docker:** `docker build -t nxv . && docker run -p 8000:8000 -v nxv-data:/data -e NXV_ADMIN_PASSWORD=suasenha nxv`
- **Railway / Heroku:** usam o `Procfile`. Adicione um volume persistente e aponte `NXV_DATA_DIR` para ele.

> **Importante:** os dados (visitas, anúncios, imagens enviadas, configurações) ficam na pasta indicada por `NXV_DATA_DIR`. Ela precisa ser um **disco persistente**, senão tudo é apagado a cada atualização. Hospedagem só de arquivos estáticos (GitHub Pages, Netlify simples) **não** serve.

---

## Rodar no seu computador (para testar)

```bash
pip install -r requirements.txt
# Linux/macOS:
export NXV_ADMIN_PASSWORD=teste123
# Windows (PowerShell):
$env:NXV_ADMIN_PASSWORD="teste123"
python app.py
```

Abra http://localhost:5000 (site) e http://localhost:5000/admin (painel).

---

## Variáveis de ambiente

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `NXV_ADMIN_PASSWORD` | **sim** | Senha do painel `/admin`. Sem ela o painel fica desligado. |
| `NXV_SECRET_KEY` | recomendada | Texto aleatório longo que protege as sessões (o Render gera sozinho). |
| `NXV_SITE_URL` | recomendada | Endereço oficial (usado no Google e nos links de compartilhamento). |
| `NXV_DATA_DIR` | recomendada | Pasta do disco persistente (no Render já vem `/var/data`). |
| `NXV_PIX_KEY`, `NXV_PIX_KEY_TYPE`, `NXV_PIX_NAME`, `NXV_PIX_CITY` | não | Alternativa ao painel para definir o Pix. Se definidas, têm prioridade. |
| `NXV_NOTIFY_EMAIL` + `NXV_SMTP_HOST`, `NXV_SMTP_PORT`, `NXV_SMTP_USER`, `NXV_SMTP_PASSWORD` | não | Recebe um e-mail a cada pedido de anúncio. No Gmail, use uma "senha de app". |
| `NXV_ENV=development` | não | Só para testes locais (desliga cookies seguros). |

---

## Como usar o painel

- **Visão geral:** visitas (total e por dia), pedidos novos, anúncios no ar, cliques.
- **Pedidos de anúncio:** mude o status (Novo → Em contato → Fechado) e use **"Criar anúncio a partir deste pedido"**.
- **Anúncios:** envie a imagem, o link de destino e escolha a posição:
  - *Patrocínio de personagem*: aparece no perfil do personagem escolhido (com estrela ★ no retrato).
  - *Banner em destaque*: imagem larga (ideal 1200 × 220 px) entre as seções. Até 2 banners ficam visíveis.
  - *Logo de parceiro*: faixa de parceiros no fim da página.
  Defina datas de início/fim para que o anúncio entre e saia do ar sozinho.
- **Personagens:** edite textos, cor, atributos (barras) e envie a **arte oficial** (substitui o emoji).
- **Pix e configurações:** chave Pix, valores sugeridos, e-mail comercial, tabela de preços e aviso no topo do site.

## Observações honestas

- O Pix é **estático**: o site gera o QR Code, mas não tem como saber automaticamente se a pessoa pagou. Confira no extrato do seu banco. Para confirmação automática seria preciso integrar a API de um banco ou de um intermediário (Mercado Pago, Efí, etc.).
- O contador conta **visitantes por dia** (o mesmo navegador conta uma vez por dia). Não é um contador de pessoas únicas.
- Faça **backup** de vez em quando: baixe a pasta de dados (`nxv.sqlite3` + `uploads/`).

## Estrutura

```
app.py              servidor (páginas, API, painel)
pix.py              geração do Pix (BR Code + QR Code)
templates/          páginas HTML (site, painel, 404)
static/css, js, img estilos, scripts e imagens
render.yaml         configuração automática do Render
Dockerfile, Procfile  para outras hospedagens
```
