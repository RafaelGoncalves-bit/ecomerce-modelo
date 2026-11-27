# ecomerce-modelo

Modelo de loja em React, Vite e Tailwind CSS. O catálogo tem uma vitrine inicial em `/`, uma página de produtos em `/produtos` e um painel administrativo em `/admin`. As Pages Functions usam D1 para guardar o catálogo, as fotos e as sessões administrativas.

## Rodar localmente

Use Node.js 24 LTS com npm. Os comandos abaixo iniciam a interface com os produtos de demonstração da Morada. Execute-os na raiz do projeto.

```sh
npm ci
npm run dev
```

Para testar o painel com a API e o banco local, siga estes passos.

1. Copie `.dev.vars.example` para `.dev.vars` na raiz.
2. Defina `ADMIN_USERNAME` com o usuário do painel e `ADMIN_PASSWORD` com uma senha exclusiva de pelo menos 16 caracteres. Para gerar uma senha aleatória, execute `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
3. Execute os comandos abaixo e abra `/admin` no endereço exibido pelo Wrangler. Entre com o usuário e a senha configurados.

```sh
npm run db:migrate:local
npm run dev:cloudflare
```

O D1 local começa vazio e salva seus dados em `.wrangler/`. O banco local e o banco publicado têm dados independentes. O Wrangler executa a versão compilada da interface. Depois de editar o React, execute `npm run dev:cloudflare` novamente para compilar e atualizar a prévia.

## Usar o painel

- Em **Produtos**, cadastre, edite ou exclua itens. Na edição, selecione uma nova foto para substituir a atual ou deixe o campo de arquivo vazio para mantê-la.
- Em **Editor da loja**, edite marca, abertura, vitrine, seção Sobre e rodapé. Selecione uma seção no menu ou clique nela na prévia. Alterne entre desktop e celular para conferir o resultado. O botão **Publicar alterações** aplica o rascunho à loja.
- Em **Fotos do site**, substitua a foto principal da landing e a foto da seção **Sobre**. Cada foto personalizada pode ser restaurada para o padrão. Preencha o texto alternativo ao publicar uma imagem.
- A sessão é verificada no servidor e termina ao sair. A senha e o usuário de produção ficam nos segredos do Pages. Alterar essas credenciais invalida as sessões existentes.

O editor usa a mesma interface da loja para exibir o rascunho. O conteúdo publicado fica no D1, junto dos produtos e das fotos. Deixe um link social em branco para esconder seu ícone. Um endereço de e-mail ou um número comercial de WhatsApp configurado habilita a seção de atendimento no rodapé.

## Publicar no Cloudflare Pages

É possível usar os planos gratuitos de Pages Functions e D1 para este modelo, dentro das cotas de requisições, leituras, gravações e armazenamento. As funções são chamadas nas rotas da API, incluindo as fotos cadastradas. O HTML e os arquivos estáticos são servidos pelo Pages. Consulte as cotas vigentes em [Pages Functions](https://developers.cloudflare.com/pages/functions/pricing/) e [D1](https://developers.cloudflare.com/d1/platform/pricing/).

### Criar o banco

Os comandos abaixo conectam o Wrangler à sua conta Cloudflare e criam o banco D1.

```sh
npx wrangler login
npx wrangler d1 create ecomerce-modelo-catalogo
```

Copie o `database_id` exibido pelo comando para o campo correspondente em `wrangler.jsonc`, substituindo o identificador de exemplo. Preserve o binding `DB` e o nome do banco definido no comando. Em seguida, aplique as migrações no banco de produção.

```sh
npm run db:migrate:remote
```

Confira [bindings do Pages](https://developers.cloudflare.com/pages/functions/bindings/#d1-databases) e [migrações do D1](https://developers.cloudflare.com/d1/reference/migrations/).

### Escolher a forma de publicação

**Publicação via Git.** Envie o código e o `wrangler.jsonc` com o ID do seu banco para o repositório. No painel da Cloudflare, abra **Workers & Pages**, crie um projeto **Pages** e conecte o repositório. Use o nome `ecomerce-modelo`, a branch de produção, o comando de build `npm run build` e o diretório de saída `dist`. Deixe o diretório raiz padrão se o `package.json` estiver na raiz do repositório. Nas configurações do projeto, adicione `ADMIN_USERNAME` e `ADMIN_PASSWORD` em **Variables and Secrets**, com **Encrypt** selecionado no ambiente de produção. Depois, publique novamente. Se usar outro nome de projeto, atualize `name` em `wrangler.jsonc` antes de publicar. [Integração do Pages com Git](https://developers.cloudflare.com/pages/get-started/git-integration/) · [Segredos do Pages](https://developers.cloudflare.com/pages/functions/bindings/#secrets)

**Publicação pelo terminal.** Para um projeto novo via Direct Upload, crie o projeto, defina o segredo e publique a partir da raiz. Substitua `main` se a branch de produção tiver outro nome. Se o projeto usar outro nome, atualize também `name` em `wrangler.jsonc`.

```sh
npx wrangler pages project create ecomerce-modelo --production-branch main
npx wrangler pages secret put ADMIN_USERNAME --project-name ecomerce-modelo
npx wrangler pages secret put ADMIN_PASSWORD --project-name ecomerce-modelo
npm run deploy
```

Use uma senha de produção diferente da local. Insira os valores quando o Wrangler solicitar. O deploy via Wrangler inclui as funções da API. O upload por arrastar uma pasta no painel da Cloudflare serve apenas os arquivos estáticos. [Direct Upload no Pages](https://developers.cloudflare.com/pages/get-started/direct-upload/)

Para atualizar uma instalação anterior, aplique as migrações remotas e configure `ADMIN_USERNAME` e `ADMIN_PASSWORD` antes do deploy. Essas duas credenciais substituem `ADMIN_TOKEN`. As migrações mantêm os produtos já cadastrados.

Depois da publicação, entre em `/admin` no endereço gerado pela Cloudflare e confira os produtos em `/produtos`. Um D1 novo começa sem produtos. As fotos são otimizadas no navegador antes do envio e armazenadas no D1 com limite de 500 KiB por imagem. Para habilitar o painel em um ambiente de prévia, configure um banco e credenciais de teste.

## Configurar o WhatsApp

1. Copie `.env.example` para `.env.local`.
2. Preencha `VITE_WHATSAPP_NUMBER` com o número comercial em formato internacional, usando apenas dígitos. Inclua o código do país e o DDD.
3. Reinicie o Vite. Em builds pela Cloudflare, defina a mesma variável nas configurações de build do Pages e gere um novo deploy.

A sacola abre o WhatsApp com os itens, as quantidades e o subtotal. Se o número estiver em branco ou inválido, o cliente escolhe um contato. O cliente confere e envia a mensagem no WhatsApp. O número configurado é público por aparecer no link de atendimento.

## Personalizar e validar

| O que personalizar | Onde editar |
| --- | --- |
| Marca, textos da landing e links sociais | Aba **Editor da loja** em `/admin` |
| Navegação, catálogo de demonstração e configuração do WhatsApp | `src/data/store.js` |
| Produtos publicados e suas fotos | Painel em `/admin` |
| Fotos da abertura e da seção Sobre | Aba **Fotos do site** em `/admin` |
| Páginas e seções | `src/pages/` e `src/components/` |
| Fonte, paleta e cores de títulos e subtítulos | `@theme` em `src/index.css` |
| Título e descrição da aba e ícone | `index.html` e `public/morada.png` |
| API e estrutura do banco | `functions/api/` e `migrations/` |

Os links sociais iniciais apontam para Instagram, Facebook e Pinterest. Abra **Editor da loja → Rodapé** para usar os perfis oficiais da loja. As orientações para alterações ficam em [AGENTS.md](AGENTS.md).

```sh
npm run lint
npm run build
```

Use `npm run preview` para ver os arquivos estáticos de `dist/` ou `npm run dev:cloudflare` para verificar o fluxo completo de cadastro e catálogo.
