<template>
  <div
    class="http-operation"
    :data-testid="`http-operation-${operationData.id}`"
  >
    <PageHeader
      v-if="operationData.name"
      class="http-operation-header"
      :deprecated="operationData.deprecated"
      :description="operationData.description"
      :title="operationData.name"
      :type="isWebhookOperation ? 'WEBHOOK' : ''"
    >
      <template
        v-if="permalinkUrl"
        #actions
      >
        <a
          class="operation-permalink"
          data-testid="operation-permalink-button"
          :href="permalinkUrl"
          :title="copied ? 'Copied!' : 'Copy link'"
          @click.prevent="handleOperationPermalinkClick"
        >
          <component
            :is="copied ? CheckIcon : LinkIcon"
            :size="`var(--kui-icon-size-30, ${KUI_ICON_SIZE_30})`"
          />
        </a>
      </template>
      <ServerEndpoint
        v-if="serverUrlList.length || operationData.path"
        class="http-operation-server-endpoint"
        :data-testid="`server-endpoint-${operationData.id}`"
        :method="operationData.method"
        :path="operationData.path"
        :selected-server-url="selectedServerUrl"
        :server-url-list="serverUrlList"
        @selected-server-changed="updateSelectedServerURL"
      />
    </PageHeader>


    <section class="http-operation-container">
      <div
        class="left"
        :data-testid="`http-operation-left-${operationData.id}`"
      >
        <HttpRequest
          v-if="operationData.request"
          v-bind="operationData.request"
        >
          <HttpOperationBody
            v-if="activeRequestBodyContentList.length"
            class="http-operation-request-body"
            :content-list="activeRequestBodyContentList"
            :description="operationData.request.body?.description"
            hide-readonly
            title="Body"
          >
            <ResponseTypeSelect
              :component-list="contentSelectComponentList"
              @update-content-type="updateRequestBodyContentType"
            />
          </HttpOperationBody>
        </HttpRequest>

        <HttpOperationBody
          class="http-operation-response"
          :content-list="activeResponseContentList"
          :description="activeResponseDescription"
          title="Response"
        >
          <ResponseTypeSelect
            :component-list="responseSelectComponentList"
            @update-content-type="(newContentType) => activeContentType = newContentType"
            @update-response-code="(newResponseCode) => activeResponseCode = newResponseCode"
          />
        </HttpOperationBody>

        <HttpCallbacks
          v-if="callbackList.length"
          :callback="activeCallback"
          class="http-operation-callbacks"
        >
          <SelectDropdown
            :id="`http-callback-select-dropdown-${operationData.id}`"
            v-model="activeCallbackKey"
            class="http-callback-select-dropdown"
            :items="callbackKeyList"
          />

          <template #callback-response>
            <HttpOperationBody
              :content-list="activeCallbackResponseContentList"
              :description="activeCallbackResponseDescription"
              title="Callback Response"
            >
              <ResponseTypeSelect
                :component-list="activeCallbackResponseSelectComponentList"
                @update-content-type="(newContentType) => activeCallbackContentType = newContentType"
                @update-response-code="(newResponseCode) => activeCallbackResponseCode = newResponseCode"
              />
            </HttpOperationBody>
          </template>
        </HttpCallbacks>
      </div>
      <div
        class="right"
        :data-testid="`http-operation-right-${operationData.id}`"
      >
        <TryIt
          v-model="excludeNotRequiredInTryIt"
          :auth-headers="authHeaders"
          :auth-query="authQuery"
          :content-type="activeRequestBodyContentType"
          :data="operationData"
          :mask-rules="maskRules"
          :request-body="currentRequestBody"
          :server-url="selectedServerUrl"
          @request-body-changed="setRequestBody"
          @request-headers-changed="setRequestHeaders"
          @request-path-changed="setRequestPath"
          @request-query-changed="setRequestQuery"
          @security-scheme-changed="securitySchemeChanged"
        />
        <RequestSample
          v-if="selectedServerUrl && currentRequestPath"
          v-model="excludeNotRequiredInSample"
          :auth-headers="authHeaders"
          :auth-query="authQuery"
          :content-type="activeRequestBodyContentType"
          :custom-headers="currentRequestHeaders"
          :data="operationData"
          :mask-rules="maskRules"
          :request-body="currentRequestBody"
          :request-path="currentRequestPath"
          :request-query="currentRequestQuery"
          :server-url="selectedServerUrl"
          @request-body-sample-idx-changed="setRequestBodyByIdx"
        />
        <ResponseSample
          :content-list="activeResponseContentList"
          :content-type="activeContentType"
          :description="activeResponseDescription"
          :response-code="activeResponseCode || ''"
        >
          <ResponseTypeSelect
            :component-list="responseSelectComponentList"
            @update-content-type="(newContentType) => activeContentType = newContentType"
            @update-response-code="(newResponseCode) => activeResponseCode = newResponseCode"
          />
        </ResponseSample>
        <CallbackSample
          v-if="activeCallback && activeCallbackRequestSample"
          :callback-key="activeCallback.key"
          class="http-operation-callback-sample"
          :request-sample="activeCallbackRequestSample"
        >
          <template #header>
            <SelectDropdown
              :id="`http-callback-sample-select-dropdown-${operationData.id}`"
              v-model="activeCallbackKey"
              class="http-callback-select-dropdown"
              :items="callbackKeyList"
            /> callback sample
          </template>
          <ResponseSample
            :content-list="activeCallbackResponseContentList"
            :content-type="activeCallbackContentType"
            :description="activeCallbackResponseDescription"
            :response-code="activeCallbackResponseCode || ''"
          >
            <div class="calback-response-sample-header">
              <span>Callback Response</span>
              <ResponseTypeSelect
                :component-list="activeCallbackResponseSelectComponentList"
                @update-content-type="(newContentType) => activeCallbackContentType = newContentType"
                @update-response-code="(newResponseCode) => activeCallbackResponseCode = newResponseCode"
              />
            </div>
          </ResponseSample>
        </CallbackSample>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, inject, provide } from 'vue'
