import { describe, expect, test } from 'bun:test';
import type { IExecuteFunctions } from 'n8n-workflow';
import { Navo } from '../nodes/Navo/Navo.node';
import { fakeContext, httpError, type FakeOptions } from './fakes.mts';

async function run(options: FakeOptions) {
	const context = fakeContext(options);
	const output = await new Navo().execute.call(context as unknown as IExecuteFunctions);
	return { context, items: output[0] };
}

describe('Navo24 node: container', () => {
	test('track sends a cleaned, upper-case number to the tracking API', async () => {
		const { context } = await run({
			params: {
				resource: 'container',
				operation: 'track',
				identifier: '  mscu1234567 ',
				identifierType: 'container_id',
				additionalFields: { carrierCode: ' mscu ' },
			},
		});
		expect(context.requests).toHaveLength(1);
		const { credential, request } = context.requests[0];
		expect(credential).toBe('navoApi');
		expect(request.method).toBe('POST');
		expect(request.url).toBe('https://tracking.test/v1/containers');
		expect(request.body).toEqual({
			identifier: 'MSCU1234567',
			identifier_type: 'container_id',
			carrier_code: 'MSCU',
		});
	});

	test('get looks the number up and returns the data object as the item', async () => {
		const { context, items } = await run({
			params: { resource: 'container', operation: 'get', identifier: 'abc/1 2' },
			respond: () => ({ ok: true, data: { container_number: 'ABC', status: 'in_transit' }, api_version: 'x' }),
		});
		expect(context.requests[0].request.url).toBe('https://tracking.test/v1/containers/lookup/ABC%2F1%202');
		expect(items[0].json).toEqual({ container_number: 'ABC', status: 'in_transit' });
		expect(items[0].pairedItem).toEqual({ item: 0 });
	});

	test('an empty number fails before any request is sent', async () => {
		const promise = run({ params: { resource: 'container', operation: 'get', identifier: '   ' } });
		await expect(promise).rejects.toThrow('Number is empty');
	});

	test('an API error becomes a node error with the API message', async () => {
		const promise = run({
			params: { resource: 'container', operation: 'get', identifier: 'MSCU1234567' },
			respond: () => {
				throw httpError(401, { ok: false, error: { code: 'UNAUTHORIZED', message: 'Invalid API key' } });
			},
		});
		await expect(promise).rejects.toMatchObject({ name: 'NodeApiError', httpCode: '401' });
	});

	test('with Continue On Fail the error is returned as an item instead', async () => {
		const { items } = await run({
			continueOnFail: true,
			params: { resource: 'container', operation: 'get', identifier: 'MSCU0000000' },
			respond: () => {
				throw httpError(404, { ok: false, error: { code: 'NOT_FOUND', message: 'Container not found' } });
			},
		});
		expect(items).toHaveLength(1);
		expect(typeof items[0].json.error).toBe('string');
	});
});

describe('Navo24 node: schedule and rate', () => {
	test('schedule search sends the lane and options as query to the schedules API', async () => {
		const { context } = await run({
			params: {
				resource: 'schedule',
				operation: 'search',
				origin: 'cnsha',
				destination: 'nlrtm',
				additionalFields: { from: '2026-12-05T00:00:00.000Z', weeks: 8, carrier: 'mscu,maeu' },
			},
		});
		const { request } = context.requests[0];
		expect(request.method).toBe('GET');
		expect(request.url).toBe('https://schedules.test/public/schedules');
		expect(request.qs).toEqual({
			origin: 'CNSHA',
			destination: 'NLRTM',
			from: '2026-12-05',
			weeks: 8,
			carrier: 'MSCU,MAEU',
		});
	});

	test('rate quote leaves out zero weight and volume and empty options', async () => {
		const { context } = await run({
			params: {
				resource: 'rate',
				operation: 'getQuote',
				origin: 'CNSHA',
				destination: 'NLRTM',
				transportMode: 'Sea',
				additionalFields: { weightKg: 0, volumeCbm: 0, transportUnit: "40'hc", shippingType: '' },
			},
		});
		const { request } = context.requests[0];
		expect(request.url).toBe('https://rates.test/v1/rates/quote');
		expect(request.body).toEqual({
			origin: 'CNSHA',
			destination: 'NLRTM',
			transport_mode: 'Sea',
			transport_unit: "40'hc",
		});
	});

	test('rate quote without an origin fails before any request is sent', async () => {
		const promise = run({
			params: { resource: 'rate', operation: 'getQuote', origin: '', destination: 'NLRTM', transportMode: 'Sea' },
		});
		await expect(promise).rejects.toThrow('Origin is empty');
	});
});

describe('Navo24 node: values that reach the API', () => {
	test('rate quote sends weight, volume, day and rate mode each in its own field', async () => {
		const { context } = await run({
			params: {
				resource: 'rate',
				operation: 'getQuote',
				origin: 'CNSHA',
				destination: 'NLRTM',
				transportMode: 'Air',
				additionalFields: { weightKg: 500, volumeCbm: 3, shipmentDate: '2026-12-05T10:00:00.000Z', rateMode: 'live' },
			},
		});
		expect(context.requests[0].request.body).toMatchObject({
			weight_kg: 500,
			volume_cbm: 3,
			shipment_date: '2026-12-05',
			rate_mode: 'live',
		});
	});

	test('an answer whose data is a list is returned whole', async () => {
		const answer = { data: [{ id: 'a' }], total: 1 };
		const { items } = await run({
			params: { resource: 'container', operation: 'get', identifier: 'MSCU1234567' },
			respond: () => answer,
		});
		expect(items[0].json).toEqual(answer);
	});

	test('each output item points back to its own input item', async () => {
		const context = fakeContext({ params: { resource: 'container', operation: 'get', identifier: 'MSCU1234567' } });
		context.getInputData = () => [{ json: {} }, { json: {} }];
		const [items] = await new Navo().execute.call(context as unknown as IExecuteFunctions);
		expect(items.map((item) => item.pairedItem)).toEqual([{ item: 0 }, { item: 1 }]);
	});
});
