-- APP-556 fix round 1 (M7) · additive: the language the person picked for the message/letter (null = the account language).
ALTER TABLE `JobPrep` ADD COLUMN `messageLocale` VARCHAR(5) NULL;
