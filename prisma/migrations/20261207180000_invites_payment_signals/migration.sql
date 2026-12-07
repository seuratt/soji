-- Invites round 2 (Pedro 07/12) · the friend's payment, hashed (HMAC): card fingerprint and Stripe customer. Never card data. Additive.
ALTER TABLE `ProReferral` ADD COLUMN `cardHash` VARCHAR(64) NULL;
ALTER TABLE `ProReferral` ADD COLUMN `customerHash` VARCHAR(64) NULL;
