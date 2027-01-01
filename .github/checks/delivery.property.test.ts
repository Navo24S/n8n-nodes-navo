// Rules over what starts a workflow and what is put into a request address.
import { test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { buildOperationCall, MissingValueError } from '../../nodes/Navo/shared/requests'
import { isValidSignature } from '../../nodes/NavoTrigger/signature'
import { forAll } from './property.mjs'

type Rand = { int: (min: number, max: number) => number; pick: <T>(values: T[]) => T; bool: () => boolean; text: (max?: number, alphabet?: string) => string }

const sign = (body: string, secret: string) => createHmac('sha256', secret).update(body).digest('hex')

test('only the signature of this body with this secret is accepted, and rubbish never throws', () => {
  // Headers here are plain ASCII. Other letters of the same length are an open defect.
  const make = (r: Rand) => {
    const body = r.text(30)
    const secret = r.pick(['', 'whsec_a', r.text(8)])
    const good = 'sha256=' + sign(body, secret)
    const header = r.pick<unknown>([good, good.slice(0, -1), good + '0', 'sha256=' + sign(body + 'x', secret),
      'sha256=' + sign(body, secret + 'x'), sign(body, secret), r.text(20), undefined, 7, [good]])
    return { body, secret, header, good }
  }
  forAll(make, ({ body, secret, header, good }: ReturnType<typeof make>) => {
    const accepted = isValidSignature(body, header, secret)
    return accepted === (secret !== '' && header === good)
  })
})

test('a container number can never change the request path', () => {
  forAll((r: Rand) => r.pick(['', '/', '../', '?', '#', ' ', '%2e']) + r.text(20), (identifier: string) => {
    try {
      const { request } = buildOperationCall('container', 'get', () => identifier)
      const url = new URL('https://api.test/v1/tracking' + request.path)
      return !url.search && !url.hash && /^\/containers\/lookup\/[^/?#]*$/.test(request.path)
    } catch (error) {
      return error instanceof MissingValueError || error instanceof URIError
    }
  })
})
