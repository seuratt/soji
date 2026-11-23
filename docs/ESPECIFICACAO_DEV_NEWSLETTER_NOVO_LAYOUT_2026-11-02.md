# Especificação para o developer: novo layout do digest, história semanal e cartão do CV Review

Data: 02/11/2026 · Decisão do dono: **cartão do CV Review depois da história e antes das vagas, em todas as edições** · Estado: **para implementar; nada alterado no código**
Referência visual: [newsletter-mockup-2026-11-02.html](newsletter-mockup-2026-11-02.html) (abrir no navegador; dados de exemplo)
Contexto e regras editoriais: [NEWSLETTER_HISTORIAS_E_NOVO_VISUAL_2026-11-02.md](NEWSLETTER_HISTORIAS_E_NOVO_VISUAL_2026-11-02.md)

## 1. Objetivo

1. O digest semanal de vagas passa a ter **o mesmo visual do site** (tema escuro) e do mockup.
2. Cada edição abre com uma **história curta** (quando existir para o idioma da pessoa).
3. O **cartão do CV Review** aparece em **todas** as edições, logo a seguir à história e antes das vagas, com botão grande.
4. As histórias vêm de um ficheiro versionado, preparado todas as semanas pela rotina de ideias (ver §6).

Âmbito: `src/lib/newsletter-templates.ts` (`renderDigest`, `cvBlock`, `TEXTS`), `src/lib/newsletter.ts` (escolha da história por edição) e um ficheiro novo `src/lib/newsletter-stories.ts`. **Não** mudar o envio (Brevo), o cron, os filtros de vagas, nem `NEWSLETTER_MODE`.

## 2. Estrutura do email (ordem fixa)

1. **Cabeçalho:** "SOJI" + pílula "Weekly · {data da edição}" (localizada).
2. **Cartão da história** (só se existir história no idioma): rótulo (kicker), título, corpo, nota "ilustrativo" quando aplicável.
3. **Cartão do CV Review** (sempre): rótulo "Free · 3 minutes", frase `cvLead` (da história, ou texto padrão se não houver história), botão `TEXTS[loc].cvCta` com a ligação `cv-review?src=email-newsletter` + UTM.
4. **Vagas novas:** rótulo "New this week · highest pay first"; um cartão por vaga: título, empresa · onde, pílula de pagamento, "View role →" (texto, não botão).
5. **"Ver todas as vagas":** botão contornado (não preenchido).
6. **Próxima leitura:** cartão com 1 ligação para um artigo do blog (campo `nextRead`; omitir se não existir).
7. **Rodapé:** `payNote`, `referral`, `why`, gerir alertas, anular, privacidade, info@sojistudio.com (como hoje).

**Hierarquia dos botões:** o botão do CV Review é o **único botão grande preenchido**. Vagas em texto; "ver todas" contornado.

**Sem história:** o cartão da história não aparece; o cartão do CV Review aparece na mesma posição (a seguir ao cabeçalho) com a frase padrão. A edição nunca é bloqueada por falta de história.

## 3. Tokens visuais (tema escuro do site)

| Uso | Valor |
|---|---|
| Fundo da página | `#08090f` |
| Cartão | fundo `#0d0f18`, contorno 1 px `#1b1e2e`, raio 16 px (história 20 px) |
| História: brilho | `radial-gradient(ellipse at 50% 0%, #1d1f5a 0%, #0d0f18 62%)`, com `bgcolor="#0d0f18"` de reserva |
| Cartão CV | fundo `#11133a`, contorno `#2b2e78`, raio 20 px |
| Texto | principal `#f3f4f7`; corpo `#c4c8d8`; apagado `#9ba0b4`; rodapé e notas **mínimo `#9097ab`** (contraste AA) |
| Rótulos | 11 px, maiúsculas, espaçamento 1,4 px, `#8b8ff7` (CV: `#a5a8ff`) |
| Botão principal | fundo `#5457e5`, texto `#ffffff`, cápsula (999 px), 15 px, peso 600 |
| Botão secundário | contorno 1 px `#2a2d45`, texto `#f3f4f7`, cápsula |
| Pílula de pagamento | fundo `#1a1c47`, texto `#a5a8ff`, 12 px, peso 600 |
| Tipo | `Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif` (sem depender de fonte externa) |
| Largura | 600 px; abaixo de 620 px: colunas únicas, botão a 100 %, margens 20 px |

Fonte de verdade das cores: `src/app/globals.css` (tema `.theme-dark`). Se o site mudar, atualizar o email.

## 4. Requisitos técnicos

- **HTML de email:** tabelas, estilos *inline*, sem JavaScript, sem fontes externas, sem imagens obrigatórias. Manter o `preheader` oculto (`display:none`) com o texto da história (se houver) ou `TEXTS.preheader`.
- **Reserva para Outlook:** usar `bgcolor` em todas as células com fundo (Outlook ignora gradientes e cantos redondos; fica funcional).
- **Modo claro/escuro:** declarar `<meta name="color-scheme" content="dark light">`; fundos escuros explícitos para o Gmail/Apple Mail não inverterem as cores.
- **Texto simples (`text`):** mesma ordem: história, CV, vagas, ver todas, próxima leitura, rodapé. Incluir a nota "ilustrativo" quando existir.
- **Idiomas:** `en, pt, es, fr, de, it, hi`. Os textos novos fixos (rótulos "Weekly", "Free · 3 minutes", "New this week", "Next to read", "View role") entram em `TEXTS` nos 7 idiomas. O botão usa o `cvCta` que já existe nos 7. **Hindi:** garantir que a fonte de reserva renderiza devanágari.
- **Escape:** manter `esc()` para todo o texto vindo de dados e de `story`.
- **UTM:** manter `utm()`; acrescentar `utm_content` por bloco: `story`, `cv-card`, `job-1…N`, `all-jobs`, `next-read`. A campanha continua `weekly-digest`.
- **Acessibilidade:** `lang` no `<html>`, `alt` se alguma imagem for usada no futuro, contraste AA em todo o texto (inclui rodapé), ligações com texto claro (não "clique aqui").
- **Sem alterar:** lógica de seleção de vagas, alertas por perfil, anulação, `manageUrl`, regras de envio.

