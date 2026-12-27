# CodeBridge

A community site where developers create a profile, share posts and find people working on similar things.

**Live:** [codebridge.sabari.dev](https://codebridge.sabari.dev)

![A developer profile](docs/profile.png)

## What it does

- **Profiles:** skills, bio, experience, education and links, plus the latest GitHub repos for a username.
- **Posts:** write posts, like them and comment on them. Only the author can delete a post or comment.
- **Accounts:** sign up and log in with JWT auth. Deleting an account also removes its profile and posts.

![Posts](docs/posts.png)

## Built with

React, Redux and React Router on the front end. Node.js, Express and MongoDB (Mongoose) on the back end. Both are deployed on Vercel.

## Run it

With Docker:

```bash
docker compose up --build
```

Then open <http://localhost:3000>.

Without Docker, you need Node 22, pnpm 10 and MongoDB:

```bash
cd backend
pnpm install
cp .env.example .env   # then set JWT_TOKEN
pnpm dev
```

```bash
cd frontend
pnpm install
pnpm start
```

The front end calls `http://localhost:5000/api` in development. Set `REACT_APP_API_URL` to use another address.

## Test it

The API tests need a throwaway MongoDB database, which they drop on each run.

```bash
docker run -d --name codebridge-test -p 27017:27017 mongo:7
cd backend && pnpm test
```

## Layout

| Path | What is there |
|---|---|
| `backend/routes/api` | Accounts, login, posts and profiles |
| `backend/models` | Mongoose models |
| `backend/test` | API tests |
| `frontend/src` | React app |
