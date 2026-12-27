FROM node:22-slim

WORKDIR /usr/src/app
RUN npm install -g pnpm@10

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

EXPOSE 5000
CMD ["pnpm", "start"]
