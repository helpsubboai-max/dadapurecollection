// Vercel serverless function. API key sirf Vercel env me: ANTHROPIC_API_KEY
const LANG = {
  en: 'simple, everyday Indian English',
  hi: 'Hinglish (Hindi written in Roman letters mixed with common English words; no Devanagari)',
  mr: 'natural spoken Marathi in Devanagari script'
};
const clean = a => (Array.isArray(a) ? a : []).slice(0, 12).map(x => String(x).slice(0, 40));

module.exports = async (req, res) => {
  // Temporary test: /api/review?test=1
  if (req.method === 'GET' && req.query && req.query.test) {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) return res.status(200).send('KEY NAHI MILI: Vercel me ANTHROPIC_API_KEY add karke Redeploy karo');
    try {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key.trim(), 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 16, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Say OK' }] })
      });
      const d = await r.json();
      return res.status(200).send(r.ok ? 'AI CHAL RAHA HAI' : 'ERROR ' + r.status + ': ' + (d.error && d.error.message));
    } catch (e) { return res.status(200).send('ERROR: ' + e.message); }
  }
  if (req.method !== 'POST') return res.status(405).end();
  const b = req.body || {};
  const rating = Number(b.rating);
  if (b.shop !== 'dadapure' || !LANG[b.lang] || !(rating >= 1 && rating <= 5)) return res.status(400).end();
  const sub = (Array.isArray(b.sub) ? b.sub : []).slice(0, 4).map(n => Number(n) || 0);

  const system = `You draft a Google review that a real customer will edit and post.
Shop: DADAPURE COLLECTION, Solapur (men's unstitched fabric).
Write in ${LANG[b.lang]}. 2 to 4 short sentences, first person, casual, like a normal person typing on a phone.
Use ONLY the facts given. Never invent purchases, prices, names, events or occasions.
Match the star rating honestly; mention the complaints if any. No hashtags, no emojis, no marketing words.
Vary the opening and sentence length every time. Reply with the review text only.`;
  const facts = `Stars: ${rating}/5
Liked: ${clean(b.picks).join(', ') || 'nothing selected'}
Could be better: ${clean(b.issues).join(', ') || 'nothing selected'}
Sub-ratings out of 5 (fabric, colours, staff, value): ${sub.join(', ')}`;

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': (process.env.ANTHROPIC_API_KEY || '').trim(),
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 1000, output_config: { effort: 'low' }, system, messages: [{ role: 'user', content: facts }] })
    });
    const d = await r.json();
    const review = (d.content || []).filter(c => c.type === 'text').map(c => c.text).join('').trim();
    if (!r.ok || !review) { console.error(r.status, JSON.stringify(d)); return res.status(502).end(); }
    res.status(200).json({ review });
  } catch (e) { console.error(e); res.status(502).end(); }
};
