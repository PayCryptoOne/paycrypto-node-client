import { describe, expect, it, vi } from 'vitest';
import { PayCryptoApiError, PayCryptoClient, computeSignature } from '../src/index.js';

const paymentOption = {
  cryptocurrency: 'TEST',
  network: 'TESTNET',
  network_label: 'Test network',
  icon_url: 'https://assets.example.test/assets/crypto/TEST.png',
  network_icon_url: '/assets/networks/TESTNET.png',
  future_field: { test: true },
};

function mockClient(response: Response) {
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(response);
  const client = new PayCryptoClient({
    baseUrl: 'https://api.example.test/api/v1/',
    publicKey: 'example+key',
    privateKey: 'synthetic-secret',
    fetchImpl,
  });
  return { client, fetchImpl };
}

describe('GET /api/v1/payment-options', () => {
  it('uses an authenticated GET and preserves unknown fields', async () => {
    const payload = { success: true, data: [paymentOption], version: 'future' };
    const { client, fetchImpl } = mockClient(Response.json(payload));
    const result = await client.getPaymentOptions();
    expect(result).toEqual(payload);
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(fetchImpl).toHaveBeenCalledWith('https://api.example.test/api/v1/payment-options', {
      method: 'GET',
      body: undefined,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'public-key': 'example+key',
        signature: computeSignature('api_key=example%2Bkey', 'synthetic-secret'),
      },
    });
  });

  it('accepts an empty catalog', async () => {
    const { client } = mockClient(Response.json({ success: true, data: [] }));
    expect((await client.getPaymentOptions()).data).toEqual([]);
  });

  it.each([401, 429, 500])('retains the API error and HTTP status %i', async (statusCode) => {
    const body = { success: false, data: { message: 'Fixture error', code: statusCode, status: statusCode } };
    const { client } = mockClient(Response.json(body, { status: statusCode }));
    await expect(client.getPaymentOptions()).rejects.toMatchObject({
      name: PayCryptoApiError.name,
      message: body.data.message,
      statusCode,
      responseBody: body,
    });
  });

  it.each([
    { data: undefined },
    { data: null },
    { data: {} },
    { data: { 0: paymentOption } },
    { data: [null] },
    { data: [{ ...paymentOption, network: 1 }] },
    { data: [{ network: 'TESTNET' }] },
  ])(
    'rejects malformed catalog data %#',
    async ({ data }) => {
      const { client } = mockClient(Response.json({ success: true, data }));
      await expect(client.getPaymentOptions()).rejects.toMatchObject({
        name: PayCryptoApiError.name,
        message: 'Invalid payment-options response',
        statusCode: 200,
      });
    },
  );

  it.each([200, 502])('reports invalid JSON with the original HTTP status %i', async (status) => {
    const { client } = mockClient(new Response('<html>', { status }));
    await expect(client.getPaymentOptions()).rejects.toMatchObject({
      name: PayCryptoApiError.name,
      message: 'Invalid JSON response',
      statusCode: status,
      responseBody: '<html>',
    });
  });
});
