# Student App (React Native / Expo)

Mobile app for students. Reuses the existing **fee-backend** (and admin-backend)
APIs. v1 = **login** with School Code + Username + Password (the portal credentials
generated from a student's profile in the Fee Panel → Student Profile → "Generate
Username/Password"). The app is scoped to the school's **currently active academic
session**.

## Run

```bash
cd services/student-app
npm install
npx expo start
```

Then press **a** (Android emulator), **i** (iOS simulator), or scan the QR with **Expo Go**.
If teacher-app is also running, Expo will pick a different port automatically (or pass
`--port 8082` explicitly) — Metro's default 8081 will already be taken.

## Backend URL

Set in `app.json` → `expo.extra.apiBaseUrl`:
- **Android emulator:** `http://10.0.2.2:8001/api` (default — `10.0.2.2` = host machine)
- **iOS simulator:** `http://localhost:8001/api`
- **Real device (Expo Go):** `http://<your-PC-LAN-IP>:8001/api` (same Wi-Fi; run the
  fee-backend with `python manage.py runserver 0.0.0.0:8001`)

The **fee-backend** (not admin-backend) must be running on port 8001 — that's where the
`Student` model and portal credentials live.

## Login

1. **School Code** — the school's code (e.g. `232323`).
2. **Username / Password** — the student's portal credentials. A student has none until
   staff click "Generate Username/Password" on their profile in the Fee Panel (or it's
   auto-generated the first time a fee payment is recorded for them).

On success the app stores the token (AsyncStorage) and shows the Home screen with the
student's name, school, class/section, and the active session. Logout clears the stored
session.

## How auth works

`POST /api/auth/student-login/` (fee-backend) validates the school code + student
username/password against the tenant `students` table and returns a **student JWT**
(carries `school_id` + active `session_id`/`current_session`). `StudentJWTAuthentication`
(chained onto `TeacherJWTAuthentication`, so one authenticator resolves student, teacher,
and normal central-`User` tokens in that order — see `utils/student_auth.py`) resolves it
to a synthetic student principal, so the same token works on tenant-scoped APIs on both
fee-backend and admin-backend (no central `User` needed). `GET /api/auth/student/me/`
returns the profile + active session for refresh.

## What's next

Only login + a read-only Home screen exist so far — no feature screens yet (homework,
marks/report card, notices, timetable...). `MainScreen.js` currently renders `HomeScreen`
directly; once real features are requested, switch it to the same hand-rolled bottom-tab
shell teacher-app's `MainScreen.js` uses (Home / Tools grid / Profile).
