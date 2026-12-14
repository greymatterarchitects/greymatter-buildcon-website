import { put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';

const projectTypes = ['Architecture & Design', 'Interiors', 'Construction', 'Design & Build', 'Project Management', 'Other'];
const timelines = ['Within 1 month', '1–3 months', '3–6 months', 'Exploring'];
const budgets = ['', 'Under ₹25 lakh', '₹25–50 lakh', '₹50 lakh–₹1 crore', '₹1–3 crore', 'Above ₹3 crore', 'Yet to decide'];
const origins = new Set(['https://www.greymatterarchitects.com', 'https://greymatterarchitects.com', 'https://greymatterllp.vercel.app']);
const clean = (value) => typeof value === 'string' ? value.trim() : '';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use the quote form to submit your enquiry.' });
  }
  const origin = req.headers.origin;
  if (origin && !origins.has(origin)) {
    return res.status(403).json({ error: 'Please submit from the Greymatter website.' });
  }
  if (!req.headers['content-type']?.startsWith('application/json') || Number(req.headers['content-length']) > 8192) {
    return res.status(400).json({ error: 'Please check your enquiry and try again.' });
  }
  const input = req.body;
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return res.status(400).json({ error: 'Please use the quote form.' });
  }
  if (clean(input.website)) return res.status(422).json({ error: 'Please check your enquiry and try again.' });
  const quote = Object.fromEntries(['type','location','timeline','budget','details','name','phone','email'].map(key => [key, clean(input[key])]));
  quote.phone = quote.phone.replace(/[ ()-]/g, '');
  if (!projectTypes.includes(quote.type) || !timelines.includes(quote.timeline) || !budgets.includes(quote.budget)
    || quote.location.length < 2 || quote.location.length > 120 || quote.details.length > 1200
    || quote.name.length < 2 || quote.name.length > 100 || !/^\+?[0-9]{10,15}$/.test(quote.phone)
    || (quote.email && (quote.email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(quote.email)))
    || input.consent !== true) {
    return res.status(422).json({ error: 'Check your contact details and complete all required fields.' });
  }
  const reference = randomUUID();
  const receivedAt = new Date().toISOString();
  try {
    await put(`quotes/${receivedAt.slice(0,10)}/${reference}.json`, JSON.stringify({ reference, receivedAt, ...quote, consent: true }), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
    });
    return res.status(201).json({ reference });
  } catch (error) {
    console.error('Quote storage failed', error.name);
    return res.status(503).json({ error: 'We couldn’t save your enquiry. Please try again in a moment.' });
  }
}
