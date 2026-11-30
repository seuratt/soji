/**
 * AI-training platforms and labs whose roles count as "AI training & RLHF" whatever the title says (client-safe, no
 * dependencies). QA M4 (APP-551): whole words only ("Re:Build Manufacturing" is not Turing).
 */
export const AI_COMPANY = /\b(mercor|micro1|outlier|alignerr|data ?annotation|handshake|scale ai|remotasks|turing|invisible|prolific|appen|telus|toloka|surge|labelbox|snorkel|mindrift|oneforma|welocalize|xai|rex\.?zone|deccan|crossing hurdles|soul ai|abaka)\b/i;

/** Is the company an AI-training platform (its board categories are curated, so they prove the kind of work)? */
export const isAiCompany = (company: string) => AI_COMPANY.test(company);
