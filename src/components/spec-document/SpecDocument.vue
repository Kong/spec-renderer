<template>
  <div
    v-if="!doContentScrolling"
    class="spec-renderer-document"
    :class="{ 'reset-margin': markdownStyles }"
  >
    <component
      :is="docComponent.component"
      v-if="docComponent?.component"
      v-bind="docComponent.props"
    />

    <DocumentNavigation
      v-if="neighborComponentList.length"
      :base-path="basePath"
      :navigation-type="navigationType"
      :neighbor-component-list="neighborComponentList"
      @item-selected="selectItem"
    />
  </div>
  <div
    v-else-if="serviceNode"
    ref="wrapper"
    class="nodes-wrapper"
    :class="{ 'reset-margin': markdownStyles }"
  >
    <div
      v-for="(node, idx) in nodesList"
      :id="`${idx}-nodecontainer`"
      :key="`${node.doc.uri}-${idx}`"
      class="spec-renderer-document"
    >
      <div v-if="node.component">
        <component
          :is="node.component"
          v-if="toRenderer[idx] == 'true' || toRenderer[idx] == 'forced'"
          v-bind="node.props"
        />
        <div
          v-else-if="renderPlain"
          class="placeholder"
        >
          {{ stringify(node.doc) }}
        </div>
        <div
          v-else
          class="placeholder"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { watch, ref, provide, computed, nextTick, onBeforeMount, useTemplateRef } from 'vue'
import { useMagicKeys, useWindowScroll, useWindowSize, useElementSize, useScroll, until, whenever } from '@vueuse/core'
import composables from '@/composables'
import type { PropType, ComputedRef } from 'vue'
import { NodeType } from '@/types'
import type { ServiceNode, ServiceChildNode, DocumentNavigationItem } from '@/types'
import HttpService from './HttpService.vue'
import HttpOperation from './HttpOperation.vue'
import HttpOperationTag from './HttpOperationTag.vue'
import AsyncOperation from './AsyncOperation.vue'
import HttpModel from './HttpModel.vue'
import AsyncMessage from './AsyncMessage.vue'
import ArticleNode from './ArticleNode.vue'
import UnknownNode from './UnknownNode.vue'
import DocumentNavigation from './DocumentNavigation.vue'
import { SECTIONS_TO_RENDER, MIN_SCROLL_DIFFERENCE, DISABLE_SCROLLING_ITEMS_LIMIT, DEFAULT_EXPANDED_PROPERTIES_DEPTH } from '@/constants'
import { BOOL_VALIDATOR, IS_TRUE, isSsr, findMatchingNode, NUMBER_VALIDATOR, convertToNumber } from '@/utils'
import type { NavigationTypes } from '@/types'
import { stringify, parse as parseFlatted } from 'flatted'
import type { TableOfContentsItem, TableOfContentsNode, TableOfContentsGroup } from '@/stoplight/elements-core'
import { isGroup, isLabel } from '../spec-renderer-toc'
import type { INodeTag } from '@stoplight/types'

