# Backup do banco de dados

Uma vez por semana, o GitHub faz uma cópia de segurança (backup) do banco de dados do app e a guarda **criptografada** (embaralhada com uma senha). Isso é importante porque o repositório é público: sem a senha, ninguém consegue ler o arquivo.

## O que é salvo, onde fica e por quanto tempo

- **O que é salvo:** as tabelas do app (`public`) e os usuários e logins (`auth`). Só os dados (sem a estrutura, que vem das migrações), num arquivo SQL. As configurações de Auth do Supabase não entram.
- **Quando:** todo domingo às 03:00 (horário de Brasília). Você também pode rodar na mão.
- **Onde fica:** no GitHub, na aba **Actions**, dentro da execução do workflow "Backup semanal do banco", na seção **Artifacts**. O nome é `backup-AAAA-MM-DD` (a data).
- **Por quanto tempo:** 90 dias. Depois disso o GitHub apaga sozinho.
- O arquivo sem criptografia (`backup.sql`) **nunca** é enviado: ele é apagado antes.

## Configurar (uma vez só)

No GitHub: **Settings → Secrets and variables → Actions → New repository secret**. Crie dois segredos:

1. `SUPABASE_DB_URL`: a connection string do **Session pooler** do Supabase (porta 5432), a mesma do `.env.local`.
2. `BACKUP_PASSPHRASE`: uma senha longa que você inventa para criptografar os backups.

**Guarde a senha do backup fora do GitHub** (por exemplo, num gerenciador de senhas). O GitHub não deixa ver o valor de um segredo depois de salvo. Se você perder a senha, os backups ficam impossíveis de abrir. Como o repositório é público, qualquer pessoa logada no GitHub pode baixar os artefatos: a senha é a única proteção. Por isso ela precisa ser forte e ficar fora do GitHub. (No Windows, o `gpg` vem do Gpg4win: gpg4win.org.)

## Rodar na mão

1. Abra o repositório no GitHub e clique em **Actions**.
2. Clique em **Backup semanal do banco** (lista da esquerda).
3. Clique em **Run workflow** e confirme.
4. Espere ficar verde. Se ficar vermelho, abra a execução e leia o erro.

## Baixar e descriptografar

1. Em **Actions**, abra a execução do backup e role até **Artifacts**.
2. Baixe `backup-AAAA-MM-DD` (vem num `.zip`) e extraia. Dentro está `backup-AAAA-MM-DD.sql.gpg`.
3. Precisa do `gpg` instalado (no Windows, instale pelo Gpg4win: gpg4win.org). No terminal:

```
gpg --decrypt --output backup.sql backup-AAAA-MM-DD.sql.gpg
```

4. Digite a senha do backup quando pedir. Vai aparecer o arquivo `backup.sql`.

Não commite o `backup.sql`: ele tem dados pessoais sem proteção. Apague quando terminar.

## Restaurar num projeto novo

1. Crie um projeto novo no Supabase e pegue a connection string dele (Session pooler).
2. Aponte o `.env.local` para o projeto novo e aplique as migrações (elas criam as tabelas, regras e segurança): `npm run db:push`.
3. Carregue os dados do backup:

```
psql "URL_SESSION_POOLER_DO_PROJETO_NOVO" --single-transaction -v ON_ERROR_STOP=1 -c "SET session_replication_role = replica" -f backup.sql
```

   O `session_replication_role = replica` desliga, só durante a carga, as verificações e os gatilhos automáticos do banco. Assim os dados entram exatamente como foram salvos, sem o banco tentar criar coisas por conta própria (como os perfis) nem reclamar da ordem das tabelas.
4. **Qualquer erro significa que a restauração falhou e NADA foi aplicado** (tudo roda numa transação só). Então é seguro corrigir o problema e tentar de novo.
5. Depois de restaurar:
   - Aponte o `.env.local` (e, depois, o app publicado) para a URL e as chaves do projeto novo. Se era só um teste, volte o `.env.local` para o projeto de verdade.
   - Refaça as configurações de Auth, que **não** estão no backup: modelo de e-mail, SMTP (Brevo), Google e URLs de redirecionamento.

## Atenção: agendamento desliga sozinho

Num repositório **público**, o GitHub **desliga os agendamentos depois de 60 dias sem atividade** (sem commits). Quando isso acontece, o backup semanal para em silêncio.

Commits regulares evitam que ele seja desligado; depois de desligado, só o botão **Enable workflow** (**Actions → Backup semanal do banco**) religa. De vez em quando, olhe a aba Actions e confira se há um backup recente.
