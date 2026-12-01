import type { IDataObject } from 'n8n-workflow';
import type { NavoRequest, NavoService } from './transport';

export type GetParam = (name: string) => unknown;

export interface OperationCall {
	service: NavoService;
	request: NavoRequest;
}

type RequestBuilder = (getParam: GetParam) => OperationCall;

function trimmed(value: unknown): string {
	return String(value ?? '').trim();
}

export class MissingValueError extends Error {}

function required(getParam: GetParam, name: string, label: string): string {
	const value = trimmed(getParam(name));
	if (!value) throw new MissingValueError(`${label} is empty. Enter a value or check the expression.`);
	return value;
}

function positive(value: unknown): number | undefined {
	const number = Number(value);
	return number > 0 ? number : undefined;
}

function withoutEmpty(values: IDataObject): IDataObject {
	const result: IDataObject = {};
	for (const [key, value] of Object.entries(values)) {
		if (value !== undefined && value !== null && value !== '') result[key] = value;
	}
	return result;
}

function trackContainer(getParam: GetParam): OperationCall {
	const options = getParam('additionalFields') as IDataObject;
	const body = withoutEmpty({
		identifier: required(getParam, 'identifier', 'Number').toUpperCase(),
		identifier_type: String(getParam('identifierType')),
		carrier_code: trimmed(options.carrierCode).toUpperCase(),
	});
	return { service: 'tracking', request: { method: 'POST', path: '/containers', body } };
}

function getContainer(getParam: GetParam): OperationCall {
	const identifier = encodeURIComponent(required(getParam, 'identifier', 'Number').toUpperCase());
	return { service: 'tracking', request: { method: 'GET', path: `/containers/lookup/${identifier}` } };
}

function searchSchedules(getParam: GetParam): OperationCall {
	const options = getParam('additionalFields') as IDataObject;
	const qs = withoutEmpty({
		origin: required(getParam, 'origin', 'Origin').toUpperCase(),
		destination: required(getParam, 'destination', 'Destination').toUpperCase(),
		from: trimmed(options.from).slice(0, 10),
		weeks: options.weeks,
		carrier: trimmed(options.carrier).toUpperCase(),
	});
	return { service: 'schedules', request: { method: 'GET', path: '/public/schedules', qs } };
}

function getRateQuote(getParam: GetParam): OperationCall {
	const options = getParam('additionalFields') as IDataObject;
	const body = withoutEmpty({
		origin: required(getParam, 'origin', 'Origin'),
		destination: required(getParam, 'destination', 'Destination'),
		transport_mode: String(getParam('transportMode')),
		shipping_type: options.shippingType,
		transport_unit: options.transportUnit,
		weight_kg: positive(options.weightKg),
		volume_cbm: positive(options.volumeCbm),
		shipment_date: trimmed(options.shipmentDate).slice(0, 10),
		rate_mode: options.rateMode,
	});
	return { service: 'rates', request: { method: 'POST', path: '/quote', body } };
}

const BUILDERS: Record<string, RequestBuilder> = {
	'container:track': trackContainer,
	'container:get': getContainer,
	'schedule:search': searchSchedules,
	'rate:getQuote': getRateQuote,
};

export function buildOperationCall(resource: string, operation: string, getParam: GetParam): OperationCall {
	const builder = BUILDERS[`${resource}:${operation}`];
	if (!builder) throw new Error(`The operation "${operation}" is not supported for "${resource}"`);
	return builder(getParam);
}
