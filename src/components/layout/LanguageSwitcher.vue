<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { SUPPORTED_LOCALES, applyDocumentLang, type LocaleCode } from '@/i18n'
import { useClickOutside } from '@/composables/useClickOutside'

const props = withDefaults(
  defineProps<{
    theme?: string
    /** 下拉選單對齊方向：header 靠右、側邊選單靠左 */
    align?: 'left' | 'right'
  }>(),
  { theme: 'dark', align: 'right' },
)

const { locale } = useI18n()

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)

const current = computed(
  () => SUPPORTED_LOCALES.find((l) => l.code === locale.value) ?? SUPPORTED_LOCALES[0],
)

const triggerRef = ref<HTMLButtonElement | null>(null)
// 同一頁可能同時有 header 與側邊選單兩個實例，id 必須唯一
const menuId = useId()

// 點到元件外部或按 Esc 時關閉下拉選單
useClickOutside(rootRef, open, { closeOnEscape: true })

// 選單內的按鈕會隨 v-if 移除，關閉時把 focus 還給觸發按鈕，避免 focus 掉回 body
function closeAndFocusTrigger() {
  open.value = false
  triggerRef.value?.focus()
}

async function applyLocale(code: LocaleCode) {
  locale.value = code
  localStorage.setItem('locale', code)
  applyDocumentLang(code)
  // 等 DOM 更新完成，View Transition 才能擷取到切換後的畫面
  await nextTick()
}

function switchLocale(code: LocaleCode) {
  closeAndFocusTrigger()
  if (code === locale.value) return

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // 用 View Transition 讓全頁文字以淡入淡出交接，避免瞬間硬跳；
  // 瀏覽器不支援或使用者要求減少動態時，直接切換。
  if (!reduceMotion && typeof document.startViewTransition === 'function') {
    const transition = document.startViewTransition(() => applyLocale(code))
    // 快速連續切換時，新的 transition 會中止前一個，前一個的 ready 會以 AbortError reject；
    // 語言本身仍會由 callback 正常套用，這裡吞掉以免出現 uncaught exception。
    transition.ready.catch(() => {})
  } else {
    applyLocale(code)
  }
}
</script>

<template>
  <div ref="rootRef" class="relative">
    <!-- 收合狀態：只顯示目前語言 -->
    <button
      ref="triggerRef"
      type="button"
      class="flex h-[30px] w-[30px] items-center justify-center rounded-full border text-[13px] leading-none transition-colors duration-300"
      :class="
        theme === 'white'
          ? 'border-white/50 text-white hover:border-white hover:bg-white/10'
          : 'border-black/30 text-black hover:border-black hover:bg-black/5'
      "
      :aria-label="current.name"
      :aria-expanded="open"
      :aria-controls="menuId"
      @click="open = !open"
    >
      {{ current.label }}
    </button>

    <!-- 展開狀態 -->
    <!-- 進場用 CSS keyframes 而非 <Transition>：切換語言時會啟動 View Transition，
         期間畫面凍結會讓 Vue 等不到 transitionend，面板會卡在 DOM 裡擋住點擊 -->
    <!-- 採 disclosure 模式（按鈕 + aria-expanded 控制一組一般按鈕），
         不用 listbox 語意，因為 listbox 需要方向鍵等完整鍵盤行為 -->
    <ul
      v-if="open"
      :id="menuId"
      class="lang-dropdown absolute top-10 z-50 w-36 overflow-hidden rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
      :class="align === 'left' ? 'left-0' : 'right-0'"
      @keydown.esc="closeAndFocusTrigger"
    >
      <li v-for="l in SUPPORTED_LOCALES" :key="l.code">
        <button
          type="button"
          class="flex w-full items-center justify-between px-4 py-2 text-left text-sm transition-colors hover:bg-gray-50"
          :class="locale === l.code ? 'font-bold text-primary' : 'text-gray-600'"
          :aria-current="locale === l.code ? 'true' : undefined"
          @click="switchLocale(l.code)"
        >
          <span>{{ l.name }}</span>
          <span class="text-xs text-gray-400">{{ l.label }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.lang-dropdown {
  animation: lang-dropdown-in 0.18s ease-out;
}

@keyframes lang-dropdown-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .lang-dropdown {
    animation: none;
  }
}
</style>
