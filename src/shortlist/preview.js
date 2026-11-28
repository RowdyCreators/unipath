import { createSaveButton, updateSaveButton, createShortlistStore } from './shortlist.js';
import { createShortlistClient } from './client.js';
import { createDemoTransport, demoUniversities } from './demo-transport.js';

const $ = id => document.getElementById(id);
let savedOnly = false;
let loaded = false;
let busy = false;
const errors = new Map();
const requests = [];
const transport = createDemoTransport({
  settings() {
    const failure = $('failure').value;
    $('failure').value = 'none';
    return { failure, signedOut: $('session').value === 'visitor', delay: Number($('delay').value) };
  },
  onRequest(event) {
    if (!requests.includes(event)) requests.unshift(event);
    requests.splice(20);
    $('requests').replaceChildren(...requests.map(request => {
      const row = document.createElement('li');
      row.textContent = `${request.method} ${request.path} → ${request.status}`;
      if (request.body) {
        const body = document.createElement('code');
        body.textContent = `Body: ${request.body}`;
        row.append(body);
      }
      return row;
    }));
  },
});
const store = createShortlistStore(createShortlistClient(transport));

function feedback(message, error = false) {
  $('feedback').textContent = message;
  $('feedback').dataset.error = String(error);
}
function setBusy(value) {
  busy = value;
  for (const id of ['session', 'reset', 'reload', 'all-view', 'saved-view', 'retry-load']) $(id).disabled = value;
  for (const button of $('cards').querySelectorAll('button')) button.disabled = value;
  $('cards').setAttribute('aria-busy', String(value));
}
function text(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  return node;
}
function render(focusId) {
  const universities = savedOnly ? store.universities : demoUniversities;
  $('saved-count').textContent = String(store.universities.length);
  $('tab-count').textContent = String(store.universities.length);
  $('all-view').setAttribute('aria-pressed', String(!savedOnly));
  $('saved-view').setAttribute('aria-pressed', String(savedOnly));
  $('list-title').textContent = savedOnly ? 'Your saved possibilities' : 'Find your next favourite';
  $('cards').replaceChildren(...universities.map(university => {
    const card = document.createElement('article');
    card.className = 'card';
    card.setAttribute('aria-label', university.name);
    const top = text('div', 'card-top', '');
    top.append(text('div', 'monogram', university.initials || university.name.slice(0, 2)));
    if (store.isSaved(university.id)) top.append(text('span', 'saved-tag', '✓ Saved'));
    const button = createSaveButton(university.id, store.isSaved(university.id));
    button.setAttribute('aria-label', `${button.textContent}: ${university.name}`);
    button.addEventListener('click', async () => {
      if (busy || !loaded) return;
      errors.delete(university.id);
      card.querySelector('.card-error')?.remove();
      const wasSaved = store.isSaved(university.id);
      setBusy(true);
      updateSaveButton(button, wasSaved, true);
      feedback(wasSaved ? `Removing ${university.name}…` : `Saving ${university.name}…`);
      try {
        await store.toggle(university.id);
        feedback(store.isSaved(university.id) ? `${university.name} added to your shortlist.` : `${university.name} removed. Your task progress and contributions are unchanged.`);
      } catch (error) {
        errors.set(university.id, error.message);
        feedback(error.message, true);
      } finally {
        setBusy(false);
        render(university.id);
      }
    });
    card.append(top, text('p', 'category', university.category || 'University'), text('h3', '', university.name), text('p', 'location', university.location || ''), text('p', 'description', university.description || ''), button);
    if (errors.has(university.id)) {
      const error = text('p', 'card-error', errors.get(university.id));
      error.id = `error-${university.id}`;
      button.setAttribute('aria-describedby', error.id);
      card.append(error);
    }
    return card;
  }));
  $('empty').hidden = universities.length > 0 || !loaded;
  if (focusId) {
    const button = [...$('cards').querySelectorAll('button')].find(b => b.dataset.universityId === focusId);
    (button || $('saved-view')).focus();
  }
}
async function load() {
  if (busy) return;
  loaded = false;
  errors.clear();
  $('empty').hidden = true;
  $('retry-load').hidden = true;
  $('saved-count').textContent = '—';
  $('tab-count').textContent = '—';
  $('cards').replaceChildren(text('p', 'loading', 'Loading your shortlist…'));
  feedback('Fetching saved universities…');
  setBusy(true);
  try {
    await store.load();
    loaded = true;
    render();
    feedback('Shortlist ready. Demo saves return when you refresh this browser.');
  } catch (error) {
    $('cards').replaceChildren();
    feedback(error.message, true);
    $('retry-load').hidden = false;
  } finally { setBusy(false); }
}
for (const [id, value] of [['all-view', false], ['saved-view', true], ['explore', false]]) {
  $(id).addEventListener('click', () => {
    savedOnly = value;
    if (loaded) render();
  });
}
$('session').addEventListener('change', load);
$('reload').addEventListener('click', load);
$('retry-load').addEventListener('click', load);
$('reset').addEventListener('click', () => {
  transport.reset();
  $('failure').value = 'none';
  $('session').value = 'student';
  savedOnly = false;
  requests.length = 0;
  load();
});
load();
