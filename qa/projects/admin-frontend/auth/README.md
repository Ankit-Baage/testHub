# Auth Module

Covers authentication for the admin-frontend project.

## Scope
- Login form validation (email/password required, email format)
- Successful sign-in stores token/expiry and navigates to dashboard
- Invalid credentials show an error message
- Protected routes require a valid session/token
- Logout clears session and returns to login

## Local source references
- `src/pages/auth/LogInPage.js`
- `src/component/logInForm/LogInForm.js`
- `src/services/authApiSlice.js`
- `src/store/authSlice.js`
- `src/axios/axiosTokenMiddleware.js`

## Test data
Use a dedicated test account in the target environment. Do not store real credentials in this repo.
