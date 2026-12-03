-- APP-555 fix round 2 · additive: when the founder free month was taken back.
ALTER TABLE `ProWaitlist` ADD COLUMN `bonusRemovedAt` DATETIME(3) NULL;