const props = defineProps({
  document: {
    type: [Object, String],
    required: true,
  },
  /**
   * table of contents. when passed to the document we will use it to define the order of scrollable sections (nList)
   */
  tableOfContents: {
    type: [Object, String],
    default: null,
  },
  /**
   * URL to fetch spec document from
   */
  specUrl: {
    type: String,
    default: '',
  },
  currentPath: {
    type: String,
    required: true,
  },
  basePath: {
    type: String,
    default: '',
  },
  /**
   * Do not show TryIt section
   */
  hideTryIt: {
    type: [Boolean, String],
    validator: BOOL_VALIDATOR,
    default: false,
  },
  /**
   * Do not show  Insomnia option in TryIt
   */
  hideInsomniaTryIt: {
    type: [Boolean, String],
    validator: BOOL_VALIDATOR,
    default: false,
  },
  /**
   * Allow scrolling through operations/schemas
   */
  allowContentScrolling: {
    type: [Boolean, String],
    validator: BOOL_VALIDATOR,
    default: true,
  },
  /**
   * scrolling container that holds SpecDocument, use window by default
   */
  documentScrollingContainer: {
    type: String,
    default: '',
  },

  /**
   * Allow component itself to control URL in browser URL.
   * When false it becomes the responsibility of consuming app
   */
  controlAddressBar: {
    type: [Boolean, String],
    validator: BOOL_VALIDATOR,
    default: false,
  },
  /**
      Defines how links are specified in toc
        path - id becomes part of the URL path.
        hash - uses the hash portion of the URL to keep the UI in sync with the URL.
  */
  navigationType: {
    type: String as PropType<NavigationTypes>,
    default: 'path',
  },
  /**
   * Use default markdown styling
   */
  markdownStyles: {
    type: [Boolean, String],
    validator: BOOL_VALIDATOR,
    default: true,
  },
  /**
   * Allow user to add custom server url which will be added to the list of available servers
   */
  allowCustomServerUrl: {
    type: [Boolean, String],
    validator: BOOL_VALIDATOR,
    default: true,
  },
  /**
   * Hide navigation buttons at the bottom of the document.
   * Only relevant when not in content scrolling mode.
   */
  hideNavigationButtons: {
    type: [Boolean, String],
    validator: BOOL_VALIDATOR,
    default: true,
  },
  /**
   * Hide the spec download button.
   */
  hideDownloadButton: {
    type: [Boolean, String],
    validator: BOOL_VALIDATOR,
    default: false,
  },
  /**
   * Hide the spec title in the overview page header.
   * Version badges and the download button remain visible.
   */
  hideOverviewTitle: {
    type: [Boolean, String],
    validator: BOOL_VALIDATOR,
    default: false,
  },
  /**
   * Show a permalink icon on each operation that copies its URL to clipboard.
   */
  enableOperationLinks: {
    type: [Boolean, String],
    validator: BOOL_VALIDATOR,
    default: false,
  },
  /**
   * The max depth until which nested properties should remain expanded by default.
   */
  maxExpandedDepth: {
    type: [Number, String],
    validator: NUMBER_VALIDATOR,
    default: DEFAULT_EXPANDED_PROPERTIES_DEPTH,
  },
  /**
   * URL of the host's OAuth callback page, registered with the identity provider.
   */
  oauthRedirectUri: {
    type: String,
    default: '',
  },
})

const { highlighter, createHighlighter } = composables.useShiki()
const { initialize } = composables.useServerList()

// listen to Cmd+F to render the raw document for each endpoint to enable search
const keys = useMagicKeys()

whenever(() => keys['meta+f']?.value, () => {
  renderPlain.value = true
}, { once: true })

const serviceNode = ref<ServiceNode | null>(null)

// to be consumed in multi-level child components
provide<ComputedRef<string>>('spec-url', computed((): string => props.specUrl))
provide<ComputedRef<string>>('base-path', computed((): string => props.basePath))
provide<ComputedRef<boolean>>('hide-tryit', computed((): boolean => IS_TRUE(props.hideTryIt)))
provide<ComputedRef<boolean>>('hide-insomnia-tryit', computed((): boolean => IS_TRUE(props.hideInsomniaTryIt)))
provide<ComputedRef<boolean>>('markdown-styles', computed((): boolean => IS_TRUE(props.markdownStyles)))
provide<ComputedRef<number>>('max-expanded-depth', computed((): number => convertToNumber(props.maxExpandedDepth) || DEFAULT_EXPANDED_PROPERTIES_DEPTH))
provide<ComputedRef<string>>('oauth-redirect-uri', computed((): string => props.oauthRedirectUri))

const emit = defineEmits<{
  (e: 'path-not-found', requestedPath: string): void
  (e: 'content-scrolled', path: string): void
  (e: 'item-selected', id: string): void
}>()

// forced - assumed visible (rendered) even when hidden
const toRenderer = ref<Array<'true' | 'false' | 'forced'>>([])
const lastY = ref<number>()
const processScrolling = ref<boolean>(false)
const lastPath = ref<string>()
const wrapperRef = useTemplateRef('wrapper')
const renderPlain = ref<boolean>(false)

const specDocument = computed((): ServiceNode => {
  if (typeof props.document === 'string') {
    try {
      return <ServiceNode>parseFlatted(props.document)
    } catch {
      console.error('@kong/spec-renderer: error parsing provided document')
      return <ServiceNode>{}
    }
  }
  return <ServiceNode>props.document
})

