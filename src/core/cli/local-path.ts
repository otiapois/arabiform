const devices = /^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|COM[0-9]|LPT[0-9])(?:[ .]|$)/i;

export function isSafeLocalComponent(component: string): boolean {
  const normalized = component.normalize('NFKC');
  return Boolean(normalized) && normalized !== '.' && normalized !== '..'
    && !/[<>:"/\\|?*\p{Cc}\p{Cs}]/u.test(normalized)
    && !/[. ]$/.test(normalized) && !devices.test(normalized);
}

export function isSafeLocalPath(path: string): boolean {
  if (path === '.') return true;
  // Check the literal spelling before a platform path resolver can discard "..".
  const relative = path.replace(/^(?:[A-Za-z]:[\\/]|\.[\\/]|\/)/, '');
  return !/^[\\/]{2}|^\\/.test(path) && relative.split(/[\\/]/).every(isSafeLocalComponent);
}
