-- The result is shown without confirming the email; confirmation now only matters for the newsletter opt-in
ALTER TABLE `CvReview` ADD COLUMN `emailConfirmedAt` DATETIME(3) NULL;
