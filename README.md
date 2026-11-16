# Mini Blinkit Inventory API

A full-stack inventory management application inspired by quick-commerce
platforms. Users can add products, view available stock, restock
products, reserve items, confirm or release reservations, and view
persistent reservation history.

Reservations expire automatically after **10 minutes by default**. The
project demonstrates Docker, GitHub collaboration, CI/CD, and deployment
while keeping the application itself intentionally simple.

## Live deployment

  ---------------------------------------------------------------------------------------------------
  Component                           URL
  ----------------------------------- ---------------------------------------------------------------
  Frontend                            https://mini-blinkit-inventory-api.vercel.app/

  Backend API                         https://mini-blinkit-inventory-api-wpcy.vercel.app

  Backend health check                https://mini-blinkit-inventory-api-wpcy.vercel.app/api/health

  GitHub repository                   https://github.com/gursneh-28/Mini-Blinkit-inventory-API
  ---------------------------------------------------------------------------------------------------

Use `/api/health` to check the backend. The backend root path `/` is not
an API endpoint.

## Features

-   Add products with a name, category, price, and initial stock.
-   View products, total stock, reserved stock, and available stock.
-   Filter products by category.
-   Restock an existing product without changing its current
    reservations.
-   Reserve stock only when enough unreserved stock is available.
-   Confirm a reservation to complete the stock deduction.
-   Release a reservation to make reserved stock available again.
-   Buy Now, which creates and immediately confirms a reservation.
-   View persistent reservation history, including status and
    timestamps.
-   Automatically expire held reservations after the configured time.
-   Prevent overselling through atomic database updates and
    transactions.
-   Display stock status in the frontend: Out of Stock, Low Stock, or In
    Stock.

**Buy Now note:** Buy Now is an application workflow that reserves and
confirms stock. It does not process a real payment or connect to a
payment gateway.

## Tech stack

  Area               Technology
  ------------------ -------------------------------------------------------
  Frontend           React 18, Vite 6
  Backend            Node.js 22, Express 5
  Database           PostgreSQL (Neon)
  Database driver    `pg`
  Testing            Node.js built-in test runner (`node:test`), Supertest
  Containerization   Docker
  CI                 GitHub Actions
  Deployment         Vercel (separate frontend and backend projects)
  Version control    Git and GitHub

## Architecture

The React frontend sends HTTP requests to the Express REST API. The
backend validates requests and applies product and reservation rules.
PostgreSQL is the persistent source of truth for inventory and
reservation history.

``` text
User
 |
 v
React + Vite frontend (Vercel)
 |
 | HTTPS requests
 v
Node.js + Express API (Vercel)
 |
 | SQL queries and transactions
 v
PostgreSQL database (Neon)

GitHub push / pull request
 |
 v
GitHub Actions
 |-- Backend tests (PostgreSQL service)
 |-- Docker image build
 `-- Frontend production build
```

## Quick start

### Prerequisites

-   [Node.js](https://nodejs.org/) 22 or newer
-   npm
-   [Git](https://git-scm.com/)
-   [Docker Desktop](https://www.docker.com/products/docker-desktop/)
    (for the Docker steps)

### 1. Clone the repository

``` bash
git clone https://github.com/gursneh-28/Mini-Blinkit-inventory-API.git
cd Mini-Blinkit-inventory-API
```

### 2. Configure the backend

``` bash
cd server
npm ci
```

Create the environment file:

``` powershell
# Windows PowerShell
Copy-Item .env.example .env
```

On macOS, Linux, or Git Bash:

``` bash
cp .env.example .env
```

Open `server/.env` and configure the database connection:

``` env
DATABASE_URL=DIRECT_POSTGRES_CONNECTION_STRING
DATABASE_URL_POOLED=POOLED_POSTGRES_CONNECTION_STRING
PORT=3000
RESERVATION_TTL_MINUTES=10
```

The application prefers `DATABASE_URL_POOLED` when it is set and falls
back to `DATABASE_URL`. Use the connection strings provided by the team.
Keep credentials private and never commit `.env` files.

### 3. Initialize the database

From the `server/` directory:

``` bash
npm run db:init
```

This runs the initialization script and creates the `products` and
`reservations` tables if they do not already exist.

### 4. Start the backend

Still in `server/`:

``` bash
npm run dev
```

The API runs at `http://localhost:3000`.

