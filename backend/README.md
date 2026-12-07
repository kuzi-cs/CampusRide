# CampusRide backend starter
Node.js 22+, JavaScript ES modules, Express 5.
Run `npm install`, then `npm run dev`. Check http://localhost:3000/api/health. Run `npm test` for pure matching tests.
POST /api/matches with Content-Type application/json:
```json
{"drivers":[{"id":"D1","day":"Monday","area":"A","arrival":"08:45","seats":2}],"passengers":[{"id":"P1","day":"Monday","area":"A","earliestArrival":"08:30","latestArrival":"09:00"}]}
```
IDs are unique trip IDs, not account IDs. Times are campus-local same-day arrival times. Area is a coarse pickup zone. Greedy matching prioritizes passengers with fewer eligible drivers, then later feasible arrival. It is not globally optimal. No persistence, authentication, actual route calculations, return trips or genetic algorithm yet. Use synthetic data only; do not deploy this unauthenticated prototype publicly.
