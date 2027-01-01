import { BasePage } from '@zeppos/zml/base-page'
import * as hmUI from '@zos/ui'
import { px } from '@zos/utils'
import { replace } from '@zos/router'
import { setWakeUpRelaunch } from '@zos/display'
import { Geolocation } from '@zos/sensor'
import { K, text, button, remove, setText } from '../lib/look'
import { store, flush, queueRun, why } from '../lib/store'
import { km, lengthOf } from '../lib/core'

Page(BasePage({
  state: { w: [], pick: null, msg: '', dead: false },
  onInit() {
    setWakeUpRelaunch({ relaunch: false })
  },
  build() {
    if (hmUI.setStatusBarVisible) hmUI.setStatusBarVisible(false)
    if (store.run()) { replace({ url: 'page/run' }); return }
    this.state.busy = false
    this.draw()
    this.refresh()
  },
  onDestroy() { this.state.dead = true; this.warm(false) },
  // Find GPS while you're on the Go screen, so the clock isn't running while it searches.
  warm(on) {
    if (!on) { if (this.poll) clearInterval(this.poll); if (this.geo) this.geo.stop(); this.poll = this.geo = null; return }
    if (this.geo) return
    this.geo = new Geolocation(); this.geo.start()
    this.poll = setInterval(() => this.gps(), 500)
  },
  gps() {
    const S = this.state
    if (!this.geo || !S.pick || !S.gpsT) return
    const ok = this.geo.getStatus() === 'A', g = ok ? 'GPS ready' : this.geo.getEnabled && !this.geo.getEnabled() ? 'Location is turned off' : 'Finding GPS…'
    if (g !== S.g) { S.g = g; setText(S.gpsT, g) }
  },
  // Ask the phone for the courses, and send any results that were waiting.
  async refresh() {
    const S = this.state
    if (S.busy) return
    S.busy = true; S.msg = 'Checking your phone…'; this.draw()
    try {
      const a = await this.request({ method: 'courses' }, { timeout: 20000 })
      store.setCourses(a.courses || []); store.setRunner(a.runner || ''); store.setLink({ code: a.code || '', linked: !!a.linked })
      // no code and no explanation means the Zepp app is still running an older phone half
      S.msg = a.note || (a.code ? '' : 'Phone part is out of date. Delete Kontour, then install it again.')
      const l = store.last()
      if (l && l.end && !l.up) { queueRun(l, ''); store.setLast(l) } // finished before this version sent runs
      await flush(this)
    } catch (e) { S.msg = store.courses().length ? 'Phone not in reach. Saved courses still work.' : 'Can’t reach your phone. Open the Zepp app on it, then tap Refresh.' }
    S.busy = false
    if (!S.dead) this.draw()
  },
  draw() {
    const S = this.state, w = S.w
    S.gpsT = null
    remove(w)
    if (S.pick) return this.drawPick()
    const cs = store.courses(), L = store.link(), n = new Set(store.pending().map((r) => r.run_id).concat(store.out().map((r) => r.id))).size
    w.push(hmUI.createWidget(hmUI.widget.IMG, { x: px(204), y: px(34), src: 'img/mark.png' }))
    let y = 118
    if (!cs.length && !L.linked) {
      w.push(text({ x: 90, y: y - 4, w: 300, h: 36, size: 26, color: K.grey, text: L.code ? 'Your watch code' : 'Link to Kontour' }))
      w.push(text({ x: 40, y: y + 30, w: 400, h: 80, size: L.code ? 68 : 28, color: L.code ? K.lilac : K.paper, text: L.code ? L.code.slice(0, 3).toUpperCase() + ' ' + L.code.slice(3).toUpperCase() : S.msg === 'Checking your phone…' ? 'Getting a code…' : 'No code yet' }))
      w.push(text({ x: 50, y: y + 112, w: 380, h: 106, size: 24, color: K.grey, wrap: true, text: L.code ? 'In Kontour on your phone, open Menu, then Watch, and enter this. Then tap Refresh.' : 'This needs your phone nearby with the Zepp app open.' }))
      y += 226
    } else if (!cs.length) {
      w.push(text({ x: 60, y, w: 360, h: 48, size: 34, text: 'No courses yet' }))
      w.push(text({ x: 50, y: y + 50, w: 380, h: 140, size: 25, color: K.grey, wrap: true, text: 'Open a course in Kontour on your phone and tap Send to watch. Then tap Refresh here.' }))
      y += 204
    } else {
      for (const c of cs) {
        w.push(button({ x: 44, y, w: 392, h: 92, r: 22, text: c.name, size: 30, tap: () => { S.pick = c; this.warm(true); this.draw() } }))
        y += 104
      }
      y += 6
    }
    if (n) { w.push(text({ x: 50, y, w: 380, h: 40, size: 24, color: K.clay, text: n + (n > 1 ? ' runs' : ' run') + ' waiting for your phone' })); y += 46; if (why.text && !S.busy) { w.push(text({ x: 50, y, w: 380, h: 64, size: 20, color: K.grey, wrap: true, text: 'Not sent: ' + why.text })); y += 70 } }
    w.push(button({ x: 130, y, w: 220, h: 72, text: 'Refresh', size: 28, tap: () => this.refresh() }))
    y += 82
    w.push(text({ x: 70, y, w: 340, h: 70, size: 22, color: K.grey, wrap: true, text: S.msg }))
    w.push(text({ x: 140, y: y + 72, w: 200, h: 30, size: 20, color: K.grey, text: 'Version 1.5.0' }))
    // room to scroll the last line clear of the round edge
    w.push(text({ x: 0, y: y + 108, w: 480, h: 70, size: 20, text: '' }))
  },
  drawPick() {
    const S = this.state, w = S.w, c = S.pick
    w.push(text({ x: 60, y: 62, w: 360, h: 96, size: 34, wrap: true, text: c.name.length > 32 ? c.name.slice(0, 31) + '…' : c.name }))
    w.push(text({ x: 50, y: 164, w: 380, h: 36, size: 26, color: K.grey, text: c.cps.length + ' controls, ' + (c.ordered ? km(lengthOf(c)) : 'any order') }))
    w.push(text({ x: 56, y: 202, w: 368, h: 36, size: 24, color: K.grey, text: c.start ? 'Tap Go at the start triangle' : 'Your clock starts on Go' }))
    S.gpsT = text({ x: 110, y: 242, w: 260, h: 36, size: 24, color: K.lilac, text: 'Finding GPS…' }); S.g = ''; w.push(S.gpsT); this.gps()
    w.push(button({ x: 90, y: 288, w: 300, h: 88, text: 'Go', size: 38, bg: K.purple, press: 0x7d186c, tap: () => this.go(c) }))
    w.push(button({ x: 150, y: 388, w: 180, h: 56, text: 'Back', size: 25, tap: () => { S.pick = null; this.warm(false); this.draw() } }))
  },
  go(c) {
    const t = Date.now()
    store.setRun({ id: 'w' + Math.random().toString(36).slice(2, 10) + '-' + t.toString(36), course: c, start: t, punches: [], skips: [], misses: 0 })
    replace({ url: 'page/run' })
  },
}))
