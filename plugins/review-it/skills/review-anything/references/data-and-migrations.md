# Data, Metrics, SQL and Schema Migration Review Rubric

Use this rubric when reviewing SQL queries, database migrations, ETL/analytics
pipelines, dashboards, A/B experiments, or KPI definitions.

## 1. High-signal review angles

1. **Zero-downtime migration safety**: table-locking DDL (`ALTER TABLE`
   rewrites, blocking `CREATE INDEX` without `CONCURRENTLY`), non-nullable
   columns added without safe defaults/backfill, destructive drops coupled with
   application code changes, missing rollback plan.
2. **Query correctness & grain**: accidental fan-out joins duplicating sums,
   `NULL` handling traps (`NOT IN`, `!=`, `COUNT(*)` vs `COUNT(col)`),
   timezone/date-boundary mismatches, missing `WHERE` or `LIMIT` guards.
3. **Performance & cost**: full table scans on large tables, N+1 query loops,
   unbounded scans on columnar warehouses, missing composite index alignment.
4. **Metric & experiment validity**: denominator bias, survivorship bias,
   data leakage, peeking/underpowered A/B tests, or KPI definitions that can be
   gamed without real user value.
5. **Data privacy & lifecycle**: PII leaked into analytics tables, missing
   retention/anonymization policy.

## 2. False positives — DO NOT flag

- Micro-optimizations on tiny lookup tables where scan cost is negligible.
- SQL formatting or keyword casing preferences.
