import { BasePage } from '@zeppos/zml/base-page'
import * as hmUI from '@zos/ui'
import { replace } from '@zos/router'
import { setWakeUpRelaunch } from '@zos/display'
import { K, text, button, rect, remove } from '../lib/look'
import { store, flush } from '../lib/store'
import { fmt, splits, resultOf } from '../lib/core'

Page(BasePage({
  state: { w: [], sending: false, dead: false },
  onInit() { setWakeUpRelaunch({ relaunch: true }) },
  build() {
    if (hmUI.setStatusBarVisible) hmUI.setStatusBarVisible(false)
    if (!store.last()) { replace({ url: 'page/home' }); return }
    this.share()
    if (!store.runner()) this.request({ method: 'courses' }, { timeout: 15000 }).then((a) => { store.setRunner(a.runner || ''); if (!this.state.dead && a.runner) this.draw() }, () => {})
  },
  onDestroy() { this.state.dead = true },
  draw() {
    const S = this.state, w = S.w, R = store.last(), who = store.runner()
    remove(w)
    w.push(text({ x: 80, y: 40, w: 320, h: 40, size: 27, color: K.grey, text: R.course.name }))
    w.push(text({ x: 40, y: 78, w: 400, h: 100, size: 88, text: fmt(R.end - R.start) }))
    w.push(text({ x: 50, y: 178, w: 380, h: 40, size: 27, color: K.grey, text: R.punches.length + ' of ' + R.course.cps.length + ' found, ' + R.misses + ' wrong' }))
    let y = 232
    if (R.off) { w.push(text({ x: 50, y: 214, w: 380, h: 34, size: 24, color: K.clay, text: 'Started elsewhere' })); y = 256 }
    const note = (t, c) => { w.push(text({ x: 50, y, w: 380, h: 72, size: 25, color: c || K.grey, wrap: true, text: t })); y += 82 }
    if (S.sending) note('Sending…')
    else if (R.post === 'ok') note('Posted to the leaderboard as ' + who, 0x8fd19e)
    else if (R.post === 'wait') { note('Waiting for your phone. It will post next time you open Kontour here.', K.clay); w.push(button({ x: 130, y, w: 220, h: 68, text: 'Try now', tap: () => this.send() })); y += 82 }
    else if (R.post === 'refused') note('The leaderboard didn’t accept this run.', 0xff8f9c)
    else if (!R.punches.length) note('No controls found, so there’s nothing to post.')
    else if (!who) note('To post, add your name in Kontour under Menu, then Watch.')
    else { w.push(button({ x: 70, y, w: 340, h: 84, text: 'Post result', size: 33, bg: K.purple, press: 0x7d186c, tap: () => this.send() })); y += 100 }
    if (R.up === 'ok') note('Open Kontour on your phone for the map and stats.')
    else if (R.up === 'wait') note(S.up ? 'Sending the map and stats to your phone…' : 'The map and stats go to your phone next time you open Kontour here.')
    const sp = splits(R), mx = Math.max(1, ...sp.map((s) => s.leg))
    for (const s of sp) {
      const slow = sp.length > 1 && s.leg === mx
      w.push(text({ x: 52, y, w: 44, h: 42, size: 28, left: true, color: K.lilac, text: String(s.n) }))
      w.push(text({ x: 98, y, w: 226, h: 42, size: 26, left: true, text: s.name }))
      w.push(text({ x: 328, y, w: 104, h: 42, size: 28, right: true, text: fmt(s.leg) }))
      w.push(rect({ x: 98, y: y + 44, w: Math.max(6, Math.round((s.leg / mx) * 330)), h: 6, color: slow ? K.lilac : K.contour }))
      y += 66
    }
    y += 10
    w.push(button({ x: 130, y, w: 220, h: 72, text: 'Done', tap: () => replace({ url: 'page/home' }) }))
    w.push(text({ x: 0, y: y + 72, w: 480, h: 80, size: 20, text: '' }))
  },
  // the run itself goes across without asking. It only reaches your own Kontour
  async share() {
    const S = this.state
    S.up = true; this.draw()
    await flush(this)
    S.up = false
    if (!S.dead) this.draw()
  },
  async send() {
    const S = this.state, R = store.last()
    if (S.sending) return
    if (R.post !== 'wait') {
      R.post = 'wait'; store.setLast(R)
      store.setPending(store.pending().concat([resultOf(R, store.runner())]))
    }
    S.sending = true; this.draw()
    await flush(this)
    S.sending = false
    if (!S.dead) this.draw()
  },
}))
