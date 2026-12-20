import { describe, it, expect } from 'vitest'
import composables from '@/composables'
import type { IHttpCallbackOperation, IHttpOperation, IHttpWebhookOperation } from '@stoplight/types'
import type { NodeExample, ServiceNode } from '@/types'

const parse = async (specText: string): Promise<ServiceNode> => {
  const { parseSpecDocument } = composables.useSchemaParser()
  const { parsedDocument } = await parseSpecDocument(specText)
  return parsedDocument as ServiceNode
}

const operationData = (doc: ServiceNode, method: string): IHttpOperation =>
  doc.children.find(child => child.type === 'http_operation' && child.data.method === method)!.data as IHttpOperation

const exampleFields = (examples: unknown[] | undefined) =>
  (examples as NodeExample[] | undefined)?.map(({ key, value, dataValue, serializedValue }) => ({ key, value, dataValue, serializedValue }))

const spec = (openapi: string) => `
openapi: ${openapi}
info:
  title: Examples API
  version: 1.0.0
paths:
  /beers:
    post:
      requestBody:
        content:
          application/x-www-form-urlencoded:
            schema:
              type: object
            examples:
              beer:
                summary: A form-encoded beer
                dataValue:
                  name: Hazy IPA
                  abv: 6.5
                serializedValue: name=Hazy+IPA&abv=6.5
          application/json:
            schema:
              type: object
            examples:
              shared:
                $ref: '#/components/examples/SharedBeer'
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                type: object
              example:
                legacy: true
              examples:
                data:
                  dataValue:
                    name: Hazy IPA
                old:
                  value:
                    name: Old style
                ignored: not an example object
                raw:
                  serializedValue: '{"name":"Hazy IPA"}'
      callbacks:
        onBrewed:
          '{$request.body#/callbackUrl}':
            post:
              requestBody:
                content:
                  application/json:
                    examples:
                      brewed:
                        dataValue:
                          status: brewed
              responses:
                '204':
                  description: No content
webhooks:
  beerTapped:
    post:
      requestBody:
        content:
          application/json:
            examples:
              tapped:
                serializedValue: '{"tapped":true}'
      responses:
        '200':
          description: OK
components:
  examples:
    SharedBeer:
      dataValue:
        name: Shared IPA
`

describe('applyOas32MediaTypeFields', () => {
  it('copies dataValue and serializedValue onto request body examples', async () => {
    const operation = operationData(await parse(spec('3.2.0')), 'post')
    const [form, json] = operation.request!.body!.contents!

    expect(exampleFields(form!.examples)).toEqual([
      { key: 'beer', value: undefined, dataValue: { name: 'Hazy IPA', abv: 6.5 }, serializedValue: 'name=Hazy+IPA&abv=6.5' },
    ])
    // a $ref'd example is copied from the referenced Example Object
    expect(exampleFields(json!.examples)).toEqual([
      { key: 'shared', value: undefined, dataValue: { name: 'Shared IPA' }, serializedValue: undefined },
    ])
  })

  it('matches response examples by position after the synthetic default example, skipping non-objects', async () => {
    const operation = operationData(await parse(spec('3.2.0')), 'post')

    expect(exampleFields(operation.responses[0]!.contents![0]!.examples)).toEqual([
      // from the media type's `example`, left as Stoplight produced it
      { key: 'default', value: { legacy: true }, dataValue: undefined, serializedValue: undefined },
      { key: 'data', value: undefined, dataValue: { name: 'Hazy IPA' }, serializedValue: undefined },
      { key: 'old', value: { name: 'Old style' }, dataValue: undefined, serializedValue: undefined },
      { key: 'raw', value: undefined, dataValue: undefined, serializedValue: '{"name":"Hazy IPA"}' },
    ])
  })

  it('copies the fields for callbacks and webhooks', async () => {
    const doc = await parse(spec('3.2.0'))

    const callback = operationData(doc, 'post').callbacks![0] as IHttpCallbackOperation
    expect(exampleFields(callback.request!.body!.contents![0]!.examples)).toEqual([
      { key: 'brewed', value: undefined, dataValue: { status: 'brewed' }, serializedValue: undefined },
    ])

    const webhook = doc.children.find(child => child.type === 'http_webhook')!.data as IHttpWebhookOperation
    expect(exampleFields(webhook.request!.body!.contents![0]!.examples)).toEqual([
      { key: 'tapped', value: undefined, dataValue: undefined, serializedValue: '{"tapped":true}' },
    ])
  })

  it('leaves 3.1 documents exactly as Stoplight produced them', async () => {
    const operation = operationData(await parse(spec('3.1.0')), 'post')
    const examples = operation.request!.body!.contents![0]!.examples as NodeExample[]

    expect(examples[0]).not.toHaveProperty('dataValue')
    expect(examples[0]).not.toHaveProperty('serializedValue')
  })
})
