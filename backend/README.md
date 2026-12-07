# 💻 Calculadora Tributária NAF - Backend API

Esta pasta contém o servidor backend (API REST) da Calculadora Tributária, responsável pelas regras de negócio fiscais, autenticação de usuários e persistência de dados.

## 🛠️ Tecnologias e Dependências
* **Runtime & Framework:** Node.js com Express.
* **ORM & Banco de Dados:** Prisma ORM integrado ao PostgreSQL via Docker.
* **Segurança:** BCrypt (criptografia de senhas) e JSON Web Token (JWT para autenticação de sessões).
* **Desenvolvimento:** Nodemon com suporte a *Legacy Watch* para sincronização instantânea em containers.

## 🔑 Funcionalidades e Regras de Negócio Implementadas
* **Autenticação:** Cadastro de usuários com hash seguro e geração de tokens JWT no login.
* **Motor Fiscal (2026):**
  * **Pessoa Física:** Cálculo progressivo do IRPF 2026 deduzindo despesas operacionais escrituradas via Livro Caixa.
  * **Pessoa Jurídica:** Apuração do Simples Nacional considerando Anexo IV (Advocacia) e Anexo III com Fator R ativo (Psicologia/Arquitetura), somado ao recolhimento obrigatório do INSS sobre pró-labore baseado no salário mínimo vigente de 2026 ($R\$\,1.621,00$).
* **Histórico:** Salvamento automático e consulta de simulações tributárias atreladas de forma relacional ao ID do usuário autenticado.

## 🚀 Execução Local (Desenvolvimento Isolado)
Se houver a necessidade de rodar o servidor Express isoladamente fora do Docker local:

### Passo a Passo
1. Certifique-se de estar na pasta correta:
```bash
cd backend
```
2. Instale as dependências locais:
  ```bash
  npm install
  ```
3. Configure a variável de ambiente criando um arquivo .env com a sua string de conexão para um banco PostgreSQL local:
  ```bash
  DATABASE_URL="postgresql://usuario:senha@localhost:5432/nome_banco?schema=public"
  ```
4. Execute as migrações do banco com o Prisma:
  ```bash
  npx prisma migrate dev
  ```
5. Inicie o servidor em modo de desenvolvimento:
  ```bash
  npm run dev
  ```

## 🗄️ Banco de Dados (Prisma)

Modelos: `User`, `Profissao`, `ParametroTributario` (+ `FaixaTributaria` do Simples e `FaixaIrpf`) e `Simulacao` (antigo `Calculo`).

```
User 1───N Simulacao N───1 Profissao
                     N───1 ParametroTributario 1───N FaixaTributaria
                                               1───N FaixaIrpf
```

* `npx prisma migrate deploy` — aplica as migrations (a `start.sh` já faz isso).
* `npx prisma db seed` — cadastra as 5 profissões e os parâmetros de 2026 (idempotente; a `start.sh` já executa).
* Em ambiente de desenvolvimento que usou `prisma db push`, rode `npx prisma migrate reset` antes de aplicar as novas migrations.


## Banco de dados — Membro 1

O schema Prisma foi ampliado para contemplar `Profissao`, `ParametroTributario` e
`Simulacao`. O modelo `User` foi preservado. A tabela legada `calculos` é
renomeada para `simulacoes` por migration, mantendo os registros existentes;
os campos antigos usados pela API permanecem no modelo para compatibilidade.

### Aplicar migrations e carga inicial

Na pasta `backend/`, com `DATABASE_URL` configurada:

```bash
npx prisma migrate deploy
npx prisma generate
npx prisma db seed
```

Em ambiente local de desenvolvimento, para criar uma migration a partir de
alterações futuras no schema:

```bash
npx prisma migrate dev --name descricao_da_alteracao
```

As três migrations históricas originais foram mantidas. As migrations
`20261207120000`, `20261207120100` e `20261207130000` complementam o banco sem
apagar os registros das simulações.

### Vigência e parâmetros pendentes

O seed cria profissões e parâmetros associados ao ano de 2026. As faixas de
Simples Nacional (Anexos III, IV e V) e as faixas IRPF que já existiam no
projeto são preservadas, mas as faixas IRPF estão marcadas no código como
provisórias. Isenção/redutor do IRPF, faixas e teto do INSS, tributação de
dividendos e alíquotas de transição CBS/IBS ficam registrados como pendentes
em campos JSON até confirmação em fonte oficial. Não utilizar esses campos
pendentes para cálculos de produção.

O Fator R é armazenado como decimal (por exemplo, `0.280000` = 28%). A folha
acumulada (`folhaPagamento12m`) deve incluir o pró-labore informado pelo
usuário; o cálculo do Fator R permanece responsabilidade do serviço de
backend. Para profissões sem Fator R, `fatorR` e `anexoAplicado` podem ser nulos.
