# OSS — Optimization Scheduling System (MVP scaffold)

Multi-jurusan web scheduling starter: React/Vite frontend, Express API, PostgreSQL schema and Python GA worker scaffold. It is not yet a production-ready scheduler; see limitations below.

## Run with Podman
1. Install Podman and a Compose provider (`podman compose`).
2. `cp .env.example .env`, then set strong values for `DB_PASSWORD`, `ADMIN_PASSWORD` (at least 12 characters), and `JWT_SECRET` (at least 32 random characters).
3. `podman compose up -d --build`
4. Open `http://localhost:8080`.
5. API health endpoint: `http://localhost:8080/health`.
6. Login using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`; change the bootstrap password before sharing the application.

PostgreSQL initialization scripts under `database/migrations` run automatically only when the data volume is first initialized. For schema changes use a migration tool in future iterations; do not delete production volumes to rerun init scripts.

## Included
- Relational schema for organization, academic terms, users/roles, courses, curricula, lecturers, rooms, slots, teaching assignments, schedule runs/entries, conflicts, metrics, publication and audit.
- Express API health check, list/create department, list terms, schedule entry listing, and schedule validator endpoint.
- Administrator login with JWT session (8-hour expiry) and administrator-role gate.
- Admin dashboard with create, edit, and delete actions for buildings, departments, study programs, lecturers, courses, classes, academic terms, curricula, teaching assignments, rooms, and timeslots.
- Excel import (`.xlsx` / `.xls`) for buildings, rooms, departments, programs, lecturers, courses, classes, and curricula, with templates and transactional validation.
- Scoped `PROGRAM_ADMIN` accounts that can create and manage schedules for their assigned study program; manage these accounts from **Admin Program Studi**.
- Flexible timeslot CRUD for all seven days, including slot order, start/end times, and non-teaching breaks. Schedule forms and calendar read the configured timeslots.
- **Rekap SKS Dosen** reports SKS from scheduled assignments in the selected schedule version. **Visualisasi Kelas** and **Visualisasi Ruangan** show occupied slots in a weekly grid.
- Curriculum mapping: attach courses to curricula and semester numbers; teaching assignment form supports multiple lecturers.
- Python GA scaffold using smart greedy candidate initialization, tournament selection, mutation and conflict-directed repair.

## Menambah modul
Struktur frontend dan backend serta langkah menambah halaman baru dijelaskan di [docs/MENAMBAH_MODUL.md](docs/MENAMBAH_MODUL.md). Frontend memisahkan `pages`, `components`, `config`, dan `services`; backend mengelompokkan endpoint di `routes` dan memasangnya dari `app.js`.
- Manual schedule planning: create a schedule by academic term, maintain buildings and rooms, place teaching assignments into a weekly calendar, and validate hard constraints.

## Schedule a class
1. Create an academic term, courses, classes, lecturers, and teaching assignments.
2. Open **Ruang Kuliah** and add available rooms with a building code, room code, capacity, and room type.
3. Open **Timeslot** and define the slot order and teaching hours for each day. Consecutive slots are used to represent a longer class; break slots should be marked as non-teaching.
4. Open **Jadwal Kuliah**, create a schedule, then assign each teaching assignment a room, day, start slot, and duration. A super or department admin may optionally bind the schedule to one study program.
5. Use **Validasi jadwal** to check the run. A valid result means the current validator found no hard conflicts.

The weekly calendar displays configured days and slot numbers. The Python scheduler container is still a worker scaffold; it does not generate schedules automatically.

## Important limitations before pilot/production
- `PROGRAM_ADMIN` and `PROGRAM_HEAD` tokens are refreshed against current account roles and study-program scopes for every API request. Account creation/deactivation for `PROGRAM_ADMIN` is available to super/department admins. Password change/reset, CSRF hardening, rate limiting, and production security review are not implemented. Do not expose this app publicly yet.
- API schedule validator is an initial implementation and still needs integration tests, transactional save, and validation of fixed/locked entries. Slot availability now comes from the configured `time_slots` table.
- The Python worker is a scaffold and does not yet claim queued runs or persist results. The standalone GA is a prototype, not the complete SI-VDM-GA + ILS method from the source paper.
- The current GA prototype covers core clashes, capacity, room type and slot overflow only; implement lecturer/class unavailability, building mobility, locks, soft constraints, robust ILS, and production-scale performance evaluation before use.
- The nginx reverse proxy configuration is a reference; wire it into the frontend image and ensure API proxy routing is correct for the chosen deployment.
- Add tests, secure secrets, HTTPS, backups/restore drills, audit coverage and approval workflow before production.

## Paper-derived target algorithm
The supplied paper describes 324 teaching assignments, 68 lecturers, 43 classes, 81 courses, and 35 rooms in its evaluated dataset. It describes nine hard constraints (HC1–HC9), 100% greedy smart initialization, tournament selection (k=3), mutation rate 0.05, population 80, elitism 10, stagnation threshold 50 generations, VDM + repair, and ILS/steepest descent with restart. Those values are reference parameters, not a performance guarantee for other departments or semesters.

## Admin login and existing database

On a fresh database, the API creates the initial administrator from `ADMIN_EMAIL` and `ADMIN_PASSWORD` only if that email does not already exist. The password is hashed with bcrypt. Migrations run automatically only when PostgreSQL initializes a new volume. For an existing volume, apply any pending migration files in numeric order from the project directory; for the latest update, run `podman compose exec -T db psql -U oss_app -d oss < database/migrations/003_program_scopes_timeslots_buildings.sql`. Then rebuild the API and frontend with `podman compose up -d --build`.

On API startup, the configured bootstrap administrator is now also granted `SUPER_ADMIN` when that user already exists without a role. Log in with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` values in `.env`.

Excel templates use the exact column names displayed in the Import Excel module. Program imports require an existing `department_code`; class/curriculum imports require an existing `program_code`. Building imports use `code` and `name`. A failed row cancels the full import transaction.

Room imports use `building_code`, `building_name`, `code`, `capacity`, and optional `room_type` (`THEORY`, `LAB`, or `COMBINED`). Each row creates or updates its building and room atomically. SKS recap uses `required_sks` from the teaching assignment when filled; otherwise it uses theory SKS plus practical SKS from the course. In team teaching, the full assignment SKS is counted for every linked lecturer because no lecturer-share field is defined yet.
