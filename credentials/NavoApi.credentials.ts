import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class NavoApi implements ICredentialType {
	name = 'navoApi';

	displayName = 'Navo24 API';

	icon: Icon = { light: 'file:../icons/navo.svg', dark: 'file:../icons/navo.dark.svg' };

	documentationUrl = 'https://navo24.com/developers/guides/connect-n8n/';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Your Navo24 API key. It starts with tmcp_.',
		},
		{
			displayName: 'Tracking API URL',
			name: 'trackingUrl',
			type: 'string',
			default: 'https://api.navo24.com/v1/tracking',
			description: 'Change only to point at a test environment',
		},
		{
			displayName: 'Rates API URL',
			name: 'ratesUrl',
			type: 'string',
			default: 'https://api.navo24.com/v1/rates',
			description: 'Change only to point at a test environment',
		},
		{
			displayName: 'Schedules API URL',
			name: 'schedulesUrl',
			type: 'string',
			default: 'https://api.schedulesmcp.com',
			description:
				'This host belongs to Navo24. Sailing schedules run as a separate Navo24 service, SchedulesMCP, on its own domain. Change only to point at a test environment.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.trackingUrl.replace(/\\/+$/, "")}}',
			url: '/containers/summary',
			method: 'GET',
		},
	};
}