import type { ComputedRef, PropType, Ref } from 'vue'
import { buildSecuritySchemeMaskRules } from '@/utils'
import type { SecuritySchemeMaskRule } from '@/types'
import type { IHttpOperation, IHttpWebhookOperation } from '@stoplight/types'
import HttpRequest from './endpoint/HttpRequest.vue'
import HttpOperationBody from './endpoint/HttpOperationBody.vue'
import HttpCallbacks from './endpoint/HttpCallbacks.vue'
import TryIt from './try-it/TryIt.vue'
import RequestSample from './samples/RequestSample.vue'
import ResponseSample from './samples/ResponseSample.vue'
import CallbackSample from './samples/CallbackSample.vue'
import ServerEndpoint from './endpoint/ServerEndpoint.vue'
import ResponseTypeSelect from './endpoint/ResponseTypeSelect.vue'
import PageHeader from '../common/PageHeader.vue'
import SelectDropdown from '@/components/common/SelectDropdown.vue'
import { LinkIcon, CheckIcon } from '@kong/icons'
import { useClipboard } from '@vueuse/core'
import { getSamplePath, getSampleQuery, getSampleBody, getSampleFormFields, getSampleHeaders, isSerializedExample } from '@/utils'
import composables from '@/composables'
import type { SecuritySchemeGroup, RequestBody } from '@/types'
import { KUI_ICON_SIZE_30 } from '@kong/design-tokens'

const props = defineProps({
  data: {
    type: Object as PropType<IHttpOperation | IHttpWebhookOperation>,
    required: true,
  },
  permalinkUrl: {
    type: String,
    default: '',
  },
})

const securitySchemeGroupList = computed<SecuritySchemeGroup[]>(() => {
  const schemeGroupList = []
  for (const secGroup of (props.data.security ?? [])) {
    if (secGroup.length) {
      let title = ''
      let key = ''
      secGroup.forEach((scheme) => {
        title = title.length ? title + ` & ${scheme.key}` : scheme.key
        key = key.length ? key + `-${scheme.key.replace(' ', '-')}` : scheme.key.replace(' ', '-')
      })
      schemeGroupList.push({
        title,
        key,
        schemeList: secGroup,
      })
    }
  }
  return schemeGroupList
})

provide<ComputedRef<SecuritySchemeGroup[]>>('security-scheme-group-list', securitySchemeGroupList)

const hideTryIt = inject<Ref<boolean>>('hide-tryit', ref(false))

const { copy, copied } = useClipboard({ legacy: true })

const excludeNotRequiredInTryIt = ref<boolean>(true)
const excludeNotRequiredInSample = ref<boolean>(true)

