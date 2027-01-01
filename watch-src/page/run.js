import { BasePage } from '@zeppos/zml/base-page'
import * as hmUI from '@zos/ui'
import { px } from '@zos/utils'
import { replace, home } from '@zos/router'
import { Geolocation, Vibrator, VIBRATOR_SCENE_DURATION_LONG, VIBRATOR_SCENE_DURATION, VIBRATOR_SCENE_NOTIFICATION, VIBRATOR_SCENE_SHORT_STRONG } from '@zos/sensor'
import { setWakeUpRelaunch, setPageBrightTime, resetPageBrightTime, pauseDropWristScreenOff, resetDropWristScreenOff, pausePalmScreenOff, resetPalmScreenOff } from '@zos/display'
import { onKey, offKey, onGesture, offGesture, KEY_SELECT, KEY_BACK, KEY_UP, KEY_DOWN, KEY_EVENT_CLICK, KEY_EVENT_LONG_PRESS } from '@zos/interaction'
import { K, text, button, rect, circle, show, setText, remove, later } from '../lib/look'
import { store, queueRun } from '../lib/store'
import { fmt, nextIdx, remaining, target, fixFrom, judge, openRoute, addToRoute, packRoute } from '../lib/core'

const REST_AFTER = 30000 // then only a dim clock and the next clue, to save the battery
const GIVE_UP = 25000 // longest wait for GPS after pressing check
const GIVE_UP_COLD = 45000 // the same, when GPS hasn't found you since the app was opened
const BYE = 1800 // how long the leaving message shows

