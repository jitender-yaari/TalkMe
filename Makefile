.PHONY: help install dev build start stop clean logs test lint format

help:
	@echo "TalkMe - Stranger Chat Application"
	@echo "Available commands:"
	@echo "  make install       - Install all dependencies"
	@echo "  make dev          - Start development environment"
	@echo "  make build        - Build for production"
	@echo "  make start        - Start production environment"
	@echo "  make stop         - Stop containers"
	@echo "  make clean        - Clean up containers and volumes"
	@echo "  make logs         - View container logs"
	@echo "  make test         - Run tests"
	@echo "  make lint         - Run linters"
	@echo "  make format       - Format code"
	@echo "  make db-migrate   - Run database migrations"
	@echo "  make db-seed      - Seed database"

install:
	pnpm install
	cd backend && pnpm install

dev:
	docker-compose up -d
	pnpm dev

build:
	docker-compose build
	pnpm build
	cd backend && pnpm build

start:
	docker-compose up -d
	docker-compose logs -f

stop:
	docker-compose stop

clean:
	docker-compose down -v
	rm -rf .next dist backend/dist

logs:
	docker-compose logs -f

test:
	pnpm test
	cd backend && pnpm test

lint:
	pnpm lint
	cd backend && pnpm lint

format:
	pnpm format
	cd backend && pnpm format

db-migrate:
	cd backend && pnpm prisma migrate dev

db-seed:
	cd backend && pnpm prisma db seed

ps:
	docker-compose ps

shell-backend:
	docker-compose exec backend sh

shell-db:
	docker-compose exec postgres psql -U talkme -d talkme_db

shell-redis:
	docker-compose exec redis redis-cli
