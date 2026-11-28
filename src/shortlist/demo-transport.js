export const demoUniversities = [
  { id: 'riverbend', name: 'Riverbend University', location: 'Austin, Texas', description: 'A city campus with hands-on engineering and a welcoming international community.', category: 'Public university', initials: 'RU' },
  { id: 'north-coast', name: 'North Coast College', location: 'Portland, Oregon', description: 'Small classes, creative study, and space to explore your next direction.', category: 'Liberal arts college', initials: 'NC' },
  { id: 'lakeview', name: 'Lakeview Institute', location: 'Madison, Wisconsin', description: 'Research-led learning with opportunities in technology and the sciences.', category: 'Research university', initials: 'LI' },
];
const storageKey = 'unipath.shortlist.preview.v1';

/** Preview-only fixture service. No network, credentials, or production data. */
export function createDemoTransport({ storage = localStorage, settings, onRequest = () => {} }) {
  let memory;
  function read() {
    try {
      const data = JSON.parse(storage.getItem(storageKey));
      if (Array.isArray(data) && data.every(id => demoUniversities.some(u => u.id === id))) return memory = new Set(data);
    } catch { /* Storage may be unavailable or contain old demo data. */ }
    return memory ||= new Set(['north-coast']);
  }
  function persist() {
    try { storage.setItem(storageKey, JSON.stringify([...memory])); } catch { /* Session memory still works. */ }
  }
  const transport = async (path, options) => {
    const mode = settings();
    const event = { method: options.method, path, body: options.body || null, status: 'Pending' };
    onRequest(event);
    await new Promise(resolve => setTimeout(resolve, mode.delay));
    const respond = (body, status) => {
      event.status = status; onRequest(event);
      return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    };
    if (mode.signedOut || mode.failure === '401') return respond({ error: 'unauthenticated' }, 401);
    if (mode.failure === '500') return respond({ error: 'unavailable' }, 500);
    if (mode.failure === 'network') { event.status = 'Network error'; onRequest(event); throw new Error('Connection interrupted. Please try again.'); }
    const saved = read();
    const record = u => ({ ...u, saved: saved.has(u.id) });
    if (options.method === 'GET' && path === '/api/shortlist')
      return respond({ universities: demoUniversities.filter(u => saved.has(u.id)).map(record) }, 200);
    const id = decodeURIComponent(path.slice('/api/shortlist/'.length));
    const university = demoUniversities.find(u => u.id === id);
    if (!path.startsWith('/api/shortlist/') || !university) return respond({ error: 'not_found' }, 404);
    if (options.method === 'PUT') {
      let body; try { body = JSON.parse(options.body); } catch { return respond({ error: 'invalid_json' }, 400); }
      if (body.university_id !== id || Object.keys(body).length !== 1) return respond({ error: 'invalid_payload' }, 400);
      saved.add(id);
    } else if (options.method === 'DELETE' && !options.body) saved.delete(id);
    else return respond({ error: 'invalid_operation' }, 405);
    persist();
    return respond({ university: record(university) }, 200);
  };
  transport.reset = () => { memory = new Set(['north-coast']); persist(); };
  return transport;
}
