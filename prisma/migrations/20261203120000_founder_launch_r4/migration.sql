-- APP-555 r3 round 2 · additive: two-phase renewal-date changes (PENDING → APPLIED).
ALTER TABLE `SubscriptionExtension` ADD COLUMN `status` VARCHAR(8) NOT NULL DEFAULT 'APPLIED';