Check the health endpoint:

``` text
http://localhost:3000/api/health
```

Expected response:

``` json
{
  "status": "OK",
  "message": "Mini Blinkit API is running"
}
```

### 5. Start the frontend

Open a **second terminal** at the repository root:

``` bash
cd client
npm ci
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

During local development, `client/vite.config.js` proxies `/api`
requests to `http://localhost:3000`. The frontend's `VITE_API_BASE_URL`
can be left empty to use this proxy, or set to `http://localhost:3000`
in `client/.env.local`.

## Environment variables

### Backend: `server/.env`

  ---------------------------------------------------------------------------
  Variable                    Description             Default
  --------------------------- ----------------------- -----------------------
  `DATABASE_URL`              Direct PostgreSQL       None
                              connection string       

  `DATABASE_URL_POOLED`       Pooled PostgreSQL       Empty
                              connection string;      
                              preferred when set      

  `PORT`                      Local API port          `3000`

  `RESERVATION_TTL_MINUTES`   Reservation lifetime in `10`
                              minutes                 
  ---------------------------------------------------------------------------

### Frontend: `client/.env.local`

  -------------------------------------------------------------------------
  Variable                Description             Local value
  ----------------------- ----------------------- -------------------------
  `VITE_API_BASE_URL`     Backend base URL; do    Empty (uses Vite proxy),
                          not append `/api`       or
                                                  `http://localhost:3000`

  -------------------------------------------------------------------------

For the deployed frontend, set `VITE_API_BASE_URL` in the Vercel
frontend project's Production environment to the backend base URL shown
in the Live deployment section. Do not include a trailing `/api`.

### Test database: `server/.env.test`

Automated tests must use a separate test database, never the shared
production database. Create `server/.env.test` with the connection
string for an isolated test database:

``` env
DATABASE_URL_POOLED=TEST_DATABASE_CONNECTION_STRING
RESERVATION_TTL_MINUTES=10
```

The test script loads this file automatically. Keep `.env.test` private
and out of version control.

## API overview

Base URL for local development: `http://localhost:3000`

  ---------------------------------------------------------------------------------
  Method                  Endpoint                          Purpose
  ----------------------- --------------------------------- -----------------------
  `GET`                   `/api/health`                     Check API health

  `GET`                   `/api/products`                   List products and stock
                                                            details

  `GET`                   `/api/products?category=Dairy`    Filter products by
                                                            category

  `POST`                  `/api/products`                   Add a product

  `PATCH`                 `/api/products/:id/stock`         Add stock to an
                                                            existing product

  `GET`                   `/api/reservations`               Retrieve persistent
                                                            reservation history

  `POST`                  `/api/reservations`               Reserve product stock

  `POST`                  `/api/reservations/:id/confirm`   Confirm a held
                                                            reservation

  `POST`                  `/api/reservations/:id/release`   Release a held
                                                            reservation
  ---------------------------------------------------------------------------------

### Add a product

`POST /api/products`

Request body:

``` json
{
  "name": "Amul Milk 500ml",
  "category": "Dairy",
  "price": 29,
  "stock_qty": 100
}
```

The API returns `201 Created` with the product details, including
`reserved_qty` and `available_qty`.

### Restock a product

`PATCH /api/products/:id/stock`

Request body:

``` json
{
  "quantity": 20
}
```

The quantity must be a positive whole number. Restocking increases
`stock_qty` and `available_qty` without changing `reserved_qty`.

### Create a reservation

`POST /api/reservations`

Request body:

``` json
{
  "product_id": 1,
  "quantity": 5
}
```

A successful request returns `201 Created` and a reservation with status
`HELD`, along with its expiry timestamp.

### Reservation history

`GET /api/reservations`

Returns reservation records stored in PostgreSQL, newest first. Each
record includes the reservation ID, product ID and name, category,
quantity, status, creation time, and expiry time. Expired held
reservations are updated before the history is returned.

### Confirm or release a reservation

``` text
POST /api/reservations/:id/confirm
POST /api/reservations/:id/release
```

