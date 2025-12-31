# Quick Start Guide

## Prerequisites

- **Node.js 18+** (required for both backend and frontend)
- **PostgreSQL 14+**
- **npm** or **yarn**

## Setting Up Node.js Version

Make sure you're using Node.js 18+:

```bash
# Check current version
node --version

# Switch to Node.js 18 (if you have nvm)
nvm use 18

# Or set it as default
nvm alias default 18
```

## Backend Setup

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up environment:**
   ```bash
   cp .env.example .env
   # Edit .env with your database credentials
   ```

4. **Set up database:**
   ```bash
   # Create database
   createdb minierp

   # Run migrations
   psql -U postgres -d minierp -f migrations/001_create_auth_users.sql
   psql -U postgres -d minierp -f ../db.sql

   # Run seed script
   npm run seed
   ```

5. **Start backend:**
   ```bash
   npm run start:dev
   ```
   
   Backend runs on: `http://localhost:3000`

## Frontend Setup

1. **Navigate to frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up environment:**
   ```bash
   cp .env.example .env
   # .env should contain: VITE_API_URL=http://localhost:3000/api
   ```

4. **Start frontend:**
   ```bash
   npm run dev
   ```
   
   Frontend runs on: `http://localhost:5173` (or next available port)

## Access the Application

1. Open browser: `http://localhost:5173`
2. Login with:
   - **Email**: `admin@minierp.com`
   - **Password**: `password123`

## Troubleshooting

### Node.js Version Issues

If you see `SyntaxError: Unexpected token '??='`, you're using an old Node.js version:

```bash
# Check version
node --version

# Switch to Node 18 (with nvm)
nvm use 18

# Verify
node --version  # Should show v18.x.x or higher
```

### Port Already in Use

If a port is already in use:
- Backend (3000): Kill the process or change PORT in `.env`
- Frontend (5173): Vite will automatically use the next available port

### Cannot Connect to API

1. Make sure backend is running on port 3000
2. Check CORS configuration in backend
3. Verify `VITE_API_URL` in frontend `.env` matches backend URL

## Running Both Servers

You'll need two terminal windows:

**Terminal 1 - Backend:**
```bash
cd backend
npm run start:dev
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

Then open `http://localhost:5173` in your browser.

