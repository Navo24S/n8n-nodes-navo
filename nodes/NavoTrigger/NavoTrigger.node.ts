import {
	NodeApiError,
	NodeConnectionTypes,
	type IDataObject,
	type IHookFunctions,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
	type JsonObject,
} from 'n8n-workflow';
import { navoRequest } from '../Navo/shared/transport';
import { EVENT_OPTIONS } from './events';
import { isValidSignature, SIGNATURE_HEADER } from './signature';

const WEBHOOK_LIMIT_MESSAGE =
	'Your Navo24 account has used all its active webhooks. Deactivate a workflow with a Navo24 Trigger or delete an unused webhook, then try again.';

export class NavoTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Navo24 Trigger',
		name: 'navoTrigger',
		icon: { light: 'file:../../icons/navo.svg', dark: 'file:../../icons/navo.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when a tracked Navo24 shipment changes',
		defaults: { name: 'Navo24 Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'navoApi', required: true }],
		webhooks: [{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' }],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: EVENT_OPTIONS,
				default: ['shipment_updated'],
				description: 'Shipment events that start the workflow',
			},
		],
	};

	webhookMethods = {
		default: {
			checkExists,
			create: createSubscription,
			delete: deleteSubscription,
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const secret = String(this.getWorkflowStaticData('node').secret ?? '');
		const header = this.getHeaderData()[SIGNATURE_HEADER];
		if (!isValidSignature(this.getRequestObject().rawBody, header, secret)) {
			this.getResponseObject().status(401).send('Invalid signature').end();
			return { noWebhookResponse: true };
		}
		const body = this.getBodyData();
		if (body.type === 'ping') return { webhookResponse: 'ok' };
		return { workflowData: [this.helpers.returnJsonArray(body)] };
	}
}

async function checkExists(this: IHookFunctions): Promise<boolean> {
	const staticData = this.getWorkflowStaticData('node');
	if (!staticData.webhookId) return false;
	try {
		const endpoint = await navoRequest.call(this, 'tracking', {
			method: 'GET',
			path: `/webhooks/${staticData.webhookId}`,
		});
		return endpoint.url === this.getNodeWebhookUrl('default') && endpoint.active !== false;
	} catch (error) {
		if (httpStatus(error) !== 404) throw new NodeApiError(this.getNode(), error as JsonObject);
		clearSubscription(staticData);
		return false;
	}
}

async function createSubscription(this: IHookFunctions): Promise<boolean> {
	const body: IDataObject = {
		url: this.getNodeWebhookUrl('default'),
		event_types: this.getNodeParameter('events') as string[],
		description: `n8n workflow ${this.getWorkflow().id ?? ''}`.trim(),
	};
	try {
		const endpoint = await navoRequest.call(this, 'tracking', { method: 'POST', path: '/webhooks', body });
		const staticData = this.getWorkflowStaticData('node');
		staticData.webhookId = endpoint.id;
		staticData.secret = endpoint.secret;
		return true;
	} catch (error) {
		const message = httpStatus(error) === 409 ? WEBHOOK_LIMIT_MESSAGE : undefined;
		throw new NodeApiError(this.getNode(), error as JsonObject, { message });
	}
}

async function deleteSubscription(this: IHookFunctions): Promise<boolean> {
	const staticData = this.getWorkflowStaticData('node');
	if (!staticData.webhookId) return true;
	try {
		await navoRequest.call(this, 'tracking', { method: 'DELETE', path: `/webhooks/${staticData.webhookId}` });
	} catch (error) {
		if (httpStatus(error) !== 404) throw new NodeApiError(this.getNode(), error as JsonObject);
	}
	clearSubscription(staticData);
	return true;
}

function clearSubscription(staticData: IDataObject): void {
	delete staticData.webhookId;
	delete staticData.secret;
}

function httpStatus(error: unknown): number | undefined {
	const err = error as { httpCode?: string; response?: { status?: number }; statusCode?: number };
	return err.response?.status ?? err.statusCode ?? (err.httpCode ? Number(err.httpCode) : undefined);
}
