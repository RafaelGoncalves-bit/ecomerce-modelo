# Padrões e restrições do projeto

Estas instruções se aplicam à raiz e a todos os diretórios deste projeto. Todo assistente de IA deve ler este arquivo antes de editar.

## Arquitetura e código

- Siga a base React, Vite, JavaScript/JSX e Tailwind CSS v4. Preserve módulos ES, indentação de dois espaços, aspas simples e ausência de ponto e vírgula em JavaScript.
- Coloque páginas em `src/pages/` e componentes reutilizáveis em `src/components/`. Mantenha o roteamento em `src/App.jsx`. Preserve as rotas `/`, `/produtos` e `/admin`, incluindo acesso direto e recarga.
- Cada conta de lojista pode criar e administrar somente uma loja. Faça cumprir o limite no servidor e no banco; a conta administrativa da plataforma é separada das contas de lojista.
- Centralize a estrutura, os limites e o conteúdo padrão do editor em `shared/siteContent.js`. Mantenha navegação, catálogo de demonstração e formatação monetária em `src/data/store.js`. Use IDs estáveis como chaves de listas e mantenha os textos da interface em português do Brasil enquanto esse for o idioma da loja.
- Reaproveite componentes e utilitários existentes. Adicione dependências somente quando houver uma necessidade concreta. Atualize `package-lock.json` junto com alterações nas dependências.

## Identidade visual e interface

- Mantenha `src/index.css` como a folha de estilos do projeto. Use `@theme` como fonte das cores, da tipografia e dos valores compartilhados. Reserve CSS adicional nesse arquivo para regras de base e utilitários reutilizados.
- Use a família Manrope para títulos e textos. Aplique as cores da marca, de títulos e subtítulos, de superfícies e de bordas pelas classes semânticas existentes. Ajuste os tokens em `src/index.css` ao mudar a identidade visual.
- **Vitrine da plataforma (`src/pages/PlatformPage.jsx`):** siga um padrão visual próprio de plataforma SaaS criadora de lojas, inspirado na clareza e facilidade de uso da Nuvemshop, mas sem copiar sua identidade, textos ou imagens, e distinto da identidade das lojas individuais. Utilize os tokens `--color-saas-*` definidos em `@theme` de `src/index.css` (fundo claro azulado/neve `#f6f8fc`, cartões brancos `#ffffff`, azul principal `#0059d6` / hover `#0044a8`, destaque esmeralda `#00a878`, texto principal azul-marinho `#0f172a` e subtítulos `#475569`) e botões arredondados/em pílula. Use uma imagem local otimizada como fundo de destaque do hero e exiba os nomes, preços e recursos definidos em `shared/plans.js` e indique quando valores forem de modelo ou a ativação exigir administração. Mostre exemplos visuais de sites que poderiam ter sido criados pela plataforma, em molduras de navegador com barra de URL e imagens otimizadas de `src/assets/`; varie de propósito composição, cores e personalidade entre as lojas, sem impor o mesmo template. Identifique-os como exemplos ilustrativos, não como lojas reais, e mantenha os cartões das lojas cadastradas separados. Reserve os tokens `--color-primary`, `--color-secondary`, `--color-paper` e `--color-surface` para as lojas dos lojistas e para o painel.
- Aplique estilos de página e componente com utilitários do Tailwind em `className`. Use classes completas no código, sem construir nomes dinamicamente. Mantenha os estilos no JSX e evite arquivos CSS por componente e estilos inline.
- Use HTML semântico e títulos em ordem. Garanta nomes acessíveis, navegação por teclado, foco visível, contraste legível e texto alternativo em imagens informativas. Use botões para ações e links para navegação.
- Verifique o layout em telas estreitas e largas. Ao alterar a sacola, teste abertura, fechamento com Escape, devolução do foco e navegação entre páginas públicas.
- Mantenha imagens institucionais padrão e otimizadas em `src/assets/`. Use o painel para trocar as fotos de abertura e da seção Sobre. Ao trocar uma foto, atualize também o texto alternativo correspondente.

