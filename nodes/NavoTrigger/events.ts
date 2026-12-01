import type { INodePropertyOptions } from 'n8n-workflow';

export const EVENT_OPTIONS: INodePropertyOptions[] = [
	{ name: 'Container Arrived', value: 'container_arrived' },
	{ name: 'Container Available', value: 'container_available' },
	{ name: 'Container Delivered', value: 'container_delivered' },
	{ name: 'Container Misrouted', value: 'container_misrouted' },
	{ name: 'Customs Hold', value: 'customs_hold' },
	{ name: 'Demurrage Started', value: 'demurrage_started' },
	{ name: 'Demurrage Warning', value: 'demurrage_warning' },
	{ name: 'ETA Changed', value: 'eta_changed' },
	{ name: 'Schedule Disruption', value: 'schedule_disruption' },
	{
		name: 'Shipment Updated',
		value: 'shipment_updated',
		description: 'Any change to status, events, ETA, vessel or route',
	},
	{ name: 'Vessel Departed', value: 'vessel_departed' },
	{ name: 'Vessel Rollover', value: 'vessel_rollover' },
];