const getDocumentComponent = (forServiceNode: ServiceNode | ServiceChildNode | null | undefined):
{
  component: any
  props: any
  doc: ServiceNode | ServiceChildNode
} | null => {
  if (!forServiceNode) return null

  const defaultProps = {
    data: forServiceNode.data,
  }
  switch (forServiceNode.type as unknown as typeof NodeType[keyof typeof NodeType]) {
    case NodeType.Article:
      return { component: ArticleNode, props: defaultProps, doc: forServiceNode }
    case NodeType.HttpOperation:
    case NodeType.HttpWebhook: {
      const permalinkUrl = IS_TRUE(props.enableOperationLinks) && forServiceNode.uri
        ? (props.navigationType === 'path'
          ? props.basePath + forServiceNode.uri
          : props.basePath + '#' + forServiceNode.uri)
        : ''
      return { component: HttpOperation, props: { ...defaultProps, permalinkUrl }, doc: forServiceNode }
    }
    case NodeType.HttpOperationTag:
      return { component: HttpOperationTag, props: { ...forServiceNode.data }, doc: forServiceNode }
    case NodeType.AsyncOperation:
      return { component: AsyncOperation, props: defaultProps, doc: forServiceNode }
    case NodeType.HttpService:
      return {
        component: HttpService,
        props: {
          ...defaultProps,
          specVersion: (<ServiceNode>forServiceNode).specVersion,
          allowCustomServerUrl: IS_TRUE(props.allowCustomServerUrl),
          hideDownloadButton: IS_TRUE(props.hideDownloadButton),
          hideOverviewTitle: IS_TRUE(props.hideOverviewTitle),
        },
        doc: forServiceNode,
      }
    case NodeType.Model:
      return { component: HttpModel, props: { ...defaultProps, title: forServiceNode.name }, doc: forServiceNode }
    case NodeType.AsyncMessage:
      return { component: AsyncMessage, props: { ...defaultProps, title: forServiceNode.name }, doc: forServiceNode }
    default:
      return { component: UnknownNode, props: defaultProps, doc: forServiceNode }
  }
}

/**
 * Get tag data by name
 * @param tagName The name of the tag to retrieve
 */
const getTagData = (tagName: string): Omit<INodeTag, 'id'> | undefined => {
  const tag = specDocument.value?.data?.tags?.find(t => t.name === tagName)
  return tag ? { name: tag.name, description: tag?.description } : undefined
}

const scrollingContainerEl = computed(():HTMLElement | null => {
  if (isSsr()) {
    return null
  }
  if (!props.documentScrollingContainer) {
    return null
  }
  return document.querySelector(props.documentScrollingContainer)
})

const { y: yPositionWindow, isScrolling: isScrollingWindow } = useWindowScroll()
const { y: yPositionContainer, isScrolling: isScrollingContainer } = useScroll(scrollingContainerEl.value)

const windowSize = useWindowSize()
const scrollableContainerSize = useElementSize(scrollingContainerEl.value)

const yPosition = computed(() => {
  return scrollingContainerEl.value ? yPositionContainer.value : yPositionWindow.value
})

const isScrolling = computed(() => {
  return scrollingContainerEl.value ? isScrollingContainer.value : isScrollingWindow.value
})

const containerSize = computed(() => {
  return scrollingContainerEl.value ? scrollableContainerSize : windowSize
})

