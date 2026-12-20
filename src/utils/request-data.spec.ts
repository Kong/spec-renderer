import { describe, it, expect } from 'vitest'
import { extractSample, getRequestHeaders, getFormattedBody, getSampleQuery, getSampleBody, getSampleFormFields, isSerializedExample } from './request-data'
import type { IHttpOperation, IMediaTypeContent } from '@stoplight/types'
import type { JSONSchema7 } from 'json-schema'
import type { NodeExample, XSensitiveData } from '@/types'
import { MASK_PLACEHOLDER } from './sensitive-data-masking'

describe('request-header', () => {
  it('TDX-5963 should grab from request mediaType before looking at response', () => {
    expect(getRequestHeaders({
      request: {
        body: {
          contents: [{
            id: 'xxx',
            mediaType: 'application/x-www-form-urlencoded',
          }],
        },
      },
    } as unknown as IHttpOperation)).toEqual([{ name: 'Content-Type', value: 'application/x-www-form-urlencoded' }])
  })
})

describe('getFormattedBody', () => {
  it('should handle null body', () => {
    // @ts-expect-error verifying null body is handled gracefully
    expect(getFormattedBody({}, null)).toEqual({ body: null, contentType: '' })
  })

  it('should return as is', () => {
    expect(getFormattedBody({ 'content-type': 'plain/text' }, { content: '{a: b}' })).toEqual({ body: '{a: b}', contentType: 'plain/text' })
  })

  it('should return form-url-encoded', () => {
    expect(getFormattedBody({ 'content-type': 'application/x-www-form-urlencoded' }, { content: '{"a": "b", "c": "d"}' })).toEqual({ body: 'a=b&c=d', contentType: 'application/x-www-form-urlencoded' } )

  })

  it('should return an already form-encoded body as is', () => {
    expect(getFormattedBody({ 'content-type': 'application/x-www-form-urlencoded' }, { content: 'name=Hazy+IPA&abv=6.5' })).toEqual({ body: 'name=Hazy+IPA&abv=6.5', contentType: 'application/x-www-form-urlencoded' })
  })

  it('should return null body for multipart (built as FormData/postData by the caller instead)', () => {
    expect(getFormattedBody({ 'content-type': 'multipart/form-data' }, { isMultipart: true, formFields: [] })).toEqual({ body: null, contentType: 'multipart/form-data' })
  })
})

describe('getSampleFormFields', () => {
  it('maps scalar properties, including boolean and enum, to text fields', () => {
    const content: IMediaTypeContent = {
      id: 'c1',
      mediaType: 'multipart/form-data',
      schema: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', example: 'u-42' },
          active: { type: 'boolean' },
          role: { type: 'string', enum: ['admin', 'user'] },
        },
      },
    }
    expect(getSampleFormFields(content, { excludeReadonly: true, excludeNotRequired: false })).toEqual([
      { name: 'id', kind: 'text', required: true, value: 'u-42' },
      { name: 'active', kind: 'text', required: false, value: 'false' },
      { name: 'role', kind: 'text', required: false, value: 'admin' },
    ])
  })

  it('maps a binary string property to a single file field', () => {
    const content: IMediaTypeContent = {
      id: 'c1',
      mediaType: 'multipart/form-data',
      schema: {
        type: 'object',
        required: ['avatar'],
        properties: {
          avatar: { type: 'string', format: 'binary' },
        },
      },
    }
    expect(getSampleFormFields(content, { excludeReadonly: true, excludeNotRequired: false })).toEqual([
      { name: 'avatar', kind: 'file', required: true },
    ])
  })

  it('maps an array of binary items to a file field with multiple: true', () => {
    const content: IMediaTypeContent = {
      id: 'c1',
      mediaType: 'multipart/form-data',
      schema: {
        type: 'object',
        properties: {
          gallery: { type: 'array', items: { type: 'string', format: 'binary' } },
        },
      },
    }
    expect(getSampleFormFields(content, { excludeReadonly: true, excludeNotRequired: false })).toEqual([
      { name: 'gallery', kind: 'file', required: false, multiple: true },
    ])
  })

  it('maps an object property to a json field with a stringified sample and application/json contentType', () => {
    const content: IMediaTypeContent = {
      id: 'c1',
      mediaType: 'multipart/form-data',
      schema: {
        type: 'object',
        properties: {
          metadata: { type: 'object', properties: { role: { type: 'string' } } },
        },
      },
    }
    expect(getSampleFormFields(content, { excludeReadonly: true, excludeNotRequired: false })).toEqual([
      { name: 'metadata', kind: 'json', required: false, value: JSON.stringify({ role: 'role' }, null, 2), contentType: 'application/json' },
    ])
  })

  it('maps an array-of-scalar property to a json field wrapped in an array', () => {
    const content: IMediaTypeContent = {
      id: 'c1',
      mediaType: 'multipart/form-data',
      schema: {
        type: 'object',
        properties: {
          tags: { type: 'array', items: { type: 'string', example: 'tag1' } },
        },
      },
    }
    const result = getSampleFormFields(content, { excludeReadonly: true, excludeNotRequired: false })
    expect(result[0]?.kind).toBe('json')
    expect(JSON.parse(result[0]?.value ?? '')).toEqual(['tag1'])
  })

  it('excludes non-required fields when excludeNotRequired is true', () => {
    const content: IMediaTypeContent = {
      id: 'c1',
      mediaType: 'multipart/form-data',
      schema: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', example: 'u-42' },
          optional: { type: 'string' },
        },
      },
    }
    expect(getSampleFormFields(content, { excludeReadonly: true, excludeNotRequired: true })).toEqual([
      { name: 'id', kind: 'text', required: true, value: 'u-42' },
    ])
  })

  it('sets contentType from encodings[].mediaType when present', () => {
    const content = {
      id: 'c1',
      mediaType: 'multipart/form-data',
      schema: {
        type: 'object',
        properties: {
          profile: { type: 'string' },
        },
      },
      encodings: [{ property: 'profile', mediaType: 'text/plain' }],
    } as unknown as IMediaTypeContent
    const result = getSampleFormFields(content, { excludeReadonly: true, excludeNotRequired: false })
    expect(result[0]?.contentType).toBe('text/plain')
  })
})


