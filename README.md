# 🔨 Bidding Platform

A real-time online auction platform built as **event-driven Spring Boot microservices**. Sellers list items, buyers place bids and watch prices update live, winners are declared automatically when an auction closes, and the winner and seller get a private chat room to finish the deal.

![Java](https://img.shields.io/badge/Java-21-orange)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5-6DB33F)
![Angular](https://img.shields.io/badge/Angular-21-DD0031)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-336791)
![RabbitMQ](https://img.shields.io/badge/RabbitMQ-3.12-FF6600)
![Keycloak](https://img.shields.io/badge/Keycloak-24-4D4D4D)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED)

---

## ✨ Features

- **Auctions**: create, update, delete, search, paginate; image upload via signed Cloudinary uploads (max 5 per auction)
- **Bidding**: place bids, view bid history per auction / per user, highest-bid lookup, bid validation rules
- **Live updates**: WebSocket (STOMP) pushes new highest bids and auction state changes to every connected client
- **Automatic lifecycle**: schedulers open and close auctions on time; winner declaration is fully event-driven
- **Post-auction chat**: a private WebSocket chat between seller and winner, opened by the winner event
- **Watchlist**: follow auctions you care about
- **Role-based access**: `ROLE_BUYER`, `ROLE_SELLER`, `ROLE_ADMIN` enforced at method level
- **Observability**: metrics, logs and traces out of the box (Prometheus, Loki, Tempo, Grafana)

---

## 🏗️ Architecture

```mermaid
flowchart LR
    UI[Angular UI :4200] -->|REST| GW[API Gateway :8080]
    UI -. WebSocket .-> GW
    GW --> AUC[Auction Service :8081]
    GW --> BID[Bid Service :8085]
    GW -->|/ws| RT[Realtime Service :8088]
    GW -->|/ws/chat| CHAT[Chat Service :8090]

    AUC <-->|events| MQ[(RabbitMQ)]
    BID <-->|events| MQ
    RT <-->|events| MQ
    CHAT <-->|events| MQ

    AUC --> ADB[(auction-db)]
    BID --> BDB[(bid-db)]
    CHAT --> CDB[(chat-db)]
    AUC --> REDIS[(Redis)]
    RT --> REDIS

    KC[Keycloak :9191] -. JWT .-> GW
    EUR[Eureka :8761] -. discovery .- GW
```

### Services

| Module | Port | Responsibility | Stack highlights |
|---|---|---|---|
| `GatewayApplication` | 8080 | Single entry point, JWT validation, token relay, CORS, routing REST and WebSocket traffic to `/api/auctions`, `/api/bids`, `/api/chat`, `/realtime`, `/ws`, `/ws/chat` | Spring Cloud Gateway (WebFlux), OAuth2 |
| `EurekaServer` | 8761 | Service discovery | Netflix Eureka |
| `auction` | 8081 | Auction CRUD, search, watchlist, images, open/close schedulers, event publishing | JPA, Flyway, Redis cache, ShedLock, Cloudinary, Resilience4j |
| `bid` | 8085 | Place bids, bid history, highest bid, consume auction events, declare winner | JPA, Flyway, Feign, Resilience4j, ShedLock |
| `realtime-service` | 8088 | Pushes live auction and bid updates over WebSocket, keeps a Redis read cache | STOMP, Redis, RabbitMQ |
| `chat` | 8090 | Seller–winner chat rooms, message history, STOMP messaging with JWT auth | WebSocket, JPA, Flyway |
| `biddingUI` | 4200 | Frontend | Angular 21 |

### Key design decisions

- **Event-driven winner declaration.** When an auction closes, the winner is declared through RabbitMQ events rather than a synchronous service-to-service call, so services stay decoupled and a downstream outage doesn't block the flow.
- **Transactional outbox pattern.** `auction` and `bid` write events to an outbox table in the same transaction as the business change; a scheduled job publishes them to RabbitMQ. No lost events, no dual-write problem.
- **Idempotent consumers and DLQ.** `bid` tracks processed event IDs and routes failures to a dead-letter queue (`bid.auction.events.dlq`).
- **Distributed-safe schedulers.** ShedLock ensures scheduled jobs run once even with multiple instances.
- **Resilience.** Retry and circuit breaker (Resilience4j) wrap the `bid → auction` Feign calls.
- **Database per service.** Separate PostgreSQL instances for `auction`, `bid` and `chat`, each with Flyway migrations.
- **Centralised auth.** Keycloak issues JWTs; every service is an OAuth2 resource server. A custom Keycloak SPI handles role assignment.

---

## 🧰 Tech Stack

**Backend:** Java 21, Spring Boot 3.5.9, Spring Cloud (Gateway, Eureka, OpenFeign), Spring Security (OAuth2 Resource Server), Spring Data JPA, Spring AMQP, Spring WebSocket, Flyway, Resilience4j, ShedLock, springdoc-openapi

**Data & messaging:** PostgreSQL 15, Redis 7, RabbitMQ 3.12

**Auth:** Keycloak 24 (realm `auctionrealm`)

**Frontend:** Angular 21, TypeScript

**DevOps / Observability:** Docker, Docker Compose, Taskfile, Prometheus, Grafana, Loki, Promtail, Tempo

---

## 📁 Project Structure

```
BiddingPlatform/
├── auction/              # Auction service
├── bid/                  # Bid service
├── realtime-service/     # Live updates over WebSocket
├── chat/                 # Seller–winner chat service
├── GatewayApplication/   # API gateway
├── EurekaServer/         # Service registry
├── biddingUI/            # Angular frontend
├── deployment/
│   └── docker-compose/   # infra.yml, apps.yml, monitoring.yml, Keycloak realm, configs
├── Taskfile.yml          # Dev shortcuts
└── pom.xml               # Parent Maven build
```

---

## 🚀 Getting Started

### Prerequisites

- JDK 21
- Docker & Docker Compose
- Node.js 20+ and npm (for the UI)
- [Task](https://taskfile.dev) (optional but recommended)

### 1. Start infrastructure

Starts PostgreSQL (×3), RabbitMQ, Keycloak (with the realm auto-imported), and Redis.

```bash
task start_infra
# or
docker compose -f deployment/docker-compose/infra.yml up -d
```

### 2. Start the services

Run each service from the repo root (in separate terminals), starting with Eureka:

```bash
./mvnw -pl EurekaServer spring-boot:run
./mvnw -pl GatewayApplication spring-boot:run
./mvnw -pl auction spring-boot:run
./mvnw -pl bid spring-boot:run
./mvnw -pl realtime-service spring-boot:run
./mvnw -pl chat spring-boot:run
```

> On Windows use `mvnw.cmd`. Flyway runs migrations automatically on startup.

Alternatively, build the images and run the app stack with Compose (`task build`, then `task start`). Update the image names in `apps.yml` first if you build your own.

### 3. Start the UI

```bash
cd biddingUI
npm install
npm start        # http://localhost:4200
```

### 4. (Optional) Monitoring

```bash
task start_monitoring
```

### Useful URLs

| What | URL |
|---|---|
| UI | http://localhost:4200 |
| API Gateway | http://localhost:8080 |
| Eureka dashboard | http://localhost:8761 |
| Keycloak admin | http://localhost:9191 |
| RabbitMQ management | http://localhost:15672 |
| Swagger UI (per service) | `http://localhost:<port>/swagger-ui.html` |

> ⚠️ The credentials in `infra.yml` are **local development defaults only**. Change them before deploying anywhere.

---

## 🔌 API Overview

All REST and WebSocket connections go through the gateway (port 8080) and need a valid Keycloak JWT.

**Auctions** `/api/auctions`
| Method | Path | Description |
|---|---|---|
| GET | `/api/auctions` | List auctions (paginated) |
| GET | `/api/auctions/search` | Search auctions |
| GET | `/api/auctions/my` | Seller's own auctions |
| GET | `/api/auctions/{uid}` | Auction details |
| POST / PUT / DELETE | `/api/auctions` | Create / update / delete (seller) |
| GET / POST / DELETE | `/api/auctions/watch` | Watchlist |
| GET / PATCH | `/api/auctions/images/...` | Signed upload params, save image URLs |

**Bids** `/api/bids`
| Method | Path | Description |
|---|---|---|
| POST | `/api/bids` | Place a bid (buyer) |
| GET | `/api/bids/auction/{auctionId}` | Bids on an auction |
| GET | `/api/bids/auction/{auctionId}/highest` | Current highest bid |
| GET | `/api/bids/user/{userId}` | A user's bids |

**Realtime** `/realtime/auctions/{auctionId}` (`/details`, `/status`, `/highest-bid`, `/winner`) and WebSocket endpoint `/ws`.

**Chat** `/api/chat/rooms`, `/api/chat/rooms/{auctionId}/messages`, WebSocket endpoint `/ws/chat` via the gateway (send to `/app/chat.send`, subscribe on `/queue`).

---

## 🔐 Roles

| Role | Can do |
|---|---|
| `ROLE_BUYER` | Browse, place bids, watchlist, chat with sellers after winning |
| `ROLE_SELLER` | Create / edit / delete own auctions, view bids on them |
| `ROLE_ADMIN` | Access any user's bid data |

---

## 🗺️ Roadmap

- Add the chat service to `apps.yml`
- Integration tests with Testcontainers
- CI pipeline (build, test, image publish)
- Payment integration for settled auctions

---

## 👤 Author

**Reddysai Jonnadula**
[GitHub](https://github.com/ReddysaiJ) · [LinkedIn](https://linkedin.com/in/reddysai-jonnadula/)