## Cloudflare e dados

- Organize a API em `functions/api/`. Use `public/_routes.json` para manter as invocações de Functions nas rotas da API. Preserve o fallback SPA do Pages nas rotas do React.
- Use o binding `DB` para D1. Toda alteração de esquema deve ter uma migração em `migrations/`. Preserve as migrações já aplicadas e use parâmetros nas consultas que recebem dados da aplicação.
- Proteja os endpoints administrativos no servidor. Configure `ADMIN_USERNAME` e `ADMIN_PASSWORD` pelos segredos do Pages ou pelo `.dev.vars` local. Emita sessões revogáveis com cookie `HttpOnly`, valide a origem em requisições que alteram dados e preserve a limitação de tentativas de login. Credenciais e tokens devem ficar fora de URLs, logs, variáveis `VITE_*` e armazenamento acessível a scripts.
- Valide no servidor os dados e as imagens antes de gravar. Armazene preços em centavos inteiros, mantenha o limite de 500 KiB por foto e retorne bytes apenas nas rotas de imagem. Preserve a versão da foto ao editar um produto sem substituir sua imagem e gere uma nova versão ao trocar a foto.
- Trate textos e cores do editor como rascunho local até a confirmação de publicação. Mostre mudanças de cores imediatamente na prévia autenticada, valide origem e janela nas mensagens e publique conteúdo e tema juntos com comparação de versões no D1 para evitar sobrescrever publicações concorrentes. Reutilize a interface pública na prévia e aceite apenas links e contatos validados no conteúdo publicado.
- Identifique os produtos de demonstração. Use informações confirmadas para preços, estoque, avaliações, frete, políticas e perfis sociais da loja.
- Preserve o pedido por WhatsApp. Use `VITE_WHATSAPP_NUMBER` como destino público e gere a mensagem com itens e subtotal atuais. O cliente envia a mensagem no WhatsApp. Integrações de pagamento precisam fazer parte do escopo solicitado.
- Aplique o escopo da loja ativa em pedidos e integrações. Registre os itens e preços dos pedidos a partir do catálogo no servidor. Use o OAuth do Mercado Pago com PKCE e deixe a verificação de identidade no provedor. Armazene tokens e chaves de integração criptografados com o segredo de servidor `INTEGRATIONS_ENCRYPTION_KEY`. Registre pagamentos consultando o provedor e conferindo conta, ambiente, referência, moeda, valor e estornos.
- Aplique os acessos dos planos no servidor e na interface. O cadastro inicia no Início com solicitação opcional de upgrade. Ativação de plano pago exige uma sessão de administração da plataforma.
- Valide itens, frete e subtotal no servidor antes de gerar preferências para o checkout público. Valide a assinatura de notificações e concilie os dados do pagamento no Mercado Pago. O comprovante público retorna apenas situação e referência do pedido. Compras de teste não entram no valor de pedidos pagos.

## Escopo e verificação

- Preserve alterações existentes do usuário e limite o diff ao pedido. Mudanças de stack, integrações externas ou publicação precisam fazer parte do escopo solicitado.
- Mantenha credenciais e dados pessoais fora do código e de `public/`. Tudo que chega ao navegador, inclusive valores `VITE_*`, pode ser lido pelos visitantes.
- Antes de concluir, execute `npm run lint` e `npm run build`. Ao modificar a API, aplique as migrações locais e teste os fluxos afetados com D1 local no runtime Cloudflare. Confira login, rejeição de sessões inválidas, logout e CRUD ao alterar o painel. Se alterar o editor, confirme que o rascunho aparece na prévia e só chega à loja pública após publicar. Ao modificar o WhatsApp, verifique o destino e o texto codificado sem enviar mensagens. Registre as verificações e o que ficar pendente.
