import * as hmUI from '@zos/ui'
import { px } from '@zos/utils'

export const K = {
  paper: 0xffffff, ink: 0x14201a, deep: 0x0b3442, snow: 0xfff4dc, summit: 0xef7f35, clay: 0xf6b93b,
  purple: 0xa3238e, lilac: 0xe58fd5, grey: 0xaab5ae, dim: 0x5f6963, rest: 0x8b958f, card: 0x1c2620, press: 0x2f3b34,
  bad: 0xc8102e, warn: 0xffd23f, contour: 0xd98a45,
}
export const FONT = 'fonts/overpass.ttf'
export function text(o) {
  return hmUI.createWidget(hmUI.widget.TEXT, {
    x: px(o.x), y: px(o.y), w: px(o.w), h: px(o.h), text: o.text || '', color: o.color === undefined ? K.paper : o.color,
    text_size: px(o.size), align_h: o.left ? hmUI.align.LEFT : o.right ? hmUI.align.RIGHT : hmUI.align.CENTER_H, align_v: o.top ? hmUI.align.TOP : hmUI.align.CENTER_V,
    text_style: o.wrap ? hmUI.text_style.WRAP : hmUI.text_style.ELLIPSIS, font: FONT,
  })
}
// Buttons often redraw the screen, so act just after the press: a button must not delete itself mid-press.
export const later = (f) => f && (() => { setTimeout(f, 20) })
export function button(o) {
  return hmUI.createWidget(hmUI.widget.BUTTON, {
    x: px(o.x), y: px(o.y), w: px(o.w), h: px(o.h), radius: px(o.r === undefined ? o.h / 2 : o.r), text: o.text, text_size: px(o.size || 28),
    color: o.color === undefined ? K.paper : o.color, normal_color: o.bg === undefined ? K.card : o.bg, press_color: o.press === undefined ? K.press : o.press,
    font: FONT, click_func: later(o.tap), longpress_func: later(o.hold),
  })
}
export function rect(o) {
  return hmUI.createWidget(hmUI.widget.FILL_RECT, { x: px(o.x), y: px(o.y), w: px(o.w), h: px(o.h), color: o.color, radius: px(o.r || 0) })
}
export function circle(x, y, r, color) {
  return hmUI.createWidget(hmUI.widget.CIRCLE, { center_x: px(x), center_y: px(y), radius: px(r), color })
}
export const show = (list, on) => list.forEach((w) => w.setProperty(hmUI.prop.VISIBLE, on))
export const setText = (w, t) => w.setProperty(hmUI.prop.TEXT, t)
export const remove = (list) => { list.forEach((w) => hmUI.deleteWidget(w)); list.length = 0 }
