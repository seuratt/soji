# SOJI Pro: página /pro, lista de fundadores e promoção no site

Spec curta, 2026-11-12. Decisões tiradas do poll do Pedro. Nada implementado ainda. Deploy só com o "sim" do Pedro.

## 1. Decisões fechadas

| Tema | Decisão |
|---|---|
| Nome público | **SOJI Pro** em todo o lado (página, menu, CTAs, emails). Dentro da app pode continuar "app". |
| Rota | `/{locale}/pro`, pública, indexável, nas 7 línguas do site (en/pt/es/fr/de/it/hi). |
| /app sem sessão | Redireciona para `/pro` (com "Entrar" visível no header da /pro). Com a app OFF também vai para /pro. |
| Lista de espera | Só email. O lugar fica guardado depois de confirmar o link (double opt-in). |
| Envio do email | SMTP da Hostinger já (risco conhecido: limite de envio). Retry em fila; se falhar, o ecrã diz "verifica o email daqui a pouco". |
| Vaga 1 (fundadores) | 50 lugares, **19 €/mês ou 190 €/ano para sempre**, enquanto não cancelar. Se cancelar e voltar, paga o preço da altura. |
| Vaga 2 | 50 lugares, **24 €/mês ou 240 €/ano**, mesmas regras. |
| Depois | Preço normal **29 €/mês ou 290 €/ano**. A lista continua a recolher emails para o lançamento. |
| Contador | Sempre visível: "X de 50 lugares ocupados" (só contam emails confirmados). Número real da BD. |
| Teste grátis | Mencionado junto ao preço: "7 dias grátis, sem cartão" (valor atual do código). |
| Desvantagens | Secção honesta "O que o SOJI Pro não faz". |
| Imagens | Capturas reais da app (conta demo, dados fictícios), tiradas em local. |
| Funcionalidades | 3–4 blocos alternados por dor, mais uma grelha compacta com o resto. |
| Preço na página | Duas colunas Grátis vs Pro. No Pro: 29 € riscado, preço da vaga atual, toggle mensal/anual, contador. |
| Homepage | Secção própria logo a seguir à hero. O CV Review mantém-se onde está. |
| Menu | O botão roxo passa a **"SOJI Pro · Fundadores"** e leva a /pro. O CV Review passa a item normal do menu. |
| CTAs no site | Páginas de vaga, artigos do blog, calculadora, entrega do CV Review e newsletter. **Um só CTA por página**, escolhido pelo contexto. |
| Direção visual | Escura e premium. Referência principal: Linear. Secundárias: Notion, Revolut e o Dribbble "Pavvia". |

## 2. Design da /pro

A /pro é a única página escura do site. O header e o footer do site mantêm-se, em versão escura nesta rota.

- **Fundo:** quase preto (`#08080b`). As secções separam-se com espaço, não com caixas.
- **Brilho:** um glow radial suave em **indigo SOJI**, por trás da captura da hero e do cartão Pro. Mantém a cor da marca: não usamos o laranja do Dribbble. Gradiente apenas no glow, nunca em texto.
- **Tipografia:** a sans do site, com títulos grandes e tracking negativo (Linear). Uma palavra por título em itálico serif (Dribbble/Pavvia), por exemplo "Todas as candidaturas, *num só sítio*". Só nos H1/H2.
- **Etiquetas:** pequenos pills acima de cada H2 ("● Candidaturas", "● Preço").
- **Cartões:** `#111114` com borda 1px a 8% de branco. O cartão em destaque recebe borda indigo e glow.
- **Capturas:** moldura de janela com os 3 pontos, cantos 12px, sombra/glow. Na hero, a captura aparece inclinada em perspetiva, que se endireita com o scroll (estilo Linear). Sem movimento se `prefers-reduced-motion`.
- **Botões:** primário branco com texto preto (Linear/Pavvia); secundário com borda.
- **Fecho da página:** wordmark "SOJI Pro" gigante e esbatido no fim (Pavvia).
- **Contraste e acessibilidade:** texto secundário com contraste AA (no mínimo `#a1a1aa` sobre `#08080b`).
- **Mockup primeiro:** antes de codar as secções, mostro um mockup estático da hero e do preço (desktop e telemóvel) para o Pedro aprovar.

