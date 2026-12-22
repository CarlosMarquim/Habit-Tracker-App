# Ensaio: restaurar o backup num projeto de teste

Um backup que nunca foi aberto não é backup, é esperança. Este guia faz um **ensaio**: você restaura o backup mais recente num projeto de teste, confere que seus dados voltaram e depois apaga tudo. O app de verdade **não é tocado**.

Para saber o que o backup contém e como ele é feito, veja `docs/backup.md`. Resumo: dados das tabelas do app (`public`) e dos logins (`auth`), **sem a estrutura** (a estrutura vem das migrações), criptografados com a senha `BACKUP_PASSPHRASE`.

> **Regra de ouro:** a URL do banco de ensaio tem senha. Ela fica **só no seu terminal** (numa variável). Nunca cole no chat, no GitHub ou em arquivo do projeto.

Tempo: uns 30 minutos.

## 0. O que você precisa ter instalado

Abra um terminal na pasta do projeto e confira:

```
psql --version
gpg --version
npx supabase --version
```

- **`gpg`**: já vem junto com o Git para Windows. Deve mostrar uma versão.
- **`npx supabase`**: é o Supabase CLI que já está nas dependências do projeto (depois do `npm install`). Deve mostrar `3.x`. Não precisa instalar nada.
- **`psql`**: se aparecer "não é reconhecido" / "command not found", instale:
  1. Abra o PowerShell e rode: `winget install PostgreSQL.PostgreSQL.17`
     (ou baixe o instalador em postgresql.org/download/windows).
  2. No instalador, marque **só** "Command Line Tools". Pode desmarcar o servidor, o pgAdmin e o resto.
  3. **Feche o terminal e abra outro.** Rode `psql --version`: deve mostrar `psql (PostgreSQL) 17.x`.
  4. Se ainda não achar, o programa está em `C:\Program Files\PostgreSQL\17\bin`. Adicione essa pasta ao PATH do Windows, ou use o caminho completo.

**A versão importa:** o Supabase do projeto usa PostgreSQL **17** e o backup é feito com `pg_dump` 17. Use `psql` **17**. Com versão menor, o arquivo pode dar erro de comando desconhecido.

## 1. Criar o projeto de ensaio

1. Entre em supabase.com/dashboard → **New project**.
2. Nome: `habit-tracker-ensaio`. Escolha uma senha do banco (anote num gerenciador de senhas) e a **mesma região** do projeto de verdade. Plano gratuito.
3. Espere o projeto ficar pronto (uns 2 minutos).
4. Pegue a URL: clique em **Connect** (no topo) → aba **Session pooler** (porta 5432) → copie a URL e troque `[YOUR-PASSWORD]` pela senha do banco.

## 2. Guardar a URL só no terminal

Use a forma do seu terminal. Troque o texto entre aspas pela URL de verdade.

**PowerShell:**

```
$env:URL_DO_ENSAIO = 'postgresql://postgres.xxxx:SUASENHA@aws-0-regiao.pooler.supabase.com:5432/postgres'
```

**Git Bash:**

```
export URL_DO_ENSAIO='postgresql://postgres.xxxx:SUASENHA@aws-0-regiao.pooler.supabase.com:5432/postgres'
```

Não aparece nada na tela: é normal. A variável vale só para esse terminal e some quando você o fecha. Use **o mesmo terminal** até o fim do guia.

Nos comandos abaixo, `$URL_DO_ENSAIO` é para Git Bash; no PowerShell escreva `$env:URL_DO_ENSAIO`.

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

1. No GitHub: **Actions → Backup semanal do banco →** a execução verde mais recente → **Artifacts** → baixe `backup-AAAA-MM-DD` (vem num `.zip`) e extraia. Dentro tem `backup-AAAA-MM-DD.sql.gpg`.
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

(PowerShell: `Get-Content backup.sql -TotalCount 5`.) Deve mostrar linhas como `-- PostgreSQL database dump`.

Não commite o `backup.sql`: ele tem seus dados pessoais sem proteção. Apague no passo 7.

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
- **`relation ... does not exist`:** faltou o passo 3 (migrações).

## 6. Conferir que os dados voltaram

Conte as linhas (tem de dar números parecidos com o que você tem no app de verdade):

```
psql "$URL_DO_ENSAIO" -c "select (select count(*) from auth.users) as usuarios, (select count(*) from public.profiles) as perfis, (select count(*) from public.habits) as habitos"
```

Deve mostrar uma linha com `usuarios`, `perfis` e `habitos` maiores que zero.

Depois, olhe no painel: **Table Editor** do projeto de ensaio → tabelas `habits`, `habit_logs` e `tasks`. Seus hábitos, marcações e tarefas devem estar lá.

Opcional, a prova final (entrar no app apontando para o ensaio): copie seu `.env.local` para um arquivo temporário, troque a URL e a chave pública pelas do projeto de ensaio (**Project Settings → API**), rode `npm run dev` e entre com seu login. Seus hábitos devem aparecer. Quando terminar, **volte o `.env.local` ao original**. Obs.: Google e e-mail só funcionam se você reconfigurar o Auth do ensaio; o backup não leva essas configurações.

## 7. Limpar tudo

1. Apague o arquivo descriptografado (e o `.gpg`, se quiser):

```
rm backup.sql
```

(PowerShell: `Remove-Item backup.sql`.)

2. Apague a variável do terminal, ou simplesmente feche o terminal:

```
unset URL_DO_ENSAIO
```

(PowerShell: `Remove-Item Env:URL_DO_ENSAIO`.)

3. No painel do Supabase, abra o projeto `habit-tracker-ensaio` → **Project Settings → General → Delete project**. Confirme.
4. Se criou um `.env.local` temporário, apague-o.

Pronto: você provou que o backup abre e que os dados voltam.
