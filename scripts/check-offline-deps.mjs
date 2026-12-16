// Check the exact service-worker allow-list before publishing the application.
// No network, accounts, browser data or dependencies are required.
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const swSource = await readFile(new URL('sw.js', root), 'utf8');
const sandbox = {
  URL,
  self: {
    location: new URL('https://offline-check.invalid/sw.js'),
    addEventListener() {}
  }
};
const sw = vm.runInNewContext(swSource + '\n({ required: REQUIRED_APP_SHELL, verify: verifyOfflineModules, paths: APP_SHELL_PATHS, version: CACHE_VERSION })', sandbox);
const file = (path) => new URL(path === './' ? 'index.html' : path, root);
for (const path of sw.required) {
  const local = file(path);
  if (!(await stat(local)).isFile()) throw new Error('Missing required file: ' + path);
  const pathname = new URL(path, sandbox.self.location.href).pathname;
  if (!sw.paths.has(pathname)) throw new Error('Not intercepted offline: ' + path);
}
const cache = {
  async match(path) {
    if (!sw.required.includes(path)) return undefined;
    return { ok: true, text: () => readFile(file(path), 'utf8') };
  }
};
const result = await sw.verify(cache);
const original = await readFile(new URL('employee-login.html', root));
const published = await readFile(new URL('public/employee-login.html', root));
if (!original.equals(published)) throw new Error('Render login copy differs from employee-login.html');
console.log(sw.version, result);
// A missing required module must fail the same check that gates SW activation.
const broken = {
  async match(path) {
    return path === './prototype/checklist-technical-report.js' ? undefined : cache.match(path);
  }
};
let rejected = false;
try { await sw.verify(broken); } catch (error) {
  rejected = /checklist-technical-report\.js/.test(error.message);
}
if (!rejected) throw new Error('Missing Word module was not detected');
console.log('PASS: incomplete cache is rejected');
