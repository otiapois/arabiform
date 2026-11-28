const invalidBaseMessage = 'VITE_BASE must be a root-relative path with safe path segments, such as /arabiform/.';

export function normalizeBasePath(base = '/') {
  if (typeof base !== 'string' || !base.startsWith('/')) throw new TypeError(invalidBaseMessage);

  // Decode only URL-unreserved ASCII. Encoded separators and other escapes stay invalid.
  const path = base.replace(/%([a-f\d]{2})/gi, (encoded, hex) => {
    const character = String.fromCharCode(Number.parseInt(hex, 16));
    return /[a-z\d._~-]/i.test(character) ? character : encoded;
  });
  if (/[^a-z\d._~/-]/i.test(path) || path.includes('//') || /\/\.{1,2}(?:\/|$)/.test(path)) {
    throw new TypeError(invalidBaseMessage);
  }
  return path.endsWith('/') ? path : path + '/';
}
