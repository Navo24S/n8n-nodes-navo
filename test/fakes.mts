import type { IDataObject, IHttpRequestOptions } from 'n8n-workflow';

export const CREDENTIALS = {
	apiKey: 'tmcp_test',
	trackingUrl: 'https://tracking.test/v1/',
	ratesUrl: 'https://rates.test/v1/rates',
	schedulesUrl: 'https://schedules.test',
};

export interface FakeOptions {
	params?: Record<string, unknown>;
	respond?: (request: IHttpRequestOptions) => unknown;
	continueOnFail?: boolean;
	staticData?: IDataObject;
	webhookUrl?: string;
}

export function httpError(status: number, body: IDataObject = {}) {
	return Object.assign(new Error(`Request failed with status code ${status}`), {
		response: { status, data: body },
		httpCode: String(status),
	});
}

export function fakeContext(options: FakeOptions = {}) {
	const requests: Array<{ credential: string; request: IHttpRequestOptions }> = [];
	const staticData = options.staticData ?? {};
	const context = {
		requests,
		staticData,
		getNode: () => ({ id: '1', name: 'Navo24', type: 'navo', typeVersion: 1, position: [0, 0], parameters: {} }),
		getInputData: () => [{ json: {} }],
		getCredentials: async () => CREDENTIALS,
		getNodeParameter: (name: string, _index?: unknown, fallback?: unknown) =>
			name in (options.params ?? {}) ? options.params![name] : fallback,
		continueOnFail: () => options.continueOnFail ?? false,
		getWorkflowStaticData: () => staticData,
		getNodeWebhookUrl: () => options.webhookUrl ?? 'https://n8n.example.com/webhook/abc/webhook',
		getWorkflow: () => ({ id: 'wf1' }),
		helpers: {
			httpRequestWithAuthentication: async (credential: string, request: IHttpRequestOptions) => {
				requests.push({ credential, request });
				return options.respond ? options.respond(request) : { ok: true, data: {} };
			},
			returnJsonArray: (data: IDataObject) => [{ json: data }],
		},
	};
	return context;
}
