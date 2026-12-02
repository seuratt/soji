-- APP-555 fix round 1 · additive: end of the paid first period for the free month, and list e-mail opt-out for paying founders.
ALTER TABLE `ProWaitlist` ADD COLUMN `bonusPaidUntil` DATETIME(3) NULL;
ALTER TABLE `ProWaitlist` ADD COLUMN `listOptOutAt` DATETIME(3) NULL;
