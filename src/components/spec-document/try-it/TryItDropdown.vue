<template>
  <div
    class="tryit-wrapper"
    :class="data.method"
  >
    <button
      class="call-button"
      :class="{ 'no-dropdown': !showInsomnia || hideTryIt }"
      :data-testid="`tryit-call-button-${data.id}`"
      :disabled="isLoading"
      @click="startApiCall"
    >
      <component
        :is="tryItIcon"
        v-if="tryItIcon"
        class="tryit-method-icon"
      />
      Try It!
    </button>

    <SelectDropdown
      v-if="showInsomnia && !hideTryIt"
      :id="`tryit-dropdown-${data.id}`"
      class="tryit-dropdown"
      :data-testid="`tryit-dropdown-${data.id}`"
      :disabled="isLoading"
      :items="items"
      placement="bottom-end"
      trigger-button=""
    >
      <template #browser-item="{ item }">
        <button
          :data-testid="`tryit-send-request-${data.id}`"
          @click="selectionChanged(item)"
        >
          <NetworkIcon />
          {{ item.label }}
        </button>
      </template>
      <template #insomnia-item="{ item }">
        <button
          :data-testid="`tryit-insomnia-${data.id}`"
          @click=" selectionChanged(item)"
        >
          <InsomniaIcon />
          {{ item.label }}
        </button>
      </template>
    </SelectDropdown>
  </div>
</template>

<script setup lang="ts">
import { inject, ref, computed, watch } from 'vue'
import type { PropType, Ref } from 'vue'
import type { IHttpOperation } from '@stoplight/types'
import SelectDropdown from '@/components/common/SelectDropdown.vue'
import type { SelectItem } from '@/types'
import { NetworkIcon, InsomniaIcon, ProgressIcon } from '@kong/icons'
import composables from '@/composables'

