# Frontend Setup & Running Instructions

## Prerequisites

- Node.js 18+ installed
- npm or yarn package manager

## Setup Steps

### 1. Install Dependencies

```bash
cd frontend
npm install
```

### 2. Configure Environment Variables

Create a `.env` file from the example:

```bash
cp .env.example .env
```

The `.env` file should contain:

```env
VITE_API_URL=http://localhost:3000/api
VITE_APP_ENV=development
```

**Note**: Make sure your backend is running on `http://localhost:3000` or update the `VITE_API_URL` accordingly.

### 3. Run Development Server

```bash
npm run dev
```

The frontend will start on `http://localhost:5173` by default (configured in `vite.config.js`).

## Available Scripts

- `npm run dev` - Start development server with hot-reload
- `npm run build` - Build for production
- `npm run preview` - Preview production build locally

## Access the Application

Once the server is running, open your browser and navigate to:

```
http://localhost:5173
```

## Default Login Credentials

After running the seed script on the backend:

- **Email**: `admin@minierp.com`
- **Password**: `password123`

## Troubleshooting

### Port Already in Use

If port 5173 is already in use, Vite will automatically try the next available port (5174, 5175, etc.). Check the terminal output for the actual port.

### Cannot Connect to API

1. Make sure the backend is running on `http://localhost:3000`
2. Check that `VITE_API_URL` in `.env` matches your backend URL
3. Verify CORS is configured correctly in the backend (should allow `http://localhost:5173`)

### Module Not Found Errors

If you see module not found errors, try:

```bash
rm -rf node_modules package-lock.json
npm install
```

