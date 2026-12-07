# Staywise Hotel Management

A responsive hotel operations application built with React, FastAPI, SQLAlchemy, and PostgreSQL. The API also supports SQLite for quick local development and automated checks. Customer identity-document fields are stored but are deliberately excluded from customer API responses.

## Requirements

- Python 3.10+
- Node.js 18+
- Docker Desktop (optional, for PostgreSQL)

## Quick start with SQLite

The backend defaults to SQLite, so Docker and a database `.env` are not needed to try the app. In a terminal:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python create_admin.py
uvicorn app.main:app --reload
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The frontend calls `http://localhost:8000/api`; the API health check is `http://localhost:8000/api/health`, and Swagger UI is `http://localhost:8000/docs`.

## Use PostgreSQL instead

Install and start Docker Desktop, then from the project root run `docker compose up -d db`. Copy `backend\.env.example` to `backend\.env`. Its database URL is preconfigured for the included Compose database; change `JWT_SECRET` to a long random value before use.

With the backend virtual environment activated, create the initial administrator and run the API:

```powershell
cd backend
python create_admin.py
uvicorn app.main:app --reload
```

Set `TAX_RATE` as a decimal fraction (for example `0.18` for 18%) or leave it at `0.00`. Database tables and baseline roles are created at API startup.

The client uses `http://localhost:8000/api` by default. To change it, set `VITE_API_URL` in `frontend\.env` and restart Vite. CORS origins are controlled by `CORS_ORIGINS` in `backend\.env`.

## Run backend checks

```powershell
cd backend
python -m unittest discover -s tests -v
```

The workflow tests set up an isolated SQLite database and cover booking overlap prevention, checkout/invoice totals, tax, and staff data access.

## Included workflows

- JWT sign-in with admin, receptionist, and staff authorization.
- Room/category and customer management, reservation search, booking-date availability checks, and overlap rejection.
- Check-in, checkout, invoice creation, partial payments, and housekeeping task tracking.
- Staff accounts, live dashboard metrics, and date-filtered reports.
- Responsive navigation and screens sized for desktop and mobile.

Reservation writes lock the room row in PostgreSQL before checking overlapping confirmed or checked-in bookings. Production deployments should use a schema migration workflow before changing database models.
