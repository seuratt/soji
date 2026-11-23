# E-mails do Supabase Auth

A App e a Academy partilham uma conta. O Supabase envia a confirmação e a recuperação para o endereço indicado. O link PKCE é concluído no navegador em que foi pedido. Usa a caixa SMTP local para ensaios.

## Confirmação de conta

Assunto sugerido para o serviço, que usa um único assunto por modelo — SOJI · Confirm your email / Confirma o teu e-mail / Confirma tu correo

```html
{{ if eq .Data.locale "pt" }}
  <p>Confirma o teu e-mail para terminar a criação da tua conta SOJI.</p>
  <p><a href="{{ .ConfirmationURL }}">Confirmar e-mail</a></p>
  <p>Se não criaste esta conta, ignora esta mensagem.</p>
{{ else if eq .Data.locale "es" }}
  <p>Confirma tu correo para terminar de crear tu cuenta SOJI.</p>
  <p><a href="{{ .ConfirmationURL }}">Confirmar correo</a></p>
  <p>Si no creaste esta cuenta, ignora este mensaje.</p>
{{ else }}
  <p>Confirm your email to finish creating your SOJI account.</p>
  <p><a href="{{ .ConfirmationURL }}">Confirm email</a></p>
  <p>If you did not create this account, ignore this message.</p>
{{ end }}
```

## Reposição de palavra-passe

Assunto sugerido — SOJI · Reset your password / Repõe a tua palavra-passe / Restablece tu contraseña

```html
{{ if eq .Data.locale "pt" }}
  <p>Pedimos a confirmação de que queres escolher uma nova palavra-passe para a tua conta SOJI.</p>
  <p><a href="{{ .ConfirmationURL }}">Escolher nova palavra-passe</a></p>
  <p>Se não fizeste este pedido, ignora esta mensagem.</p>
{{ else if eq .Data.locale "es" }}
  <p>Confirma que quieres elegir una contraseña nueva para tu cuenta SOJI.</p>
  <p><a href="{{ .ConfirmationURL }}">Elegir una contraseña nueva</a></p>
  <p>Si no hiciste esta solicitud, ignora este mensaje.</p>
{{ else }}
  <p>Confirm that you want to choose a new password for your SOJI account.</p>
  <p><a href="{{ .ConfirmationURL }}">Choose a new password</a></p>
  <p>If you did not make this request, ignore this message.</p>
{{ end }}
```

O registo coloca EN, PT ou ES nos metadados da identidade. A migração D15 deve copiar o idioma existente para os metadados da Auth. Quando não há idioma nos metadados, o serviço usa o texto inglês. A App não pede links mágicos. O e-mail extraordinário de transição das contas existentes depende de aprovação e está registado em B14/D21. [Modelos de e-mail do Supabase Auth](https://supabase.com/docs/guides/auth/auth-email-templates)

## Ensaio local

- Inicia o Next em `localhost` e o Supabase local. Define as variáveis comentadas em `.env.example` e aponta o MySQL a uma base de teste. Usa a mesma instância PostgreSQL para os modelos da App e para o esquema `auth`.
- Aplica as migrações Prisma em `prisma/supabase/migrations` à base local. O utilizador PostgreSQL da App neste piloto precisa de poder ler e apagar as sessões em `auth.sessions`. Mantém o bucket `cv-files` privado, com 6 MiB e `application/octet-stream`.
- Configura `APP_AUTH_ORIGIN=http://localhost:3000` e permite `http://localhost:3000/auth/callback**` na lista local de URLs de Auth. Liga a confirmação por e-mail e usa a caixa SMTP de testes. O navegador tem de usar o mesmo hostname da origem configurada.
- Para testar os modelos localmente, usa `content_path` em `auth.email.template.confirmation` e `auth.email.template.recovery` da configuração local ou `GOTRUE_MAILER_TEMPLATES_CONFIRMATION` e `GOTRUE_MAILER_TEMPLATES_RECOVERY` com URLs locais. O teste do fluxo PKCE também pode usar os modelos de origem do serviço. [Configuração do Supabase CLI](https://supabase.com/docs/guides/local-development/cli/config)
- `AUTH_GOOGLE_ENABLED=1` mostra Google e `AUTH_APPLE_ENABLED=1` mostra Apple. Liga um prestador no serviço Auth local antes de usar o respetivo botão. O teste do e-mail e da palavra-passe dispensa credenciais de terceiros.
- O cron local existente de 10 minutos reconcilia o espelho e retenta eliminações. `/api/cron/jobs-mirror` e `/api/cron/app-data-cleanup` permitem testar as tarefas em separado com `x-cron-secret`.