Both actions operate on a reservation with status `HELD`. Confirmation
deducts the quantity from both total stock and reserved stock. Release
decreases reserved stock only.

### Common error responses

  ------------------------------------------------------------------------------
  HTTP status             Error code                     Meaning
  ----------------------- ------------------------------ -----------------------
  `400`                   `VALIDATION_ERROR`             Missing or invalid
                                                         input

  `404`                   `PRODUCT_NOT_FOUND`            Product does not exist

  `404`                   `RESERVATION_NOT_FOUND`        Reservation does not
                                                         exist

  `404`                   `NOT_FOUND`                    Unknown route or
                                                         restock target

  `409`                   `INSUFFICIENT_STOCK`           Not enough available
                                                         stock to reserve

  `409`                   `INVALID_RESERVATION_STATUS`   Reservation is no
                                                         longer `HELD`

  `409`                   `STOCK_LIMIT_EXCEEDED`         Restock would exceed
                                                         the database integer
                                                         limit

  `500`                   `INTERNAL_ERROR`               Unexpected server error
  ------------------------------------------------------------------------------

Errors use a consistent JSON structure:

``` json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Not enough available stock"
  }
}
```

## Inventory and reservation logic

Available stock is calculated as:

``` text
available_qty = stock_qty - reserved_qty
```

  -----------------------------------------------------------------------
  Operation                           Effect
  ----------------------------------- -----------------------------------
  Add product                         Creates a product with
                                      `reserved_qty = 0`.

  Restock                             Increases `stock_qty`; existing
                                      reservations remain unchanged.

  Reserve                             Increases `reserved_qty` only when
                                      enough available stock exists.

  Confirm                             Decreases both `stock_qty` and
                                      `reserved_qty`.

  Release                             Decreases `reserved_qty`; total
                                      stock is unchanged.

  Expire                              Changes an overdue `HELD`
                                      reservation to `EXPIRED` and
                                      releases its reserved quantity.
  -----------------------------------------------------------------------

### Preventing overselling

The reservation route checks and updates available stock atomically in
PostgreSQL. The stock update and reservation insertion occur within the
same database transaction. This prevents concurrent requests from
reserving more stock than is available.

### Reservation expiry

The expiry duration is controlled by `RESERVATION_TTL_MINUTES` and
defaults to 10 minutes.

The application does not depend on a continuously running background
timer. Instead, `expireReservations()` is called during relevant API
operations, including product reads and reservation create, history,
confirm, and release requests. It marks overdue `HELD` reservations as
`EXPIRED` and restores their reserved quantities inside a database
transaction.

Only reservations that are still `HELD` can expire. Confirmed and
released reservations are not changed by the expiry process.

## Database schema

The schema is maintained in `server/db/schema.sql`. It defines:

-   `products`: product name, category, price, total stock, reserved
    stock, and timestamps.
-   `reservations`: product reference, quantity, status, creation time,
    and expiry time.

Database constraints prevent negative prices, negative stock, invalid
reserved quantities, non-positive reservation quantities, and
unsupported reservation statuses. Indexes support product category/name
lookups and expiry processing.

Initialize the schema with `npm run db:init` from `server/`. The script
uses `CREATE TABLE IF NOT EXISTS`; it does not automatically migrate
existing tables when the schema changes.

## Running automated tests

The backend uses Node.js's built-in test runner and Supertest.

1.  Configure `server/.env.test` with a separate test database
    connection.
2.  Ensure that database has the schema from `server/db/schema.sql`.
3.  Run the tests from `server/`:

``` bash
npm ci
npm test
```

The test script is:

``` json
"test": "node --env-file=.env.test --test"
```

### Test coverage

The current suite contains **20 tests**:

**Products API: 10 tests** - Product creation and returned stock
details. - Invalid product data. - Product name and category length
validation. - Product listing and available stock. - Category
filtering. - Successful restocking. - Restocking while preserving
existing reservations. - Invalid restock quantities. - Restocking a
non-existent product. - Preventing stock integer overflow.

