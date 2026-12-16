# API reliability objectives

These are proposed objectives. Measure against representative traffic before adopting them as commitments.

| Indicator | Proposed objective | Measurement |
|---|---|---|
| Core API availability | 99.5% over a rolling 30 days | Successful non-5xx outcomes divided by eligible authenticated core requests. Track proxy connection failures separately and include them in externally measured availability. |
| Request queue latency | P95 below 500 ms in a 30-minute representative window | Client duration for successful queue requests. Report the sample count, traffic mix and PostgreSQL saturation. |
| Recovery | RTO 30 minutes and RPO 24 hours for the synthetic environment | Timer starts at recovery initiation and stops after request and PDF verification. Measure the age of the recovered consistency point. |

A 99.5% request-based objective gives 0.5% bad eligible requests per window. For 100,000 eligible requests, the budget is 500 failures. Review high-error windows, deployment changes and broken readiness before attributing burn to the application. Aim to track rates, latency distributions, PostgreSQL connection count and container CPU and memory. Distinguish readiness from externally observed availability.

Record a workload profile before selecting replicas or limits. Use query timing and plans, CPU and memory samples, and request duration by route. Include scanned PDFs and provider timeouts in separate experiments because they contend with the transactional path.
