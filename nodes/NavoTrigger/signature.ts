import { createHmac, timingSafeEqual } from 'crypto';

export const SIGNATURE_HEADER = 'x-trackingmcp-signature';

export function isValidSignature(rawBody: Buffer | string, header: unknown, secret: string): boolean {
	if (typeof header !== 'string' || !header.startsWith('sha256=') || !secret) return false;
	const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
	const received = header.slice('sha256='.length).toLowerCase();
	// Compare bytes, not letters: 64 letters such as "é" are 128 bytes, and timingSafeEqual throws on that.
	const given = Buffer.from(received);
	const wanted = Buffer.from(expected);
	return given.length === wanted.length && timingSafeEqual(given, wanted);
}
