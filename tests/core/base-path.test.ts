import { describe, expect, it } from 'vitest';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';

describe('build base path', () => {
  it.each([
    [undefined, '/'],
    ['/', '/'],
    ['/arabiform', '/arabiform/'],
    ['/arabiform/', '/arabiform/'],
    ['/tools/arabiform', '/tools/arabiform/'],
    ['/tools/arabiform/', '/tools/arabiform/'],
    ['/%74ools/%61rabiform', '/tools/arabiform/'],
    ['/releases/v3.1/_form-pack~01', '/releases/v3.1/_form-pack~01/'],
  ])('normalizes %s to %s', (base, normalized) => {
    expect(normalizeBasePath(base)).toBe(normalized);
    expect(normalizeBasePath(normalized)).toBe(normalized);
  });

  it.each([
    '', 'arabiform', 'https://example.test/arabiform', 'javascript:alert(1)', '//example.test/arabiform',
    '/arabiform//', '/tools//arabiform', '/./arabiform', '/tools/.', '/tools/../arabiform', '/tools/..',
    '/%2E/arabiform', '/tools/.%2e', '/tools/%2e%2E/', '/a%2fb', '/%2F%2Fexample.test/',
    '/%5c', '/%252F', '/%00', '/%09', '/%20', '/%3f', '/%23', '/%E0%A4%A', '/%xx',
    '/ar?locale=en', '/ar#guide', '/ar\\guide', ' /ar', '/ar ', '/ar\tguide', '/ar\n', '/عربي',
  ])('rejects unsafe base %j', (base) => {
    expect(() => normalizeBasePath(base)).toThrow(TypeError);
  });
});
