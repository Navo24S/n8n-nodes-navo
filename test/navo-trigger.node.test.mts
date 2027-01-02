import { describe, expect, test } from 'bun:test';
import { createHmac } from 'crypto';
import type { IHookFunctions, IWebhookFunctions } from 'n8n-workflow';
import { NavoTrigger } from '../nodes/NavoTrigger/NavoTrigger.node';
import { isValidSignature } from '../nodes/NavoTrigger/signature';
import { fakeContext, httpError, type FakeOptions } from './fakes.mts';

const SECRET = 'whsec_test';
const hooks = new NavoTrigger().webhookMethods.default;

function hookContext(options: FakeOptions) {
	const context = fakeContext({ params: { events: ['shipment_updated'] }, ...options });
	return { context, asHook: context as unknown as IHookFunctions };
}

function sign(body: string, secret = SECRET) {
	return 'sha256=' + createHmac('sha256', secret).update(body).digest('hex');
}

function delivery(body: object, signature?: string) {
	const raw = JSON.stringify(body);
	const response = { statusCode: 200, sent: '' };
	const context = {
		...fakeContext({ staticData: { webhookId: 'wh_1', secret: SECRET } }),
		getHeaderData: () => ({ 'x-trackingmcp-signature': signature ?? sign(raw) }),
		getRequestObject: () => ({ rawBody: Buffer.from(raw) }),
		getBodyData: () => body,
		getResponseObject: () => ({
			status(code: number) {
				response.statusCode = code;
				return this;
			},
			send(text: string) {
				response.sent = text;
				return this;
			},
			end() {},
		}),
	};
	return { response, run: () => new NavoTrigger().webhook.call(context as unknown as IWebhookFunctions) };
}

describe('Navo24 Trigger: subscription', () => {
	test('create registers the n8n URL for the chosen events and keeps id and secret', async () => {
		const { context, asHook } = hookContext({
			respond: () => ({ ok: true, data: { id: 'wh_9', secret: 'whsec_new', url: 'x' } }),
		});
		expect(await hooks.create.call(asHook)).toBe(true);
		const { request } = context.requests[0];
		expect(request.method).toBe('POST');
		expect(request.url).toBe('https://tracking.test/v1/webhooks');
		expect(request.body).toMatchObject({
			url: 'https://n8n.example.com/webhook/abc/webhook',
			event_types: ['shipment_updated'],
		});
		expect(context.staticData).toEqual({ webhookId: 'wh_9', secret: 'whsec_new' });
	});

	test('create at the webhook limit explains what to do', async () => {
		const { asHook } = hookContext({
			respond: () => {
				throw httpError(409, { ok: false, error: { code: 'WEBHOOK_ENDPOINT_LIMIT', message: 'limit' } });
			},
		});
		await expect(hooks.create.call(asHook)).rejects.toMatchObject({
			name: 'NodeApiError',
			message: expect.stringContaining('used all its active webhooks'),
		});
	});

	test('checkExists is false when nothing was registered yet', async () => {
		const { context, asHook } = hookContext({});
		expect(await hooks.checkExists.call(asHook)).toBe(false);
		expect(context.requests).toHaveLength(0);
	});

	test('checkExists is true only for the same URL', async () => {
		const same = hookContext({
			staticData: { webhookId: 'wh_1' },
			respond: () => ({ ok: true, data: { id: 'wh_1', url: 'https://n8n.example.com/webhook/abc/webhook', active: true } }),
		});
		expect(await hooks.checkExists.call(same.asHook)).toBe(true);
		const moved = hookContext({
			staticData: { webhookId: 'wh_1' },
			respond: () => ({ ok: true, data: { id: 'wh_1', url: 'https://old.example.com/hook', active: true } }),
		});
		expect(await hooks.checkExists.call(moved.asHook)).toBe(false);
	});

	test('checkExists forgets a webhook that was deleted on the Navo24 side', async () => {
		const { context, asHook } = hookContext({
			staticData: { webhookId: 'wh_1', secret: SECRET },
			respond: () => {
				throw httpError(404);
			},
		});
		expect(await hooks.checkExists.call(asHook)).toBe(false);
		expect(context.staticData).toEqual({});
	});

	test('delete removes the webhook and tolerates one that is already gone', async () => {
		const { context, asHook } = hookContext({
			staticData: { webhookId: 'wh_1', secret: SECRET },
			respond: () => {
				throw httpError(404);
			},
		});
		expect(await hooks.delete.call(asHook)).toBe(true);
		expect(context.requests[0].request).toMatchObject({
			method: 'DELETE',
			url: 'https://tracking.test/v1/webhooks/wh_1',
		});
		expect(context.staticData).toEqual({});
	});

	test('delete passes on other errors so the webhook is not silently left behind', async () => {
		const { asHook } = hookContext({
			staticData: { webhookId: 'wh_1', secret: SECRET },
			respond: () => {
				throw httpError(500);
			},
		});
		await expect(hooks.delete.call(asHook)).rejects.toMatchObject({ name: 'NodeApiError' });
	});
});

describe('Navo24 Trigger: deliveries', () => {
	const event = { id: 'evt_1', type: 'shipment_updated', data: { identifier: 'MSCU1234567' } };

	test('a correctly signed delivery starts the workflow with the event', async () => {
		const result = await delivery(event).run();
		expect(result.workflowData).toEqual([[{ json: event }]]);
	});

	test('a delivery with a wrong signature is refused and starts nothing', async () => {
		const { response, run } = delivery(event, sign('other body'));
		const result = await run();
		expect(result).toEqual({ noWebhookResponse: true });
		expect(response.statusCode).toBe(401);
	});

	test('a delivery without a signature is refused', async () => {
		const { response, run } = delivery(event, '');
		expect((await run()).workflowData).toBeUndefined();
		expect(response.statusCode).toBe(401);
	});

	test('a test ping is acknowledged without starting the workflow', async () => {
		const result = await delivery({ id: 'evt_2', type: 'ping', data: {} }).run();
		expect(result).toEqual({ webhookResponse: 'ok' });
	});
});

describe('Navo24 Trigger: edges', () => {
	const event = { id: 'evt_3', type: 'shipment_updated', data: {} };

	test('an inactive webhook counts as missing', async () => {
		const { asHook } = hookContext({
			staticData: { webhookId: 'wh_1' },
			respond: () => ({ ok: true, data: { url: 'https://n8n.example.com/webhook/abc/webhook', active: false } }),
		});
		expect(await hooks.checkExists.call(asHook)).toBe(false);
	});

	test('an error that carries only an HTTP code is read as that status', async () => {
		const { asHook } = hookContext({
			staticData: { webhookId: 'wh_1', secret: SECRET },
			respond: () => {
				throw Object.assign(new Error('gone'), { httpCode: '404' });
			},
		});
		expect(await hooks.delete.call(asHook)).toBe(true);
	});

	test('the signature may be written in upper case', () => {
		const signature = 'sha256=' + sign('body').slice('sha256='.length).toUpperCase();
		expect(isValidSignature('body', signature, SECRET)).toBe(true);
	});

	test('without a stored secret nothing is accepted, even a matching signature', async () => {
		expect(isValidSignature(JSON.stringify(event), sign(JSON.stringify(event), ''), '')).toBe(false);
	});
});
