# Architecture

## Current state

The browser uses the Next.js application and its same-origin API proxy. One FastAPI deployment serves the business modules. PostgreSQL holds identities, request state and history, document metadata, knowledge pages and reporting views. Uploaded PDFs live on a separate filesystem volume. Alembic owns the database schema.

### C4 system context

```mermaid
flowchart LR
    staff["Person · B2B support, managers, administrators"]
    analyst["Person · BI analyst"]
    hub["System · Business Operations Hub"]
    sap["External system · SAP sandbox"]
    ai["External system · Optional Claude"]
    staff -->|Manage requests, PDFs and procedures| hub
    analyst -->|Read synthetic reporting data| hub
    hub -->|Read sales-order data| sap
    hub -->|Optional triage and extraction| ai
```

### C4 container and component dependencies

```mermaid
flowchart LR
    browser["Browser"] --> web["Container · Next.js"]
    web -->|Same-origin proxy| api
    subgraph api["Container · FastAPI"]
        auth["Identity and authorization"]
        requests["Requests and SLA rules"]
        documents["Documents and review"]
        knowledge["Knowledge search"]
        reporting["Reporting and SAP simulation"]
        adapters["AI provider interfaces"]
        requests --> auth
        documents --> auth
        knowledge --> auth
        requests --> adapters
        documents --> adapters
        documents --> requests
        requests --> reporting
        knowledge --> requests
        knowledge --> documents
    end
    api --> postgres["Container · PostgreSQL"]
    api --> uploads["Volume · Uploaded PDFs"]
    migrator["Process · Alembic"] --> postgres
    bi["Power BI Desktop"] -->|Synthetic activity projection| postgres
```

The application has domain rules and provider interfaces already. The routers also handle authorization, persistence and orchestration. The document and request modules share attachment infrastructure and lifecycle state, while team and organization scope affect multiple domains. The prior [target architecture](docs/04-architecture/target-architecture.md) discusses embeddings and generated TypeScript contracts. Current retrieval is lexical and TypeScript DTOs are maintained by hand. The installed PostgreSQL image includes pgvector, but the inspected Alembic revisions and lexical search do not require it.

## Target

Keep the modular monolith and the current API routes. Isolate migrations from serving traffic, define readiness independently from liveness, standardize request correlation, and build recovery evidence for both database and uploads. Move new business orchestration into module services and keep SQLAlchemy and external-provider adapters behind module boundaries where that improves testability. Keep analytical read models in PostgreSQL.

Before deploying more than one API replica, introduce shared storage or enforce single-writer deployment, verify file/metadata consistency under interruption, and measure connection demand. Introduce CQRS write-side infrastructure or a transactional outbox only when there is a consumer with an independently defined delivery or read-model requirement. Introduce a stable versioned API when an independently released consumer needs a lifecycle and deprecation policy.

See the [decisions](docs/adr/README.md), [audit](AUDIT.md) and [migration roadmap](ROADMAP.md).
