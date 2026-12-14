const form = document.getElementById('quote');
const brief = document.getElementById('brief');
const contact = document.getElementById('contact');
const progress = document.getElementById('progress');
const error = document.getElementById('error');
const send = form.querySelector('[type=submit]');

function validSection(section) {
  return [...section.querySelectorAll('input, select, textarea')].every(control => control.reportValidity());
}

function showContact(open) {
  brief.hidden = open;
  contact.hidden = !open;
  progress.textContent = open ? 'Step 2 of 2' : 'Step 1 of 2';
  (open ? contact : brief).querySelector('h2').focus();
}

document.getElementById('next').addEventListener('click', () => {
  if (validSection(brief)) showContact(true);
});
document.getElementById('back').addEventListener('click', () => showContact(false));
form.noValidate = true;
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (send.disabled) return;
  if (!brief.hidden) {
    if (validSection(brief)) showContact(true);
    return;
  }
  if (!validSection(contact)) return;
  error.textContent = '';
  send.disabled = true;
  send.textContent = 'Sending…';
  const fields = Object.fromEntries(new FormData(form));
  fields.consent = form.elements.consent.checked;
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
    });
    const result = await response.json();
    if (!response.ok || !result.reference) {
      error.textContent = result.error || 'The request could not be saved. Please try again.';
      return;
    }
    form.reset();
    form.hidden = true;
    const confirmation = document.getElementById('confirmation');
    document.getElementById('reference').textContent = 'Reference ' + result.reference;
    confirmation.hidden = false;
    confirmation.querySelector('h2').focus();
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'quote_request_submitted' });
  } catch {
    error.textContent = 'The request could not be sent. Please try again.';
  } finally {
    send.disabled = false;
    send.textContent = 'Send quote request';
  }
});
