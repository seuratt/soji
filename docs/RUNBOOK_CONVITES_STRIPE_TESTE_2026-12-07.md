# Runbook · Convites em modo de teste do Stripe (e2e)

Para o Pedro ou ops correrem **mais tarde**, num ambiente de teste (local ou staging), com **chaves de teste** do Stripe já configuradas nesse ambiente. Não foi corrido pelo dev. Nunca usar chaves live nem a base de dados de produção.

Funcionalidade: `feat/referrals-invites` (spec `ESPECIFICACAO_CONVITES_2026-12-07`). Migrações necessárias antes: `20261207120000_app_invites`, `20261207180000_invites_payment_signals`, `20261207200000_invites_email_hash`.

## Antes de ligar em produção (ler primeiro)
- **Ligar os convites o mais tardar com os pagamentos.** O cartão de quem convida só fica conhecido pelas faturas pagas **com os convites ligados** (guardado em hash na fatura paga). Os pagamentos ainda estão desligados em produção, por isso ninguém pagou: se os convites forem ligados no mesmo momento (ou antes), não há lacuna. Se forem ligados depois dos pagamentos, faturas pagas entretanto não têm o hash do cartão: nesse caso é preciso um backfill (ler o cartão dessas faturas no Stripe e escrever o hash) antes de ligar, ou aceitar que o "mesmo cartão de quem convida" só apanha pagamentos futuros.
- **Não rodar o `AUTH_SECRET` enquanto os convites estão ligados.** Todos os hashes guardados (rede, dispositivo, e-mail, cartão, cliente Stripe) são HMAC com essa chave; uma chave nova deixa de os reconhecer e as regras de abuso deixam de apanhar contas antigas. Se for mesmo preciso rodar: desligar `app_invites`, rodar, e aceitar que as comparações recomeçam do zero (ou recalcular os hashes que se puderem recalcular).
- Sem nenhuma chave configurada, o `invoice.paid` não falha: os sinais são ignorados e fica um aviso no log (sem valores).

## 0. Preparação
1. Ambiente de teste com `STRIPE_*` de **teste** (sk_test…, whsec do `stripe listen` ou do endpoint de teste). Confirmar no Stripe Dashboard que está em "Test mode".
2. Encaminhar os webhooks: `stripe listen --forward-to <host>/api/webhooks/stripe` (eventos usados: `checkout.session.completed`, `customer.subscription.*`, `invoice.paid`, `charge.refunded`, `charge.dispute.created`).
3. `/admin/app`: ligar **Pagamentos** e **Convites (`app_invites`)**. Com os pagamentos desligados, `/app/referrals` só deve dizer que os convites começam no lançamento.
4. Três e-mails de teste diferentes (não usar variantes `+etiqueta` nem pontos Gmail do mesmo endereço: essas **não contam**, de propósito).

Cartões de teste (cada número tem sempre a mesma impressão digital nesta conta Stripe de teste):
- Quem convida: `4242 4242 4242 4242`
- Amigo A: `5555 5555 5555 4444`
- Amigo B: `4000 0566 5566 5556`
- Contestação: `4000 0000 0000 0259` (o pagamento passa e o Stripe abre uma contestação)

## 1. Convite → amigo paga → mês ganho
1. Conta **Quem convida** (e-mail 1): entrar, abrir menu da conta › **Convidar amigos** (`/app/referrals`), copiar o link (`/app/register?ref=CÓDIGO`).
2. Noutra janela privada **e noutra rede ou outro browser** (mesma rede + mesmo dispositivo = mesma pessoa), abrir o link e criar a conta **Amigo A** (e-mail 2).
3. Amigo A: subscrever o Pro com `5555 5555 5555 4444`.
4. Verificar:
   - `/app/referrals` de quem convida: "Convite 1 · Premiado: 1 mês grátis" com "Guardado para quando pagares" (ainda não paga); meses ganhos 1. Nenhum nome/e-mail do amigo.
   - Admin › ficha de quem convida › eventos: "Convite: mês ganho".

## 2. Quem convida paga → mês aplicado
1. Quem convida subscreve o Pro com `4242 4242 4242 4242`.
2. Verificar:
   - `/app/referrals`: "Já pagas o Pro…", meses aplicados 1.
   - Admin: "Convite: mês aplicado na fatura".
   - Stripe Dashboard › subscrição de quem convida: `trial_end` (próxima cobrança) **1 mês depois** do fim do período pago.
3. Variante (cancelamento agendado): cancelar a renovação no portal antes de um novo mês ganho; o mês seguinte deve mover o fim da subscrição (`cancel_at`) 1 mês para a frente e a página diz "Cancelaste a renovação…".

## 3. Reembolso nos 14 dias → mês anulado
1. Criar **Amigo B** (e-mail 3) pelo link, pagar com `4000 0566 5566 5556` → "Premiado: 1 mês grátis" com "Somado à tua renovação" (quem convida já paga).
2. No Stripe Dashboard, reembolsar **parte** (ou tudo) do primeiro pagamento do Amigo B.
3. Verificar:
   - `/app/referrals`: "Convite 2 · Não contou · O primeiro pagamento foi reembolsado".
   - Admin: "Convite: mês anulado".
   - Stripe: o `trial_end` de quem convida volta 1 mês para trás (o mês ainda não tinha começado).
4. Contestação (opcional): um amigo novo pago com `4000 0000 0000 0259` → "Não contou · O primeiro pagamento foi contestado". Este cartão abre a contestação quase logo; seja qual for a ordem em que os eventos chegam, o mês não fica ganho:
   - se `charge.dispute.created` chega depois de `invoice.paid`: o mês é anulado (admin: "Convite: mês anulado");
   - se chega antes: ao decidir o prémio, a SOJI vê que o pagamento já está contestado e não o dá.
   - Para testar as duas ordens, reenviar os eventos pela ordem que se quer: `stripe events resend <evt_id>` (o id do evento vem do `stripe listen` ou do Dashboard › Developers › Events). Reenviar o mesmo evento não dá nem tira nada duas vezes.
   Ganhar a contestação depois **não** devolve o mês (decisão do Pedro).

## 4. Abusos (devem dar "Não contou")
- Amigo que paga com o cartão de quem convida (`4242…`) ou com o cartão de outro amigo que já pagou → "Mesmo meio de pagamento…".
- Conta criada com `nome+x@gmail.com` ou `n.o.m.e@googlemail.com` de quem convida (ou de um amigo que já pagou) → "Parece ser a mesma pessoa…".
- 4.º amigo pago no mesmo mês → "Vai contar num mês com vaga"; conta no mês seguinte pelo job diário `app-game`. Para o correr já: `GET <host>/api/cron/app-game?task=invites` com o cabeçalho `x-cron-secret` igual ao `CRON_SECRET` desse ambiente (pedir a quem gere o ambiente; não o escrever em notas, tickets nem chat). Sem o cabeçalho certo a rota responde 404.

## 5. Fim
- Desligar `app_invites` em `/admin/app`: o menu, o cartão do Hoje e a página (404) desaparecem; nada muda para ninguém.
- Apagar os clientes/subscrições de teste no Stripe se quiseres limpar.
