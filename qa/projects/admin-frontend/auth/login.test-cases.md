# Authentication Test Cases (Admin Frontend)

## AUTH-001 — Login page renders
- **Type:** Manual / smoke
- **Preconditions:** Admin frontend app is running; user is logged out.
- **Steps:**
  1. Open the admin login page.
  2. Check the email field, password field, and Sign In button.
- **Expected:** Login form renders with Email, Password, and Sign In controls.

## AUTH-002 — Required field validation
- **Type:** Manual
- **Preconditions:** Login page is open.
- **Steps:**
  1. Leave Email and Password empty.
  2. Click Sign In.
- **Expected:** Validation messages show "Email is required" and "Password is required"; no login request is sent.

## AUTH-003 — Invalid email format
- **Type:** Manual
- **Preconditions:** Login page is open.
- **Steps:**
  1. Enter `admin@` in Email.
  2. Enter any password.
  3. Click Sign In.
- **Expected:** Validation message shows "Enter a valid email address".

## AUTH-004 — Invalid credentials
- **Type:** Manual / security-negative
- **Preconditions:** Login page is open; use a non-existent or wrong credential.
- **Steps:**
  1. Enter a valid email format and wrong password.
  2. Click Sign In.
- **Expected:** API error is shown (invalid email or password). User remains on login page. No auth token is stored.

## AUTH-005 — Successful login
- **Type:** Manual
- **Preconditions:** Valid test account exists.
- **Steps:**
  1. Enter valid email and password.
  2. Click Sign In.
- **Expected:** Success message appears, token/expiration are stored, user is navigated to `/` (dashboard).

## AUTH-006 — Token attached to protected requests
- **Type:** Manual / integration
- **Preconditions:** User is logged in.
- **Steps:**
  1. Open a protected page that loads user/profile data.
  2. Inspect network request headers.
- **Expected:** Request includes `Authorization: Bearer <token>`.

## AUTH-007 — Logout/session clear
- **Type:** Manual
- **Preconditions:** User is logged in.
- **Steps:**
  1. Trigger logout (or clear session action).
  2. Refresh or open a protected route.
- **Expected:** Session/token is cleared; user is returned to login/protected content is not accessible.
