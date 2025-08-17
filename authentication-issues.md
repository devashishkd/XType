# Authentication Issues and Solutions

## Issues Identified

### 1. Missing Environment Configuration
The frontend is missing a `.env` file which should contain the API URL configuration. The `api.js` file references `import.meta.env.VITE_API_URL` but there's no `.env` file to provide this value.

### 2. Password Validation Issue
In the backend `auth.js` file, there's a bug in the registration route where it hashes the username instead of the password when password is falsy:

```javascript
// Current problematic code in backend/routes/auth.js line 14:
const hash = password ? await bcrypt.hash(password, 10) : await bcrypt.hash(username, 10);
```

### 3. No Password Validation
The registration process doesn't validate password strength or even check if a password was provided.

### 4. No Duplicate Username Check in Frontend
The frontend doesn't validate if the username field is filled before submitting.

## Solutions

### 1. Create Frontend .env File
Create a `.env` file in the frontend directory with:
```
VITE_API_URL=http://localhost:5000/api
```

### 2. Fix Password Hashing Bug
In `backend/routes/auth.js`, fix the password hashing logic:

```javascript
// Fixed code:
if (!password) return res.status(400).json({ message: "Password required" });
const hash = await bcrypt.hash(password, 10);
```

### 3. Add Password Validation
Add validation to ensure password meets minimum requirements.

### 4. Add Frontend Validation
Add validation in the frontend components to check for empty fields before submission.

## Implementation Plan

1. Create the frontend .env file
2. Fix the backend password hashing bug
3. Add proper password validation in backend
4. Add frontend validation for login/signup forms
5. Test the authentication flow