export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Case-insensitive exact match, safe for user input. */
export const exactInsensitive = (s) => new RegExp(`^${escapeRegex(s)}$`, 'i');
