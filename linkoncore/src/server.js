const express = require('express');
const path = require('path');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname)));

const features = [
  { id: 1, title: 'Adaptive Reasoning', description: 'Models that break down complex problems step by step and explain their conclusions.', icon: 'brain' },
  { id: 2, title: 'Real-Time Inference', description: 'Sub-100ms responses at scale, so your product feels instant to every user.', icon: 'bolt' },
  { id: 3, title: 'Enterprise-Grade Security', description: 'End-to-end encryption, private deployments and full audit trails for your data.', icon: 'shield' },
];

const pricing = [
  { id: 'starter', name: 'Starter', price: 29, period: 'month', features: ['10,000 API calls / month', '1 project', 'Community support'], highlighted: false },
  { id: 'pro', name: 'Pro', price: 99, period: 'month', features: ['500,000 API calls / month', 'Unlimited projects', 'Priority support', 'Advanced analytics'], highlighted: true },
  { id: 'enterprise', name: 'Enterprise', price: null, period: 'month', features: ['Unlimited API calls', 'Private deployment', 'Dedicated account manager', '99.99% SLA'], highlighted: false },
];

app.get('/api/features', (req, res) => res.json(features));
app.get('/api/pricing', (req, res) => res.json(pricing));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fail(res, error) {
  return res.status(400).json({ success: false, error });
}

app.post('/api/contact', (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const { name, email, message } = body;
  for (const [field, value] of [['name', name], ['email', email], ['message', message]]) {
    if (typeof value !== 'string' || value.trim() === '') {
      return fail(res, `Field "${field}" is required and must be a non-empty string.`);
    }
  }
  const n = name.trim();
  const e = email.trim();
  const m = message.trim();
  if (n.length > 100) return fail(res, 'Field "name" must be at most 100 characters.');
  if (!EMAIL_RE.test(e)) return fail(res, 'Field "email" must be a valid email address.');
  if (m.length > 5000) return fail(res, 'Field "message" must be at most 5000 characters.');

  console.log(`[${new Date().toISOString()}] Contact submission:`, { name: n, email: e, message: m });
  res.json({ success: true, message: `Thanks ${n}, we'll be in touch soon.` });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({ success: false, error: 'Malformed JSON in request body.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(400).json({ success: false, error: 'Request body too large.' });
  }
  console.error(err);
  res.status(err.status || 500).json({ success: false, error: 'Internal server error.' });
});

module.exports = app;

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`LinkonCore server running at http://localhost:${port}/`));
}