### Ordem das secções

1. **Hero:** pill "50 lugares de fundador", H1, subtítulo de uma linha, formulário de email com o botão "Guardar o meu lugar", contador "23 de 50 ocupados" com barra e a captura grande (quadro de candidaturas).
2. **3 dores, 3 blocos alternados** (texto + captura):
   - "Perdi-me nas candidaturas": quadro de candidaturas, lembretes, estados.
   - "O meu CV não passa": versões de CV, pontuação, revisão IA (3/semana), check.
   - "Não sei quanto ganho": Trabalhos, Finanças por projeto, calculadora.
3. **Tudo o resto (grelha compacta):** Vagas SOJI ordenadas por match, Market Match semanal, Academia, exportação dos dados, línguas do CV.
4. **Como funciona:** 3 passos (perfil → candidaturas e CVs → trabalho e ganhos).
5. **O que o SOJI Pro não faz:** não se candidata por ti; não garante entrevistas; a IA não inventa experiência nem competências; não é app de telemóvel (funciona no navegador do telemóvel); não substitui um contabilista.
6. **Preço:**
   - Coluna Grátis: o que inclui.
   - Coluna Pro: 29 € riscado, preço da vaga atual (destaque), toggle mensal/anual ("2 meses grátis") e o contador.
   - Por baixo das duas colunas: "7 dias grátis, sem cartão · cancelas quando quiseres · os teus dados são teus (exportação)".
7. **FAQ:** preço "para sempre", o que acontece depois dos 50, cancelamento, dados e privacidade, IA, faturas e IVA.
8. **CTA final:** repete o formulário e o contador, e fecha com o wordmark.

### Estados do formulário

- **Vazio:** campo de email e caixa de consentimento obrigatória: "Aceito receber o email de confirmação e o aviso de lançamento" + link para a privacidade.
- **Enviado:** "Confirma no email para guardar o lugar."
- **Confirmado:** página `/pro/confirm/[token]`, onde se lê "Lugar n.º 23 de 50 guardado · 19 €/mês para sempre".
- **Email já inscrito:** "Este email já está na lista" e reenvia o link, sem revelar mais nada.
- **Vaga 1 cheia:** o texto muda sozinho para a vaga 2. Com as duas cheias: "Avisa-me no lançamento" com o preço normal.

## 3. Dados e lógica

- **Tabela `ProWaitlist`:** `id, email (único), locale, token, consentAt, confirmedAt, wave (1/2/null), seat (int, atribuído na confirmação), source (página de origem do CTA), ipHash, createdAt, convertedAt, accountId`.
  - Migração idempotente em `APP_STEPS`, espelhada em `prisma/migrations/`.
- **Atribuição de lugar:** acontece na confirmação, dentro de uma transação com `SELECT … FOR UPDATE` (contagem por vaga), para não haver dois emails com o mesmo lugar.
  - Os não confirmados expiram ao fim de 72 h e não contam.
- **Configuração das vagas:** o AppSetting `pro_waves` guarda `[{size:50, month:1900, year:19000}, {size:50, month:2400, year:24000}]`, mais o preço normal `{month:2900, year:29000}`. É editável em `/admin/app`.
- **Ligação ao Stripe:**
  - Os preços atuais (19 €/190 €) ficam como preços da vaga 1.
  - Antes do lançamento crio no Stripe os preços de 24 €/240 € e de 29 €/290 €, com `lookup_key` (`pro_w1_month`, `pro_w2_month`, `pro_std_month`…).
  - `getAppPrices()` passa a escolher pelo `lookup_key` e pela vaga da conta, e deixa de usar "o mais recente".
  - No checkout, uma conta cujo email está confirmado na lista paga o preço da sua vaga; as outras pagam o normal.
  - O "para sempre" vem da própria subscrição, que mantém o preço. O portal **não** pode deixar mudar para outro preço: restrinjo a configuração do portal aos preços da vaga dessa conta (ou desligo a mudança de plano).
