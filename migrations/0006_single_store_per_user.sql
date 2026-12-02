CREATE UNIQUE INDEX stores_one_per_owner
ON stores (owner_user_id)
WHERE owner_user_id IS NOT NULL;
