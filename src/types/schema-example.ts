import type { INodeExample } from '@stoplight/types'

/**
 * Represents an example item in a schema.
 */
export interface SchemaExampleItem {
  key: string
  label: string
  value: unknown
}

/**
 * A media type example as the renderer reads it: Stoplight's example, plus the OpenAPI 3.2
 * Example Object fields that Stoplight drops and `applyOas32MediaTypeFields` copies back.
 */
export type NodeExample = INodeExample & {
  /** The example data as a structure that matches the schema; the renderer serializes it for the media type. */
  dataValue?: unknown
  /** The example exactly as sent, already serialized for the media type; shown as written. */
  serializedValue?: string
}
