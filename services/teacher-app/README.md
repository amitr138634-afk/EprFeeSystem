# Teacher App (React Native / Expo)

Mobile app for school staff/teachers. Reuses the existing **admin-backend** (and
fee-backend) APIs. v1 = **login** with School Code + Username + Password (the
username/password set on a staff record in Admin Panel → Staff → Employment → Teacher App
Login). The app is scoped to the school's **currently active academic session**.

## Run

```bash
cd services/teacher-app
npm install
npx expo start
```

Then press **a** (Android emulator), **i** (iOS simulator), or scan the QR with **Expo Go**.

## Backend URL

Set in `app.json` → `expo.extra.apiBaseUrl`:
- **Android emulator:** `http://10.0.2.2:8000/api` (default — `10.0.2.2` = host machine)
- **iOS simulator:** `http://localhost:8000/api`
- **Real device (Expo Go):** `http://<your-PC-LAN-IP>:8000/api` (same Wi-Fi; run the
  admin-backend with `python manage.py runserver 0.0.0.0:8000`)

The admin-backend must be running on port 8000.

## Login

1. **School Code** — the school's code (e.g. `232323`).
2. **Username / Password** — the teacher's credentials from the Staff record.

On success the app stores the token (AsyncStorage) and shows the Home screen with the
teacher's name, school, and the active session. Logout clears the stored session.

## How auth works

`POST /api/auth/teacher-login/` validates the school code + staff username/password against
the tenant `staff` table and returns a **teacher JWT** (carries `school_id` + active
`session_id`/`current_session`). The backend's `TeacherJWTAuthentication` resolves that
token to a synthetic teacher principal, so the same token works on the existing
tenant-scoped APIs (no central `User` needed). `GET /api/auth/teacher/me/` returns the
profile + active session for refresh.