const nodesList = computed(() => {
  let nList = []

  // first one - overview
  nList.push(...[specDocument.value])

  if (props.tableOfContents === null) {

    // first all without tags, but not schemas
    nList.push(...specDocument.value.children.filter(child => (child.tags || []).length === 0 && child.type !== 'model'))

    // next by tag ordered
    specDocument.value.tags?.forEach((t: string) => {
      nList.push(...specDocument.value.children.filter((child: any) => (child.tags || []).includes(t)))
    })

    // next - where tag is not matching list of tags
    nList.push(...specDocument.value.children.filter(child => {
      if (!child.tags || child.tags.length === 0) {
        return false
      }
      return !!child.tags.find( (childTag) => (!specDocument.value.tags.includes(childTag)))
    }))


    // very last - schemas
    nList.push(...specDocument.value.children.filter(child => (child.tags || []).length === 0 && child.type === 'model'))
  } else {
    let toc = props.tableOfContents
    if (typeof props.tableOfContents === 'string') {
      try {
        toc = <TableOfContentsItem[]>parseFlatted(toc as string)
      } catch {
        console.error('@kong/spec-renderer: error parsing provided toc')
      }
    }

    const crawl = (item: TableOfContentsGroup): void => {
      if (!Array.isArray(item.items)) {
        return
      }
      for (let i = 0; i < item.items.length; i++) {
        // Labels are sidebar-only separators; they should not create document sections.
        if (isLabel(item.items[i])) {
          continue
        }
        const childItem = item.items[i] as TableOfContentsNode
        if (childItem.id === '/') {
          continue
        }
        // check if the item is a tag, and if so, add it to the nodes list if it at least has a name
        if (isGroup(childItem) && 'itemsType' in childItem) {
          const tagData = getTagData(childItem.title)
          if (tagData && tagData?.name) {
            nList.push({ type: NodeType.HttpOperationTag, data: tagData, name: childItem.title })
          }
        }
        if ((item.items[i] as TableOfContentsGroup).items) {
          crawl((item.items[i] as TableOfContentsGroup))
        } else {
          const matchingNode = findMatchingNode(specDocument.value, childItem.id)
          if (matchingNode) {
            nList.push({ ...matchingNode, uri: childItem.id })
          }
        }
      }
    }
    crawl({ title: '', initiallyExpanded: false, items: <TableOfContentsItem[]>toc })
  }

  const docComponentList = []
  // transforming to components
  for (let i = 0; i < nList.length; i++) {
    const component = getDocumentComponent(nList[i])
    if (component) {
      docComponentList.push(component)
    }
  }
  return docComponentList
})

const activePathIdx = computed(() => nodesList.value.findIndex(node => node.doc.uri === props.currentPath))

const docComponent = computed(() => {
  return nodesList.value[activePathIdx.value]
})

const doContentScrolling = computed(():boolean => {
  return IS_TRUE(props.allowContentScrolling) && specDocument.value.children.length < DISABLE_SCROLLING_ITEMS_LIMIT
})

const hideNavigation = computed((): boolean => {
  return IS_TRUE(props.hideNavigationButtons) && specDocument.value.children.length < DISABLE_SCROLLING_ITEMS_LIMIT
})

const neighborComponentList = computed<DocumentNavigationItem[]>(() => {
  const list: DocumentNavigationItem[] = []

  if (hideNavigation.value || doContentScrolling.value) {
    return list
  }

  for (const idx of [-1, 1]) {
    const node = nodesList.value[activePathIdx.value + Number(idx)]

    if (node) {
      list.push({
        name: node.doc.name,
        uri: node.doc.uri,
        type: idx === -1 ? 'previous' : 'next',
        ...(node.doc.type === 'http_operation' && node.doc.data.method
          ? { method: node.doc.data.method }
          : {}),
      })
    }
  }

  return list
})

const scrolledItemsCounter = ref<number>(0)
const selectItem = (newUrl: string): void => {
  if (IS_TRUE(props.controlAddressBar)) {
    // we only have path and hash for now
    const newPath = props.navigationType === 'path' ? props.basePath + newUrl : props.basePath + '#' + newUrl
    window.history.pushState({}, '', newPath)
    scrolledItemsCounter.value = 0
  }

  emit('item-selected', newUrl)
}


const forceRenderer = (visibleIdx: number[]) => {
  const newToRenderer = Array(nodesList.value.length).fill('false', 0)
  visibleIdx.sort()

  for (let i = 0; i < newToRenderer.length; i++) {
    newToRenderer[i] = toRenderer.value[i]
    if (visibleIdx.includes(i)) {
      newToRenderer[i] = 'true'
    } else if (newToRenderer[i] !== 'true' && ((i - visibleIdx[visibleIdx.length - 1]!) <= SECTIONS_TO_RENDER) && ((visibleIdx[0]! - i) <= SECTIONS_TO_RENDER)) {
      newToRenderer[i] = 'forced'
    } else {
      // to remove already rendered uncomment this line
      //newToRenderer[i] = 'false'
    }
  }
  toRenderer.value = newToRenderer
}


