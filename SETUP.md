# TalkMe Setup Guide

Complete guide to set up and deploy TalkMe.

## Prerequisites

- Node.js 20+ (Download from [nodejs.org](https://nodejs.org))
- Git
- PostgreSQL 14+ or use Docker
- Redis or use Docker
- Docker & Docker Compose (optional, for containerized deployment)

## Quick Start (5 minutes)

### 1. Install Dependencies

```bash
# Install frontend dependencies
pnpm install

# Install backend dependencies
cd backend
pnpm install
cd ..
```

### 2. Configure Environment

```bash
# Copy environment templates
cp .env.example .env
cp backend/.env.example backend/.env
```

Edit the files and set your configuration:

**`.env`** (Frontend)
```env
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_WS_URL=ws://localhost:5000
```

**`backend/.env`** (Backend)
```env
NODE_ENV=development
DATABASE_URL=postgresql://talkme:password@localhost:5432/talkme_db
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key-change-in-production
CORS_ORIGIN=http://localhost:3000
PORT=5000
```

### 3. Set Up Database

```bash
cd backend

# Run migrations
pnpm prisma migrate dev

# Optional: Seed database
pnpm prisma db seed

cd ..
```

### 4. Start Development Server

**Option A: Using Make**
```bash
make dev
```

**Option B: Manual**
```bash
# Terminal 1 - Backend
cd backend
pnpm dev

# Terminal 2 - Frontend (new terminal)
pnpm dev
```

Visit `http://localhost:3000`

## Docker Setup

### Prerequisites
- Docker Desktop (or Docker + Docker Compose)

### Quick Start

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Access services
# Frontend: http://localhost:3000
# Backend: http://localhost:5000
# PostgreSQL: localhost:5432
# Redis: localhost:6379
```

### Docker Environment Variables

Create `.env.docker`:

```env
# Node environment
NODE_ENV=production

# Database
DB_USER=talkme
DB_PASSWORD=secure_password_here
DB_NAME=talkme_db
DB_PORT=5432

# Redis
REDIS_PORT=6379

# Services
FRONTEND_PORT=3000
BACKEND_PORT=5000

# JWT
JWT_SECRET=your-super-secret-key-change-this

# CORS
CORS_ORIGIN=http://localhost:3000

# API URLs
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_WS_URL=ws://localhost:5000
```

Then start:
```bash
docker-compose --env-file .env.docker up -d
```

## Local Development Setup

### 1. PostgreSQL Setup

**On macOS (using Homebrew):**
```bash
brew install postgresql@16
brew services start postgresql@16
createuser talkme
createdb -O talkme talkme_db
```

**On Windows:**
Download from [postgresql.org](https://www.postgresql.org/download/windows/)

**On Linux:**
```bash
sudo apt-get install postgresql postgresql-contrib
sudo -u postgres createuser talkme
sudo -u postgres createdb -O talkme talkme_db
```

### 2. Redis Setup

**On macOS (using Homebrew):**
```bash
brew install redis
brew services start redis
```

**On Windows:**
Use Windows Subsystem for Linux (WSL) or Docker

**On Linux:**
```bash
sudo apt-get install redis-server
sudo service redis-server start
```

### 3. Verify Connections

```bash
# Test PostgreSQL
psql -U talkme -d talkme_db -c "SELECT 1;"

# Test Redis
redis-cli ping
# Should return: PONG
```

## Production Deployment

### 1. Environment Setup

```bash
# Create production environment files
cp .env.example .env.production
cp backend/.env.example backend/.env.production
```

Update with production values:

```env
# .env.production
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
NEXT_PUBLIC_WS_URL=wss://api.yourdomain.com

# backend/.env.production
NODE_ENV=production
DATABASE_URL=postgresql://user:strong_password@db-host:5432/talkme_db
REDIS_URL=redis://redis-host:6379
JWT_SECRET=generate_a_strong_random_secret
CORS_ORIGIN=https://yourdomain.com
```

### 2. Build Application

```bash
# Frontend
pnpm build

# Backend
cd backend
pnpm build
cd ..
```

### 3. Deploy with Docker

```bash
# Build production images
docker-compose build --no-cache

# Start services
docker-compose up -d

# Check status
docker-compose ps
```

### 4. Vercel Deployment (Frontend Only)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Set environment variables in Vercel dashboard
# - NEXT_PUBLIC_API_URL=https://api.yourdomain.com
# - NEXT_PUBLIC_WS_URL=wss://api.yourdomain.com
```

## Database Migrations

### Create New Migration

```bash
cd backend
pnpm prisma migrate dev --name migration_name
```

### Apply Migrations

```bash
cd backend
pnpm prisma migrate deploy
```

### View Database Schema

```bash
cd backend
pnpm prisma studio
```

## Troubleshooting

### Port Already in Use

```bash
# Find process on port 3000
lsof -i :3000
# Kill process
kill -9 <PID>

# Or use a different port
pnpm dev -- -p 3001
```

### Database Connection Error

```
Error: Can't reach database server at `localhost:5432`
```

**Solutions:**
1. Check PostgreSQL is running: `brew services list`
2. Verify DATABASE_URL in `backend/.env`
3. Check database user exists: `psql -l`
4. Restart PostgreSQL: `brew services restart postgresql@16`

### Redis Connection Error

```
Error: connect ECONNREFUSED 127.0.0.1:6379
```

**Solutions:**
1. Check Redis is running: `redis-cli ping`
2. Verify REDIS_URL in `backend/.env`
3. Restart Redis: `brew services restart redis`

### WebSocket Connection Failed

**Solutions:**
1. Ensure backend is running on port 5000
2. Check `NEXT_PUBLIC_WS_URL` in `.env`
3. Verify CORS settings in backend
4. Check browser console for exact error

### Prisma Client Error

```bash
cd backend
pnpm prisma generate
```

## Development Tips

### Use Environment Variables

```bash
# Load from .env files
source .env
source backend/.env

# Or use with commands
NODE_ENV=production pnpm build
```

### Database Debugging

```bash
# Connect to database
psql -U talkme -d talkme_db

# View tables
\dt

# View schema
\d table_name

# Exit
\q
```

### Logs and Debugging

```bash
# View all container logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f backend
docker-compose logs -f postgres

# Clear logs
docker-compose logs --tail=0 -f
```

### Performance Monitoring

```bash
# Check database size
cd backend && pnpm prisma db info

# Monitor Redis
redis-cli INFO stats

# System resources
docker stats
```

## Security Checklist

Before production deployment:

- [ ] Change JWT_SECRET to a strong random value
- [ ] Update database password
- [ ] Configure CORS properly (only allow your domain)
- [ ] Enable HTTPS/SSL certificates
- [ ] Set NODE_ENV=production
- [ ] Disable debug logging
- [ ] Set up database backups
- [ ] Configure firewall rules
- [ ] Set up monitoring and alerts
- [ ] Regular security updates

## Support and Resources

- **Documentation**: See README.md
- **Issues**: Check GitHub issues or create new one
- **Environment Setup**: See detailed guides in this file
- **Docker**: Docker Compose reference in docker-compose.yml

## Next Steps

1. ✅ Set up development environment
2. ✅ Configure database
3. ✅ Start application
4. 📝 Customize theme and colors
5. 🚀 Deploy to production
6. 📊 Set up monitoring
7. 🔒 Enable advanced security features

For detailed feature documentation, see the main README.md file.
