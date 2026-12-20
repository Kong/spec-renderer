import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import TryItParams from './TryItParams.vue'
import TryItFormData from './TryItFormData.vue'
import RequiredToggle from './RequiredToggle.vue'
import EditableCodeBlock from '@/components/common/EditableCodeBlock.vue'
import type { RequestParamTypes } from '@/types'


describe('<TryItParams />', () => {
  const exampleValues = {
    pageNumber: 1,
    pageSize: 10,
    productId: 'd32d905a-ed33-46a3-a093-d8f536af9a8a',
    versionId: '9f5061ce-78f6-4452-9108-ad7c02821fd5',
    header: 'my-custom-header-value',
  }

  const testData = {
    props: {
      paramType: <RequestParamTypes>'path',
      data: {
        id: '123',
        method: 'get',
        path: '/api-products/{apiProductId}/product-versions/{id}',
        responses: [],
        servers: [
          {
            id: 'sample-server-id',
            url: '{protocol}://{hostname}/v2',
          },
        ],
        request: {
          path: [
            {
              name: 'apiProductId',
              description: 'The API product identifier',
              required: true,
              schema: {
                type: 'string',
                format: 'uuid',
                examples: [exampleValues.productId],
              },
            },
            {
              name: 'id',
              description: 'The API product version identifier',
              required: true,
              schema: {
                type: 'string',
                format: 'uuid',
                examples: [exampleValues.versionId],
              },
            },
          ],
          query: [
            {
              name: 'page[size]',
              style: 'form',
              examples: [],
              description:
                'The maximum number of items to include per page. The last page of a collection may include fewer items.',
              required: false,
              allowEmptyValue: true,
              schema: {
                type: 'integer',
                examples: [exampleValues.pageSize],
              },
            },
            {
              name: 'page[number]',
              style: 'form',
              examples: [],
              description: 'Determines which page of the entities to retrieve.',
              required: false,
              allowEmptyValue: true,
              schema: {
                type: 'integer',
                examples: [exampleValues.pageNumber],
              },
            },
          ],
          headers: [
            {
              name: 'client',
              style: 'simple',
              examples: [],
              description: 'Optional custom header for client identification or debugging.',
              required: false,
              schema: {
                type: 'string',
                examples: [exampleValues.header],
              },
            },
          ],
        },
      },
    },
  }

  describe('path parameters', () => {
    it('Should path parameters', async () => {
      testData.props.paramType = 'path'

      const wrapper = mount(TryItParams, testData)
      const field = wrapper.findTestId('tryit-path-param-id-123')
      expect(field.exists()).toBe(true)
    })

    it('Should emit an event when path parameter is changed', async () => {
      testData.props.paramType = 'path'
      const wrapper = mount(TryItParams, testData)

      const field = wrapper.findTestId('tryit-path-param-apiProductId-123')

      // test changing the path parameter
      const newProductId = 'xxx-yyy-zzz'
      await field.setValue(newProductId)
      // check if the new path is emitted
      const expectedPath = `/api-products/${newProductId}/product-versions/${exampleValues.versionId}`
      expect(wrapper.emitted('request-path-changed')).toEqual([[expectedPath]])
    })
  })

  describe('query parameters', () => {
    it('Should show path parameters', async () => {
      testData.props.paramType = 'query'

      const wrapper = mount(TryItParams, testData)
      const field = wrapper.findTestId('tryit-query-param-page[size]-123')
      expect(field.exists()).toBe(true)
    })

    it('Should emit an event when query parameter is changed', async () => {
      testData.props.paramType = 'query'
      const wrapper = mount(TryItParams, testData)
      const field = wrapper.findTestId('tryit-query-param-page[number]-123')

      // test changing the page number query parameter
      const newPageNumber = 4
      // update page number query parameter
      await field.setValue(newPageNumber)
      // check if the new query is emitted
      const expectedQuery = `page%5Bsize%5D=${exampleValues.pageSize}&page%5Bnumber%5D=${newPageNumber}`
      expect(wrapper.emitted('request-query-changed')).toEqual([[expectedQuery]])
    })

    it('does not include untouched optional query parameters without examples', () => {
      testData.props.paramType = 'query'
      const data = structuredClone(testData.props.data)
      data.request.query = [
        {
          name: 'filter',
          required: false,
          examples: [],
          schema: { type: 'string' },
        },
        {
          name: 'sort',
          required: false,
          examples: [],
          schema: { type: 'string' },
        },
      ]

      const wrapper = mount(TryItParams, {
        props: {
          ...testData.props,
          data,
        },
      })

      expect(wrapper.findTestId('tryit-query-param-filter-123').element).toHaveProperty('value', '')
      expect(wrapper.findTestId('tryit-query-param-sort-123').element).toHaveProperty('value', '')
    })
  })

  describe('body parameters', () => {
    const requiredOnlyBody = JSON.stringify({ name: '' }, null, 2)
    const fullBody = JSON.stringify({ name: '', age: 0 }, null, 2)

    const bodyData = {
      id: '456',
      method: 'post',
      path: '/users',
      responses: [],
      servers: [],
      request: {
        body: {
          id: 'body-1',
          contents: [
            {
              id: 'content-1',
              mediaType: 'application/json',
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string' },
                  age: { type: 'integer' },
                },
              },
            },
          ],
        },
      },
    }

    it('should update body content when the operation changes', async () => {
      const operationABody = JSON.stringify({ name: '' }, null, 2)
      const operationBBody = JSON.stringify({ email: '' }, null, 2)

      const operationA = {
        id: 'op-a',
        method: 'post',
        path: '/users',
        responses: [],
        servers: [],
        request: {
          body: {
            id: 'body-a',
            contents: [
              {
                id: 'content-a',
                mediaType: 'application/json',
                schema: {
                  type: 'object',
                  properties: { name: { type: 'string' } },
                  example: operationABody,
                },
              },
            ],
          },
        },
      }

      const operationB = {
        id: 'op-b',
        method: 'post',
        path: '/contacts',
        responses: [],
        servers: [],
        request: {
          body: {
            id: 'body-b',
            contents: [
              {
                id: 'content-b',
                mediaType: 'application/json',
                schema: {
                  type: 'object',
                  properties: { email: { type: 'string' } },
                  example: operationBBody,
                },
              },
            ],
          },
        },
      }

      const wrapper = mount(TryItParams, {
        props: {
          paramType: 'body',
          data: operationA as any,
          requestBody: { isBinary: false, content: operationABody },
          modelValue: true,
        },
      })

      expect(wrapper.findComponent(EditableCodeBlock).props('code')).toBe(operationABody)

      // Simulate navigating to a different operation — both data.id and requestBody change
      await wrapper.setProps({
        data: operationB as any,
        requestBody: { isBinary: false, content: operationBBody },
      })

      // fieldValues.body should be force-updated because the operation changed
      expect(wrapper.findComponent(EditableCodeBlock).props('code')).toBe(operationBBody)
    })

    it('should update body content when content type changes', async () => {
      const jsonBody = JSON.stringify({ clientSecret: '' }, null, 2)
      const xmlBody = JSON.stringify({ password: '' }, null, 2)

      const multiContentData = {
        id: 'op-multi',
        method: 'post',
        path: '/credentials',
        responses: [],
        servers: [],
        request: {
          body: {
            id: 'body-multi',
            contents: [
              {
                id: 'content-json',
                mediaType: 'application/json',
                schema: { type: 'object', properties: { clientSecret: { type: 'string' } } },
              },
              {
                id: 'content-xml',
                mediaType: 'application/xml',
                schema: { type: 'object', properties: { password: { type: 'string' } } },
              },
            ],
          },
        },
      }

      const wrapper = mount(TryItParams, {
        props: {
          paramType: 'body' as RequestParamTypes,
          data: multiContentData as any,
          requestBody: { isBinary: false, content: jsonBody },
          contentType: 'application/json',
          modelValue: true,
        },
      })

      expect(wrapper.findComponent(EditableCodeBlock).props('code')).toBe(jsonBody)

      // Simulate parent switching to application/xml — both contentType and requestBody update
      await wrapper.setProps({
        contentType: 'application/xml',
        requestBody: { isBinary: false, content: xmlBody },
      })

      // fieldValues.body must be force-updated because the content type changed
      expect(wrapper.findComponent(EditableCodeBlock).props('code')).toBe(xmlBody)
    })

    it('should update body content when required toggle changes', async () => {
      const wrapper = mount(TryItParams, {
        props: {
          paramType: <RequestParamTypes>'body',
          data: bodyData as any,
          requestBody: { isBinary: false, content: requiredOnlyBody },
          modelValue: true,
        },
      })

      // Verify initial body content (required-only)
      const codeBlock = wrapper.findComponent(EditableCodeBlock)
      expect(codeBlock.exists()).toBe(true)
      expect(codeBlock.props('code')).toBe(requiredOnlyBody)

      // Simulate toggle change: parent regenerates body with all fields
      await wrapper.setProps({
        modelValue: false,
        requestBody: { isBinary: false, content: fullBody },
      })

      // Verify body content updated to include all fields
      const updatedCodeBlock = wrapper.findComponent(EditableCodeBlock)
      expect(updatedCodeBlock.props('code')).toBe(fullBody)
    })

    it('shows a verbatim (serializedValue) body as plain text, unmasked, and keeps it verbatim when edited', async () => {
      const serializedValue = '{"token":"secret"}'
      const sensitiveData = {
        ...bodyData,
        request: { body: { id: 'body-1', contents: [{
          id: 'content-1',
          mediaType: 'application/json',
          schema: { type: 'object', properties: { token: { type: 'string', 'x-sensitive-data': { mask: 'full' } } } },
        }] } },
      }

      const wrapper = mount(TryItParams, {
        props: {
          paramType: <RequestParamTypes>'body',
          data: sensitiveData as any,
          requestBody: { isBinary: false, content: serializedValue, isVerbatim: true },
          modelValue: true,
        },
      })

      // the editable block is shown straight away (no masked view), as plain text so it is not reformatted as JSON
      const codeBlock = wrapper.findComponent(EditableCodeBlock)
      expect(codeBlock.props('code')).toBe(serializedValue)
      expect(codeBlock.props('lang')).toBe('text')
      expect(wrapper.find('.masked-body-hint').exists()).toBe(false)

      await codeBlock.vm.$emit('request-body-changed', '{"token":"edited"}')
      expect(wrapper.emitted('request-body-changed')?.at(-1)).toEqual([{ isBinary: false, content: '{"token":"edited"}', isVerbatim: true }])
    })

    describe('multipart/form-data body', () => {
      const multipartData = {
        id: 'op-multipart',
        method: 'post',
        path: '/upload',
        responses: [],
        servers: [],
        request: {
          body: {
            id: 'body-multipart',
            contents: [
              {
                id: 'content-multipart',
                mediaType: 'multipart/form-data',
                schema: {
                  type: 'object',
                  required: ['title'],
                  properties: {
                    title: { type: 'string', example: 'My upload' },
                    avatar: { type: 'string', format: 'binary' },
                  },
                },
              },
            ],
          },
        },
      }

      const multipartRequestBody = {
        isMultipart: true,
        formFields: [
          { name: 'title', kind: 'text' as const, required: true, value: 'My upload' },
          { name: 'avatar', kind: 'file' as const, required: false },
        ],
      }

      it('renders TryItFormData with per-field rows instead of the JSON editor or file button', () => {
        const wrapper = mount(TryItParams, {
          props: {
            paramType: <RequestParamTypes>'body',
            data: multipartData as any,
            requestBody: multipartRequestBody,
            modelValue: true,
          },
        })

        expect(wrapper.findComponent(TryItFormData).exists()).toBe(true)
        expect(wrapper.findComponent(EditableCodeBlock).exists()).toBe(false)
        expect(wrapper.findTestId('tryit-body-formfield-title-op-multipart').exists()).toBe(true)
        expect(wrapper.findComponent(RequiredToggle).exists()).toBe(true)
      })

      it('re-emits request-body-changed events from TryItFormData', async () => {
        const wrapper = mount(TryItParams, {
          props: {
            paramType: <RequestParamTypes>'body',
            data: multipartData as any,
            requestBody: multipartRequestBody,
            modelValue: true,
          },
        })

        const newBody = { isMultipart: true, formFields: [{ name: 'title', kind: 'text' as const, required: true, value: 'updated' }] }
        await wrapper.findComponent(TryItFormData).vm.$emit('request-body-changed', newBody)

        expect(wrapper.emitted('request-body-changed')).toEqual([[newBody]])
      })

      it('refreshes form fields when switching operation', async () => {
        const wrapper = mount(TryItParams, {
          props: {
            paramType: <RequestParamTypes>'body',
            data: multipartData as any,
            requestBody: multipartRequestBody,
            modelValue: true,
          },
        })

        expect(wrapper.findTestId('tryit-body-formfield-title-op-multipart').exists()).toBe(true)

        const otherMultipartData = { ...multipartData, id: 'op-multipart-2' }
        await wrapper.setProps({
          data: otherMultipartData as any,
          requestBody: {
            isMultipart: true,
            formFields: [{ name: 'title', kind: 'text' as const, required: true, value: 'My upload' }],
          },
        })

        expect(wrapper.findTestId('tryit-body-formfield-title-op-multipart-2').exists()).toBe(true)
      })
    })
  })

  describe('header parameters', () => {
    it('Should show header parameters', async () => {
      testData.props.paramType = 'headers'

      const wrapper = mount(TryItParams, testData)
      const field = wrapper.findTestId('tryit-headers-param-client-123')
      expect(field.exists()).toBe(true)
    })

    it('Should emit an event when header parameter is changed', async () => {
      testData.props.paramType = 'headers'
      const wrapper = mount(TryItParams, testData)
      const field = wrapper.findTestId('tryit-headers-param-client-123')

      // test changing the header parameter
      const newHeaderValue = 'new-header-value'
      await field.setValue(newHeaderValue)

      // check if the new header is emitted
      const expectedHeader = [
        {
          'name': 'client', // header name
          'value': newHeaderValue, // updated value
        },
      ]
      expect(wrapper.emitted('request-headers-changed')).toEqual([[expectedHeader]])
    })
  })
})