const operationData = computed(() => ({
  ...props.data,
  name: 'name' in props.data ? props.data.name : props.data.summary || props.data.iid || props.data.path,
  path: 'path' in props.data ? props.data.path : '',
}))

const isWebhookOperation = computed(() => 'name' in props.data)

async function handleOperationPermalinkClick() {
  if (props.permalinkUrl) {
    await copy(window.location.origin + props.permalinkUrl)
  }
}

const excludeNotRequired = computed((): boolean => {
  return hideTryIt.value ? excludeNotRequiredInSample.value : excludeNotRequiredInTryIt.value
})

const {
  serverUrlList,
  selectedServerUrl,
} = composables.useEndpointServerList(computed(() => operationData.value.servers))

const currentRequestPath = ref<string>('')
const currentRequestQuery = ref<string>('')
const currentRequestHeaders = ref<Array<Record<string, string>>>([])
const currentRequestBody = ref<RequestBody>({ isBinary: false, content: '' })

const currentSecurityScheme = ref<string>(props.data.security?.[0]?.[0]?.key || '')

const { activeSecurityScheme, authHeadersMap, authQueryMap } = composables.useAuth()

const authHeaders = computed(() => authHeadersMap.value[currentSecurityScheme.value] ?? [])
const authQuery = computed(() => authQueryMap.value[currentSecurityScheme.value] ?? '')

const maskRules = computed<SecuritySchemeMaskRule[]>(() =>
  buildSecuritySchemeMaskRules(props.data.security ?? []),
)

const securitySchemeChanged = (newSecurityScheme: string) => {
  currentSecurityScheme.value = newSecurityScheme
}

const requestBodyContents = computed(() => operationData.value.request?.body?.contents ?? [])
const {
  activeContentType: activeRequestBodyContentType,
  activeResponseContentList: activeRequestBodyContentList,
  contentSelectComponentList,
  contentTypeList: activeRequestBodyContentTypeList,
} = composables.useContentTypes(requestBodyContents)

// refs and computed properties to manage currently active response object
const responseList = computed(() => props.data.responses ?? [])
const {
  activeResponseDescription,
  activeResponseCode,
  activeContentType,
  activeResponseContentList,
  responseSelectComponentList,
} = composables.useCurrentResponse(responseList)

const callbackList = computed(() => props.data.callbacks ?? [])
const {
  activeCallbackKey,
  callbackKeyList,
  activeCallback,
  activeCallbackRequestSample,
  activeCallbackResponseDescription,
  activeCallbackResponseCode,
  activeCallbackContentType,
  activeCallbackResponseContentList,
  activeCallbackResponseSelectComponentList,
} = composables.useCurrentCallback(callbackList)

const setRequestPath = (newPath: string) => {
  currentRequestPath.value = newPath
}

const setRequestQuery = (newQuery: string) => {
  currentRequestQuery.value = newQuery
}

const setRequestHeaders = (newHeaders: Array<Record<string, string>>) => {
  currentRequestHeaders.value = newHeaders
}

const setRequestBody = (newBody: RequestBody) => {
  currentRequestBody.value = newBody
}

const setRequestBodyByIdx = (newSampleIdx: number) => {
  currentRequestBody.value = { isBinary: false, content: activeRequestBodyContentList.value.length
    ? getSampleBody(
      activeRequestBodyContentList.value,
      { excludeReadonly: true, excludeNotRequired: excludeNotRequired.value },
      newSampleIdx,
      true,
    )
    : '', isVerbatim: isSerializedExample(activeRequestBodyContentList.value, newSampleIdx) }
}

function updateSelectedServerURL(url: string) {
  selectedServerUrl.value = url
}

const isBinaryBody = computed((): boolean => {
  return activeRequestBodyContentList.value?.length > 0 &&
  (activeRequestBodyContentList.value[0]?.schema?.format == 'binary' ||
  activeRequestBodyContentList.value[0]?.schema?.contentMediaType === 'application/octet-stream')
})

const isMultipartBody = computed((): boolean => {
  return activeRequestBodyContentList.value?.length > 0 &&
    activeRequestBodyContentList.value[0]?.mediaType === 'multipart/form-data'
})

