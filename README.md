# PayCrypto Node.js Client

Клиент для платежного API PayCrypto. Поддерживает каталог монет и сетей мерчанта, инвойсы, виджет и курсы валют.

- **NPM:** [paycrypto-node-client](https://www.npmjs.com/package/paycrypto-node-client)
- **GitHub:** [PayCryptoOne/paycrypto-node-client](https://github.com/PayCryptoOne/paycrypto-node-client)

## Установка

```bash
npm i paycrypto-node-client
```

## Инициализация

Ключи передаются в конструктор:

```ts
import { PayCryptoClient } from 'paycrypto-node-client';

const client = new PayCryptoClient({
  publicKey: process.env.PAYCRYPTO_PUBLIC_KEY!,
  privateKey: process.env.PAYCRYPTO_PRIVATE_KEY!,
  baseUrl: process.env.PAYCRYPTO_BASE_URL,
  authMode: 'signature',
});
```

Переменные окружения (по желанию): `PAYCRYPTO_BASE_URL`, `PAYCRYPTO_PUBLIC_KEY`, `PAYCRYPTO_PRIVATE_KEY`.

Поддерживаются ESM (`import`) и CommonJS (`require`), в т.ч. в NestJS и Express.

## Примеры по эндпоинтам

### Доступные монеты и сети — `GET /api/v1/payment-options`

Метод `getPaymentOptions()` возвращает `ApiEnvelope<PaymentOption[]>`. Каталог содержит пары монеты и сети, доступные для приёма платежей по активным кошелькам мерчанта. Параметры запроса отсутствуют. Пустой каталог возвращается как `data: []`.

```ts
const { data: options } = await client.getPaymentOptions();
for (const option of options) {
  console.log(option.cryptocurrency, option.network, option.network_label);
}
```

Поля `icon_url` и `network_icon_url` содержат адреса иконок. Используйте значения из API как есть. Дополнительные поля сохраняются в ответе. Ошибки API и некорректный формат ответа представлены `PayCryptoApiError` с `statusCode` и `responseBody`.

### Создание инвойса — `POST /invoice`

```ts
const option = options[0];
if (!option) throw new Error('Нет доступных способов оплаты');
const { data } = await client.createInvoice({
  amount: 10.5,
  client_reference_id: `order-${Date.now()}`,
  currency: 'USD',
  cryptocurrency: option.cryptocurrency,
  network: option.network,
  metadata: 'my-order',
});
const invoiceId = data.id;
```

### Виджет инвойса — `POST /invoice/widget`

```ts
const { data } = await client.createWidget({
  amount: 7.5,
  client_reference_id: `widget-${Date.now()}`,
  currency: 'USD',
  lang: 'ru-RU',
  widget_description: 'Оплата заказа',
});
console.log(data);
```

### Получить инвойс по ID — `GET /invoice/:id`

```ts
const { data } = await client.getInvoice(invoiceId);
console.log(data);
```

### Список инвойсов — `GET /invoices`

```ts
const { data } = await client.getInvoiceList({
  status: 'paid_all',
  client_reference_id: 'order',
  created_at_from: 1700000000,
  created_at_to: 1700003600,
  sort_by: 'created_at',
  sort_order: 'desc',
  limit: 20,
  offset: 0,
});
console.log(data.items, data.total);
```

### Поиск инвойсов — `GET /invoice?query=`

```ts
const { data } = await client.searchInvoices('order-123');
console.log(data);
```

### Подтверждение оплаты инвойса — `PUT /invoice/confirm/:id`

```ts
const { data } = await client.confirmInvoice(invoiceId, {
  transactionId: paidTransactionId,
});
console.log(data);
```

### Текущий пользователь — `GET /user`

```ts
const { data } = await client.getUser();
console.log(data);
```

### Список курсов — `GET /currency-rate`

```ts
const { data } = await client.getCurrencyRateList();
console.log(data);
```

### Статус курса по валюте — `GET /currency-rate/:currency/status`

```ts
const { data } = await client.getCurrencyRateStatus('USD');
console.log(data);
```

## Миграция с 1.1

- ID инвойса в ответах создания, поиска, списка и просмотра — строковый UUID. Передавайте UUID в `getInvoice()` и `confirmInvoice()`. Если сохранился только числовой ID, найдите инвойс по точному `client_reference_id` через `searchInvoices()` и сохраните UUID из результата. Текущая валидация `GET /invoices` ограничивает фильтр `id` 32 символами. Для точного поиска по UUID используйте `getInvoice()`.
- Заголовок `private-key` устарел и может быть отключён на сервере. Замените `authMode: 'private-key'` на `authMode: 'signature'`. Подпись v1 остаётся режимом по умолчанию. При `signatureVersion: 2` параметры запроса, включая фильтры и пагинацию, также входят в подпись.
- В ответах автоматически оплаченные инвойсы имеют статус `completed`, включая позднюю оплату. Для выборки всех оплаченных инвойсов, включая ручные подтверждения, используйте фильтр `paid_all`.
- Для ручного подтверждения передавайте идентификатор фактической транзакции. API проверяет платёж и может вернуть 4xx при несовпадении суммы, адреса или статуса. Для `back_url` и `cancel_url` используйте публичные HTTP(S) URL без учётных данных. `GET /invoices` отклоняет неизвестные параметры и допускает `limit` от 1 до 100.

```ts
const client = new PayCryptoClient({
  publicKey: process.env.PAYCRYPTO_PUBLIC_KEY!,
  privateKey: process.env.PAYCRYPTO_PRIVATE_KEY!,
  baseUrl: process.env.PAYCRYPTO_BASE_URL,
  authMode: 'signature',
  signatureVersion: 2,
});
const { data: matches } = await client.searchInvoices('order-123');
const invoice = matches.find((item) => item.client_reference_id === 'order-123');
if (invoice) await client.getInvoice(invoice.id);
```

## Проверки

- `npm test` запускает локальные тесты с синтетическими ответами.
- `npm run build` собирает ESM, CommonJS и типы.
- `npm run smoke` делает read-only запрос каталога. Укажите адрес mock или staging API с суффиксом `/api/v1` и тестовые ключи через `PAYCRYPTO_BASE_URL`, `PAYCRYPTO_PUBLIC_KEY` и `PAYCRYPTO_PRIVATE_KEY`. Скрипт выводит количество вариантов оплаты.
- `npm run e2e` создаёт тестовые инвойсы на указанном стенде. Используйте тестового мерчанта с доступной парой монеты и сети. Контракт ручного подтверждения проверяется на mock API.
