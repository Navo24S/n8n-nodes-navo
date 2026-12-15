import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
	type JsonObject,
} from 'n8n-workflow';
import { fieldProperties, operationProperties, resourceProperty } from './shared/descriptions';
import { buildOperationCall, MissingValueError } from './shared/requests';
import { navoRequest } from './shared/transport';

export class Navo implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Navo24',
		name: 'navo',
		icon: { light: 'file:../../icons/navo.svg', dark: 'file:../../icons/navo.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Track containers, search sailing schedules and get freight rates with Navo24',
		defaults: { name: 'Navo24' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'navoApi', required: true }],
		properties: [resourceProperty, ...operationProperties, ...fieldProperties],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			try {
				const json = await runOperation.call(this, itemIndex);
				returnData.push({ json, pairedItem: { item: itemIndex } });
			} catch (error) {
				const nodeError = toNodeError.call(this, error, itemIndex);
				if (!this.continueOnFail()) throw nodeError;
				returnData.push({ json: { error: nodeError.message }, pairedItem: { item: itemIndex } });
			}
		}
		return [returnData];
	}
}

async function runOperation(this: IExecuteFunctions, itemIndex: number) {
	const resource = this.getNodeParameter('resource', itemIndex) as string;
	const operation = this.getNodeParameter('operation', itemIndex) as string;
	const getParam = (name: string) => this.getNodeParameter(name, itemIndex, '');
	const call = buildOperationCall(resource, operation, getParam);
	return await navoRequest.call(this, call.service, call.request);
}

function toNodeError(this: IExecuteFunctions, error: Error, itemIndex: number) {
	if (error instanceof MissingValueError) {
		return new NodeOperationError(this.getNode(), error.message, { itemIndex });
	}
	return new NodeApiError(this.getNode(), error as unknown as JsonObject, { itemIndex });
}
