/**
 * The tooltip of a statistics visual (a grid cell, a box): it opens over the visual, never
 * in the flow, so that opening it moves nothing. On hover with a mouse, on tap with a
 * finger; a tap elsewhere, a scroll or Escape closes it.
 */
import { type Ref, onBeforeUnmount, onMounted, ref } from 'vue'

export interface FloatingTip {
  id: string
  lines: string[]
  /** Distance from the visual's left or right edge, and from its top, in unscaled pixels */
  x: number
  y: number
  align: 'left' | 'right'
}

/** `box` is the visual the tooltip floats over: its positioned container. */
export function useFloatingTip(box: Ref<HTMLElement | null>) {
  const tip = ref<FloatingTip | null>(null)

  function show(id: string, lines: string[] | undefined, event: Event): void {
    if (!lines?.length || !box.value) return
    const target = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const frame = box.value.getBoundingClientRect()
    // The computer layout is drawn at 1920 px and scaled: back to the unscaled pixels.
    const zoom = frame.width / box.value.offsetWidth || 1
    const left = (target.left - frame.left) / zoom
    const right = (frame.right - target.right) / zoom
    const align = left < right ? 'left' : 'right'
    tip.value = {
      id,
      lines,
      x: Math.max(0, align === 'left' ? left : right),
      y: (target.top - frame.top) / zoom,
      align,
    }
  }
  const hide = (): void => {
    tip.value = null
  }
  function onHover(id: string, lines: string[] | undefined, event: PointerEvent): void {
    if (event.pointerType === 'mouse') show(id, lines, event)
  }
  function onLeave(event: PointerEvent): void {
    if (event.pointerType === 'mouse') hide()
  }
  function onOutside(event: PointerEvent): void {
    if (tip.value && box.value && !box.value.contains(event.target as Node)) hide()
  }
  onMounted(() => document.addEventListener('pointerdown', onOutside))
  onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutside))

  return { tip, show, hide, onHover, onLeave }
}
