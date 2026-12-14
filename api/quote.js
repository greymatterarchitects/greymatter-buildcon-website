import { put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';

const projectTypes = ['Architecture & Design', 'Interiors', 'Construction', 'Design & Build', 'Project Management', 'Other'];
const timelines = new Map([
  ['within-one-month', 'Within 1 month'], ['one-to-three-months', '1-3 months'],
  ['three-to-six-months', '3-6 months'], ['exploring', 'Exploring'],
]);
const budgets = new Map([
  ['under-25-lakh', 'Under INR 25 lakh'], ['25-to-50-lakh', 'INR 25-50 lakh'],
  ['50-lakh-to-1-crore', 'INR 50 lakh-INR 1 crore'], ['1-to-3-crore', 'INR 1-3 crore'],
  ['above-3-crore', 'Above INR 3 crore'], ['undecided', 'Yet to decide'],
]);
function optionValue(options, value) {
  const normalized = value.replace(/[\u2010-\u2014]/g, '-').replace(/[\u20b9?]/g, 'INR ').replace(/\s+/g, ' ');
  return options.get(value) || [...options.values()].find(label => label === normalized);
}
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
  quote.phone = quote.phone.replace(/[\s().-]/g, '');
  const timeline = optionValue(timelines, quote.timeline);
  const budget = quote.budget ? optionValue(budgets, quote.budget) : '';
  const invalid = [
    [!projectTypes.includes(quote.type), 'type', 'Choose a project service.'],
    [quote.location.length < 2 || quote.location.length > 120, 'location', 'Enter a project locality or city.'],
    [!timeline, 'timeline', 'Choose a project timeline.'],
    [budget === undefined, 'budget', 'Choose a budget range or leave it blank.'],
    [quote.details.length > 1200, 'details', 'Keep the project brief within 1,200 characters.'],
    [quote.name.length < 2 || quote.name.length > 100, 'name', 'Enter a name with at least two characters.'],
    [!/^\+?[0-9]{10,15}$/.test(quote.phone), 'phone', 'Enter a mobile number with 10 to 15 digits, including the country code if used.'],
    [quote.email && (quote.email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(quote.email)), 'email', 'Enter a valid email address or leave it blank.'],
    [input.consent !== true, 'consent', 'Confirm that Greymatter can contact you about this enquiry.'],
  ].find(([fails]) => fails);
  if (invalid) return res.status(422).json({ field: invalid[1], error: invalid[2] });
  quote.timeline = timeline;
  quote.budget = budget;
  const reference = randomUUID();
  const receivedAt = new Date().toISOString();
  try {
    await put(`quotes/${receivedAt.slice(0,10)}/${reference}.json`, JSON.stringify({ reference, receivedAt, ...quote, consent: true }), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
    });
  } catch (error) {
    console.error('Quote storage failed', error.name);
    return res.status(503).json({ error: 'We could not save your enquiry. Please try again in a moment.' });
  }

  return res.status(201).json({ reference });
}
