require('dotenv').config();
const express = require('express');
const fetch = require('node-fetch'); // if Node >=18 you can use global fetch
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(express.json());

// Allow requests from any origin for local development. For production, restrict origins.
app.use(cors());

// Serve static files (so you can open http://localhost:3000/tes.html)
app.use(express.static(path.join(__dirname)));

const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY;
if (!OPENROUTER_KEY) {
  console.error('Missing OPENROUTER_API_KEY in .env');
  process.exit(1);
}

const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30
});
app.use('/api/', limiter);

app.post('/api/chat', async (req, res) => {
  try {
    console.log('Proxying request to OpenRouter, model:', req.body && req.body.model);

    const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(req.body)
    });

    const text = await resp.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      data = { raw: text };
    }

    if (!resp.ok) {
      console.error('Upstream error', resp.status, data);
      return res.status(resp.status).json({ error: 'upstream error', status: resp.status, details: data });
    }

    return res.status(resp.status).json(data);
  } catch (err) {
    console.error('Proxy error', err);
    res.status(500).json({ error: 'server error' });
  }
});

const PORT = process.env.PORT || 300;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));