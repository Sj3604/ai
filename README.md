# AI News Aggregator

Simple news aggregator that fetches top headlines from NewsAPI, allows category filtering, saves favorites in SQLite, and links to related YouTube search. Headlines are run through a sentiment analyzer.

Setup:

1. Copy `.env.example` to `.env` and set `NEWSAPI_KEY`.
2. Install dependencies:

```bash
npm install
```

3. Run:

```bash
npm start
```

Open http://localhost:3000

Notes:
- This is a minimal example for local development.
- NewsAPI free tier may restrict requests.