function updateRequestBodyContentType(newContentType: string) {
  activeRequestBodyContentType.value = newContentType

  let acceptedExt = '*'

  // multipart/form-data must not have an explicit Content-Type header - the browser generates
  // one with the boundary parameter, and setting it manually breaks the request.
  if (activeRequestBodyContentList.value?.length > 0 && activeRequestBodyContentList.value[0]?.mediaType && !isMultipartBody.value) {
    currentRequestHeaders.value.push({ name: 'Content-Type', value: activeRequestBodyContentList.value[0].mediaType })
    acceptedExt = `.${activeRequestBodyContentList.value[0].mediaType.split('/').reverse()[0]}`
  }

  if (isMultipartBody.value) {
    currentRequestBody.value = { isMultipart: true, formFields: getSampleFormFields(
      activeRequestBodyContentList.value[0],
      { excludeReadonly: true, excludeNotRequired: excludeNotRequired.value },
    ) }
  } else if (isBinaryBody.value) {
    currentRequestBody.value = { isBinary: true, content: [], acceptedExt }
  } else {
    currentRequestBody.value = { isBinary: false, content: activeRequestBodyContentList.value.length
      ? getSampleBody(
        activeRequestBodyContentList.value,
        { excludeReadonly: true, excludeNotRequired: excludeNotRequired.value },
        0,
        true,
      )
      : '', isVerbatim: isSerializedExample(activeRequestBodyContentList.value, 0) }
  }
}

watch(() => ({ id: props.data.id, excludeNotRequired: excludeNotRequired.value } ), () => {
  // if active security scheme is not set, set it to the first one
  if (!activeSecurityScheme.value && securitySchemeGroupList.value.length && securitySchemeGroupList.value[0]) {
    activeSecurityScheme.value = securitySchemeGroupList.value[0].key
  }
  currentRequestPath.value = getSamplePath(operationData.value)
  currentRequestQuery.value = getSampleQuery(operationData.value)
  currentRequestHeaders.value = getSampleHeaders({ data: operationData.value })

  // re-initialize request body & content type when operation or excludeNotRequired flag changes
  updateRequestBodyContentType(activeRequestBodyContentTypeList.value[0]?.value ?? '')
}, { immediate: true })
</script>

<style lang="scss" scoped>
@mixin http-operation-container-small {
  grid-template-columns: 1fr;

  .right {
    margin-top: var(--kui-space-40, $kui-space-40);
  }
}

.http-operation {
  .http-operation-header {
    margin-bottom: var(--kui-space-90, $kui-space-90);

    :deep(.page-header-actions) {
      margin-left: var(--kui-space-0, $kui-space-0);;
    }

    .operation-permalink {
      @include default-button-reset;

      color: var(--kui-color-text-neutral, $kui-color-text-neutral);
      visibility: hidden;

      &:hover {
        color: var(--kui-color-text-neutral-stronger, $kui-color-text-neutral-stronger);
      }

      @media (hover: none) {
        visibility: visible;
      }
    }

    &:hover {
      .operation-permalink {
        visibility: visible;
      }
    }
  }

  .http-operation-container {
    display: grid;
    gap: var(--kui-space-90, $kui-space-90);
    grid-template-columns: auto clamp(#{$spec-renderer-secondary-column-min-width}, 40%, #{$spec-renderer-secondary-column-max-width});
    width: 100%;

    .left {
      color: var(--kui-spec-renderer-color-text, var(--kui-color-text, $kui-color-text));
    }

    .right {
      background-color: var(--kui-color-background-transparent, $kui-color-background-transparent);
      padding: var(--kui-space-0, $kui-space-0);

      > :not(:first-child) {
        margin-top: var(--kui-space-70, $kui-space-70);
      }
    }

    .http-operation-callbacks, .http-operation-callback-sample {
      .http-callback-select-dropdown {
        :deep(.trigger-button) {
          @include small-bordered-trigger-button;
        }
      }
    }

    .http-operation-callback-sample {
      .calback-response-sample-header {
        align-items: center;
        display: flex;
        gap: var(--kui-space-50, $kui-space-50);
      }
    }

    @supports (container: inline-size) {
      // need to use interpolation for the token here because otherwise the query don't work
      @container spec-document (max-width: #{$kui-breakpoint-tablet - 1px}) {
        @include http-operation-container-small;
      }
    }

    // regular media query fallback
    @supports not (container: inline-size) {
      @media (max-width: ($kui-breakpoint-laptop - 1px)) {
        @include http-operation-container-small;
      }
    }
  }
}
</style>
