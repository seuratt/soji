-- CV Studio (2026-12-14) · additive. Each CV version keeps its own contact block.
ALTER TABLE `CvVersion` ADD COLUMN `contact` JSON NULL;
