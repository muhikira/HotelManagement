INSERT INTO inventory (property_id, room_type, night, capacity, price, currency)
SELECT '00000000-0000-4000-8000-000000000001', room_type, CURRENT_DATE + day,
       capacity, price, 'USD'
FROM generate_series(0, 89) AS day
CROSS JOIN (VALUES ('STANDARD', 169, 139.00), ('DELUXE', 80, 189.00),
                   ('SUITE', 1, 299.00)) AS room(room_type, capacity, price)
ON CONFLICT DO NOTHING;