watch(() => ({ nodesList: nodesList.value,
  yPosition: yPosition.value,
  isScrolling: isScrolling.value,
  wrapperRef: wrapperRef.value,
  wHeight: containerSize.value.height.value,
  wWidth: containerSize.value.width.value,
}), (newValue, oldValue) => {

  if (!doContentScrolling.value) {
    // case when scrolling is not enabled - we do not need to do anything else
    return
  }

  if (!processScrolling.value) {
    return
  }

  if (!newValue.nodesList) {
    return
  }

  if (!newValue.wrapperRef) {
    return
  }
  if (oldValue?.wHeight !== newValue.wHeight || oldValue?.wWidth != newValue.wWidth ) {
    lastY.value = undefined
  }

  if ( newValue.isScrolling && lastY.value != undefined
    && Math.abs(newValue.yPosition - lastY.value) < MIN_SCROLL_DIFFERENCE) {
    return
  }

  const visibleEls:Array<Record<string, any>> = []
  const visibleIndexes: number[] = []
  Array.from(newValue.wrapperRef.children).forEach((c, i) => {
    const cEl = c as HTMLElement

    // this is below visible
    if (cEl.offsetTop - newValue.yPosition > newValue.wHeight) {
      return
    }
    // this is above visible
    if (cEl.offsetTop + cEl.offsetHeight < newValue.yPosition) {
      return
    }
    const cutFromTop = newValue.yPosition - cEl.offsetTop
    const cutFromBottom = cEl.offsetTop + cEl.offsetHeight - (newValue.yPosition + newValue.wHeight)
    const visibleHeight = cEl.offsetHeight - (cutFromTop < 0 ? 0 : cutFromTop) - (cutFromBottom < 0 ? 0 : cutFromBottom)
    const visibleHeightP:number = visibleHeight * 100 / cEl.offsetHeight
    visibleEls.push({ idx: i, cEl, vHp: visibleHeightP | 0 })
    visibleIndexes.push(i)
  })
  visibleEls.sort((e1, e2) => {
    return e1.vHp === e2.vHp ? 0 : e1.vHp > e2.vHp ? -1 : 1
  })

  if (visibleEls.length === 0) {
    lastY.value = newValue.yPosition
    return
  }


  // now out of all elements in visibleEls we  need to find the one that is most visible
  const mostVisibleIdx = visibleEls[0]?.idx
  forceRenderer(visibleIndexes)
  const newUri = nodesList.value[mostVisibleIdx]?.doc.uri

  // we do not want to emit content-scrolled if we are still in the process of scrolling
  if (newUri && newUri !== lastPath.value && !newValue.isScrolling) {
    emit('content-scrolled', newUri)
    if (props.controlAddressBar) {
      // we only have path and hash for now
      const newPath = props.navigationType === 'path' ? props.basePath + newUri : props.basePath + '#' + newUri
      window.history[scrolledItemsCounter.value++ > 0 ? 'replaceState' : 'pushState']({}, '', newPath)
    }
    lastPath.value = newUri
  }
  lastY.value = newValue.yPosition
  // we look through elements and find the one that should be visible
}, { immediate: true })

const waitForElementPosition = (elementSelector: string, maxRetries: number, callback: (element: HTMLElement) => void) => {
  let tryNumber = 0
  const intervalId = setInterval(() => {
    const element = document.querySelector(elementSelector) as HTMLElement
    if (element && element.offsetTop > 0) {
      clearInterval(intervalId)
      callback(element)
    }
    tryNumber++
    // avoid max call stack error, it should not take longer than a sec...
    if (tryNumber >= maxRetries) {
      clearInterval(intervalId)
      callback(element)
    }
  }, 100)
}