const props = defineProps({
  data: {
    type: Object as PropType<IHttpOperation>,
    required: true,
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits<{
  (e: 'tryit-api-call'): void
}>()

const hideInsomniaTryIt = inject<Ref<boolean>>('hide-insomnia-tryit', ref(false))
const hideTryIt = inject<Ref<boolean>>('hide-tryit', ref(false))
const specUrl = inject<Ref<string>>('spec-url', ref(''))

// when property forced or url of the specification is not provided
const showInsomnia = computed((): boolean => {
  return !(hideInsomniaTryIt.value || !specUrl.value)
})

const items = computed((): SelectItem[] => {
  const _items: SelectItem[] = []

  if (!hideTryIt.value) {
    _items.push({
      label: 'in Browser',
      value: 'browser',
      key: 'browser',
    })
  }

  if (showInsomnia.value) {
    _items.push({
      label: 'in Insomnia',
      value: 'insomnia',
      key: 'insomnia',
    })
  }

  return _items
})

const tryItIcon = computed(() => {
  if (props.isLoading) {
    return ProgressIcon
  }

  if (!showInsomnia.value) {
    return null
  }

  return selectedTryItMethodKey.value === 'browser' ? NetworkIcon : InsomniaIcon
})

const { selectedTryItMethodKey } = composables.useTryItState()

const startApiCall = (event?: Event) => {
  if (!event || !(event.target as HTMLElement).dataset.selectDropdownTrigger) {
    if (selectedTryItMethodKey.value === 'browser') {
      emit('tryit-api-call')
    } else {
      window.open(
        `https://insomnia.rest/run?uri=${encodeURIComponent(specUrl.value)}`, '_blank')
    }
  }
}

const selectionChanged = (item: SelectItem) => {
  selectedTryItMethodKey.value = item.key || 'browser'
  startApiCall()
}

watch([hideTryIt, showInsomnia], () => {
  if (hideTryIt.value && showInsomnia.value) {
    selectedTryItMethodKey.value = 'insomnia'
  } else {
    selectedTryItMethodKey.value = 'browser'
  }
}, {
  immediate: true,
})
</script>

<style lang="scss" scoped>
@mixin method-appearance(
  $methodColor: var(--kui-method-color-text-get, $kui-method-color-text-get),
  $hoverBg: var(--kui-method-color-background-get, $kui-method-color-background-get),
  $textColor: $methodColor,
) {
  .call-button {
    border-color: var(--kui-button-color-border-secondary, $methodColor);
    color: var(--kui-button-color-text-secondary, $textColor);

    &:hover,
    &:focus {
      background-color: var(--kui-button-color-background-secondary-hover, $hoverBg);
      border-color: var(--kui-button-color-border-secondary-hover, $methodColor);
      color: var(--kui-button-color-text-secondary-hover, $textColor);
    }

    &:active {
      background-color: var(--kui-button-color-background-secondary-active, $hoverBg);
      border-color: var(--kui-button-color-border-secondary-active, $methodColor);
      color: var(--kui-button-color-text-secondary-active, $textColor);
    }

    &:disabled, &[disabled] {
      background-color: var(--kui-button-color-background-secondary-disabled, var(--kui-color-background-transparent, $kui-color-background-transparent));
      border-color: var(--kui-button-color-border-secondary-disabled, var(--kui-color-border-disabled, $kui-color-border-disabled));
      color: var(--kui-button-color-text-secondary-disabled, var(--kui-color-text-disabled, $kui-color-text-disabled));
      cursor: not-allowed;
    }
  }

  .tryit-dropdown {
    :deep(.trigger-button) {
      border-color: var(--kui-button-color-border-secondary, $methodColor);

      .select-chevron-icon {
        color: var(--kui-button-color-text-secondary, $textColor) !important;
      }

      &:hover,
      &:focus {
        background-color: var(--kui-button-color-background-secondary-hover, $hoverBg) !important;
        border-color: var(--kui-button-color-border-secondary-hover, $methodColor);
        color: var(--kui-button-color-text-secondary-hover, $textColor) !important;

        .select-chevron-icon {
          color: var(--kui-button-color-text-secondary-hover, $textColor) !important;
        }
      }

      &:active {
        background-color: var(--kui-button-color-background-secondary-active, $hoverBg) !important;
        border-color: var(--kui-button-color-border-secondary-active, $methodColor);
        color: var(--kui-button-color-text-secondary-active, $textColor) !important;

        .select-chevron-icon {
          color: var(--kui-button-color-text-secondary-active, $textColor) !important;
        }
      }

      &:disabled, &[disabled] {
        background-color: var(--kui-button-color-background-secondary-disabled, var(--kui-color-background-transparent, $kui-color-background-transparent));
        border-color: var(--kui-button-color-border-secondary-disabled, var(--kui-color-border-disabled, $kui-color-border-disabled));
        color: var(--kui-button-color-text-secondary-disabled, var(--kui-color-text-disabled, $kui-color-text-disabled));
        cursor: not-allowed;

        .select-chevron-icon {
          color: var(--kui-button-color-text-secondary-disabled, var(--kui-color-text-disabled, $kui-color-text-disabled)) !important;
        }
      }
    }
  }
}

.tryit-wrapper {
  display: flex;
  gap: var(--kui-space-40, $kui-space-40);

  @media (min-width: $kui-breakpoint-mobile) {
    gap: var(--kui-space-0, $kui-space-0);
  }

  @include method-appearance(
    var(--kui-color-border, $kui-color-border),
    var(--kui-color-background-primary-weakest, $kui-color-background-primary-weakest),
    var(--kui-color-text-neutral, $kui-color-text-neutral),
  );

  &.get, &.query {
    @include method-appearance(
      var(--kui-method-color-text-get, $kui-method-color-text-get),
      var(--kui-method-color-background-get, $kui-method-color-background-get),
    );
  }

  &.post {
    @include method-appearance(
      var(--kui-method-color-text-post, $kui-method-color-text-post),
      var(--kui-method-color-background-post, $kui-method-color-background-post),
    );
  }

  &.put {
    @include method-appearance(
      var(--kui-method-color-text-put, $kui-method-color-text-put),
      var(--kui-method-color-background-put, $kui-method-color-background-put),
    );
  }

  &.delete {
    @include method-appearance(
      var(--kui-method-color-text-delete, $kui-method-color-text-delete),
      var(--kui-method-color-background-delete, $kui-method-color-background-delete),
    );
  }

  &.patch {
    @include method-appearance(
      var(--kui-method-color-text-patch, $kui-method-color-text-patch),
      var(--kui-method-color-background-patch, $kui-method-color-background-patch),
    );
  }

  &.options {
    @include method-appearance(
      var(--kui-method-color-text-options, $kui-method-color-text-options),
      var(--kui-method-color-background-options, $kui-method-color-background-options),
    );
  }

  &.head {
    @include method-appearance(
      var(--kui-method-color-text-head, $kui-method-color-text-head),
      var(--kui-method-color-background-head, $kui-method-color-background-head),
    );
  }

  &.connect {
    @include method-appearance(
      var(--kui-method-color-text-connect, $kui-method-color-text-connect),
      var(--kui-method-color-background-connect, $kui-method-color-background-connect),
    );
  }

  &.trace {
    @include method-appearance(
      var(--kui-method-color-text-trace, $kui-method-color-text-trace),
      var(--kui-method-color-background-trace, $kui-method-color-background-trace),
    );
  }
}

.call-button {
  @include default-button-reset;
  align-items: center;
  background-color: var(--kui-button-color-background-secondary, var(--kui-color-background, $kui-color-background));
  border-color: var(--kui-button-color-border-secondary, var(--kui-color-border, $kui-color-border));
  border-radius: var(--kui-button-border-radius-medium, var(--kui-border-radius-30, $kui-border-radius-30));
  border-style: solid;
  border-width: var(--kui-button-border-width-medium, var(--kui-border-width-20, $kui-border-width-20));
  display: flex;
  font-size: var(--kui-button-font-size-medium, var(--kui-font-size-30, $kui-font-size-30));
  font-weight: var(--kui-button-font-weight, var(--kui-font-weight-semibold, $kui-font-weight-semibold));
  gap: var(--kui-space-30, $kui-space-30);
  justify-content: center;
  line-height: var(--kui-button-line-height-medium, var(--kui-line-height-30, $kui-line-height-30));
  padding: var(--kui-button-padding-y-medium, var(--kui-space-20, $kui-space-20)) var(--kui-button-padding-x-medium, var(--kui-space-30, $kui-space-30));
  white-space: nowrap;
  width: 100%;

  @media (min-width: $kui-breakpoint-mobile) {
    border-bottom-right-radius: var(--kui-border-radius-0, $kui-border-radius-0);
    border-right-width: var(--kui-border-width-0, $kui-border-width-0);
    border-top-right-radius: var(--kui-border-radius-0, $kui-border-radius-0);
  }

  &.no-dropdown {
    border-radius: var(--kui-button-border-radius-medium, var(--kui-border-radius-30, $kui-border-radius-30));
    border-right-width: var(--kui-button-border-width-medium, var(--kui-border-width-20, $kui-border-width-20));
    padding: var(--kui-button-padding-y-medium, var(--kui-space-20, $kui-space-20)) var(--kui-button-padding-x-medium, var(--kui-space-40, $kui-space-40));
  }

  .tryit-method-icon {
    height: var(--kui-button-icon-size-medium, var(--kui-icon-size-40, $kui-icon-size-40)) !important;
    width: var(--kui-button-icon-size-medium, var(--kui-icon-size-40, $kui-icon-size-40)) !important;
  }
}

.tryit-dropdown {
  display: flex;

  :deep(.trigger-button) {
    background-color: var(--kui-button-color-background-secondary, var(--kui-color-background-transparent, $kui-color-background-transparent));
    border-color: var(--kui-button-color-border-secondary, var(--kui-color-border, $kui-color-border));
    border-radius: var(--kui-button-border-radius-medium, var(--kui-border-radius-30, $kui-border-radius-30));
    border-style: solid;
    border-width: var(--kui-button-border-width-medium, var(--kui-border-width-20, $kui-border-width-20));
    height: 100%;
    padding: var(--kui-button-padding-y-medium, var(--kui-space-20, $kui-space-20)) var(--kui-button-padding-x-medium, var(--kui-space-30, $kui-space-30));

    @media (min-width: $kui-breakpoint-mobile) {
      border-bottom-left-radius: var(--kui-border-radius-0, $kui-border-radius-0);
      border-left-width: var(--kui-border-width-0, $kui-border-width-0);
      border-top-left-radius: var(--kui-border-radius-0, $kui-border-radius-0);
      // inner (left) edge keeps the tighter semantic padding so the chevron sits close to the split
      padding: var(--kui-button-padding-y-medium, var(--kui-space-20, $kui-space-20)) var(--kui-button-padding-x-medium, var(--kui-space-30, $kui-space-30)) var(--kui-button-padding-y-medium, var(--kui-space-20, $kui-space-20)) var(--kui-space-20, $kui-space-20);
    }
  }
}
</style>
