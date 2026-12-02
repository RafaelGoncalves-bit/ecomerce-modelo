ALTER TABLE stores ADD COLUMN plan_id TEXT NOT NULL DEFAULT 'inicio' CHECK (plan_id IN ('inicio', 'crescer', 'pro'));
ALTER TABLE stores ADD COLUMN requested_plan_id TEXT CHECK (requested_plan_id IS NULL OR requested_plan_id IN ('crescer', 'pro'));

UPDATE stores SET plan_id = 'pro';
