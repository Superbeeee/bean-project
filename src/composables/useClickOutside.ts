import { nextTick, onScopeDispose, watch, type Ref } from 'vue'

interface ClickOutsideOptions {
  /** 按 Esc 時也關閉（預設 false） */
  closeOnEscape?: boolean
}

/**
 * 下拉選單開啟時，點到 rootRef 外部（或按 Esc）就把 open 設回 false。
 *
 * listener 在 nextTick 之後才掛上，避開開啟當下那次點擊的冒泡，
 * 否則同一次點擊會立刻又把選單關掉。
 * 因為中間隔了一個 await，掛之前要再確認選單仍開著、scope 也還沒 dispose，
 * 否則「先 remove、後 add」會讓 listener 永久殘留在 document 上。
 */
export function useClickOutside(
  rootRef: Ref<HTMLElement | null>,
  open: Ref<boolean>,
  { closeOnEscape = false }: ClickOutsideOptions = {},
) {
  let attached = false
  let disposed = false

  function onDocumentClick(e: MouseEvent) {
    if (rootRef.value && !rootRef.value.contains(e.target as Node)) {
      open.value = false
    }
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') open.value = false
  }

  function attach() {
    if (attached) return
    document.addEventListener('click', onDocumentClick)
    if (closeOnEscape) document.addEventListener('keydown', onKeydown)
    attached = true
  }

  function detach() {
    if (!attached) return
    document.removeEventListener('click', onDocumentClick)
    if (closeOnEscape) document.removeEventListener('keydown', onKeydown)
    attached = false
  }

  watch(open, async (isOpen) => {
    if (!isOpen) {
      detach()
      return
    }
    await nextTick()
    // await 期間可能已被關閉或元件已卸載
    if (open.value && !disposed) attach()
  })

  onScopeDispose(() => {
    disposed = true
    detach()
  })
}
