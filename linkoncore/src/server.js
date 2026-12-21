'use strict';

const path = require('path');
const express = require('express');

const app = express();

const features = [
  {
    id: 'adaptive-models',
    title: 'Adaptive Models',
    description: 'Models that fine-tune themselves on your data and keep improving as your business changes.',
    icon: '🧠',
  },
  {
    id: 'realtime-insights',
    title: 'Real-time Insights',
    description: 'Stream events in and get predictions, anomaly alerts and summaries in under 100 ms.',
    icon: '⚡',
  },
  {
    id: 'secure-by-design',
    title: 'Secure by Design',
    description: 'End-to-end encryption, SOC 2 controls and private deployments keep your data yours.',
    icon: '🔒',
  },
];

const pricing = [
  {
    id: 'starter',
    name: 'Starter',
    price: 0,
    period: 'month',
    features: ['1 project', '10k API calls / month', 'Community support'],
    highlighted: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 49,
    period: 'month',
    features: ['Unlimited projects', '1M API calls / month', 'Adaptive model tuning', 'Email support'],
    highlighted: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 199,
    period: 'month',
    features: ['Everything in Pro', 'Unlimited API calls', 'Private deployment', 'Dedicated support & SLA'],
    highlighted: false,
  },
];

app.use(express.json());

// Landing page: serve the two files explicitly (never expose server.js).
function sendFile(file) {
  return (req, res) => {
    res.sendFile(path.join(__dirname, file), (err) => {
      if (err && !res.headersSent) {
        res.status(err.code === 'ENOENT' ? 404 : 500).type('text/plain').send(
          err.code === 'ENOENT' ? `${file} not found` : 'Internal Server Error'
        );
      }
    });
  };
}
app.get('/', sendFile('index.html'));
app.get('/styles.css', sendFile('styles.css'));

app.get('/api/features', (req, res) => res.json(features));
app.get('/api/pricing', (req, res) => res.json(pricing));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

app.post('/api/contact', (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const { name, email, message } = body;

  for (const [key, value] of Object.entries({ name, email, message })) {
    if (!isNonEmptyString(value)) {
      return res.status(400).json({ ok: false, error: `"${key}" is required and must be a non-empty string` });
    }
  }
  if (!EMAIL_RE.test(email.trim())) {
    return res.status(400).json({ ok: false, error: '"email" is not a valid email address' });
  }

  console.log(`[${new Date().toISOString()}] Contact submission:`, {
    name: name.trim(),
    email: email.trim(),
    message: message.trim(),
  });
  res.status(201).json({ ok: true });
});

// Unknown API routes -> JSON 404
app.use('/api', (req, res) => {
  res.status(404).json({ ok: false, error: 'Not found' });
});

// Error handler: malformed JSON -> 400 JSON
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (err.type === 'entity.parse.failed' || (status === 400 && err instanceof SyntaxError)) {
    return res.status(400).json({ ok: false, error: 'Malformed JSON body' });
  }
  if (status >= 500) console.error(err);
  res.status(status).json({ ok: false, error: status >= 500 ? 'Internal server error' : err.message });
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`LinkonCore server listening on http://localhost:${port}`));
}

module.exports = app;
