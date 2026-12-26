# Admin Frontend — QA Project Structure

This folder is the reusable QA/testing structure for the local **admin-frontend** project (`E:\office__project\admin-frontend`).

## Project source
- Type: Local folder
- Path: `E:\office__project\admin-frontend`
- App type: React (CRA) admin panel

## Modules (small units of the project)
- `auth/` — login, session/token handling, logout, protected routes
- `dashboard/` — dashboard/home summary and navigation
- `spare-parts/` — spare parts/inventory/master flows

Add a new folder per module when the project grows. Keep test cases and notes close to the module they verify.

## How to use
1. Create/select the **Admin Frontend** project in Test Hub.
2. Add modules matching the folder names above.
3. Add test cases per module (manual or automated definition).
4. Run a local as-is test from the project page; Test Hub stores steps, logs, and report files under `data/reports/runs/<id>/`.
