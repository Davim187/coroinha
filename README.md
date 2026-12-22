# Coroinhas

Sistema web para a coordenação da pastoral de coroinhas. Reúne cadastro, escalas litúrgicas, presenças, rifas por blocos, arrecadações, agenda e permissões em um monorepo com frontend e backend separados.

## Stack

- React, TypeScript e Vite
- Node.js, TypeScript e Fastify
- PostgreSQL e Prisma
- pnpm e Turborepo
- Tailwind CSS, componentes no padrão shadcn/ui e Lucide
- React Hook Form, Zod, TanStack Query, React Router e Recharts
- Vitest e Playwright
- Docker Compose para o PostgreSQL

## Módulos

1. Visão geral, com a próxima celebração, o que precisa de atenção e os aniversários.
2. Coroinhas, com arquivamento e histórico.
3. Escalas, com as oito funções litúrgicas, rascunho, publicação, impressão, PDF e CSV.
4. Presença integrada à escala.
5. Rifas por blocos e quantidades.
6. Arrecadações, lançamentos e participantes únicos.
7. Agenda e reuniões.
8. Formulários, com página pública de resposta.
9. Usuários, perfis e permissões.
10. Relatórios, com escolha das colunas, em PDF, Excel ou CSV.
11. Configurações, com identidade da paróquia, capelas, mensagens no WhatsApp e atividades.

### Cor litúrgica

O sistema calcula o tempo e a cor de cada data (`packages/contracts/src/liturgy.ts`), do Advento a Cristo Rei, com as solenidades e festas do calendário do Brasil. A missa da véspera, a partir das 16h, usa a cor do dia seguinte quando ele é domingo ou solenidade. A cor aparece nas escalas, na agenda, na impressão e nos relatórios. É uma sugestão: memórias de santos e celebrações próprias da paróquia podem pedir outra cor.

### Sugestão de nomes

"Sugerir nomes" preenche as vagas de uma escala, e "Preencher vagas" faz isso em todas as escalas em preparação de um período. A ordem é: quem serviu menos na janela de equilíbrio, depois quem menos fez aquela função. Quem já está em outra celebração no mesmo horário fica de fora. Só entram coroinhas da comunidade da celebração. Nada é publicado sozinho.

### Repetir missas

Em Escalas, "Repetir missas" cria de uma vez as celebrações semanais de um período. As datas que já têm a mesma missa no mesmo horário, na mesma comunidade, são puladas.

### Matriz e capelas

As capelas são cadastradas em Configurações > Capelas. Cada coroinha e cada celebração é da Matriz ou de uma capela. Quem é de capela aparece com a etiqueta dela. Coroinhas, escalas, o painel inicial e os relatórios de coroinhas, escalas e presenças podem ser filtrados por comunidade. Rifas, arrecadações e reuniões continuam sendo da pastoral inteira.

A coordenação pode escalar alguém de outra comunidade escolhendo o nome direto na função; ele aparece com a etiqueta da comunidade dele. O aviso de quem serviu demais compara cada coroinha com os colegas da própria comunidade. Uma capela só pode ser excluída quando não tem mais coroinhas nem celebrações.

## Estrutura

```
apps/api/src
  lib/          erros, http, auditoria, guard de rotas, PDF, e-mail
  domain/       regras puras (datas, dinheiro, rifas, escalas, arrecadações)
  modules/      uma pasta por área: routes.ts e, quando preciso, service.ts
apps/web/src
  components/   design system (ui/), shell, busca rápida, planilha de presença
  pages/        uma pasta por área, carregada sob demanda
packages/       contratos e validadores compartilhados
prisma/         schema e migrações
```

Cada rota da API declara a permissão no `guard(...)`, que entrega usuário, parâmetros, leitura validada do corpo e auditoria.

## Perfis

- **Administrador:** acesso total, usuários, permissões e configurações.
- **Coordenador:** coroinhas, escalas, presenças, rifas, arrecadações, agenda e relatórios.
- **Secretário:** cadastros, escalas, presenças, agenda e relatórios desses módulos. O administrador pode ampliar as permissões.

As regras são verificadas na API. A interface só mostra as ações permitidas.

## Requisitos

- Node.js 22 ou superior
- pnpm 10
- Docker, para o banco oficial, ou o PostgreSQL local descrito abaixo

## Instalação

```bash
pnpm install
cp .env.example .env
```

No Windows, copie o arquivo com `Copy-Item .env.example .env`.

Edite `.env` e defina:

- `JWT_ACCESS_SECRET` e `JWT_REFRESH_SECRET`, com pelo menos 16 caracteres aleatórios;
- `ADMIN_EMAIL`;
- `ADMIN_PASSWORD`, com pelo menos 10 caracteres, letras e números.

