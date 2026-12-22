# Publicar o app na Vercel

Este guia leva o app para a internet, num endereço como `https://nome.vercel.app`, para você abrir no celular de qualquer lugar. Faça **um passo por vez** e só siga para o próximo quando o anterior der certo. Se a tela estiver diferente do que está escrito aqui, pare e me conte o que aparece.

> **Regra de ouro:** as chaves do Supabase nunca passam pelo chat. Você as copia do seu `.env.local` direto para a Vercel.

## Passo 1: Criar a conta e importar o repositório

1. Abra [vercel.com/signup](https://vercel.com/signup).
2. Escolha o plano **Hobby** (grátis, para uso pessoal) e clique em **Continue with GitHub**. O GitHub vai pedir para você autorizar a Vercel: aceite.
3. Na tela inicial da Vercel, clique em **Add New… → Project**.
4. Na lista "Import Git Repository", ache **Habit-Tracker-App** e clique em **Import**. Se o repositório não aparecer, clique em **Adjust GitHub App Permissions**, dê acesso a ele e volte.
5. Na tela "New Project", confira estes campos (a Vercel preenche sozinha):
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`

**Ainda não clique em Deploy.** Primeiro o passo 2.

## Passo 2: Colocar as chaves (Environment Variables)

Na mesma tela, abra a seção **Environment Variables**.

1. No seu computador, abra o arquivo `.env.local` (na pasta do projeto).
2. Crie **duas** variáveis na Vercel, copiando o nome e o valor de cada uma:

   | Nome (Key) | Valor (Value) |
   |---|---|
   | `VITE_SUPABASE_URL` | copie do `.env.local` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | copie do `.env.local` |

3. Clique em **Add** depois de cada uma.

**Não coloque mais nada.** Em especial, **nunca** adicione `SUPABASE_SECRET_KEY` nem `SUPABASE_DB_URL` na Vercel: essas duas são segredos que ficam só no seu computador.

## Passo 3: Publicar e anotar o endereço

1. Clique em **Deploy**. Vai aparecer uma tela com o registro da construção (o "build") andando; leva cerca de um minuto.
2. No fim aparece uma tela de parabéns com a miniatura do app. Clique nela ou em **Continue to Dashboard**.
3. No painel do projeto, o endereço aparece em **Domains**, no formato `https://<nome>.vercel.app`. **Anote esse endereço**: você vai usá-lo nos próximos passos.

## Passo 4: Publicar a branch certa (só até o plano 5 terminar)

Por enquanto o código novo (instalar e funcionar sem internet) está na branch `worktree-plano-5-offline`, e não na `main`. Então a Vercel precisa publicar essa branch:

1. No projeto, vá em **Settings → Environments → Production**.
2. Ache **Branch Tracking** e troque o nome da branch de `main` para `worktree-plano-5-offline`. Salve.
3. Vá em **Deployments** e, no último, abra o menu `⋯` → **Redeploy**, para a mudança valer agora.

> **Importante:** quando o plano 5 terminar e a branch for unida à `main` (o merge), volte neste mesmo lugar e troque o Branch Tracking de volta para `main`.

## Passo 5: Avisar o Supabase do endereço novo

1. Abra o painel do Supabase, no seu projeto, e vá em **Authentication → URL Configuration**.
2. Em **Site URL**, troque `http://localhost:5173` pelo endereço da Vercel (`https://<nome>.vercel.app`).
3. Em **Redirect URLs**, clique em **Add URL** e acrescente `https://<nome>.vercel.app/**`. **Mantenha** a que já existe, `http://localhost:5173/**`, para o app continuar funcionando no seu computador.
4. Clique em **Save changes**.

## Passo 6: Conferir o login por código

1. Abra o endereço da Vercel no navegador.
2. Digite seu e-mail e peça o código.
3. Confira que o e-mail "Seu código de acesso" chega (olhe também o spam).
4. Digite o código. Você deve cair na tela **Hoje**.

Se o e-mail não chegar ou o código der erro, pare aqui e me conte.

## Passo 7: Conferir o login pelo Google (no computador)

No endereço da Vercel, entre pelo botão do Google. **Nada muda no painel do Google**: depois do login, o Google devolve você ao Supabase (não à Vercel), e o Supabase é que te leva de volta ao app, usando as URLs do passo 5. Como o app está em modo de teste no Google, só os e-mails da lista de usuários de teste conseguem entrar.

## Pronto

Quando os passos 6 e 7 funcionarem, me passe o endereço (ele não é segredo). Depois, a gente instala o app no iPhone e testa sem internet.
