import { PayCryptoApiError, PayCryptoClient } from '../src/client.js';
import { getEnv, loadEnvFromDotFile } from './env.js';

async function run(): Promise<void> {
  loadEnvFromDotFile();
  const client = new PayCryptoClient({
    baseUrl: getEnv('PAYCRYPTO_BASE_URL'),
    publicKey: getEnv('PAYCRYPTO_PUBLIC_KEY'),
    privateKey: getEnv('PAYCRYPTO_PRIVATE_KEY'),
  });
  const { data } = await client.getPaymentOptions();
  console.log(JSON.stringify({ ok: true, payment_options: data.length }));
}

run().catch((error: unknown) => {
  const status = error instanceof PayCryptoApiError ? ` (HTTP ${error.statusCode})` : '';
  console.error(`Payment options smoke failed${status}`);
  process.exitCode = 1;
});
