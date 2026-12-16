# Performance and recovery benchmarks

The [k6 scenario](../../infra/load/read-path.js) authenticates to the synthetic instance and measures the request queue for 30 seconds with two virtual users. With the local Compose stack running and `DEMO_PASSWORD` loaded from the local example configuration, run:

```bash
k6 run -e BASE_URL=http://127.0.0.1:3000 infra/load/read-path.js
```

Record k6 version, commit, OS, CPU, memory, worker count, data volume, P50/P95/P99, request count, duration and errors. Sample CPU and RAM using `docker stats --no-stream`, check active database connections, and record query plans separately for slow queries. Keep normal and outage measurements distinct.

## Local baseline · 16 December 2026

Ran Grafana k6 1.8.3 on Kali WSL with Docker Engine 28.5.2, PostgreSQL 16.16, an Intel i7-8750H with 12 logical CPUs visible to WSL, and 7.7 GiB of WSL memory. The database held 63 synthetic requests and 10 documents. Two virtual users accessed `GET /api/requests` through the Next.js proxy for 30 seconds, with a one-second pause per iteration. Login requests are excluded from the queue figures.

| Queue result | Observation |
|---|---:|
| Requests | 56 |
| Throughput | 1.86 requests/s |
| P50 / P95 / P99 | 57.52 / 118.02 / 162.40 ms |
| Maximum | 165.00 ms |
| Errors | 0 / 56 |

| Container | Highest CPU sample | Highest memory sample |
|---|---:|---:|
| API | 39.79% | 97.86 MiB |
| PostgreSQL | 2.28% | 47.54 MiB |
| Web | 0.93% | 42.80 MiB |

`pg_stat_database` snapshots bracketed the run. PostgreSQL reported 2 and 3 connections at the two sample points, with 48 additional block reads and 6,875 additional shared-buffer hits. The counters cover all activity in the database, including probes. Four container snapshots and a paced two-user workload establish a starting point for the read path. Query-level timings, sustained saturation, OCR and external provider latency remain unmeasured.

See the [validation report](../validation/local.md) for observed results and the [recovery runbook](../runbooks/recovery.md) for recovery-point verification.
