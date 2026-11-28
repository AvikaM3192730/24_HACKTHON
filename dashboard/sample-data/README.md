# Sample data for "Use your own data"

A small made-up e-commerce system (12 services, 16 links, 4 listed changes). It is not the PS04 data. Use it to try the "Use your own data" button on the dashboard.

Upload either `sample.json` alone, or `services.csv`, `links.csv` and `changes.csv` together (select all three at once).

Links read "source depends on target". Kinds: API, Data, Event, Auth. Four links are inferred or unknown, so some results come out Uncertain. There are two loops (payments-gateway and checkout-service, and inventory-service and shipping-adapter).

## Expected results (as mapped)

| Change | Likely to break | May slow down | Not sure | Directly connected | Reached through others |
| --- | --- | --- | --- | --- | --- |
| C1 auth-service, Auth incompatible | 2 | 1 | 0 | 3 | 0 |
| C2 orders-db, Schema incompatible | 4 | 1 | 3 | 3 | 5 |
| C3 payments-gateway, Unavailable | 4 | 0 | 0 | 1 | 3 |
| C4 inventory-service, Event incompatible | 0 | 0 | 1 | 1 | 0 |