describe('getSampleBody', () => {
  it('should wrap array schema body in an array', () => {
    const contents = [{
      id: 'test',
      mediaType: 'application/json',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            firstName: { type: 'string', example: 'John' },
          },
        },
      },
    }]
    expect(getSampleBody(contents as any)).toEqual(JSON.stringify([{ firstName: 'John' }], null, 2))
  })

  it('should not wrap object schema body in an array', () => {
    const contents = [{
      id: 'test',
      mediaType: 'application/json',
      schema: {
        type: 'object',
        properties: {
          firstName: { type: 'string', example: 'John' },
        },
      },
    }]
    expect(getSampleBody(contents as any)).toEqual(JSON.stringify({ firstName: 'John' }, null, 2))
  })
})

describe('extractSample', () => {
  it('should use param name as key when input is an array (Stoplight format)', () => {
    // data.request.query is an IHttpQueryParam array, not a Record.
    // extractSample must use param.name as both the output key and the key
    // passed to extractSampleForParam, not the array index.
    const result = extractSample([
      { name: 'query', schema: { type: 'string' }, examples: [{ id: '1', key: 'default', value: null }] },
      { name: 'page', schema: { type: 'integer' }, examples: [], required: true },
    ])
    expect(result).toEqual({ query: 'query', page: 0 })
  })

  it('only includes params that are required or have an explicit example/default value', () => {
    const result = extractSample([
      { name: 'page', schema: { type: 'integer' }, examples: [], required: true }, // included because required param
      { name: 'endRow', schema: { type: 'integer', default: 75 }, examples: [] }, // included because of default value, even though not required
      { name: 'filter', example: 'active', schema: { type: 'string' } }, // included because of explicit example
      { name: 'status', schema: { type: 'string' }, examples: [{ id: '1', key: 'default', value: 'active' }] }, // included because of explicit example
      { name: 'sort', schema: { type: 'string' }, examples: [] }, // skipped: no example/default value and optional
      { name: 'query', schema: { type: 'string' }, examples: [] }, // skipped: no example/default value and optional
    ])
    expect(result).toEqual({ page: 0, endRow: 75, filter: 'active', status: 'active' })
  })
})

