import { buildSignedPayload, computeSignature } from './signature.js';
import type {
  ApiEnvelope,
  AuthMode,
  ConfirmInvoicePayload,
  ConfirmInvoiceResult,
  CreateInvoicePayload,
  CreateInvoiceResult,
  CreateWidgetPayload,
  CreateWidgetResult,
  CurrencyRateListItem,
  CurrencyRateStatus,
  InvoiceDetail,
  InvoiceListQuery,
  InvoiceListResult,
  InvoiceSearchItem,
  MerchantUser,
  PaymentOption,
  PayCryptoClientOptions,
} from './types.js';

function isPaymentOption(value: unknown): value is PaymentOption {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const option = value as Record<string, unknown>;
  return typeof option.cryptocurrency === 'string'
    && typeof option.network === 'string'
    && typeof option.network_label === 'string'
    && typeof option.icon_url === 'string'
    && typeof option.network_icon_url === 'string';
}

export class PayCryptoApiError extends Error {
  statusCode: number;
  responseBody: unknown;

  constructor(message: string, statusCode: number, responseBody: unknown) {
    super(message);
    this.name = 'PayCryptoApiError';
    this.statusCode = statusCode;
    this.responseBody = responseBody;
  }
}

export class PayCryptoClient {
  private readonly publicKey: string;
  private readonly privateKey: string;
  private readonly authMode: AuthMode;
  private readonly signatureVersion: 1 | 2;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: PayCryptoClientOptions) {
    this.publicKey = options.publicKey.trim();
    this.privateKey = options.privateKey.trim();
    this.authMode = options.authMode ?? 'signature';
    this.signatureVersion = options.signatureVersion ?? 1;
    this.baseUrl = (options.baseUrl ?? 'https://api.paycrypto.one/api/v1').replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
    if (!this.publicKey) throw new Error('publicKey is required');
    if (!this.privateKey) throw new Error('privateKey is required');
  }

  async createInvoice(payload: CreateInvoicePayload): Promise<ApiEnvelope<CreateInvoiceResult>> {
    return this.request('POST', 'invoice', this.asBody(payload));
  }

  async createWidget(payload: CreateWidgetPayload): Promise<ApiEnvelope<CreateWidgetResult>> {
    return this.request('POST', 'invoice/widget', this.asBody(payload));
  }

  async getInvoice(id: string): Promise<ApiEnvelope<InvoiceDetail>> {
    return this.request('GET', `invoice/${encodeURIComponent(id)}`);
  }

  async getInvoiceList(query: InvoiceListQuery = {}): Promise<ApiEnvelope<InvoiceListResult>> {
    return this.request('GET', this.buildPathWithQuery('invoices', query));
  }

  async searchInvoices(query: string): Promise<ApiEnvelope<InvoiceSearchItem[]>> {
    return this.request('GET', `invoice?query=${encodeURIComponent(query)}`);
  }

  async confirmInvoice(id: string, payload: ConfirmInvoicePayload): Promise<ApiEnvelope<ConfirmInvoiceResult>> {
    return this.request('PUT', `invoice/confirm/${encodeURIComponent(id)}`, this.asBody(payload));
  }

  async getUser(): Promise<ApiEnvelope<MerchantUser>> {
    return this.request('GET', 'user');
  }

  async getPaymentOptions(): Promise<ApiEnvelope<PaymentOption[]>> {
    return this.request('GET', 'payment-options', undefined, (data): data is PaymentOption[] =>
      Array.isArray(data) && data.every(isPaymentOption),
    );
  }

  async getCurrencyRateList(): Promise<ApiEnvelope<CurrencyRateListItem[]>> {
    return this.request('GET', 'currency-rate');
  }

  async getCurrencyRateStatus(currency: string): Promise<ApiEnvelope<CurrencyRateStatus>> {
    return this.request('GET', `currency-rate/${encodeURIComponent(currency)}/status`);
  }

  private buildHeaders(path: string, body: Record<string, unknown> | undefined): HeadersInit {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'public-key': this.publicKey,
    };
    if (this.authMode === 'private-key') {
      headers['private-key'] = this.privateKey;
      return headers;
    }
    let signedParams = body;
    if (this.signatureVersion === 2) {
      headers['X-Signature-Version'] = '2';
      const [, query] = path.split('?', 2);
      signedParams = { ...Object.fromEntries(new URLSearchParams(query)), ...body };
    }
    const payload = buildSignedPayload(signedParams, this.publicKey);
    headers.signature = computeSignature(payload, this.privateKey);
    return headers;
  }

  private buildPathWithQuery(path: string, query: InvoiceListQuery): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      params.set(key, String(value));
    }
    const queryString = params.toString();
    return queryString ? `${path}?${queryString}` : path;
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    body?: Record<string, unknown>,
    validateData?: (data: unknown) => data is T,
  ): Promise<ApiEnvelope<T>> {
    const url = `${this.baseUrl}/${path.replace(/^\/+/, '')}`;
    const response = await this.fetchImpl(url, {
      method,
      headers: this.buildHeaders(path, method === 'GET' ? undefined : body),
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    });
    const text = await response.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      throw new PayCryptoApiError('Invalid JSON response', response.status, text);
    }
    const envelope = parsed as ApiEnvelope<unknown> | null;
    if (!response.ok || !envelope || envelope.success !== true) {
      const message =
        (envelope &&
          typeof envelope.data === 'object' &&
          envelope.data !== null &&
          'message' in envelope.data &&
          typeof (envelope.data as { message?: unknown }).message === 'string' &&
          (envelope.data as { message: string }).message) ||
        `HTTP ${response.status}`;
      throw new PayCryptoApiError(message, response.status, parsed);
    }
    if (validateData && !validateData(envelope.data)) {
      throw new PayCryptoApiError(`Invalid ${path} response`, response.status, parsed);
    }
    return envelope as ApiEnvelope<T>;
  }

  private asBody(value: object): Record<string, unknown> {
    return value as Record<string, unknown>;
  }
}
