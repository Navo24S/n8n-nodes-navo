import type { INodeProperties } from 'n8n-workflow';

const showFor = (resource: string, operation: string[]) => ({ show: { resource: [resource], operation } });

export const resourceProperty: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: [
		{ name: 'Container', value: 'container' },
		{ name: 'Rate', value: 'rate' },
		{ name: 'Schedule', value: 'schedule' },
	],
	default: 'container',
};

export const operationProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['container'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Get status, route, ETA and events of a tracked container',
				action: 'Get a container',
			},
			{
				name: 'Track',
				value: 'track',
				description: 'Start tracking a container, bill of lading or booking',
				action: 'Track a container',
			},
		],
		default: 'get',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['schedule'] } },
		options: [
			{
				name: 'Search',
				value: 'search',
				description: 'Find upcoming sailings between two ports',
				action: 'Search schedules',
			},
		],
		default: 'search',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['rate'] } },
		options: [
			{
				name: 'Get Quote',
				value: 'getQuote',
				description: 'Get freight rate quotes for a lane',
				action: 'Get a rate quote',
			},
		],
		default: 'getQuote',
	},
];

const containerFields: INodeProperties[] = [
	{
		displayName: 'Number',
		name: 'identifier',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'MSCU1234567',
		description: 'Container number, bill of lading or booking number',
		displayOptions: showFor('container', ['get', 'track']),
	},
	{
		displayName: 'Number Type',
		name: 'identifierType',
		type: 'options',
		options: [
			{ name: 'Container Number', value: 'container_id' },
			{ name: 'Bill of Lading', value: 'bill_of_lading' },
			{ name: 'Booking Number', value: 'booking' },
		],
		default: 'container_id',
		displayOptions: showFor('container', ['track']),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: showFor('container', ['track']),
		options: [
			{
				displayName: 'Carrier SCAC',
				name: 'carrierCode',
				type: 'string',
				default: '',
				placeholder: 'MSCU',
				description: 'Shipping line code. Leave empty to detect it from the container number.',
			},
		],
	},
];

const laneFields = (resource: string, operation: string): INodeProperties[] => [
	{
		displayName: 'Origin',
		name: 'origin',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'CNSHA',
		description: 'Origin port UN/LOCODE',
		displayOptions: showFor(resource, [operation]),
	},
	{
		displayName: 'Destination',
		name: 'destination',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'NLRTM',
		description: 'Destination port UN/LOCODE',
		displayOptions: showFor(resource, [operation]),
	},
];

const scheduleFields: INodeProperties[] = [
	...laneFields('schedule', 'search'),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: showFor('schedule', ['search']),
		options: [
			{
				displayName: 'Carrier SCAC',
				name: 'carrier',
				type: 'string',
				default: '',
				placeholder: 'MSCU,MAEU',
				description: 'One or more shipping line codes, comma-separated. Leave empty for all lines.',
			},
			{
				displayName: 'From Date',
				name: 'from',
				type: 'dateTime',
				default: '',
				description: 'First departure date to include. Defaults to today.',
			},
			{
				displayName: 'Weeks',
				name: 'weeks',
				type: 'options',
				options: [
					{ name: '4 Weeks', value: 4 },
					{ name: '8 Weeks', value: 8 },
					{ name: '12 Weeks', value: 12 },
				],
				default: 4,
				description: 'How many weeks of sailings to return',
			},
		],
	},
];

const rateFields: INodeProperties[] = [
	...laneFields('rate', 'getQuote'),
	{
		displayName: 'Transport Mode',
		name: 'transportMode',
		type: 'options',
		options: [
			{ name: 'Air', value: 'Air' },
			{ name: 'Rail', value: 'Rail' },
			{ name: 'Road', value: 'Road' },
			{ name: 'Sea', value: 'Sea' },
		],
		default: 'Sea',
		displayOptions: showFor('rate', ['getQuote']),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: showFor('rate', ['getQuote']),
		options: [
			{
				displayName: 'Rate Mode',
				name: 'rateMode',
				type: 'options',
				options: [
					{ name: 'All', value: 'all', description: 'Live and indicative quotes' },
					{ name: 'Live Only', value: 'live', description: 'Bookable quotes only' },
					{ name: 'Indicative Only', value: 'freight_index', description: 'Indices and market estimates' },
				],
				default: 'all',
			},
			{
				displayName: 'Shipment Date',
				name: 'shipmentDate',
				type: 'dateTime',
				default: '',
				description: 'Cargo ready date. Defaults to today.',
			},
			{
				displayName: 'Shipping Type',
				name: 'shippingType',
				type: 'string',
				default: '',
				placeholder: 'FCL',
				description: 'Sea: FCL, LCL, Bulk or RoRo. Air: Aircargo. Road: FTL or LTL. Rail: FCL.',
			},
			{
				displayName: 'Transport Unit',
				name: 'transportUnit',
				type: 'string',
				default: '',
				placeholder: "40'hc",
				description: "Container or vehicle type, for example 20'st, 40'hc or Truck",
			},
			{
				displayName: 'Volume (CBM)',
				name: 'volumeCbm',
				type: 'number',
				default: 0,
				description: 'Total volume. Required for Sea LCL and air cargo.',
			},
			{
				displayName: 'Weight (Kg)',
				name: 'weightKg',
				type: 'number',
				default: 0,
				description: 'Gross weight. Required for Sea LCL, air cargo and road part loads.',
			},
		],
	},
];

export const fieldProperties: INodeProperties[] = [...containerFields, ...scheduleFields, ...rateFields];