describe('getSampleQuery', () => {
  it('should include required params and exclude non-required params with no example or default', () => {
    expect(getSampleQuery({
      id: '98ddd4beb64c5',
      method: 'get',
      path: '/reports',
      request: {
        query: [
          // @ts-ignore just what's needed for test
          {
            'id': '95551eda46140',
            'name': 'groupNpi',
            'examples': [],
            'description': 'Optional. Provider group NPI',
            'required': false,
            'schema': {
              'type': 'string',
              '$schema': 'http://json-schema.org/draft-07/schema#',
              'description': 'Optional. Provider group NPI',
            },
          },
          // @ts-ignore just what's needed for test
          {
            'id': 'a89c1e7c38da6',
            'name': 'lastName',
            'examples': [],
            'description': 'Optional. Provider last name',
            'required': true,
            'schema': {
              'type': 'string',
              '$schema': 'http://json-schema.org/draft-07/schema#',
              'description': 'Optional. Provider last name',
            },
          },
        ],
      },
    })).toEqual('lastName=lastName')
  })

  it('should skip non-required params whose example value is an explicit empty string', () => {
    expect(getSampleQuery({
      id: 'test-id',
      method: 'get',
      path: '/search',
      request: {
        query: [
          // @ts-ignore
          {
            name: 'optional',
            required: false,
            examples: [{ id: '1', key: 'default', value: '' }],
            schema: { type: 'string' },
          },
          // @ts-ignore
          {
            name: 'required',
            required: true,
            examples: [{ id: '2', key: 'default', value: '' }],
            schema: { type: 'string' },
          },
        ],
      },
    })).toEqual('required=')
  })

  it('does not serialize nullish field values as strings', () => {
    const data = {
      id: 'test-id',
      method: 'get',
      path: '/search',
      request: {
        query: [
          { name: 'unset', required: false },
          { name: 'missing', required: false },
          { name: 'empty', required: false },
          { name: 'required', required: true },
        ],
      },
    }

    expect(getSampleQuery(data as any, {
      unset: undefined,
      missing: null,
      empty: '',
      required: '',
    })).toEqual('required=')
  })

  it('should use param names (not array indices) for Stoplight params with null examples', () => {
    expect(getSampleQuery({
      id: '913107ebad7de',
      method: 'get',
      path: '/search',
      request: {
        query: [
          // @ts-ignore
          {
            id: '3aea5c6215895',
            name: 'query',
            required: false,
            examples: [{ id: '94444b275ec09', value: null, key: 'default' }],
            schema: { type: 'string', examples: [null] },
          },
          // @ts-ignore
          {
            id: 'dc4d5d8651257',
            name: 'filter',
            required: false,
            examples: [{ id: '93d27aa688c6b', key: 'default', value: null }],
            schema: { type: 'string' },
          },
        ],
      },
    })).toEqual('query=query&filter=filter')
  })
})

describe('getSampleBody x-sensitive-data masking', () => {
  it('masks fields with x-sensitive-data when using crawl-generated examples', () => {
    const contents: IMediaTypeContent[] = [{
      id: 'c1',
      mediaType: 'application/json',
      schema: {
        type: 'object',
        properties: {
          password: { type: 'string', 'x-sensitive-data': { mask: 'full' } as XSensitiveData } as JSONSchema7,
          name: { type: 'string', example: 'Alice' } as JSONSchema7,
        },
      },
    }]
    const result = JSON.parse(getSampleBody(contents))
    expect(result.password).toBe(MASK_PLACEHOLDER)
    expect(result.name).toBe('Alice')
  })

  it('masks fields with x-sensitive-data when using explicit examples', () => {
    const contents: IMediaTypeContent[] = [{
      id: 'c1',
      mediaType: 'application/json',
      schema: {
        type: 'object',
        properties: {
          token: { type: 'string', 'x-sensitive-data': { mask: 'full' } as XSensitiveData } as JSONSchema7,
          user: { type: 'string' },
        },
      },
      // @ts-ignore value is valid property of INodeExample
      examples: [{ key: 'default', value: JSON.stringify({ token: 'secret-token', user: 'Alice' }) }],
    }]
    const result = JSON.parse(getSampleBody(contents, {}, 0))
    expect(result.token).toBe(MASK_PLACEHOLDER)
    expect(result.user).toBe('Alice')
  })

  it('returns unmasked values when skipMasking is true (crawl-generated)', () => {
    const contents: IMediaTypeContent[] = [{
      id: 'c1',
      mediaType: 'application/json',
      schema: {
        type: 'object',
        properties: {
          password: { type: 'string', example: 'hunter2', 'x-sensitive-data': { mask: 'full' } as XSensitiveData } as JSONSchema7,
          name: { type: 'string', example: 'Alice' } as JSONSchema7,
        },
      },
    }]
    const result = JSON.parse(getSampleBody(contents, {}, 0, true))
    expect(result.password).toBe('hunter2')
    expect(result.name).toBe('Alice')
  })

  it('replaces field value with 8-char hex fingerprint for hash strategy', () => {
    const contents: IMediaTypeContent[] = [{
      id: 'c1',
      mediaType: 'application/json',
      schema: {
        type: 'object',
        properties: {
          apiToken: { type: 'string', example: 'tok_super_secret', 'x-sensitive-data': { mask: 'hash' } as XSensitiveData } as JSONSchema7,
          name: { type: 'string', example: 'Alice' } as JSONSchema7,
        },
      },
    }]
    const result = JSON.parse(getSampleBody(contents))
    expect(result.apiToken).toMatch(/^[0-9a-f]{8}$/)
    expect(result.name).toBe('Alice')
  })

  it('replaces only the matched portion for regex strategy', () => {
    const contents: IMediaTypeContent[] = [{
      id: 'c1',
      mediaType: 'application/json',
      schema: {
        type: 'object',
        properties: {
          email: { type: 'string', example: 'alice@example.com', 'x-sensitive-data': { mask: 'regex', pattern: '^[^@]+' } as XSensitiveData } as JSONSchema7,
        },
      },
    }]
    const result = JSON.parse(getSampleBody(contents))
    expect(result.email).toBe(`${MASK_PLACEHOLDER}@example.com`)
  })

  it('omits field entirely for remove strategy', () => {
    const contents: IMediaTypeContent[] = [{
      id: 'c1',
      mediaType: 'application/json',
      schema: {
        type: 'object',
        properties: {
          internalNote: { type: 'string', example: 'admin note', 'x-sensitive-data': { mask: 'remove' } as XSensitiveData } as JSONSchema7,
          name: { type: 'string', example: 'Alice' } as JSONSchema7,
        },
      },
    }]
    const result = JSON.parse(getSampleBody(contents))
    expect(result.internalNote).toBeUndefined()
    expect(result.name).toBe('Alice')
  })

  it('returns unmasked values when skipMasking is true (explicit examples)', () => {
    const contents: IMediaTypeContent[] = [{
      id: 'c1',
      mediaType: 'application/json',
      schema: {
        type: 'object',
        properties: {
          token: { type: 'string', 'x-sensitive-data': { mask: 'full' } as XSensitiveData } as JSONSchema7,
          user: { type: 'string' },
        },
      },
      // @ts-ignore value is valid property of INodeExample
      examples: [{ key: 'default', value: JSON.stringify({ token: 'secret-token', user: 'Alice' }) }],
    }]
    const result = JSON.parse(getSampleBody(contents, {}, 0, true))
    expect(result.token).toBe('secret-token')
    expect(result.user).toBe('Alice')
  })
})

