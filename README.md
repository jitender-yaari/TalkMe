# TalkMe - Stranger Chat Application

A modern, real-time chat application that connects strangers anonymously. Built with Next.js, Fastify, Socket.IO, and PostgreSQL.

## Features

- **Anonymous Chat**: Connect with random strangers securely
- **Real-time Messaging**: Instant message delivery with Socket.IO
- **Modern UI**: Glassmorphism design with smooth animations
- **Theme Support**: Light and dark mode
- **User Profiles**: Customize your profile while maintaining anonymity
- **Admin Dashboard**: Moderation and analytics tools
- **Responsive Design**: Works seamlessly on mobile and desktop
- **Production-Ready**: Docker support, optimized performance

## Tech Stack

### Frontend
- **Next.js 15** - React framework with App Router
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Framer Motion** - Animations
- **Zustand** - State management
- **Socket.IO Client** - Real-time communication

### Backend
- **Fastify** - High-performance web framework
- **Socket.IO** - WebSocket library
- **PostgreSQL** - Database
- **Prisma** - ORM
- **Redis** - Caching and sessions
- **JWT** - Authentication

## Getting Started

### Prerequisites
- Node.js 20+
- pnpm (recommended) or npm/yarn
- Docker and Docker Compose (optional)

### Installation

1. **Clone and install dependencies:**
```bash
pnpm install
cd backend && pnpm install && cd ..
```

2. **Set up environment variables:**
```bash
cp .env.example .env
cp backend/.env.example backend/.env
```

3. **Configure your database:**
Edit `.env` and `backend/.env` with your database credentials.

4. **Run database migrations:**
```bash
cd backend
pnpm prisma migrate dev
cd ..
```

### Development

**Using Make (recommended):**
```bash
make dev
```

**Manual startup:**
```bash
# Terminal 1 - Backend
cd backend
pnpm dev

# Terminal 2 - Frontend
pnpm dev
```

Visit `http://localhost:3000` to access the application.

### Building for Production

```bash
pnpm build
cd backend && pnpm build
```

## Docker Deployment

### Using Docker Compose

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose stop

# Clean up
docker-compose down -v
```

### Environment Configuration

Create a `.env.docker` file with production settings:

```env
NODE_ENV=production
DATABASE_URL=postgresql://user:password@postgres:5432/talkme_db
REDIS_URL=redis://redis:6379
JWT_SECRET=your-secret-key-change-in-production
CORS_ORIGIN=https://yourdomain.com
```

## Project Structure

```
talkme/
├── app/                          # Next.js app
│   ├── (auth)/                  # Auth pages
│   ├── chat/                    # Chat interface
│   ├── dashboard/               # User dashboard
│   ├── admin/                   # Admin panel
│   └── settings/                # User settings
├── components/                  # React components
│   ├── chat/                    # Chat components
│   ├── landing/                 # Landing page sections
│   └── layout/                  # Layout components
├── store/                       # Zustand stores
├── lib/                         # Utilities
├── hooks/                       # Custom React hooks
├── backend/                     # Fastify server
│   ├── src/
│   │   ├── modules/            # Feature modules
│   │   ├── services/           # Business logic
│   │   ├── sockets/            # Socket.IO handlers
│   │   └── server.ts           # Main server file
│   └── prisma/                 # Database schema
├── docker-compose.yml          # Docker Compose config
└── Dockerfile                  # Frontend Docker image
```

## API Routes

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user
- `POST /api/auth/refresh` - Refresh token

### Chat
- Socket events: `join`, `message`, `typing`, `disconnect`
- `GET /api/chat/history/:chatId` - Get chat history

### User
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update profile
- `GET /api/users/:userId` - Get user info

### Admin
- `GET /api/admin/stats` - System statistics
- `GET /api/admin/users` - List users
- `POST /api/admin/moderation` - Moderate content

## WebSocket Events

### Client → Server
- `join` - Join chat queue
- `leave` - Leave chat
- `message` - Send message
- `typing` - Notify typing
- `stop-typing` - Stop typing notification

### Server → Client
- `matched` - Matched with user
- `message` - Receive message
- `user-typing` - User typing
- `user-stopped-typing` - User stopped typing
- `user-left` - User left chat
- `error` - Error occurred

## Development Commands

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Build for production
pnpm build

# Run linter
pnpm lint

# Format code
pnpm format

# Run tests
pnpm test

# Database commands
cd backend
pnpm prisma migrate dev      # Run migrations
pnpm prisma db seed          # Seed database
pnpm prisma studio           # Open Prisma Studio
```

## Environment Variables

### Frontend (.env)
```env
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_WS_URL=ws://localhost:5000
```

### Backend (backend/.env)
```env
NODE_ENV=development
DATABASE_URL=postgresql://user:password@localhost:5432/talkme_db
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key-here
CORS_ORIGIN=http://localhost:3000
PORT=5000
```

## Performance Optimization

- Next.js Image Optimization enabled
- Socket.IO with Redis adapter for horizontal scaling
- Database query optimization with Prisma
- Redis caching for frequently accessed data
- Gzip compression via Nginx
- CDN-ready static assets

## Security Features

- JWT authentication with refresh tokens
- CORS configuration
- Rate limiting on API endpoints
- Input validation and sanitization
- SQL injection prevention (Prisma)
- XSS protection
- CSRF tokens for state-changing operations
- Secure WebSocket connections

## Deployment

### Vercel (Frontend)
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel
```

### Docker
```bash
# Build images
docker-compose build

# Start services
docker-compose up -d

# Check status
docker-compose ps
```

### Production Checklist
- [ ] Set `NODE_ENV=production`
- [ ] Generate strong JWT_SECRET
- [ ] Configure database backups
- [ ] Set up monitoring and logging
- [ ] Configure CORS properly
- [ ] Use environment-specific .env files
- [ ] Set up SSL/TLS certificates
- [ ] Configure rate limiting
- [ ] Set up CI/CD pipeline
- [ ] Monitor error logs

## Troubleshooting

### Port Already in Use
```bash
# Kill process on port
lsof -ti:3000 | xargs kill -9  # Frontend
lsof -ti:5000 | xargs kill -9  # Backend
```

### Database Connection Issues
```bash
# Check database URL format
# postgresql://username:password@host:port/database

# Test connection
psql $DATABASE_URL
```

### WebSocket Connection Failed
- Ensure backend is running
- Check CORS settings
- Verify WebSocket URL in frontend env vars
- Check firewall/proxy settings

## Contributing

1. Create a feature branch: `git checkout -b feature/amazing-feature`
2. Commit changes: `git commit -m 'Add amazing feature'`
3. Push to branch: `git push origin feature/amazing-feature`
4. Open a Pull Request

## License

MIT License - feel free to use this project for any purpose.

## Support

For issues, questions, or suggestions, please open an issue on GitHub or contact the maintainers.

---

Made with ❤️ by the TalkMe team
