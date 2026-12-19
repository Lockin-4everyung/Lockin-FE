import { fetchJson } from '../src/shared/api/transport';

const baseUrl = (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://lockin-backend-mgme.onrender.com').replace(/\/+$/, '');

async function main() {
  const health = await fetchJson(baseUrl + '/health');
  console.log('GET /health', health.response.status);
  const otp = await fetchJson(baseUrl + '/api/v1/auth/otp/request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'lockin.smoke.test@example.com' }),
  });
  console.log('POST /api/v1/auth/otp/request', otp.response.status);
}

main().catch(() => {
  console.error('NETWORK');
  process.exitCode = 1;
});
