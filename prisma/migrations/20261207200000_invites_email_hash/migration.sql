-- Invites round 3 (QA M1) · HMAC of the invited account's normalised e-mail (lowercase, no +tag, no Gmail dots). Additive.
ALTER TABLE `ProReferral` ADD COLUMN `emailHash` VARCHAR(64) NULL;
