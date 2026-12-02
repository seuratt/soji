-- APP-556 fix round 2 · additive: idempotency key per provider call (item + attempt + call index), so a usage report sent
-- twice (worker retry after a network error, or by two routes) is stored once.
ALTER TABLE `AiUsage` ADD COLUMN `callKey` VARCHAR(191) NULL;
CREATE UNIQUE INDEX `AiUsage_callKey_key` ON `AiUsage`(`callKey`);
