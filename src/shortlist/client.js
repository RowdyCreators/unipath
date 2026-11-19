export class ShortlistError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

function validUniversity(u) {
  return u && typeof u.id === 'string' && typeof u.name === 'string'
    && typeof u.saved === 'boolean';
}

/** Inject demo transport explicitly; the default always uses real HTTP. */
export function createShortlistClient(transport = (...args) => fetch(...args)) {
  async function request(method, id) {
    const path = '/api/shortlist' + (id === undefined ? '' : `/${encodeURIComponent(id)}`);
    const response = await transport(path, {
      method, credentials: 'same-origin',
      headers: { Accept: 'application/json', ...(method === 'PUT' ? { 'Content-Type': 'application/json' } : {}) },
      ...(method === 'PUT' ? { body: JSON.stringify({ university_id: id }) } : {}),
    });
    if (!response.ok) throw new ShortlistError(
      response.status === 401 ? 'Sign in to view or change your shortlist.'
        : 'We couldn’t update your shortlist. Please try again.', response.status);
    const result = await response.json();
    if (method === 'GET') {
      if (!Array.isArray(result.universities) || !result.universities.every(validUniversity))
        throw new ShortlistError('The shortlist response was incomplete. Please retry.');
    } else if (!validUniversity(result.university) || result.university.id !== id
      || result.university.saved !== (method === 'PUT')) {
      throw new ShortlistError('The shortlist response was incomplete. Please retry.');
    }
    return result;
  }
  return { list: () => request('GET'), save: id => request('PUT', id), unsave: id => request('DELETE', id) };
}