**Reservations API: 10 tests** - Invalid reservation quantity. -
Non-existent product. - Insufficient stock. - Successful reservation and
stock update. - Reservation confirmation and duplicate confirmation. -
Reservation release and duplicate release. - Invalid reservation ID. -
Non-existent reservation. - Expiry and stock restoration. - Concurrent
reservation protection.

The latest recorded local result is **20 passed, 0 failed**. Always run
the tests against an isolated test database.

## Docker

The root `Dockerfile` packages the Express backend using Node.js 22
Alpine. It installs production dependencies, runs as a non-root user,
exposes port `3000`, and includes a health check for `/api/health`.

Build the image from the repository root:

``` bash
docker build -t blinkit-inventory-api .
```

Run the container:

``` bash
docker run --name blinkit-api --env-file server/.env -p 3000:3000 blinkit-inventory-api
```

Verify the API:

``` text
http://localhost:3000/api/health
http://localhost:3000/api/products
```

Stop and remove the container:

``` bash
docker rm -f blinkit-api
```

**Docker environment-file note:** Docker's `--env-file` does not parse
values exactly like Node.js dotenv. Remove surrounding quotation marks
from connection-string values in the env file used by Docker.

## CI/CD

The GitHub Actions workflow is located at `.github/workflows/ci.yml`. It
runs automatically on every push and pull request.

The workflow:

1.  Checks out the repository and sets up Node.js 22.
2.  Starts a temporary PostgreSQL 16 service.
3.  Installs backend dependencies with `npm ci`.
4.  Creates the test schema and test environment.
5.  Runs the backend tests.
6.  Builds the Docker image.
7.  Installs frontend dependencies with `npm ci`.
8.  Builds the React frontend with `npm run build`.

CI uses its own temporary PostgreSQL service. It does not require the
production Neon database credentials.

## Vercel deployment

The frontend and backend are deployed as **two separate Vercel
projects** connected to this GitHub repository.

  Project    Vercel Root Directory   Build
  ---------- ----------------------- --------------------------------
  Frontend   `client`                `npm run build`, output `dist`
  Backend    `server`                Express application

The frontend project uses the `VITE_API_BASE_URL` Production environment
variable, set to the backend base URL. The backend project uses
`DATABASE_URL` and/or `DATABASE_URL_POOLED`, plus
`RESERVATION_TTL_MINUTES`. Database credentials must remain in the
backend project and must never be added to the frontend.

Both projects use `main` as the production branch. Pushes to `main`
trigger the configured Vercel deployments.

The Vercel projects use their configured root directories. This
repository does not require a root-level `vercel.json` or `api/index.js`
for this separate-project setup.

## Project structure

``` text
Mini-Blinkit-inventory-API/
├── .github/
│   └── workflows/
│       └── ci.yml
├── client/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── server/
│   ├── db/
│   │   └── schema.sql
│   ├── routes/
│   │   ├── products.js
│   │   └── reservations.js
│   ├── scripts/
│   │   └── init-db.js
│   ├── tests/
│   │   ├── products.test.js
│   │   └── reservations.test.js
│   ├── utils/
│   │   └── expireReservations.js
│   ├── .env.example
│   ├── app.js
│   ├── db.js
│   ├── index.js
│   ├── test_db.js
│   ├── package.json
│   └── package-lock.json
├── .dockerignore
├── .gitignore
├── Dockerfile
└── README.md
```

Actual `.env`, `.env.local`, and `.env.test` files and `node_modules`
directories are local-only and must not be committed.

## Team

  Member         Responsibility
  -------------- ---------------------------------------------
  Gursneh Kaur   Application and backend
  Pakhi Sharma   Docker, CI/CD, and frontend
  Kanishk Jain   Deployment, documentation, and final checks

The team used GitHub commits and pull requests to collaborate and
integrated completed work into `main`.

## Security and limitations

-   Never commit `.env`, `.env.local`, `.env.test`, database
    credentials, or deployment tokens.
-   Automated tests must use a separate test database.
-   Authentication and user-specific authorization are not implemented.
    Reservation history is persistent and shared by the application, not
    scoped to individual signed-in users.
-   Reservation expiry is processed during relevant API requests rather
    than by a continuously running background scheduler.
-   Buy Now confirms inventory reservation but does not process payment.
