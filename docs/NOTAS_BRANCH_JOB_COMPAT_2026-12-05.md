# Notas do branch feat/job-compat-pro (05/12/2026)

Cartão "A tua compatibilidade com esta vaga" nas fichas de vaga (SOJI, Tech & Startups, Worldwide) e linha no popup "Candidatar".

## Interruptor
- `AppSetting.job_match_card` = `"true"` liga; qualquer outro valor ou sem linha = desligado (estado por omissão).
- Liga/desliga em `/admin/app#job-match` (auditado). As páginas leem o interruptor no máximo 1× por minuto por processo.
- Desligado: as páginas ficam exatamente como antes, `/api/jobs/match` responde 404.

## Antes de ligar em produção
- **Chave por visitante do limite de pedidos.** `/api/jobs/match` limita 10 verificações/min por visitante (4/min com ficheiro) e tem tetos globais (60/min; 20/min com ficheiro). A chave por visitante vem de `trustedClientIp` (`src/lib/client-ip.ts`): sem `CLIENT_IP_HEADER` nem `TRUSTED_PROXY_HOPS`, usa o primeiro valor de `X-Forwarded-For`, que o cliente pode inventar. Os tetos globais protegem o servidor na mesma, mas um abusador pode gastá-los e bloquear os outros. Confirmar a cadeia real com `/api/admin/ip-check` e definir uma das duas variáveis no hPanel. **Não alterado neste branch.**
- Pedidos de outro site (Origin / Sec-Fetch-Site) são recusados (403).

## Aviso do build (unpdf)
- `next build` avisa sobre `import.meta` vindo do `unpdf` em `api/jobs/match`. É o mesmo código que o CV Review já usa em produção (`src/lib/cv/extract.ts`, ações do CV Review). No `unpdf` o `import.meta.resolve(...)` está dentro de `try/catch` e só serve para apontar fontes e CMaps do `pdfjs-dist`; se falhar, a extração de texto continua (fontes não são precisas para ler texto). O arranque local do build standalone funcionou (QA).

## Custo no servidor
- O papel da vaga: 1 leitura por chave única (slug), guardada 10 min, limite de 2,5 s.
- "X vagas": só o que o SOJI Pro lista (vagas SOJI + Tech & Startups), nunca a base Worldwide; 1 leitura indexada de até 1.500 linhas de Tech por região, guardada 10 min; contagem em memória até 51 ("50+").
- O CV é lido só em memória para essa resposta: não é guardado, nem registado.
