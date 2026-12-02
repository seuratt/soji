-- APP-557/558 · names to confirm (soft flags): which ones the person confirmed. Additive.
ALTER TABLE `JobPrep` ADD COLUMN `confirmedFlags` JSON NULL;
ALTER TABLE `CvVersion` ADD COLUMN `confirmedFlags` JSON NULL;
