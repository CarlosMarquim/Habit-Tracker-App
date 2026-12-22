# Ensaio: restaurar o backup num projeto de teste

Um backup que nunca foi aberto não é backup, é esperança. Este guia faz um **ensaio**: você restaura o backup mais recente num projeto de teste, confere que seus dados voltaram e depois apaga tudo. O app de verdade **não é tocado**.

Para saber o que o backup contém e como ele é feito, veja `docs/backup.md`. Resumo: dados das tabelas do app (`public`) e dos logins (`auth`), **sem a estrutura** (a estrutura vem das migrações), criptografados com a senha `BACKUP_PASSPHRASE`.

> **Regra de ouro:** a URL do banco de ensaio tem senha. Ela fica **só no seu terminal** (numa variável). Nunca cole no chat, no GitHub ou em arquivo do projeto.

Tempo: uns 30 minutos.

**Use o Git Bash em todo o guia** (não o PowerShell): os comandos abaixo só funcionam nele. No VS Code: abra o terminal (**Ctrl+'**), clique na setinha ao lado do **+** e escolha **Git Bash**. Deve aparecer um prompt terminando em `$` (e não em `PS C:\...>`). Abra o Git Bash **na pasta do projeto**.

## 0. O que você precisa ter instalado

No Git Bash, na pasta do projeto, confira:

```
psql --version
gpg --version
npx supabase --version
```

- **`gpg`**: já vem junto com o Git para Windows. Deve mostrar uma versão.
- **`npx supabase`**: é o Supabase CLI que já está nas dependências do projeto (depois do `npm install`). Deve mostrar `3.x`. Não precisa instalar nada.
- **`psql`**: se aparecer "não é reconhecido" / "command not found", instale:
  1. Rode (pode pedir permissão de administrador): `winget install PostgreSQL.PostgreSQL.17`
     (ou baixe o instalador em postgresql.org/download/windows).
  2. No instalador, marque **só** "Command Line Tools". Pode desmarcar o servidor, o pgAdmin e o resto.
  3. **Feche o terminal e abra outro.** Rode `psql --version`: deve mostrar `psql (PostgreSQL) 17.x`.
  4. Se ainda não achar, o programa está em `C:\Program Files\PostgreSQL\17\bin`. Adicione essa pasta ao PATH do Windows e abra outro Git Bash.

**A versão importa:** o Supabase do projeto usa PostgreSQL **17** e o backup é feito com `pg_dump` 17. Use o `psql` **17** mais novo (17.x). Com versão menor, o arquivo pode dar erro de comando desconhecido.

## 1. Criar o projeto de ensaio

1. Entre em supabase.com/dashboard → **New project**.
2. Nome: `habit-tracker-ensaio`. Escolha uma senha do banco **só com letras e números** (caracteres como `@`, `#`, `/` e `:` quebram a URL; se o Supabase sugerir uma senha com eles, troque por outra). Anote num gerenciador de senhas e a **mesma região** do projeto de verdade. Plano gratuito.
3. Espere o projeto ficar pronto (uns 2 minutos).
4. Pegue a URL: clique em **Connect** (no topo) → aba **Session pooler** (porta 5432) → copie a URL e troque `[YOUR-PASSWORD]` pela senha do banco, **apagando também os colchetes** `[ ]`. (Se criou a senha com símbolos, vá em **Project Settings → Database → Reset database password** e crie outra só com letras e números.)

## 2. Guardar a URL só no terminal

Troque o texto entre aspas simples pela URL de verdade:

```
export URL_DO_ENSAIO='postgresql://postgres.xxxx:SUASENHA@aws-0-regiao.pooler.supabase.com:5432/postgres'
```

Não aparece nada na tela: é normal. A variável vale só para esse terminal e some quando você o fecha. Use **o mesmo terminal** até o fim do guia. (O histórico do terminal pode guardar essa linha; não tem problema, porque o projeto de ensaio será apagado no fim.)

Teste a conexão:

```
psql "$URL_DO_ENSAIO" -c "select 1"
```

Deve aparecer uma tabelinha com `1` e `(1 row)`. Se der erro de senha ou "tenant not found", a URL está errada (revise a senha e se copiou do **Session pooler**).

## 3. Criar a estrutura (migrações)

Dentro da pasta do projeto. Primeiro, só para ver o que será aplicado:

```
npx supabase db push --db-url "$URL_DO_ENSAIO" --dry-run
```

Deve listar 3 migrações (`profiles`, `profiles_grants`, `app_tables`). Agora aplique:

```
npx supabase db push --db-url "$URL_DO_ENSAIO" --yes
```

Termina com `Finished supabase db push.` Isso cria as tabelas, as regras de segurança e o gatilho que cria o perfil.

> **Cuidado:** não use `npm run db:push` aqui. Ele lê o `.env.local` e mandaria as migrações para o projeto **de verdade**.

## 4. Baixar e descriptografar o backup

O backup descriptografado tem seus dados pessoais sem proteção, e o repositório é **público**. Por isso, trabalhe numa pasta **fora** do projeto:

```
mkdir -p ~/ensaio-backup
cd ~/ensaio-backup
```

(`~` é a sua pasta de usuário, por exemplo `C:\Users\SeuNome`.) Os comandos `psql` dos próximos passos podem ser rodados daí mesmo; só o passo 3 (migrações) precisa ser feito na pasta do projeto, então faça-o antes, como está na ordem do guia.

1. No GitHub: **Actions → Backup semanal do banco →** a execução verde mais recente → **Artifacts** → baixe `backup-AAAA-MM-DD` (vem num `.zip`) e extraia **dentro de `~/ensaio-backup`** (na pasta do usuário). Dentro tem `backup-AAAA-MM-DD.sql.gpg`.
2. Descriptografe (troque a data pela do seu arquivo):

```
gpg --decrypt --output backup.sql backup-AAAA-MM-DD.sql.gpg
```

(No Kleopatra: botão direito no arquivo `.gpg` → **Descriptografar**, como no plano 2.)

3. Digite a senha do backup (`BACKUP_PASSPHRASE`) quando pedir. Aparece o arquivo `backup.sql`.

Dica: confira que o arquivo não está vazio e começa com texto SQL:

```
head -5 backup.sql
```

Deve mostrar linhas como `-- PostgreSQL database dump`.

Nunca coloque o `backup.sql` dentro da pasta do projeto (o `.gitignore` também o bloqueia, mas não conte só com isso). Apague no passo 7.

## 5. Carregar os dados

```
psql "$URL_DO_ENSAIO" --single-transaction -v ON_ERROR_STOP=1 -c "SET session_replication_role = replica" -f backup.sql
```

O que isso faz, em palavras simples:

- `--single-transaction` e `ON_ERROR_STOP=1`: tudo ou nada. Se qualquer linha falhar, **nada** é aplicado e dá para corrigir e repetir.
- `session_replication_role = replica`: desliga, só durante a carga, as verificações de ordem entre tabelas e os gatilhos automáticos. Isso é necessário porque o backup tem **só dados**: sem isso, o gatilho criaria perfis em duplicata e a ordem das tabelas daria erro. Os perfis vêm do próprio backup.

**O que aparece:** muitas linhas `SET` e `COPY 12` (o número de linhas de cada tabela), e no fim, algumas linhas com resultado de `setval` (ajuste dos contadores). Nenhuma linha começando com `ERROR`.

### Se der erro

Nada foi aplicado. Leia a primeira linha com `ERROR`.

- **`duplicate key value violates unique constraint` numa tabela `auth.xxx`:** o projeto novo já veio com alguma linha nessa tabela. Como é um projeto de teste, esvazie a tabela e repita o passo 5: `psql "$URL_DO_ENSAIO" -c "TRUNCATE auth.xxx CASCADE"` (troque `xxx` pelo nome da tabela do erro). Anote qual tabela foi: o guia deve ser atualizado com ela.
- **`permission denied to set parameter "session_replication_role"`:** a URL não é do usuário `postgres` (confira que copiou a do Session pooler, com `postgres.xxxx` no começo).
- **`unrecognized configuration parameter`** ou outro erro de `SET` logo no começo: o `psql` é de versão errada. Veja o passo 0.
- **`relation ... does not exist`:** pode ser que faltou o passo 3 (migrações), ou que o Supabase mudou a estrutura de alguma tabela de `auth` entre o projeto de verdade e o novo. Se for tabela de `public`, refaça o passo 3. Se for de `auth`, anote o nome e avise: o guia precisa de ajuste.
- **`column ... does not exist`:** a estrutura do `auth` mudou entre os dois projetos (o Supabase atualiza o `auth` com o tempo). Anote a tabela e a coluna e avise; a correção é ajustar o backup para essa tabela.
- **`permission denied` (em outra tabela ou comando):** a URL não é a do **Session pooler** com o usuário `postgres.xxxx`. Copie de novo pelo botão **Connect**.

## 6. Conferir que os dados voltaram

Conte as linhas (tem de dar números parecidos com o que você tem no app de verdade):

```
psql "$URL_DO_ENSAIO" -c "select (select count(*) from auth.users) as usuarios, (select count(*) from public.profiles) as perfis, (select count(*) from public.habits) as habitos"
```

Deve mostrar uma linha com `usuarios`, `perfis` e `habitos` maiores que zero.

Depois, olhe no painel: **Table Editor** do projeto de ensaio → tabelas `habits`, `habit_logs` e `tasks`. Seus hábitos, marcações e tarefas devem estar lá.

Opcional, a prova final (entrar no app apontando para o ensaio):

1. Volte para a pasta do projeto (`cd` até ela) e crie o arquivo `.env.development.local` com **só estas duas linhas**, usando a URL e a chave pública do projeto de ensaio (**Project Settings → API**):

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sua-chave-publica
```

   O Vite dá prioridade a esse arquivo sobre o `.env.local` quando roda em modo de desenvolvimento, então o `.env.local` de verdade **não precisa ser mexido**. Ele já é ignorado pelo Git.
2. Rode `npm run dev`, abra o endereço que aparecer e entre com seu e-mail (login por código do e-mail funciona num projeto novo). Seus hábitos devem aparecer. O login com Google só funciona se você configurar o Google no Auth do ensaio; não é necessário.
3. Pare o `npm run dev` (Ctrl+C). O arquivo é apagado no passo 7.

## 7. Limpar tudo

1. Apague a pasta do ensaio, com o arquivo descriptografado:

```
cd ~
rm -r ~/ensaio-backup
```

2. Apague a variável do terminal, ou simplesmente feche o terminal:

```
unset URL_DO_ENSAIO
```

3. No painel do Supabase, abra o projeto `habit-tracker-ensaio` → **Project Settings → General → Delete project**. Confirme.
4. Se fez a prova opcional do passo 6, apague o `.env.development.local` na pasta do projeto.

Pronto: você provou que o backup abre e que os dados voltam.
