// Live check against a real Navo24 API. Runs only on demand:
//   NAVO_API_KEY=tmcp_... NAVO_TRACKING_URL=https://<tracking-api-host>/v1 NAVO_TEST_CONTAINER=<container-number> npm run test:live
// Skipped unless all three are set. Never point it at production without the owner's go-ahead.
import { describe, expect, test } from 'bun:test';
import type { IDataObject, IExecuteFunctions, IHookFunctions, IHttpRequestOptions } from 'n8n-workflow';
import { Navo } from '../nodes/Navo/Navo.node';
import { NavoTrigger } from '../nodes/NavoTrigger/NavoTrigger.node';

const KEY = process.env.NAVO_API_KEY ?? '';
const CONTAINER = process.env.NAVO_TEST_CONTAINER ?? '';
const credentials = {
	apiKey: KEY,
	trackingUrl: process.env.NAVO_TRACKING_URL ?? '',
	ratesUrl: process.env.NAVO_RATES_URL ?? '',
	schedulesUrl: process.env.NAVO_SCHEDULES_URL ?? '',
};
const SKIP_LIVE = !KEY || !credentials.trackingUrl || !CONTAINER;

async function realRequest(apiKey: string, options: IHttpRequestOptions) {
	const url = new URL(options.url);
	for (const [k, v] of Object.entries(options.qs ?? {})) url.searchParams.set(k, String(v));
	const response = await fetch(url, {
		method: options.method,
		headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
		body: options.body ? JSON.stringify(options.body) : undefined,
	});
	const data = await response.json().catch(() => ({}));
	if (!response.ok) {
		throw Object.assign(new Error(`Request failed with status code ${response.status}`), {
			response: { status: response.status, data },
			httpCode: String(response.status),
		});
	}
	return data;
}

function liveContext(params: Record<string, unknown>, apiKey = KEY, staticData: IDataObject = {}) {
	return {
		staticData,
		getNode: () => ({ id: '1', name: 'Navo24', type: 'navo', typeVersion: 1, position: [0, 0], parameters: {} }),
		getInputData: () => [{ json: {} }],
		getCredentials: async () => ({ ...credentials, apiKey }),
		getNodeParameter: (name: string, _i?: unknown, fallback?: unknown) => (name in params ? params[name] : fallback),
		continueOnFail: () => false,
		getWorkflowStaticData: () => staticData,
		getNodeWebhookUrl: () => 'https://n8n-live-check.invalid/webhook/navo-live-check/webhook',
		getWorkflow: () => ({ id: 'live-check' }),
		helpers: {
			httpRequestWithAuthentication: (_cred: string, options: IHttpRequestOptions) => realRequest(apiKey, options),
		},
	};
}

async function runNode(params: Record<string, unknown>, apiKey = KEY) {
	const output = await new Navo().execute.call(liveContext(params, apiKey) as unknown as IExecuteFunctions);
	return output[0][0].json;
}

describe.skipIf(SKIP_LIVE)('live: Navo24 node', () => {
	test('track a container', async () => {
		const json = await runNode({
			resource: 'container',
			operation: 'track',
			identifier: CONTAINER,
			identifierType: 'container_id',
			additionalFields: {},
		});
		expect(json.id ?? json.container_id ?? json.identifier).toBeTruthy();
	}, 60_000);

	test('get the tracked container', async () => {
		const json = await runNode({ resource: 'container', operation: 'get', identifier: CONTAINER });
		expect(JSON.stringify(json)).toContain(CONTAINER);
	}, 60_000);

	test('a number nobody tracks answers not found', async () => {
		const promise = runNode({ resource: 'container', operation: 'get', identifier: 'ZZZU0000000' });
		await expect(promise).rejects.toMatchObject({ httpCode: '404' });
	}, 60_000);

	test('a wrong key answers authorization failed', async () => {
		const promise = runNode({ resource: 'container', operation: 'get', identifier: CONTAINER }, 'tmcp_wrong_key');
		await expect(promise).rejects.toMatchObject({ httpCode: '401' });
	}, 60_000);

	test.skipIf(!credentials.schedulesUrl)('search schedules', async () => {
		const json = await runNode({
			resource: 'schedule',
			operation: 'search',
			origin: 'CNSHA',
			destination: 'NLRTM',
			additionalFields: {},
		});
		expect(Array.isArray(json.sailings)).toBe(true);
	}, 60_000);

	test.skipIf(!credentials.ratesUrl)('get a rate quote', async () => {
		const json = await runNode({
			resource: 'rate',
			operation: 'getQuote',
			origin: 'CNSHA',
			destination: 'NLRTM',
			transportMode: 'Sea',
			additionalFields: { transportUnit: "40'hc" },
		});
		expect(json).toBeTruthy();
	}, 120_000);
});

describe.skipIf(SKIP_LIVE)('live: Navo24 Trigger subscription', () => {
	test('activation registers a webhook and deactivation removes it', async () => {
		const hooks = new NavoTrigger().webhookMethods.default;
		const context = liveContext({ events: ['shipment_updated'] });
		const asHook = context as unknown as IHookFunctions;
		expect(await hooks.create.call(asHook)).toBe(true);
		expect(context.staticData.webhookId).toBeTruthy();
		expect(String(context.staticData.secret)).toStartWith('whsec_');
		expect(await hooks.checkExists.call(asHook)).toBe(true);
		const webhookId = context.staticData.webhookId;
		expect(await hooks.delete.call(asHook)).toBe(true);
		expect(context.staticData).toEqual({});
		const after = liveContext({}, KEY, { webhookId });
		expect(await hooks.checkExists.call(after as unknown as IHookFunctions)).toBe(false);
	}, 120_000);
});
