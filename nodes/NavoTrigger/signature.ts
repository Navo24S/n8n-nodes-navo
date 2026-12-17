import { createHmac, timingSafeEqual } from 'crypto';

export const SIGNATURE_HEADER = 'x-trackingmcp-signature';

export function isValidSignature(rawBody: Buffer | string, header: unknown, secret: string): boolean {
	if (typeof header !== 'string' || !header.startsWith('sha256=') || !secret) return false;
	const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
	const received = header.slice('sha256='.length).toLowerCase();
	if (received.length !== expected.length) return false;
	return timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}
