const base = (process.env.APP_URL || 'https://9q9tek.vercel.app').replace(/\/$/, '');
const checks = [
  { path: '/', status: 200, type: 'text/html' },
  { path: '/api/me', status: 401, type: 'application/json' },
  { path: '/api/me?health=1', status: 401, type: 'application/json' },
  { path: '/api/signup-request', status: 405, type: 'application/json' },
  { path: '/images/venus-logo.jpg', status: 200, type: 'image/jpeg' },
];
let failed = false;
for (const check of checks) {
  try {
    const response = await fetch(base + check.path, { signal: AbortSignal.timeout(15000), redirect: 'follow' });
    const contentType = response.headers.get('content-type') || '';
    const ok = response.status === check.status && contentType.includes(check.type);
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check.path}: ${response.status} ${contentType}`);
    if (!ok) failed = true;
  } catch (err) { failed = true; console.error(`FAIL ${check.path}: ${err.message}`); }
}
if (failed) process.exitCode = 1;
