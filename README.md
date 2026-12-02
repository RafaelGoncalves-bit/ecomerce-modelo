# ecomerce-modelo

Plataforma multi-loja (multi-tenant) em React, Vite e Tailwind CSS com Cloudflare Pages Functions e D1. A raiz (`/`) no host da plataforma exibe a vitrine do criador de lojas; cada loja é acessada em `/loja/:slug`, por subdomínio ou por domínio próprio (`/` no domínio da loja).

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

## Usar o painel e multi-tenancy

- Acesse `/criar-loja` para cadastrar um lojista em duas etapas e criar a loja. Uma escolha na vitrine, como `/criar-loja?plano=crescer`, chega pré-selecionada.
- Em **Visão geral**, acompanhe pedidos recentes, valor dos pedidos pagos, catálogo e configuração do checkout.
- Em **Produtos**, cadastre, edite ou exclua itens da loja ativa. Na edição, selecione uma nova foto para substituir a atual ou deixe o campo de arquivo vazio para mantê-la.
- Em **Pedidos**, acompanhe as compras pela vitrine e registre vendas recebidas pelo WhatsApp. O servidor registra os itens, preços e frete no momento da compra. Endereço e contato dos pedidos online ficam no painel da loja.
- Em **Editor da loja**, edite marca, abertura, vitrine, seção Sobre e rodapé. Selecione uma seção no menu ou clique nela na prévia. Alterne entre desktop e celular para conferir o resultado. O botão **Publicar alterações** aplica o rascunho à loja.
- Em **Fotos do site**, substitua a foto principal da landing e a foto da seção **Sobre** da loja ativa. Cada foto personalizada pode ser restaurada para o padrão. Preencha o texto alternativo ao publicar uma imagem.
- Em **Aparência e contato**, altere o nome da loja, o endereço na plataforma (`slug`), o número de WhatsApp para pedidos e a paleta de cores da vitrine.
- Em **Domínio**, escolha entre **Domínio da plataforma** (`/loja/:slug` ou `<slug>.<PLATFORM_DOMAIN>`) e **Domínio próprio** (com instruções de `CNAME` e verificação automática via Cloudflare for SaaS quando configurado).
- Em **Integrações**, conecte o Mercado Pago ou configure uma chave dos Correios para simular frete na loja ativa.
- Em **Checkout**, habilite pagamento na vitrine e escolha retirada, frete fixo ou cotação dos Correios.
- Em **Plano da loja**, o lojista solicita um plano pago. Um administrador da plataforma seleciona a loja ativa para aprovar a mudança. O cadastro começa no Início e não cobra automaticamente. Lojas já cadastradas mantêm os acessos anteriores com o plano Pro de migração.
- As credenciais configuradas em `ADMIN_USERNAME` e `ADMIN_PASSWORD` acessam o painel como administrador da plataforma, com alternância entre todas as lojas.

### Configurar domínio próprio em produção (Cloudflare for SaaS)

Para habilitar subdomínios automáticos e SSL em domínios próprios cadastrados pelos lojistas:

1. Configure as variáveis/segredos no projeto da Cloudflare:
   - `PLATFORM_DOMAIN`: domínio principal da plataforma (ex.: `suaplataforma.com.br`).
   - `PLATFORM_CNAME_TARGET`: alvo `CNAME` que os lojistas devem apontar (ex.: `lojas.suaplataforma.com.br`).
   - `CLOUDFLARE_ZONE_ID` e `CLOUDFLARE_API_TOKEN` (com permissão *SSL and Certificates: Edit*): habilitam o registro e a verificação automática de *Custom Hostnames* na API da Cloudflare.
   - `SESSION_SECRET` (opcional, mínimo de 32 caracteres): segredo dedicado para assinar tokens de sessão.
2. Em produção com Cloudflare Pages, use um Cloudflare Worker na frente como *Fallback Origin* do Cloudflare for SaaS para encaminhar os domínios customizados preservando o cabeçalho `Host` / URL original.

O editor usa a mesma interface da loja para exibir o rascunho. O conteúdo publicado fica no D1, junto dos produtos e das fotos. Deixe um link social em branco para esconder seu ícone. Um endereço de e-mail ou um número comercial de WhatsApp configurado habilita a seção de atendimento no rodapé.

