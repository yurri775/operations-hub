# ADR 001 · Retain the modular monolith

Requests, their histories, document links and analytics share transactional and authorization rules. There is one application team and no demonstrated requirement for independent release or failure domains.

Keep one API deployment and PostgreSQL. Reuse typed provider interfaces, pure domain rules and PostgreSQL reporting views. Treat module services as the boundary for new orchestration. Keep synchronous operations while they meet workload requirements.

Independent services would add cross-service authorization and distributed failure modes. An event-driven pipeline could isolate OCR or outbound integrations once there is a measured throughput, latency or delivery requirement. An outbox becomes appropriate when a durable event consumer has a defined contract and ownership.
