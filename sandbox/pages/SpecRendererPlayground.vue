<template>
  <div>
    <div class="sandbox-controls-container">
      <SampleSpecSelector
        @sample-spec-selected="sampleSpecSelected"
        @sample-spec-uploaded="sampleSpecUploaded"
      />
      <div>
        <input
          id="hide-schemas"
          v-model="hideSchemas"
          type="checkbox"
        >
        <label for="hide-schemas">Hide schemas</label>
        |
        <input
          id="hide-deprecated"
          v-model="hideDeprecated"
          type="checkbox"
        >
        <label for="hide-deprecated">Hide deprecated</label>
        |
        <input
          id="hide-tryit"
          v-model="hideTryIt"
          type="checkbox"
        >
        <label for="hide-tryit">Hide TryIt</label>
        |
        <input
          id="hide-tryit-insomnia"
          v-model="hideTryItInsomnia"
          type="checkbox"
        >
        <label for="hide-tryit-insomnia">Hide TryIt Insomnia</label>
        |
        <input
          id="hide-navigation-buttons"
          v-model="hideNavigationButtons"
          type="checkbox"
        >
        <label for="hide-navigation-buttons">Hide navigation buttons</label>
        |
        <input
          id="hide-overview-title"
          v-model="hideOverviewTitle"
          type="checkbox"
        >
        <label for="hide-overview-title">Hide overview title</label>
        |
        <input
          id="allow-content-scrolling"
          v-model="allowContentScrolling"
          type="checkbox"
        >
        <label for="allow-content-scrolling">Allow Content Scrolling</label>
        |
        <input
          id="allow-custom-server-url"
          v-model="allowCustomServerUrl"
          type="checkbox"
        >
        <label for="allow-custom-server-url">Allow custom server url</label>
        |
        <input
          id="default-md-styling"
          v-model="markdownStyles"
          type="checkbox"
        >
        <label for="default-md-styling">Default markdown styling</label>
        |
        <input
          id="show-powered-by"
          v-model="showPoweredBy"
          type="checkbox"
        >
        <label for="show-powered-by">Show powered by</label>
        |
        <input
          id="dark-mode"
          v-model="darkMode"
          type="checkbox"
        >
        <label for="dark-mode">Dark mode</label>
        |
        <label for="theme">Theme: &nbsp;</label>
        <select
          id="theme"
          v-model="selectedTheme"
        >
          <option
            v-for="theme in sandboxThemes"
            :key="theme.value"
            :value="theme.value"
          >
            {{ theme.label }}
          </option>
        </select>
        <input
          id="theme-fine-tune"
          v-model="fineTune"
          :disabled="!selectedTheme"
          type="checkbox"
        >
        <label
          for="theme-fine-tune"
          title="Toggle with Alt+Shift+F (Option+Shift+F on macOS)"
        >
          Fine-tuned tokens (Alt+Shift+F)
        </label>
        |
        <label for="navigation-type">Navigation: &nbsp;</label>
        <select
          id="navigation-type"
          v-model="navigationType"
        >
          <option value="path">
            path
          </option>
          <option value="hash">
            hash
          </option>
        </select>
        |
        <label for="oauth-redirect-uri">OAuth redirect URI: &nbsp;</label>
        <input
          id="oauth-redirect-uri"
          v-model="oauthRedirectUri"
          size="50"
          type="text"
        >
      </div>
    </div>
    <SpecRenderer
      v-if="specText || specUrl"
      :allow-content-scrolling="allowContentScrolling"
      :allow-custom-server-url="allowCustomServerUrl"
      base-path="/spec-renderer"
      :control-address-bar="true"
      :current-path="currentPath"
      enable-operation-links
      :hide-deprecated="hideDeprecated"
      :hide-insomnia-try-it="hideTryItInsomnia"
      :hide-navigation-buttons="hideNavigationButtons"
      :hide-overview-title="hideOverviewTitle"
      :hide-schemas="hideSchemas"
      :hide-try-it="hideTryIt"
      :markdown-styles="markdownStyles"
      :navigation-type="navigationType"
      :oauth-redirect-uri="oauthRedirectUri"
      :show-powered-by="showPoweredBy"
      :spec="specText"
      :spec-url="specUrl"
      :trace-parsing="true"
      @path-not-found="handlePathNotFound"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import SampleSpecSelector from '../components/SampleSpecSelector.vue'
import SpecRenderer from '../../src/components/SpecRenderer.vue'
import type { NavigationTypes } from '../../src/types'
import { useRoute as useVueRoute } from 'vue-router'
import { darkMode } from '../color-mode'
import { fineTune, sandboxThemes, selectedTheme } from '../theme'

const route = useVueRoute()

const navigationType = ref<NavigationTypes>(route.hash ? 'hash' : 'path')

const specText = ref<string>('')
const specUrl = ref<string>('')
const currentPath = ref<string>(navigationType.value === 'path' ? route.path : route.hash.replace('#', ''))
const hideSchemas = ref<boolean>(false)
const hideDeprecated = ref<boolean>(false)
const hideTryIt = ref<boolean>(false)
const hideTryItInsomnia = ref<boolean>(false)
const allowContentScrolling = ref<boolean>(true)
const markdownStyles = ref<boolean>(true)
const showPoweredBy = ref<boolean>(false)
const allowCustomServerUrl = ref<boolean>(true)
const hideNavigationButtons = ref<boolean>(false)
const oauthRedirectUri = ref<string>(`${window.location.origin}/spec-renderer/oauth-callback.html`)
const hideOverviewTitle = ref<boolean>(false)

const handlePathNotFound = (requestedPath: string) => {
  console.error(`@kong/spec-renderer: ${requestedPath} not found. App to redirect to it's own 404`)
}

const sampleSpecSelected = async (sampleSpecUrl: string, resetPath: boolean) => {
  specText.value = ''
  specUrl.value = sampleSpecUrl
  if (resetPath) {
    currentPath.value = '/'
  }
}

const sampleSpecUploaded = (sampleSpecText: string, resetPath: boolean) => {
  specUrl.value = ''
  specText.value = sampleSpecText
  if (resetPath) {
    currentPath.value = '/'
  }
}
</script>

<style land="scss" scoped>
.sandbox-controls-container {
  align-items: center;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px 0;
}
</style>
