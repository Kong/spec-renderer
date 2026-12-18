import type { IHttpOperation, IMediaTypeContent } from '@stoplight/types'
import { NodeType } from '@stoplight/types'
import { SpecVersion } from '@/stoplight/elements'
import type { NodeExample, ServiceNode } from '@/types'

type RawObject = Record<string, any>

const isPlainObject = (value: unknown): value is RawObject =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

/**
 * Copies the OpenAPI 3.2 Example Object fields `dataValue` and `serializedValue` from the raw
 * media type object onto the examples Stoplight produced for it.
 *
 * Stoplight builds a media type's examples as: one synthetic `default` entry first (from the media
 * type's `example`, or its schema's `examples[0]`) when there is one, then one entry per plain-object
 * member of `examples`, in order. The entries that come from `examples` are therefore always the
 * last N, so they are matched by position from the end, with the key as a guard.
 */
const copyExampleFields = (content: IMediaTypeContent, rawMedia: unknown): void => {
  if (!isPlainObject(rawMedia) || !isPlainObject(rawMedia.examples) || !Array.isArray(content.examples)) {
    return
  }

  const rawExamples = Object.entries(rawMedia.examples).filter(([, example]) => isPlainObject(example))
  const offset = content.examples.length - rawExamples.length
  if (offset < 0) {
    return
  }

  rawExamples.forEach(([key, rawExample], index) => {
    const example = content.examples![offset + index] as NodeExample | undefined
    if (!example || example.key !== key) {
      return
    }
    if (rawExample.dataValue !== undefined) {
      example.dataValue = rawExample.dataValue
    }
    if (typeof rawExample.serializedValue === 'string') {
      example.serializedValue = rawExample.serializedValue
    }
  })
}

const copyContentFields = (contents: IMediaTypeContent[] | undefined, rawContent: unknown): void => {
  if (!Array.isArray(contents) || !isPlainObject(rawContent)) {
    return
  }
  contents.forEach(content => copyExampleFields(content, rawContent[content.mediaType]))
}

/**
 * Copies the 3.2 fields for one operation (request body and responses), then for its callbacks.
 */
const copyOperationFields = (operation: Partial<Pick<IHttpOperation, 'request' | 'responses' | 'callbacks'>>, rawOperation: unknown): void => {
  if (!isPlainObject(rawOperation)) {
    return
  }

  copyContentFields(operation.request?.body?.contents, rawOperation.requestBody?.content)

  operation.responses?.forEach(response => {
    copyContentFields(response.contents, rawOperation.responses?.[response.code]?.content)
  })

  operation.callbacks?.forEach(callback => {
    if ('method' in callback && 'path' in callback) {
      copyOperationFields(callback, rawOperation.callbacks?.[callback.key]?.[callback.path]?.[callback.method])
    }
  })
}

/**
 * Restores the OpenAPI 3.2 fields that Stoplight's transform drops, by copying them from the
 * dereferenced spec document onto the transformed service node:
 * - `dataValue` and `serializedValue` on media type examples, for operations, webhooks and callbacks.
 *
 * Runs only for 3.2 documents, so 3.0 and 3.1 specs are left exactly as Stoplight produced them.
 * Mutates `serviceNode` in place; it must be the caller's request-local parse result, never shared state.
 *
 * @param serviceNode the result of `transformOasToServiceNode`
 * @param document the dereferenced spec document the service node was built from
 */
export const applyOas32MediaTypeFields = (serviceNode: ServiceNode | undefined, document: RawObject | undefined): void => {
  if (!serviceNode || !document || serviceNode.specVersion !== SpecVersion.OAS32) {
    return
  }

  for (const child of serviceNode.children ?? []) {
    if (child.type === NodeType.HttpOperation) {
      copyOperationFields(child.data, document.paths?.[child.data.path]?.[child.data.method])
    } else if (child.type === NodeType.HttpWebhook) {
      copyOperationFields(child.data, document.webhooks?.[child.data.name]?.[child.data.method])
    }
  }
}