## Ativar pagamentos e frete por loja

Em **Variables and Secrets** do Cloudflare Pages, salve `INTEGRATIONS_ENCRYPTION_KEY` como segredo. Gere uma chave exclusiva por ambiente com `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Preserve essa chave entre deploys e faça uma cópia em um gerenciador de segredos. Se for substituída, as credenciais já armazenadas precisarão ser cadastradas de novo. Execute as migrações do D1 no mesmo ambiente do painel.

### Mercado Pago

1. Crie uma aplicação do tipo Checkout Pro para marketplace no Mercado Pago Developers. Em **Informações da aplicação**, habilite PKCE e configure as permissões necessárias para criar preferências e consultar pagamentos.
2. Registre a URL de redirecionamento `https://SEU-PAINEL/api/admin/integrations/mercado-pago/callback` na aplicação. Use o domínio HTTPS pelo qual os lojistas abrem o painel. Configure no Pages o mesmo valor em `MP_REDIRECT_URI`, o ID da aplicação em `MP_CLIENT_ID` e o segredo em `MP_CLIENT_SECRET`.
3. Abra **Integrações → Mercado Pago**. Cada lojista entra na própria conta e autoriza a conexão no provedor. Cadastro, CPF e verificação de identidade são tratados pelo Mercado Pago.
4. Em **Checkout**, configure a entrega e ligue **Aceitar compras online**. Da sacola, o cliente informa contato e entrega, confere o total e paga no Mercado Pago. A loja recebe o pedido em **Pedidos**.
5. Para confirmação automática em segundo plano, crie o webhook de **Pagamentos** em sua aplicação no Mercado Pago e salve sua chave de assinatura no Pages como `MP_WEBHOOK_SECRET`. Cadastre `https://SEU-PAINEL/api/webhooks/mercado-pago`. No retorno do cliente, o servidor também pode consultar o pagamento no provedor. Use contas de teste antes de operar em produção.

O checkout do Mercado Pago processa o pagamento. A vitrine mostra a situação confirmada no servidor. Pagamentos de teste aparecem como simulação, sem entrar nos totais pagos. Para pedidos manuais, a opção de gerar um link no painel continua disponível. Se a autorização vencer ou for revogada, conecte a conta novamente. Para revogar o acesso no provedor, remova a autorização nas configurações da conta do Mercado Pago. Links emitidos podem continuar válidos até o vencimento.

Documentação oficial de [OAuth](https://www.mercadopago.com.br/developers/pt/docs/security/oauth/creation), [Checkout Pro para marketplace](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/how-tos/integrate-marketplace) e [contas de teste](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/test-accounts).

### Correios

1. Confirme com os Correios que o contrato da loja e os serviços contratados têm acesso às APIs de Preço (38202) e Prazo (38210).
2. Gere uma chave de subdelegação no [Correios Web Service](https://cws.correios.com.br/chaves-acesso) para essas APIs. Configure-a em **Integrações → Correios** com o CEP de origem e os códigos dos serviços habilitados no contrato. Renove a chave no CWS quando ela vencer e salve a nova chave no painel.
3. Teste uma cotação informando CEP de destino, peso e dimensões da embalagem. Nos planos Crescer e Pro, ative **Correios** em **Checkout** e informe o peso e as medidas da embalagem completa e o máximo de unidades por pedido. Para homologação, use `CORREIOS_ENVIRONMENT=homologation` no Pages e a chave do ambiente correspondente.

O cliente vê preço e prazo para o CEP nacional e escolhe o serviço antes de pagar. O valor escolhido entra no total após validação no servidor. O fluxo usa uma embalagem por pedido. A expedição e o rastreio são tratados fora do painel. [API de Preço](https://www.correios.com.br/atendimento/developers/manuais/manual-api-preco-1) · [API de Prazo](https://www.correios.com.br/atendimento/developers/manuais/manual-api-prazo).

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

A sacola oferece o WhatsApp com os itens, as quantidades e o subtotal. Com checkout online ativo, o botão de finalizar compra aparece primeiro. Se o número estiver em branco ou inválido, o cliente escolhe um contato no WhatsApp. O número configurado é público por aparecer no link de atendimento.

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