// The watch only allows GPS while the app is open on screen, so the screen is kept on during a run.
// Leaving is still safe: the run is saved as it happens, its clock counts from the start time, and GPS is
// only needed to check a control. Opening Kontour again goes from page/home straight back to this page.
Page(BasePage({
  state: { R: null, base: [], over: [], rest: [], mode: 'run', seen: [], sats: null, busy: null, touched: 0, timer: null, last: '', gone: false },
  onInit() {
    this.state.R = store.run()
    setWakeUpRelaunch({ relaunch: true }) // if the app does get closed, raising your wrist brings the run back
    setPageBrightTime({ brightTime: 2147483000 })
    pauseDropWristScreenOff({ duration: 0 })
    pausePalmScreenOff({ duration: 0 })
  },
  build() {
    const S = this.state
    if (hmUI.setStatusBarVisible) hmUI.setStatusBarVisible(false)
    if (!S.R) { replace({ url: 'page/home' }); return }
    const kept = store.route()
    S.route = openRoute(kept && kept.id === S.R.id ? kept : null)
    this.vib = new Vibrator()
    this.geo = new Geolocation()
    this.gnss = (i) => { S.sats = i && typeof i.nb_used_satellite === 'number' ? i.nb_used_satellite : null }
    if (this.geo.onGnssChange) this.geo.onGnssChange(this.gnss)
    this.geo.start()
    S.touched = Date.now()
    this.drawBase()
    this.hint('BACK: menu, or leave')
    if (S.R.course.start && Date.now() - S.R.start < 3000) this.buzz(VIBRATOR_SCENE_SHORT_STRONG, 250) // Go may have waited for GPS, so say when the clock starts
    onKey({ callback: (key, ev) => this.key(key, ev) })
    onGesture({ callback: () => true }) // a stray swipe must not close the run
    S.timer = setInterval(() => this.tick(), 500)
  },
  onDestroy() {
    const S = this.state
    S.gone = true
    if (S.R && !S.over_) this.keep()
    this.hush()
    if (S.timer) clearInterval(S.timer)
    if (this.geo) { if (this.geo.offGnssChange) this.geo.offGnssChange(this.gnss); this.geo.stop() }
    offKey(); offGesture()
    resetPageBrightTime(); resetDropWristScreenOff(); resetPalmScreenOff()
  },

  // ---- drawing ----
  drawBase() {
    const S = this.state, b = S.base
    S.tm = text({ x: 50, y: 48, w: 380, h: 104, size: 96, text: '' })
    S.ring = [circle(108, 214, 40, K.lilac), circle(108, 214, 33, 0x000000)]
    S.num = text({ x: 68, y: 178, w: 80, h: 76, size: 40, color: K.lilac })
    S.name = text({ x: 162, y: 168, w: 276, h: 92, size: 30, left: true, wrap: true })
    S.btn = button({ x: 44, y: 272, w: 392, h: 96, r: 26, text: 'Check here', size: 40, bg: K.purple, press: 0x7d186c, tap: () => { this.touch(); this.hint('Press SELECT, or hold the button') }, hold: () => { this.touch(); this.check() } })
    S.foot = text({ x: 90, y: 374, w: 300, h: 34, size: 24, color: K.grey })
    S.gps = text({ x: 130, y: 408, w: 220, h: 32, size: 21, color: K.grey })
    b.push(S.tm, S.ring[0], S.ring[1], S.num, S.name, S.btn, S.foot, S.gps)
    // resting face: a dim clock and the next clue on black. A clue is up to 60 letters, which fits in four lines
    const cover = rect({ x: 0, y: 0, w: 480, h: 480, color: 0x000000 })
    S.rtm = text({ x: 60, y: 84, w: 360, h: 100, size: 84, color: K.dim })
    S.rnx = text({ x: 90, y: 186, w: 300, h: 42, size: 30, color: K.dim })
    S.rcl = text({ x: 60, y: 236, w: 360, h: 164, size: 32, color: K.rest, wrap: true, top: true })
    S.rest.push(cover, S.rtm, S.rnx, S.rcl)
    S.rest.forEach((w) => w.addEventListener(hmUI.event.CLICK_UP, later(() => this.touch())))
    show(S.rest, false)
    this.info(); this.tick()
  },
  info() {
    const S = this.state, R = S.R, i = R.course.ordered ? nextIdx(R) : -1
    setText(S.num, i >= 0 ? String(i + 1) : String(remaining(R).length))
    setText(S.name, i >= 0 ? R.course.cps[i].note || 'Control ' + (i + 1) : 'left, in any order')
    setText(S.rnx, i >= 0 ? 'Next: ' + (i + 1) : remaining(R).length + ' left')
    setText(S.rcl, i >= 0 ? R.course.cps[i].note || '' : 'in any order')
    this.foot()
  },
  foot() { const S = this.state; setText(S.foot, S.R.punches.length + ' of ' + target(S.R) + ' found') },
  hint(t) { const S = this.state; setText(S.foot, t); S.hintTo = Date.now() + 3000 },
  touch() {
    const S = this.state
    S.touched = Date.now()
    if (S.mode === 'rest') { S.mode = 'run'; show(S.rest, false) }
  },

  // ---- clock and GPS, twice a second ----
  tick() {
    const S = this.state, now = Date.now()
    if (S.gone || !S.R) return
    const t = fmt((S.R.end || now) - S.R.start)
    if (t !== S.last) { S.last = t; setText(S.tm, t); setText(S.rtm, t) }
    if (S.hintTo && now > S.hintTo) { S.hintTo = 0; this.foot() }
    let ok = false
    try {
      if (this.geo.getStatus() === 'A') {
        const lat = this.geo.getLatitude(), lng = this.geo.getLongitude()
        if (typeof lat === 'number' && typeof lng === 'number' && (lat || lng)) { S.seen.push({ lat, lng, t: now }); ok = S.got = true }
      }
    } catch (e) { S.err = String(e) }
    S.seen = S.seen.filter((x) => now - x.t < 10000)
    if (ok && S.mode !== 'bye' && !S.R.end) { addToRoute(S.route, S.seen, now, S.R.start); if (now - (S.kept || 0) > 20000) this.keep() }
    const g = ok ? 'GPS ready' : this.geo.getEnabled && !this.geo.getEnabled() ? 'Location is turned off' : 'Finding GPS…'
    if (g !== S.g) { S.g = g; setText(S.gps, g) }
    if (S.busy) {
      // use positions from the last couple of seconds, so it has caught up with where you stopped
      const s = S.seen.filter((x) => x.t >= S.busy + 1000)
      if (s.length >= 5) this.verdict(fixFrom(s, S.sats))
      else if (now - S.busy > S.wait) this.verdict(null)
    } else if (S.mode === 'run' && now - S.touched > REST_AFTER) { S.mode = 'rest'; show(S.rest, true) }
    if (S.mode === 'result' && now > S.resultTo) this.closeResult()
  },

  // save the route so far
  keep() {
    const S = this.state
    S.kept = Date.now()
    if (!S.route || !S.route.fresh) return
    S.route.fresh = false
    store.setRoute(Object.assign({ id: S.R.id }, packRoute(S.route)))
  },

  // ---- buttons ----
  key(key, ev) {
    const S = this.state
    if (![KEY_SELECT, KEY_BACK, KEY_UP, KEY_DOWN].includes(key)) return false
    if (S.mode === 'bye') return true
    // holding BACK goes to the watch face, as it does in the watch's own workouts
    if (key === KEY_BACK && ev === KEY_EVENT_LONG_PRESS) { this.leave(); return true }
    if (ev !== KEY_EVENT_CLICK) return true
    if (S.mode === 'result') { if (Date.now() > S.resultFrom + 700) this.closeResult(); return true }
    if (key === KEY_SELECT) { if (S.mode === 'menu') this.closeMenu(); else { this.touch(); this.check() } }
    else if (key === KEY_BACK) { if (S.mode === 'menu') this.closeMenu(); else if (!S.busy) { this.touch(); this.menu() } }
    else this.touch()
    return true
  },
  // Some vibration scenes repeat until stopped, so every buzz gets its own stop.
  buzz(mode, ms) {
    this.hush()
    this.vib.setMode(mode); this.vib.start()
    this.state.quiet = setTimeout(() => this.hush(), ms)
  },
  hush() {
    const S = this.state
    if (S.quiet) clearTimeout(S.quiet)
    S.quiet = null
    if (this.vib) this.vib.stop()
  },

  // ---- check here ----
  check() {
    const S = this.state
    if (S.busy || S.mode !== 'run') return
    S.busy = Date.now(); S.wait = S.got ? GIVE_UP : GIVE_UP_COLD
    this.buzz(VIBRATOR_SCENE_SHORT_STRONG, 250)
    S.btn.setProperty(hmUI.prop.MORE, { x: px(44), y: px(272), w: px(392), h: px(96), text: 'Checking…' })
  },
  verdict(fix) {
    const S = this.state, R = S.R, t = S.busy // your time is when you pressed, not when the GPS answered
    S.busy = null
    S.btn.setProperty(hmUI.prop.MORE, { x: px(44), y: px(272), w: px(392), h: px(96), text: 'Check here' })
    if (!fix) { this.buzz(VIBRATOR_SCENE_NOTIFICATION, 900); this.result('unsure', 'No GPS', 'Not counted. Try again in the open'); return }
    const j = judge(R, fix)
    if (j.verdict === 'yes') {
      const prev = R.punches.length ? R.punches[R.punches.length - 1].t : R.start
      R.punches.push({ i: j.i, t })
      addToRoute(S.route, S.seen, Date.now(), R.start, true); this.keep()
      const fin = !remaining(R).length
      if (fin) R.end = t
      store.setRun(R)
      this.buzz(VIBRATOR_SCENE_DURATION_LONG, 1100)
      this.info()
      this.result('yes', fin ? 'Finished' : String(j.i + 1), fmt(t - prev), fin)
    } else if (j.verdict === 'no') {
      R.misses++
      // where it was, for the finish page. A run begun on an older version has no list.
      if (!R.wrong) R.wrong = []
      if (R.wrong.length < 200) R.wrong.push([+fix.lat.toFixed(5), +fix.lng.toFixed(5), t, j.i])
      store.setRun(R)
      this.buzz(VIBRATOR_SCENE_DURATION, 700)
      this.result('no', 'Not here', R.misses + ' wrong check' + (R.misses === 1 ? '' : 's'))
    } else {
      this.buzz(VIBRATOR_SCENE_NOTIFICATION, 900)
      this.result('unsure', 'Too close to call', 'Not counted. Try again in the open')
    }
  },
  result(kind, big, sub, fin) {
    const S = this.state, o = S.over, R = S.R
    remove(o)
    if (kind === 'yes') {
      o.push(hmUI.createWidget(hmUI.widget.IMG, { x: 0, y: 0, src: 'img/rings.png' }))
      o.push(text({ x: 90, y: fin ? 118 : 72, w: 300, h: fin ? 90 : 150, size: fin ? 66 : 150, color: K.deep, text: big }))
      o.push(text({ x: 90, y: fin ? 206 : 222, w: 300, h: 48, size: 36, color: K.deep, text: fin ? fmt(R.end - R.start) : 'You’re there' }))
      o.push(text({ x: 90, y: 336, w: 300, h: 42, size: 30, color: K.snow, text: 'Leg ' + sub }))
      o.push(text({ x: 110, y: 380, w: 260, h: 38, size: 26, color: K.snow, text: R.punches.length + ' of ' + target(R) + ' found' }))
    } else {
      const no = kind === 'no'
      o.push(rect({ x: 0, y: 0, w: 480, h: 480, color: no ? K.bad : K.warn }))
      o.push(text({ x: 40, y: 130, w: 400, h: 130, size: no ? 76 : 54, color: no ? K.paper : 0, wrap: true, text: big }))
      o.push(text({ x: 70, y: 270, w: 340, h: 90, size: 30, color: no ? K.paper : 0, wrap: true, text: sub }))
    }
    o.forEach((w) => w.addEventListener(hmUI.event.CLICK_UP, later(() => this.closeResult())))
    S.mode = 'result'; S.resultFrom = Date.now(); S.resultTo = S.resultFrom + (kind === 'yes' ? 6000 : 4000)
  },
  closeResult() {
    const S = this.state
    if (S.mode !== 'result') return
    this.hush()
    remove(S.over); S.mode = 'run'; S.touched = Date.now()
    if (S.R.end) this.finish()
  },

  // ---- menu ----
  menu(sure) {
    const S = this.state, o = S.over, i = S.R.course.ordered ? nextIdx(S.R) : -1
    remove(o); S.mode = 'menu'
    o.push(rect({ x: 0, y: 0, w: 480, h: 480, color: 0x000000 }))
    let y = 60
    const add = (label, tap, more) => { o.push(button(Object.assign({ x: 70, y, w: 340, h: 64, text: label, size: 28, tap }, more))); y += 73 }
    add('Keep going', () => this.closeMenu(), { bg: K.purple, press: 0x7d186c })
    add('Leave, keep running', () => this.leave())
    if (i >= 0 && remaining(S.R).length > 1) add('Skip control ' + (i + 1), () => { S.R.skips.push(i); store.setRun(S.R); this.info(); this.closeMenu() })
    add(sure === 'fin' ? 'Tap again to finish' : 'Finish now', () => { if (sure === 'fin') { S.R.end = Date.now(); store.setRun(S.R); this.finish() } else this.menu('fin') })
    add(sure === 'bin' ? 'Tap again to discard' : 'Discard run', () => { if (sure === 'bin') { S.over_ = true; store.setRun(null); store.setRoute(null); replace({ url: 'page/home' }) } else this.menu('bin') }, { color: 0xff8f9c })
  },
  // Go to the watch face with the run still going.
  leave() {
    const S = this.state, o = S.over
    if (S.mode === 'bye' || S.R.end) return
    S.busy = null // leaving drops a check that is still waiting for GPS
    this.hush()
    remove(o); S.mode = 'bye'
    store.setRun(S.R); this.keep()
    setWakeUpRelaunch({ relaunch: false }) // or raising your wrist could pull you back in here
    o.push(rect({ x: 0, y: 0, w: 480, h: 480, color: 0x000000 }))
    o.push(text({ x: 50, y: 130, w: 380, h: 60, size: 40, color: K.lilac, text: 'Still running' }))
    o.push(text({ x: 60, y: 200, w: 360, h: 120, size: 28, wrap: true, text: 'Open Kontour again to check in at a control.' }))
    setTimeout(() => home(), BYE)
  },
  closeMenu() { const S = this.state; remove(S.over); S.mode = 'run'; S.touched = Date.now() },
  finish() {
    const S = this.state, R = S.R
    R.post = 'no'
    queueRun(R, packRoute(S.route).s)
    S.over_ = true
    store.setLast(R); store.setRun(null); store.setRoute(null)
    replace({ url: 'page/done' })
  },
}))