## 5. Histórias: ficheiro e comportamento

**Novo ficheiro:** `src/lib/newsletter-stories.ts`

```ts
export type StoryLocale = {
  subject: string;       // ≤45 caracteres
  preheader: string;     // ≤110
  kicker: string;
  title: string;         // ≤75
  body: string;          // 60–90 palavras, texto simples (sem HTML)
  note?: string;         // obrigatório em histórias ilustrativas
  cvLead: string;        // frase acima do botão do CV
  nextRead?: { slug: string; label: string };
};

export type Story = {
  edition: string;                         // "YYYY-MM-DD" (terça do envio)
  format: string;
  type: "data" | "job" | "illustrative";
  en: StoryLocale;
  pt?: StoryLocale;
  es?: StoryLocale;                        // fr, de, it, hi: sem história por agora
};

export const STORIES: Story[] = [ /* uma entrada por edição */ ];
```

- A rotina semanal (ver §6) grava `story.json` por edição; o developer (ou um script) **copia/valida** esse JSON para `STORIES`. **Não** ler ficheiros fora do repositório em produção.
- **Escolha da edição:** a história cuja `edition` é a terça do envio (data UTC). Se não houver, **sem história** (§2).
- **Fallback de idioma:** se a pessoa for `fr/de/it/hi` ou o idioma não existir na história, **não mostrar o cartão da história** (não traduzir automaticamente). O assunto e o preheader usam os padrões de `TEXTS`.
- **Assunto:** se existir história no idioma, usar `story.subject`; senão `t.subject(n)` como hoje.
- **Validação em teste:** `subject ≤ 45`, `preheader ≤ 110`, `body` entre 60 e 90 palavras, histórias `illustrative` com `note` não vazia, `nextRead.slug` existente. Falhar o teste se algum falhar.
- `npm run check:claims` (`scripts/forbidden-claims.ts`) corre sobre os textos das histórias.

## 6. Rotina semanal (já criada pelo dono, fora do repositório)

- Tarefa agendada `hiring-weekly-newsletter-routine`, **segunda-feira 08:30 (hora local)**, skill `hiring-newsletter-routine`.
- Produz, para a terça seguinte, em `Estrategia Social/newsletter-semanal/YYYY-MM-DD/`: `proposta.md`, `story.json`, `analysis.md`, `gates.md`.
- **Não envia nem publica nada.** O dono revê e aprova; depois o `story.json` é carregado em `STORIES`. Se o dono não aprovar, a edição sai sem história (comportamento do §2).

## 7. Critérios de aceitação

1. O email renderizado em HTML segue a ordem do §2 e é visualmente equivalente ao mockup (comparar lado a lado).
2. O botão do CV Review está **sempre** presente, depois da história e antes das vagas, e tem `utm_content=cv-card`.
3. Sem história, o email é válido e legível (cartão do CV logo após o cabeçalho).
4. `fr`, `de`, `it`, `hi` recebem o email sem cartão de história, com cartão do CV traduzido.
5. Todas as cores do rodapé e das notas têm contraste ≥ 4,5:1 sobre o fundo (verificar com uma ferramenta).
6. Versão em texto simples completa e na mesma ordem.
7. Testes unitários: renderização com e sem história; histórias inválidas rejeitadas; escape de HTML; ligações com UTM corretos.
8. Teste manual antes de ligar em produção: enviar um teste (Brevo) para o dono e abrir em **Gmail (web e app), Apple Mail, Outlook**, em claro e escuro, em telemóvel e computador; capturas anexadas ao PR.
9. `NEWSLETTER_MODE=dry-run` mostra o HTML novo sem enviar; só depois `on`.
10. Nenhuma alteração no envio, nos filtros, nem nos dados.

## 8. Fora de âmbito agora (fase 2, opcional)

Os outros emails do site (`saved-roles-email.ts`, `lifecycle-emails.ts`, `followup-emails.ts`) devem passar a usar a **mesma casca visual** (cabeçalho, cartões, botão, rodapé). Sugestão: extrair uma função `emailShell({ locale, preheader, body, footer })` em `newsletter-templates.ts` e reutilizar. Fazer só depois do digest estar validado.

## 9. Decisões já tomadas e pontos em aberto

**Decididas pelo dono:** cartão do CV depois da história e antes das vagas; botão do CV em todas as edições; visual alinhado com o site; rotina semanal de ideias.
**Em aberto:**
1. Histórias em FR/DE/IT/HI: hoje sem história; decidir quando traduzir.
2. Quem aprova a história semanal e quem a carrega em `STORIES` (dono ou developer).
3. Edição para quem **já** fez o CV Review (trocar o cartão por "volta a medir depois de editar"): só se houver ligação segura entre o email e o registo do CV; **não** é requisito desta entrega.
4. Imagens no email (logótipo): por agora, só texto.

## 10. Limites

- Não vi o código de `newsletter.ts` nem corri os testes do repositório; o §1 e o §5 assumem a estrutura lida em `newsletter-templates.ts`.
- O mockup foi visto só num navegador local; falta teste real em clientes de email.
- Se o `globals.css` ou o código tiver mudado entretanto, prevalece o estado atual do repositório e este documento deve ser ajustado.