- **Proteção:**
  - Rate limit por IP (5/h), honeypot e validação de email.
  - Nada de emails de terceiros sem confirmação.
  - Os emails ficam no admin numa nova aba "Lista Pro" (contagem por vaga, exportação CSV).
- **Privacidade:** a política de privacidade ganha uma frase sobre a lista de espera (finalidade, prazo, como sair). **Precisa do sim do Pedro antes de publicar** (regra: textos legais).
- **SMTP:** usa o mailer existente, com a fila e o retry que já há, e deixa registo no admin se falhar.

## 4. Promoção no site

- **Homepage:** secção escura "SOJI Pro" depois da hero. Leva uma captura, 3 benefícios, o contador e o CTA para /pro. Reaproveita os componentes da /pro.
- **Menu (`site-header.tsx`):**
  - o botão roxo passa a "SOJI Pro · Fundadores" e aponta para /pro;
  - o CV Review passa a link normal;
  - em telemóvel, o mesmo no menu.
- **Componente novo `pro-cta.tsx`,** com variantes por contexto:
  - **Vaga e página depois de candidatar:** "Acompanha esta candidatura com lembrete aos 7 dias."
  - **Artigos do blog:** "Acompanha as tuas candidaturas nesta plataforma." Entra nos artigos "é confiável" e nos restantes, no sítio onde hoje está o CTA do CV Review.
  - **Calculadora:** "Guarda as simulações e vê os ganhos por projeto."
  - **Entrega do CV Review (9 €/15 €):** "Recebe o Market Match todas as semanas."
  - **Newsletter:** bloco SOJI Pro a alternar com o CV Review por semana.
- **Regra de um CTA por página:** cada página escolhe Pro ou CV Review, numa tabela fixa:
  - Pro: vaga, depois de candidatar, calculadora, artigos "é confiável";
  - CV Review: páginas de CV, artigos sobre CV;
  - Restantes artigos: Pro.
  - O `source` do CTA vai para a lista, para medir que páginas convertem.
- **Barra de anúncios e popup:** fora desta ronda (ficam para depois do lançamento).

## 5. Fora de âmbito (agora)

- Ligar a app (`app_enabled`) e os pagamentos (`app_billing_enabled`): continuam OFF.
- Emails de lançamento aos clientes de 9 €/15 €, sequências, referral, Product Hunt.
- Comparações com Teal e Huntr.

## 6. Ordem de execução

1. Mockup estático (hero + preço, desktop e telemóvel). **Paragem para aprovação do design.**
2. Dados: tabela, settings, actions (inscrever, confirmar, contador) e testes.
3. Página /pro completa, em EN, com as capturas reais.
4. Traduções para pt/es/fr/de/it/hi, com teste de paridade de cópia.
5. Redirect de /app, menu, secção da homepage, `pro-cta` nos 5 contextos e aba de admin.
6. Verificação: browser em desktop e telemóvel, lint, tipos, testes, smoke dos URLs principais em produção local.
7. Mostrar ao Pedro: a frase de privacidade para aprovar e o pedido de deploy.

## 7. Riscos

- **SMTP da Hostinger:** já falhou por limite. Com double opt-in, um email que não chega significa um lugar que não é guardado. Por isso: retry, e um botão "reenviar".
- **"Para sempre"** é uma promessa pública e tem de ficar escrita nos termos quando o APP-003 sair.
- **Página escura num site claro:** a transição no header tem de ser cuidada, e o risco é parecer outro site. Por isso a marca e o indigo ficam iguais.
