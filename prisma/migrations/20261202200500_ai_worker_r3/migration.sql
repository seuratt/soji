-- APP-556 fix round 3 · additive: how many contact details were removed from the text sent to the AI, per item.
ALTER TABLE `JobPrep` ADD COLUMN `redactions` INTEGER NULL;
ALTER TABLE `AiCvRequest` ADD COLUMN `redactions` INTEGER NULL;
