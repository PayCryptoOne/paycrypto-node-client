export type AuthMode = 'signature' | 'private-key';
export type InvoiceListSortBy = 'created_at' | 'expire_at' | 'final_amount' | 'status' | 'client_reference_id';
export type InvoiceListSortOrder = 'asc' | 'desc';

export interface PayCryptoClientOptions {
  publicKey: string;
  privateKey: string;
  baseUrl?: string;
  authMode?: AuthMode;
  signatureVersion?: 1 | 2;
  fetchImpl?: typeof fetch;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export interface PaymentOption {
  cryptocurrency: string;
  network: string;
  network_label: string;
  icon_url: string;
  network_icon_url: string;
}

export interface MerchantUser {
  id: string;
  status: string;
  balance: number;
  currency: string;
}

export interface CurrencyRateListItem {
  currency: string;
  rate: number;
  status: 'enabled' | 'disabled';
}

export interface CurrencyRateStatus {
  status: CurrencyRateListItem['status'] | 'not_supported';
  rate: number | null;
}

export interface CreateInvoicePayload {
  amount: number;
  client_reference_id: string;
  currency?: string;
  cryptocurrency?: string;
  network?: string;
  metadata?: string;
  back_url?: string;
  cancel_url?: string;
}

export interface CreateWidgetPayload extends CreateInvoicePayload {
  widget_description?: string;
  lang?: string;
}

export interface ConfirmInvoicePayload {
  transactionId: string;
}

export interface CreateInvoiceResult {
  id: string;
  final_amount: string;
  cryptocurrency: string;
  network: string;
  wallet: string;
  expire_at: number;
}

export interface CreateWidgetResult extends CreateInvoiceResult {
  widget_url: string;
}

export interface InvoiceListQuery {
  id?: string;
  status?: string;
  currency?: string;
  network?: string;
  client_reference_id?: string;
  transaction_id?: string;
  created_at_from?: number;
  created_at_to?: number;
  expire_at_from?: number;
  expire_at_to?: number;
  sort_by?: InvoiceListSortBy;
  sort_order?: InvoiceListSortOrder;
  limit?: number;
  offset?: number;
}

export interface InvoiceDetail {
  id: string;
  cryptocurrency: string;
  network: string;
  wallet: string;
  payer_wallet: string | null;
  transaction_id: string | null;
  transaction_explorer_url: string | null;
  final_amount: number;
  requested_amount: string;
  status: string;
  client_reference_id: string;
  metadata: string | null;
  created_at: number;
  paid_at: number | null;
  expire_at: number;
}

export interface InvoiceSearchItem extends InvoiceDetail {
  source_currency: string | null;
}

export interface ConfirmInvoiceResult extends InvoiceSearchItem {
  source_amount: string | null;
}

export interface InvoiceListItem extends ConfirmInvoiceResult {
  merchant_id: string;
  merchant_name: string | null;
  payment_amount: string | null;
}

export interface InvoiceListResult {
  items: InvoiceListItem[];
  total: number;
  limit: number;
  offset: number;
}
