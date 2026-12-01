import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
} from 'n8n-workflow';

export type NavoService = 'tracking' | 'rates' | 'schedules';

export interface NavoRequest {
	method: IHttpRequestMethods;
	path: string;
	body?: IDataObject;
	qs?: IDataObject;
}

type NavoContext = IExecuteFunctions | IHookFunctions;

const URL_FIELD: Record<NavoService, string> = {
	tracking: 'trackingUrl',
	rates: 'ratesUrl',
	schedules: 'schedulesUrl',
};

export function joinUrl(baseUrl: string, path: string): string {
	return baseUrl.replace(/\/+$/, '') + path;
}

export function unwrapData(response: unknown): IDataObject {
	const body = (response ?? {}) as IDataObject;
	const data = body.data;
	if (data && typeof data === 'object' && !Array.isArray(data)) return data as IDataObject;
	return body;
}

export async function navoRequest(
	this: NavoContext,
	service: NavoService,
	request: NavoRequest,
): Promise<IDataObject> {
	const credentials = await this.getCredentials('navoApi');
	const options: IHttpRequestOptions = {
		method: request.method,
		url: joinUrl(String(credentials[URL_FIELD[service]]), request.path),
		body: request.body,
		qs: request.qs,
		json: true,
	};
	const response = await this.helpers.httpRequestWithAuthentication.call(this, 'navoApi', options);
	return unwrapData(response);
}
