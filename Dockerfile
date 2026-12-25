FROM node:22-alpine AS base
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages ./packages
COPY database ./database
COPY server ./server
COPY apps/web ./apps/web

RUN npm install --no-audit --no-fund
RUN npm --workspace=@nexus/web run build

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["npm", "--workspace=@nexus/web", "run", "start"]
