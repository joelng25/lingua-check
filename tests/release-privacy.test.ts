import { expect, test } from 'bun:test';
import manifest from '../src/manifest.json';

test('the local-only package requests no remote or optional server origins', () => {
  expect(manifest).not.toHaveProperty('host_permissions');
  expect(manifest).not.toHaveProperty('optional_host_permissions');
  expect(manifest.permissions).toEqual(['storage', 'sidePanel', 'activeTab', 'offscreen']);
});

test('extension pages cannot connect to external servers', () => {
  expect(manifest.content_security_policy.extension_pages).toContain("connect-src 'none'");
  expect(manifest.content_security_policy.extension_pages).toContain("script-src 'self'");
});