/** we show tryIt section when it's requested to be hidden and when node */
watch(() => ({
  pathname: props.currentPath,
  document: specDocument.value }), async (newValue, oldValue) => {

  const { pathname, document: newDocument } = newValue
  const { document: oldDocument } = oldValue || {}

  const isRootPath = !pathname || pathname === '/'
  serviceNode.value = <ServiceNode>(isRootPath ? newDocument : findMatchingNode(newDocument, pathname))
  if (!serviceNode.value) {
    emit('path-not-found', pathname)
    return
  }

  if (oldDocument !== newDocument) {
    lastY.value = 0
    renderPlain.value = false

    // initialize the centralized state for server list from the document's root servers
    initialize(newDocument.data?.servers ?? [])
  }

  if (!doContentScrolling.value) {
    if (!highlighter.value && !isSsr()) {
      await createHighlighter()
    }
    // case when scrolling is not enabled - we do not need to do anything else
    return
  }

  if (pathname === oldValue?.pathname && oldValue?.pathname) {
    return
  }
  if (pathname === lastPath.value) {
    // KHCP-14793 this is to prevent the unexpected scrolljump
    return
  }

  processScrolling.value = false

  const pathIdx = nodesList.value.findIndex(node => node.doc.uri === pathname)
  forceRenderer([pathIdx])

  // the rest of this watcher only need to be executed when in non-ssr mode
  if (isSsr()) {
    return
  }

  await nextTick()


  // now we want to find position of the active element and if it is not visible force it to be visible
  if (document) {
    if (!wrapperRef.value) {
      // KHCP-15336 there is a case in portal when wrapperRef is not initialised at this point
      await until(wrapperRef).not.toBeNull({ timeout: 10000 })
    }
    const activeElementSelector = `[id="${pathIdx}-nodecontainer"]`
    const activeSectionEl = wrapperRef.value?.querySelector(activeElementSelector)

    if (activeSectionEl) {
      /*
        special handling for pathIdx = 0 ('/' - we want to make sure entire container with what's on top is visible for this case,
        and yes, we still need to force scroll to fix KHCP-14499 for portal
      */
      if (pathIdx === 0) {
        if (!scrollingContainerEl.value) {
          window.scrollTo(0, 0)
        } else {
          scrollingContainerEl.value.scrollTo(0, 0)
        }
      } else {
        if (!scrollingContainerEl.value || yPositionContainer.value > 0) {
          // KHCP-15336 - scrollIntoView likes to be in it's own timeout KHCP-15336
          setTimeout(() => activeSectionEl.scrollIntoView({ behavior: 'instant' }), 50)
        } else {
          // TDX-5469 - give it a little help for the first time scrollingINfo, wait till element is positioned inside of container
          waitForElementPosition(activeElementSelector, 10, (element: HTMLElement) => {
            element.scrollIntoView({ behavior: 'instant' })
          })
        }
      }
      lastPath.value = pathname
    }
    setTimeout(async () => {
      // now as we have our current section visible start re-drawing all the sections
      processScrolling.value = true
    }, 500)
  }
}, { immediate: true })


onBeforeMount(async () => {
  await createHighlighter()
})

</script>

<style lang="scss" scoped>
.spec-renderer-document {
  background-color: var(--kui-color-background-transparent, $kui-color-background-transparent);
  box-sizing: border-box;
  color: var(--kui-spec-renderer-color-text, var(--kui-color-text, $kui-color-text));
  container: spec-document / inline-size;
  padding: var(--kui-space-40, $kui-space-40) var(--kui-space-0, $kui-space-0);

  :deep(details) {
    > summary {
      &::marker,
      &::-webkit-details-marker {
        display: none;
      }
    }
  }
}

.nodes-wrapper {
  .overview-page, .spec-renderer-document {
    margin-bottom: var(--kui-space-100, $kui-space-100);
    padding-bottom: var(--kui-space-100, $kui-space-100);
  }

  .spec-renderer-document {
    border-bottom: var(--kui-border-width-10, $kui-border-width-10) solid var(--kui-spec-renderer-color-border, var(--kui-color-border, $kui-color-border));

    &:last-child {
      border-bottom: none;
    }
  }

  .placeholder {
    height: 800px;
    max-height: 800px;
    opacity: 0;
    overflow: hidden;
  }
}

.reset-margin {
  * {
    margin: var(--kui-space-0, $kui-space-0);
  }
}
</style>
