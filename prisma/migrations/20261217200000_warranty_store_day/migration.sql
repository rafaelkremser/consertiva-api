-- The warranty end is kept as a day, midnight UTC, like the estimated date:
-- the store's delivery day (Brasília) plus the warranty days. Kept as an
-- instant, a delivery after 21h in Brazil showed the next day
UPDATE "service_orders"
SET "warranty_until" = CASE
  WHEN "delivered_date" IS NULL OR "warranty_days" IS NULL THEN NULL
  ELSE (
    (("delivered_date" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Sao_Paulo')::date
    + "warranty_days"
  )::timestamp
END;
