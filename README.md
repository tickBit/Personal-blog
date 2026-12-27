# A portfolio project: Personal blog

I'm going to host this project soon.
I'll add also some screenshots later.

## Architecture Diagram

The Personal Blog uses separate frontend and backend images. The browser loads the React app and sends same-origin `/api` and `/auth` requests to the frontend Nginx, which proxies those requests through the backend Nginx to the Spring Boot API. PostgreSQL runs in its own container.

### Application Architecture

```mermaid
flowchart TD
    subgraph Users["Users and Test Clients"]
        Browser["Web Browser"]
        E2E["Playwright E2E Client"]
    end

    subgraph Frontend["Frontend Runtime"]
        FrontNginx["Frontend Nginx"]
        ReactApp["React SPA"]
    end

    subgraph Proxy["API Edge"]
        ApiNginx["Backend Nginx Proxy"]
    end

    subgraph Backend["Spring Boot API"]
        REST["REST Controllers"]
        Security["JWT Security Layer"]
        Services["Application Services"]
        JPA["Spring Data JPA"]
    end

    subgraph Data["Persistent Data"]
        Postgres[("PostgreSQL 16")]
    end

    subgraph Containers["Docker Compose"]
        FrontContainer["Frontend Image and Container"]
        ApiProxyContainer["Backend Nginx Container"]
        BackContainer["Backend Image and Container"]
        DatabaseContainer["PostgreSQL Container"]
        TestRunner["Vitest and Maven Tests"]
    end

    Browser -->|"page and static assets"| FrontNginx
    FrontNginx -->|"serves SPA"| ReactApp
    Browser -->|"same-origin /api and /auth"| FrontNginx
    FrontNginx -->|"Docker network proxy"| ApiNginx
    E2E -->|"browser flows"| FrontNginx
    ApiNginx -->|"rate limited proxy"| REST
    REST -->|"authenticated operations"| Security
    Security -->|"authorizes"| Services
    Services -->|"domain operations"| JPA
    JPA -->|"JDBC"| Postgres
    FrontContainer -.->|"contains"| FrontNginx
    FrontContainer -.->|"static build"| ReactApp
    ApiProxyContainer -.->|"runs"| ApiNginx
    BackContainer -.->|"runs"| REST
    DatabaseContainer -.->|"runs"| Postgres
    TestRunner -.->|"validates"| ReactApp
    TestRunner -.->|"validates"| REST
```

### Technology Stack Summary

| Layer | Technology | Version | Purpose |
|---|---|---:|---|
| Frontend runtime | React | 19 | Interactive browser application and view state |
| Frontend language | TypeScript | 5.7 | Typed React application source |
| Frontend build | Vite | 8.3 | Development server and production bundling |
| Frontend HTTP | Axios | 1.23 | REST requests and authentication cookies |
| Frontend styling | Tailwind CSS | 4.3 | Utility-based responsive presentation |
| Frontend server | Nginx | 1.31 | Static SPA hosting and SPA route fallback |
| Backend runtime | Java | 25 | Spring application runtime |
| Backend framework | Spring Boot | 4.2 | REST API and dependency injection |
| Backend security | Spring Security and JJWT | JJWT 0.13 | Stateless JWT authentication and authorization |
| Data access | Spring Data JPA | 4.2 era | Repository abstractions and Hibernate persistence |
| Database | PostgreSQL | 16 | Persistent users, posts, and reaction counters |
| Containers | Docker Compose | Project config | Backend, proxy, database, and volume orchestration |
| Unit testing | Vitest | 5.0 | Frontend component and service tests |
| Browser testing | Playwright | 1.64 | End-to-end browser flows |
| Backend testing | Maven and H2 | Java 25 | Backend integration and unit test execution |

### Key Architectural Decisions

- The frontend is a single-page React application served by Nginx. It proxies same-origin `/api` and `/auth` requests to the backend Nginx service over the Docker network.
- Spring Security uses short-lived access tokens in memory and an HttpOnly Secure refresh cookie, with authorization enforced on protected REST endpoints.
- Post reactions use atomic database updates and pessimistic locking as a fallback for legacy posts to preserve concurrent counter correctness.
