# Backup do banco de dados

Uma vez por semana, o GitHub faz uma cópia de segurança (backup) do banco de dados do app e a guarda **criptografada** (embaralhada com uma senha). Isso é importante porque o repositório é público: sem a senha, ninguém consegue ler o arquivo.

## O que é salvo, onde fica e por quanto tempo

- **O que é salvo:** as tabelas do app (`public`) e os usuários e logins (`auth`). Só os dados, no formato de um arquivo SQL.
- **Quando:** todo domingo às 03:00 (horário de Brasília). Você também pode rodar na mão.
- **Onde fica:** no GitHub, na aba **Actions**, dentro da execução do workflow "Backup semanal do banco", na seção **Artifacts**. O nome é `backup-AAAA-MM-DD` (a data).
- **Por quanto tempo:** 90 dias. Depois disso o GitHub apaga sozinho.
- O arquivo sem criptografia (`backup.sql`) **nunca** é enviado: ele é apagado antes.

## Configurar (uma vez só)

No GitHub: **Settings → Secrets and variables → Actions → New repository secret**. Crie dois segredos:

1. `SUPABASE_DB_URL`: a connection string do **Session pooler** do Supabase (porta 5432), a mesma do `.env.local`.
2. `BACKUP_PASSPHRASE`: uma senha longa que você inventa para criptografar os backups.

**Guarde a senha do backup fora do GitHub** (por exemplo, num gerenciador de senhas). O GitHub não deixa ver o valor de um segredo depois de salvo. Se você perder a senha, os backups ficam impossíveis de abrir.

## Rodar na mão

1. Abra o repositório no GitHub e clique em **Actions**.
2. Clique em **Backup semanal do banco** (lista da esquerda).
3. Clique em **Run workflow** e confirme.
4. Espere ficar verde. Se ficar vermelho, abra a execução e leia o erro.

## Baixar e descriptografar

1. Em **Actions**, abra a execução do backup e role até **Artifacts**.
2. Baixe `backup-AAAA-MM-DD` (vem num `.zip`) e extraia. Dentro está `backup-AAAA-MM-DD.sql.gpg`.
3. Precisa do `gpg` instalado. No terminal:

```
gpg --decrypt --output backup.sql backup-AAAA-MM-DD.sql.gpg
```

4. Digite a senha do backup quando pedir. Vai aparecer o arquivo `backup.sql`.

Não commite o `backup.sql`: ele tem dados pessoais sem proteção. Apague quando terminar.

## Restaurar num projeto novo

1. Crie um projeto novo no Supabase e pegue a connection string dele (Session pooler).
2. Aplique as migrações do repositório (elas criam as tabelas, regras e segurança):
   `npm run db:push` (com o `.env.local` apontando para o projeto novo).
3. Carregue os dados do dump:

```
psql "CONNECTION_STRING_DO_PROJETO_NOVO" -f backup.sql
```

4. Confira no app se os dados e o login voltaram. Se o `psql` reclamar de tabelas que já existem, é porque as migrações já criaram a estrutura: erros assim são esperados, o importante é que os dados entrem. Se algo estranho aparecer, não apague nada e peça ajuda.

## Atenção: agendamento desliga sozinho

Num repositório **público**, o GitHub **desliga os agendamentos depois de 60 dias sem atividade** (sem commits). Quando isso acontece, o backup semanal para em silêncio.

Para religar: **Actions → Backup semanal do banco → Enable workflow**. Fazer um commit no repositório também ajuda. De vez em quando, olhe a aba Actions e confira se há um backup recente.
