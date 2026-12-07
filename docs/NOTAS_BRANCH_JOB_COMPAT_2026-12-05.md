# Notas do branch feat/job-compat-pro (05/12/2026)

Cartão "A tua compatibilidade com esta vaga" nas fichas de vaga (SOJI, Tech & Startups, Worldwide) e linha no popup "Candidatar".

## Interruptor
- `AppSetting.job_match_card` = `"true"` liga; qualquer outro valor ou sem linha = desligado (estado por omissão).
- Liga/desliga em `/admin/app#job-match` (auditado). As páginas leem o interruptor no máximo 1× por minuto por processo.
- Desligado: as páginas ficam exatamente como antes, `/api/jobs/match` responde 404.

## Antes de ligar em produção (obrigatório)
1. **Definir o IP real do visitante.** Os limites por visitante de `/api/jobs/match` (30 pedidos/min de qualquer tipo, 10 verificações/min, 4/min com ficheiro) usam `trustedClientIp` (`src/lib/client-ip.ts`). Sem `CLIENT_IP_HEADER` nem `TRUSTED_PROXY_HOPS`, a chave é o primeiro valor de `X-Forwarded-For`, que o cliente pode inventar, e um abusador pode gastar os tetos globais (60 verificações/min; 20/min com ficheiro). Confirmar a cadeia real com `/api/admin/ip-check` e definir **uma** das duas variáveis no hPanel. **Não ligar o interruptor antes disto. Não alterado neste branch.**
2. Fazer o deploy com o interruptor desligado.

## Depois do deploy (verificação)
1. Ligar `job_match_card` em `/admin/app#job-match`.
2. Fazer **uma verificação real** numa ficha de vaga em produção (browser normal, CV colado): tem de aparecer a percentagem. Um 403 em todas as verificações indica que o guarda de mesmo site não reconhece o domínio (ver abaixo); um 429 imediato indica a chave de IP mal definida.
3. Em `/api/admin/ip-check`, confirmar que o IP mostrado é o do próprio visitante e muda entre redes.
4. Se algo falhar: desligar o interruptor (as páginas voltam a ficar como antes).

## Proteções do pedido (ordem, das mais baratas às mais caras)
- Só páginas deste site num browser são servidas: `Sec-Fetch-Site: same-origin`, ou (browsers antigos) `Origin` igual a um domínio do site. A lista inclui sempre o URL canónico (`SITE_URL` em `src/lib/site.ts`), mais `NEXT_PUBLIC_SITE_URL`/`NEXTAUTH_URL` e `Host`/`X-Forwarded-Host`, por isso um proxy que reescreva o `Host` para um nome interno não bloqueia visitantes reais. Pedidos sem nenhum destes cabeçalhos (scripts) e de outros sites: 403.
- Limite só por visitante (30/min, sem teto global) para todos os pedidos servidos, válidos ou não.
- Texto curto e vaga inexistente respondem antes de gastar os tetos partilhados. Os tetos globais só contam verificações reais (vaga existe e texto do CV com tamanho mínimo); a leitura de ficheiro só conta para uma vaga que existe.
- Código em `src/lib/job-match/handle.ts`, testes em `handle.test.ts` e `request.test.ts`.

## Aviso do build (unpdf)
- `next build` avisa sobre `import.meta` vindo do `unpdf` em `api/jobs/match`. É o mesmo código que o CV Review já usa em produção (`src/lib/cv/extract.ts`, ações do CV Review). No `unpdf` o `import.meta.resolve(...)` está dentro de `try/catch` e só serve para apontar fontes e CMaps do `pdfjs-dist`; se falhar, a extração de texto continua (fontes não são precisas para ler texto). O arranque local do build standalone funcionou (QA).

## Custo no servidor
- O papel da vaga: 1 leitura por chave única (slug), guardada 10 min, limite de 2,5 s.
- "X vagas": só o que o SOJI Pro lista (vagas SOJI + Tech & Startups), nunca a base Worldwide; 1 leitura indexada de até 1.500 linhas de Tech por região, guardada 10 min; contagem em memória até 51 ("50+").
- O CV é lido só em memória para essa resposta: não é guardado no servidor, nem registado.

## CV guardado no separador (decisão do Pedro, 05/12)
- Depois de uma verificação com resultado, o texto do CV fica em `sessionStorage` (`soji-match-cv`) só neste separador; desaparece quando o separador fecha. Noutras fichas de vaga o cartão vem preenchido, com a nota "Preenchido com o CV que usaste antes…" e a ligação "Esquecer o meu CV", que o apaga.
- Com ficheiro, a API devolve o texto lido (`cv`) só ao próprio visitante (resposta `private, no-store`), para o separador o poder guardar. Nada em URLs nem cookies; nada no servidor.
- Com o interruptor desligado o cartão não existe, por isso nada é lido nem gravado.
- Pedro manteve: pesos da % como estão; o popup "Preparar esta candidatura" igual, também em vagas ≤35%.
- Textos novos (7 línguas, a rever fr/de/it/hi): `privacy` (reescrito), `saved`, `forget` em `src/lib/job-match/copy.ts`.
