const form = document.getElementById('quote');

const params = new URLSearchParams(location.search);
const service = params.get('service');
const project = params.get('project');
const serviceTypes = new Map([
  ['Architecture & Design', 'Architecture & Design'],
  ['Civil Construction', 'Construction'],
  ['Pre-Engineered Buildings', 'Construction'],
  ['Project Management Consultancy', 'Project Management'],
  ['Interior Design & Execution', 'Interiors'],
  ['Master Planning', 'Architecture & Design'],
]);
function addContext(serviceName, projectName) {
  const type = serviceTypes.get(serviceName);
  if (type && !form.elements.type.value) form.elements.type.value = type;
  if (form.elements.details.value.trim()) return;
  if (projectName) form.elements.details.value = 'I would like to discuss a project similar to ' + projectName.slice(0, 120) + '.';
  else if (type) form.elements.details.value = 'I am interested in ' + serviceName + '.';
}
addContext(service, project);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href="#contact"][data-project], a[href="#contact"][data-service]');
  if (link) addContext(link.dataset.service, link.dataset.project);
});
const brief = document.getElementById('brief');
const contact = document.getElementById('quote-contact') || document.getElementById('contact');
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

form.querySelector('#quote-next').addEventListener('click', () => {
  if (validSection(brief)) showContact(true);
});
form.querySelector('#quote-back').addEventListener('click', () => showContact(false));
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
  send.textContent = 'Sending.';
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
      const field = result.field && form.elements.namedItem(result.field);
      if (field && brief.contains(field)) showContact(false);
      const message = result.error || 'The request could not be saved. Please try again.';
      if (field) {
        field.setCustomValidity(message);
        field.addEventListener('input', () => field.setCustomValidity(''), { once: true });
        field.reportValidity();
      }
      error.textContent = message;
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
