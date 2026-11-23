import type { DraftModule, DraftQuestion } from "./types";
import { MODULES_1_4 } from "./modules-1-4";
import { MODULES_5_8 } from "./modules-5-8";
import { MODULES_9_12 } from "./modules-9-12";
import { QUIZ_1_4 } from "./questions-1-4";
import { QUIZ_5_8 } from "./questions-5-8";
import { QUIZ_9_12 } from "./questions-9-12";
import { EXAM_ONLY } from "./questions-exam";

export const DRAFT_MODULES: DraftModule[] = [...MODULES_1_4, ...MODULES_5_8, ...MODULES_9_12];
export const DRAFT_QUESTIONS: DraftQuestion[] = [...QUIZ_1_4, ...QUIZ_5_8, ...QUIZ_9_12, ...EXAM_ONLY];
export type { DraftModule, DraftQuestion };
