
/** Save controls commit state only after the supplied operation succeeds. */
export function createSaveButton(universityId, isSaved = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'shortlist-save-button';
  button.dataset.universityId = universityId;
  updateSaveButton(button, isSaved);
  return button;
}

export function updateSaveButton(button, isSaved, isPending = false) {
  button.dataset.saved = String(isSaved);
  button.setAttribute('aria-pressed', String(isSaved));
  button.setAttribute('aria-busy', String(isPending));
  button.disabled = isPending;
  button.textContent = isPending
    ? (isSaved ? 'Removing…' : 'Saving…')
    : (isSaved ? 'Remove from Shortlist' : 'Save University');
}

export function createShortlistStore(client) {
  let saved = new Map();
  const pending = new Set();
  return {
    get universities() { return [...saved.values()]; },
    isSaved(id) { return saved.has(id); },
    isPending(id) { return pending.has(id); },
    async load() {
      const result = await client.list();
      saved = new Map(result.universities.filter(u => u.saved).map(u => [u.id, u]));
      return this.universities;
    },
    async toggle(id) {
      if (pending.has(id)) return;
      pending.add(id);
      try {
        const result = await (saved.has(id) ? client.unsave(id) : client.save(id));
        if (result.university.id !== id) throw new Error('Unexpected university response. Please retry.');
        if (result.university.saved) saved.set(id, result.university);
        else saved.delete(id);
        return result.university;
      } finally { pending.delete(id); }
    },
  };
}