Não existe senha padrão no código. Se essas variáveis não forem definidas, o sistema sobe sem criar administrador.

### Banco com Docker

```bash
docker compose up -d db
pnpm db:migrate
pnpm db:seed
pnpm dev
```

O PostgreSQL fica em `localhost:5432`, com usuário, senha e banco `coroinha`. Essa senha é apenas do ambiente local. Troque-a se o servidor for compartilhado.

### Banco sem Docker

Se o Docker não estiver disponível, um PostgreSQL portátil pode ser iniciado na pasta do projeto:

```bash
pnpm db:local
```

Esse comando sobe o PostgreSQL na porta **5433** (ou na porta de `PGPORT`). Ajuste `DATABASE_URL` para `postgresql://coroinha:coroinha@127.0.0.1:5433/coroinha`. Deixe o comando aberto e, em outro terminal, execute as migrações, o seed e o desenvolvimento.

## Mensagens no WhatsApp

A escala publicada e os aniversariantes do dia podem ir para um grupo do WhatsApp. O envio direto usa uma [Evolution API](https://github.com/EvolutionAPI/evolution-api) já conectada a um número. Defina no `.env`:

| Variável | Conteúdo |
| --- | --- |
| `EVOLUTION_URL` | Endereço da Evolution API, por exemplo `http://evolution-api:8080` |
| `EVOLUTION_API_KEY` | Chave de acesso da instância |
| `EVOLUTION_INSTANCE` | Nome da instância ligada ao número da pastoral |

Depois, em **Configurações > Mensagens no WhatsApp**, o administrador escolhe o grupo, envia um teste e, se quiser, liga a mensagem diária de aniversário com horário e texto próprios. O número conectado precisa participar do grupo.

- A mensagem de aniversário sai uma vez por dia, só quando há aniversariante ativo, em até cinco minutos depois do horário.
- Se o WhatsApp recusar, o sistema tenta de novo. Se não houver resposta, não repete, para não mandar em dobro.
- Sem essas variáveis, os botões copiam o texto ou abrem o WhatsApp para a pessoa escolher a conversa.

## Uso

- Interface: http://localhost:5173
- API: http://localhost:3333/api/health

O primeiro acesso usa o e-mail e a senha definidos no `.env`. Depois disso, o administrador cadastra coordenadores e secretários. Nenhum usuário altera o próprio perfil.

## Scripts

| Comando | Função |
| --- | --- |
| `pnpm dev` | API e interface em modo de desenvolvimento |
| `pnpm build` | Build de produção |
| `pnpm typecheck` | Verificação de tipos |
| `pnpm lint` | Qualidade de código |
| `pnpm test` | Testes de domínio e integração da API |
| `pnpm test:e2e` | Fluxos de ponta a ponta com Playwright |
| `pnpm db:migrate` | Aplica as migrações |
| `pnpm db:seed` | Garante as configurações e o administrador inicial |

Os testes de integração usam o banco `coroinha_test` no mesmo PostgreSQL. Crie-o antes, ou use `pnpm db:local`, que cria os dois bancos.

## Produção com Docker

No VPS da paróquia o banco continua no Postgres que já está no ar (`www-postgres-1`, rede `www_default`). O Turborepo entra em um único container, que serve a API e a interface:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

O `.env.production` fica só no servidor. `DATABASE_URL` aponta para `www-postgres-1`, no banco `coroinha`. Use `COOKIE_SECURE=true` atrás de HTTPS. Em HTTP local, mantenha `false`.

O compose da raiz, com o serviço `db`, é apenas para desenvolvimento nesta máquina.

### Migração da refatoração (novembro de 2026)

A migração `20261125120000_celebration_scale_merge` funde a escala na celebração e tira da rifa os campos que repetiam o primeiro lote. Os dados são copiados antes de qualquer remoção, e a migração aborta se encontrar uma rifa cujo total não bata com a soma dos lotes.

Antes de aplicar em produção, faça backup do banco:

```bash
docker exec www-postgres-1 pg_dump -U <usuario> -Fc coroinha > coroinha-antes-da-refatoracao.dump
```

## Segurança e privacidade

- Senhas com bcrypt e política mínima.
- Sessão renovada por cookie `httpOnly` e acesso por token de curta duração.
- Permissões conferidas no backend.
- Auditoria das ações administrativas.
- Arquivamento em vez de exclusão do histórico.
- Valores financeiros em decimal.
- Dados pessoais visíveis apenas para usuários autenticados e autorizados.

## Testes de ponta a ponta

Com a API, a interface e o banco no ar:

```bash
pnpm exec playwright install chromium
pnpm test:e2e
```
