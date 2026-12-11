"""Run against a fresh local stack with the demo seed loaded."""
import concurrent.futures
import datetime
import json
import time
import urllib.error
import urllib.request
import uuid

property_id = "00000000-0000-4000-8000-000000000001"
reservation_base = f"http://127.0.0.1:8081/v1/properties/{property_id}"
arrivals_base = f"http://127.0.0.1:8082/v1/properties/{property_id}"
arrival = datetime.date.today() + datetime.timedelta(days=7)
departure = arrival + datetime.timedelta(days=2)
guest_id = str(uuid.uuid4())


def call(url, body=None, key=None):
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json", "Idempotency-Key": key} if key else {}
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data, headers), timeout=15) as result:
            return result.status, json.load(result)
    except urllib.error.HTTPError as error:
        return error.code, error.read().decode()


def book(key, **overrides):
    return call(f"{reservation_base}/reservations", {
        "roomType": "SUITE", "arrival": str(arrival), "departure": str(departure),
        "guestId": guest_id, **overrides,
    }, key)


status, offers = call(f"{reservation_base}/availability?arrival={arrival}&departure={departure}")
assert status == 200 and any(o["roomType"] == "SUITE" and o["available"] == 1 for o in offers), offers

keys = [str(uuid.uuid4()), str(uuid.uuid4())]
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
    results = list(pool.map(book, keys))
assert sorted(status for status, _ in results) == [200, 409], results
index = next(i for i, (status, _) in enumerate(results) if status == 200)
reservation = results[index][1]
assert reservation["total"] == 598 and reservation["currency"] == "USD", reservation
assert book(keys[index]) == results[index]
assert book(keys[index], guestId=str(uuid.uuid4()))[0] == 409

# The first night is free and the second is sold out. A failed booking must
# release the first night as part of the same transaction.
previous_night = arrival - datetime.timedelta(days=1)
assert book(str(uuid.uuid4()), arrival=str(previous_night), departure=str(arrival + datetime.timedelta(days=1)))[0] == 409
assert book(str(uuid.uuid4()), arrival=str(previous_night), departure=str(arrival))[0] == 200

for _ in range(60):
    status, arrivals = call(f"{arrivals_base}/arrivals?date={arrival}")
    if status == 200 and any(a["reservationId"] == reservation["id"] for a in arrivals):
        break
    time.sleep(1)
else:
    raise AssertionError(f"Kafka projection did not receive the booking: {arrivals}")

print("Availability, concurrent last-room booking, idempotency, rollback and Kafka projection passed.")
