-- APP-555 r3 (founder free month vs invite days) · additive: the free month window and the removal target.
ALTER TABLE `ProWaitlist` ADD COLUMN `bonusStartsAt` DATETIME(3) NULL;
ALTER TABLE `ProWaitlist` ADD COLUMN `bonusEndsAt` DATETIME(3) NULL;
ALTER TABLE `ProWaitlist` ADD COLUMN `bonusRemovalTarget` DATETIME(3) NULL;
