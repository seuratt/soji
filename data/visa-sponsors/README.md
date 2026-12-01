# Registos oficiais de empresas patrocinadoras de vistos (APP-553)

Dados para a etiqueta de visto da App (Vagas): "esta empresa patrocinou / é patrocinadora reconhecida". Cada registo conta
**só para o seu país** e diz o passado, **nunca** uma garantia (a App diz a fonte e a data).

Os ficheiros descarregados ficam em `<país>/raw/` e **não vão para o git** (`.gitignore`). Só este README e os scripts são
versionados. Descarga e importação são **manuais** (sem cron), e a descarga só com ok explícito do Pedro para estas fontes.

| Pasta | Fonte | Ficheiro | Licença e atribuição | Atualização |
|---|---|---|---|---|
| `uk/` | gov.uk, "Register of licensed sponsors: workers" (Home Office), https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers | `…Worker_and_Temporary_Worker…-AAAA-MM-DD.csv` (~10 MB) | Open Government Licence v3.0. Atribuição: "Contains public sector information licensed under the Open Government Licence v3.0. © Crown copyright" | quase diária |
| `us/` | USCIS H-1B Employer Data Hub, https://www.uscis.gov/sites/default/files/document/data/h1b_datahubexport-2023.csv | `h1b_datahubexport-2023.csv` (ano fiscal 2023; o ano atual só por exportação manual no site, a fazer pelo Pedro) | Sem licença formal; o site da USCIS diz que a informação é pública e pode ser copiada, com crédito pedido: "Source: U.S. Citizenship and Immigration Services, H-1B Employer Data Hub" | trimestral (arquivo anual) |
| `nl/` | IND, "Public register recognised sponsors – Work", https://ind.nl/en/public-register-recognised-sponsors/public-register-work | `ind-public-register-work-AAAA-MM-DD.html` (tabela HTML: nome + KvK) | Reutilização permitida com menção da fonte: "Bron: IND, openbaar register erkende referenten" | mensal |
| `ca/` | ESDC, "Temporary Foreign Worker Program: Positive LMIA employers list", open.canada.ca dataset 90fed587-1364-4f33-a9ee-208181dc0b97 | `tfwp_2025q3…2026q2_pos_en.xlsx` (~0,6 MB cada) | Open Government Licence – Canada. Atribuição: "Contains information licensed under the Open Government Licence – Canada" | trimestral |

## Como atualizar (manual)
1. Ok do Pedro para a descarga (fonte, origem, tamanho).
2. `npx tsx scripts/visa-sponsors/download.ts uk us nl ca` — lê o tamanho (HEAD) antes de cada ficheiro e pára acima de 50 MB.
3. `npx tsx scripts/visa-sponsors/import.ts` — carrega na tabela `CompanyVisaSponsor` (base Worldwide; local por omissão).
4. `npx tsx scripts/visa-sponsors/match-rate.ts` — taxa de correspondência por país e amostra de 50 para verificar falsos positivos à mão.

Correspondência empresa ↔ registo: nome normalizado **exato** (`src/lib/visa-sponsors/registers.ts`: minúsculas, sem
acentos nem pontuação, "&" → "and", sem "The" inicial e sem formas jurídicas finais como Inc, LLC, Ltd, BV, GmbH…). Sem
correspondência aproximada.