describe('getSampleBody with OpenAPI 3.2 example fields', () => {
  const schema: JSONSchema7 = {
    type: 'object',
    properties: {
      token: { type: 'string', 'x-sensitive-data': { mask: 'full' } as XSensitiveData } as JSONSchema7,
      name: { type: 'string', example: 'generated' } as JSONSchema7,
    },
  }
  const contentsWith = (examples: Array<Partial<NodeExample>>): IMediaTypeContent[] => [{
    id: 'c1',
    mediaType: 'application/json',
    schema,
    examples: examples.map((example, index) => ({ id: `e${index}`, key: `e${index}`, value: undefined, ...example })),
  }]

  it('returns serializedValue exactly as written, without masking', () => {
    const serializedValue = '{"token":"secret","name":"Alice"}'
    const contents = contentsWith([{ dataValue: { token: 'secret', name: 'Alice' }, serializedValue }])

    expect(getSampleBody(contents, {}, 0)).toBe(serializedValue)
    expect(isSerializedExample(contents, 0)).toBe(true)
  })

  it('pretty-prints and masks dataValue when there is no serializedValue', () => {
    const contents = contentsWith([{ dataValue: { token: 'secret', name: 'Alice' } }])

    expect(getSampleBody(contents, {}, 0)).toBe(JSON.stringify({ token: MASK_PLACEHOLDER, name: 'Alice' }, null, 2))
    expect(getSampleBody(contents, {}, 0, true)).toBe(JSON.stringify({ token: 'secret', name: 'Alice' }, null, 2))
    expect(isSerializedExample(contents, 0)).toBe(false)
  })

  it('shows falsy dataValue values rather than generating a sample', () => {
    expect(getSampleBody(contentsWith([{ dataValue: false }]), {}, 0)).toBe('false')
    expect(getSampleBody(contentsWith([{ dataValue: null }]), {}, 0)).toBe('null')
  })

  it('does not parse a string dataValue as JSON', () => {
    expect(getSampleBody(contentsWith([{ dataValue: '123' }]), {}, 0)).toBe('"123"')
  })

  it('uses the selected example', () => {
    const contents = contentsWith([{ dataValue: { name: 'first' } }, { serializedValue: 'second' }])

    expect(JSON.parse(getSampleBody(contents, {}, 0))).toEqual({ name: 'first' })
    expect(getSampleBody(contents, {}, 1)).toBe('second')
    expect(isSerializedExample(contents, 1)).toBe(true)
  })

  it('generates a sample when the example has none of serializedValue, dataValue or value', () => {
    const contents = contentsWith([{ externalValue: 'https://example.com/beer.json' } as Partial<NodeExample>])

    expect(JSON.parse(getSampleBody(contents, {}, 0))).toEqual({ token: MASK_PLACEHOLDER, name: 'generated' })
    expect(isSerializedExample(contents, 0)).toBe(false)
  })
})
