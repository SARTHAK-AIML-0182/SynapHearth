FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./
COPY packages/types/package.json packages/types/
COPY packages/validation/package.json packages/validation/
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
RUN npm install
COPY . .
RUN npm run build --workspace=@platform/types && \
    npm run build --workspace=@platform/validation && \
    npm run build --workspace=@platform/shared && \
    npm run build --workspace=@platform/web

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=base /app ./
EXPOSE 3000
CMD ["npm", "run", "start", "--workspace=@platform/web"]
