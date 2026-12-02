-- APP-555 founders launch · additive: who confirmed a seat (admin merge of pending sign-ups) and when the free month was applied.
ALTER TABLE `ProWaitlist` ADD COLUMN `confirmedBy` VARCHAR(16) NULL;
ALTER TABLE `ProWaitlist` ADD COLUMN `bonusAppliedAt` DATETIME(3) NULL;
