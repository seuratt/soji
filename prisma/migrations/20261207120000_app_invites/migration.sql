-- Invites spec 2026-12-07 · 1 free month for the inviter when the invited account's first invoice is paid. Additive.
ALTER TABLE `ProReferral` ADD COLUMN `months` INTEGER NULL;
ALTER TABLE `ProReferral` ADD COLUMN `paidAt` DATETIME(3) NULL;
ALTER TABLE `ProReferral` ADD COLUMN `invoiceRef` VARCHAR(191) NULL;
ALTER TABLE `ProReferral` ADD COLUMN `appliedAt` DATETIME(3) NULL;
ALTER TABLE `ProReferral` ADD COLUMN `voidedAt` DATETIME(3) NULL;
CREATE INDEX `ProReferral_invoiceRef_idx` ON `ProReferral`(`invoiceRef`);
