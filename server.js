require('dotenv').config();
const express = require('express');
const axios = require('axios');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const Sentiment = require('sentiment');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Session middleware
app.use(session({
  store: new SQLiteStore({ db: 'data/sessions.db' }),
  secret: process.env.SESSION_SECRET || 'your-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 } // 24 hours
}));

const NEWSAPI_KEY = process.env.NEWSAPI_KEY || '';
if (!NEWSAPI_KEY) console.warn('WARNING: NEWSAPI_KEY not set in environment.');

// ensure data folder
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'news.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT,
    description TEXT,
    url TEXT,
    source TEXT,
    publishedAt TEXT,
    sentiment REAL,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);
});

const sentiment = new Sentiment();

// Auth middleware
const requireAuth = (req, res, next) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

// Sign up endpoint
app.post('/api/signup', (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);

  db.run(
    'INSERT INTO users (email, password_hash) VALUES (?, ?)',
    [email, passwordHash],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          return res.status(400).json({ error: 'Email already exists' });
        }
        return res.status(500).json({ error: 'Signup failed' });
      }

      req.session.userId = this.lastID;
      req.session.email = email;
      res.json({ success: true, message: 'Signed up successfully' });
    }
  );
});

// Login endpoint
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (err || !user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const passwordMatch = bcrypt.compareSync(password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    req.session.userId = user.id;
    req.session.email = user.email;
    res.json({ success: true, message: 'Logged in successfully', email: user.email });
  });
});

// Logout endpoint
app.post('/api/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.json({ success: true, message: 'Logged out successfully' });
  });
});

// Get current user
app.get('/api/user', (req, res) => {
  if (!req.session.userId) {
    return res.json({ user: null });
  }
  res.json({ user: { id: req.session.userId, email: req.session.email } });
});

const mockArticles = [
  { title: 'AI Breakthrough: New Model Achieves 99% Accuracy', description: 'Researchers announce groundbreaking advances in machine learning', source: 'TechNews', publishedAt: new Date().toISOString(), category: 'technology' },
  { title: 'Stock Market Hits Record High Amid Economic Growth', description: 'Markets surge as quarterly earnings beat expectations', source: 'FinanceToday', publishedAt: new Date(Date.now()-3600000).toISOString(), category: 'business' },
  { title: 'Championship Finals: Team Secures Historic Victory', description: 'Historic win caps off an incredible season for the franchise', source: 'SportsCenter', publishedAt: new Date(Date.now()-7200000).toISOString(), category: 'sports' },
  { title: 'Major Film Premiere Breaks Box Office Records', description: 'Highly anticipated blockbuster shatters opening weekend expectations', source: 'Entertainment Weekly', publishedAt: new Date(Date.now()-10800000).toISOString(), category: 'entertainment' },
  { title: 'Medical Researchers Discover Promising Cancer Treatment', description: 'New drug shows 85% success rate in clinical trials', source: 'Health Updates', publishedAt: new Date(Date.now()-14400000).toISOString(), category: 'health' }
];

app.get('/api/news', async (req, res) => {
  try {
    const category = req.query.category || '';
    
    if (!NEWSAPI_KEY) {
      // Mock mode for demo (no key provided)
      let articles = mockArticles;
      if (category) {
        articles = articles.filter(a => a.category === category);
      }
      const mapped = articles.map(a => {
        const s = sentiment.analyze(a.title || '');
        return {
          title: a.title,
          description: a.description,
          url: 'https://example.com',
          source: a.source,
          publishedAt: a.publishedAt,
          sentimentScore: s.score,
          youtubeLink: `https://www.youtube.com/results?search_query=${encodeURIComponent(a.title || '')}`
        };
      });
      return res.json({ articles: mapped, demo: true });
    }

    const params = {
      apiKey: NEWSAPI_KEY,
      country: 'us',
      pageSize: 20
    };
    if (category) params.category = category;

    const resp = await axios.get('https://newsapi.org/v2/top-headlines', { params });
    const articles = (resp.data.articles || []).map(a => {
      const s = sentiment.analyze(a.title || '');
      return {
        title: a.title,
        description: a.description,
        url: a.url,
        source: a.source && a.source.name,
        publishedAt: a.publishedAt,
        sentimentScore: s.score,
        youtubeLink: `https://www.youtube.com/results?search_query=${encodeURIComponent(a.title || '')}`
      };
    });

    res.json({ articles });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch news' });
  }
});

app.post('/api/favorites', requireAuth, (req, res) => {
  const { title, description, url, source, publishedAt, sentimentScore } = req.body;
  const stmt = db.prepare('INSERT INTO favorites (user_id, title, description, url, source, publishedAt, sentiment) VALUES (?,?,?,?,?,?,?)');
  stmt.run(req.session.userId, title, description, url, source, publishedAt, sentimentScore, function(err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'DB insert failed' });
    }
    res.json({ id: this.lastID });
  });
  stmt.finalize();
});

app.get('/api/favorites', requireAuth, (req, res) => {
  db.all('SELECT * FROM favorites WHERE user_id = ? ORDER BY id DESC', [req.session.userId], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'DB error' });
    }
    res.json({ favorites: rows });
  });
});

app.delete('/api/favorites/:id', requireAuth, (req, res) => {
  db.run('DELETE FROM favorites WHERE id = ? AND user_id = ?', [req.params.id, req.session.userId], function(err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'DB delete failed' });
    }
    res.json({ deleted: this.changes });
  });
});

// Fake news credibility check endpoint
app.post('/api/credibility', (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ error: 'Text required' });
  }

  // Simple keyword-based credibility scoring
  const textLower = text.toLowerCase();
  
  // Keywords that suggest real news
  const realKeywords = ['report', 'study', 'research', 'according', 'source', 'confirmed', 'official', 'verified', 'statement', 'analysis', 'investigation', 'evidence', 'data', 'scientist', 'expert', 'government', 'agency', 'spokesman'];
  
  // Keywords that suggest fake news
  const fakeKeywords = ['allegedly', 'claims', 'unconfirmed', 'rumor', 'conspiracy', 'shocking', 'exclusive', 'you won\'t believe', 'exposed', 'coverup', 'hoax', 'fraud', 'scam', 'shocking truth', 'censored', 'suppressed'];
  
  let realScore = 0;
  let fakeScore = 0;
  
  realKeywords.forEach(keyword => {
    const count = (textLower.match(new RegExp(keyword, 'g')) || []).length;
    realScore += count * 1.5;
  });
  
  fakeKeywords.forEach(keyword => {
    const count = (textLower.match(new RegExp(keyword, 'g')) || []).length;
    fakeScore += count * 2;
  });
  
  // Add baseline credibility
  realScore += 5;
  fakeScore += 1;
  
  // Calculate probabilities
  const total = realScore + fakeScore;
  const realProb = realScore / total;
  const fakeProb = fakeScore / total;
  const label = realProb > fakeProb ? 'Real' : 'Fake';
  
  res.json({
    real_prob: realProb,
    fake_prob: fakeProb,
    label: label
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
