-- AlterTable
ALTER TABLE `DataPartnerLead` ADD COLUMN `ref` VARCHAR(80) NULL;

-- CreateIndex
CREATE INDEX `DataPartnerLead_ref_idx` ON `DataPartnerLead`(`ref`);
