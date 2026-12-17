-- The warranty runs from the delivery, as the order screen says, and no
-- longer from the day the device was ready. Orders that are ready but not
-- delivered lose the date until they are delivered
UPDATE "service_orders"
SET "warranty_until" = CASE
  WHEN "delivered_date" IS NULL OR "warranty_days" IS NULL THEN NULL
  ELSE "delivered_date" + "warranty_days" * INTERVAL '1 day'
END;
