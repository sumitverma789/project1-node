# Basic CRUD App

A simple Node.js Express app for managing users with the following operations:

- Create user
- Read all users
- Read user by ID
- Update user by ID
- Delete user by ID

This project includes:

- Backend: `server.js` using Express
- Frontend: `client/` using React and Vite

## Backend Setup

1. Install backend dependencies:

```bash
cd "d:\basic crud app"
npm install
```

2. Run the backend:

```bash
npm start
```

The backend listens on `http://localhost:3000`.

## Frontend Setup

1. Install frontend dependencies:

```bash
cd client
npm install
```

2. Run the React frontend:

```bash
npm run dev
```

3. Open the local Vite URL shown in the terminal.

## API Endpoints

- `POST /users` - create a user
- `GET /users` - list all users
- `GET /users/:id` - get a user by ID
- `PUT /users/:id` - update a user by ID
- `DELETE /users/:id` - delete a user by ID

## Example request body for `POST /users`

```json
{
  "name": "Alice",
  "email": "alice@example.com",
  "age": 30
}
```
