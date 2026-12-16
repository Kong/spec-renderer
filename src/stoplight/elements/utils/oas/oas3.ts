import type { ISourceNodeMap } from './types'
import { NodeTypes } from './types'

export const oas3SourceMap: ISourceNodeMap[] = [
  {
    match: 'paths',
    type: NodeTypes.Paths,
    children: [
      {
        notMatch: '^x-',
        type: NodeTypes.Path,
        children: [
          {
            // `query` is an OpenAPI 3.2 method. It is listed here for every 3.x version, as a 3.0 or 3.1 spec
            // cannot have a `query` key unless it already breaks the rules
            match: 'get|post|put|delete|options|head|patch|trace|query',
            type: NodeTypes.Operation,
          },
        ],
      },
    ],
  },

  {
    match: 'webhooks',
    type: NodeTypes.Webhooks,
    children: [
      {
        notMatch: '^x-',
        type: NodeTypes.Webhook,
        children: [
          {
            match: 'get|post|put|delete|options|head|patch|trace',
            type: NodeTypes.Webhook,
          },
        ],
      },
    ],
  },

  {
    match: 'components',
    type: NodeTypes.Components,
    children: [
      {
        match: 'schemas',
        type: NodeTypes.Models,
        children: [
          {
            notMatch: '^x-',
            type: NodeTypes.Model,
          },
        ],
      },
    ],
  },
]
