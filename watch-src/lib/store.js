import { LocalStorage } from '@zos/storage'
import { runOf } from './core'

const SB = 'https://haiwzatofhubcqxarlwi.supabase.co'
const KEY = 'sb_publishable_MBb_8H0QvRgzIf_5NZ7dGg_yfJcpy8x'
const ls = new LocalStorage()
const get = (k, d) => { try { const v = ls.getItem(k); return v ? JSON.parse(v) : d } catch (e) { return d } }
const set = (k, v) => ls.setItem(k, JSON.stringify(v))

export const store = {
  courses: () => get('courses', []), setCourses: (v) => set('courses', v),
  runner: () => get('runner', ''), setRunner: (v) => set('runner', v),
  link: () => get('link', { code: '', linked: false }), setLink: (v) => set('link', v),
  run: () => get('run', null), setRun: (v) => set('run', v),
  last: () => get('last', null), setLast: (v) => set('last', v),
  route: () => get('route', null), setRoute: (v) => set('route', v),
  out: () => get('out', []), setOut: (v) => set('out', v.slice(-8)),
  pending: () => get('pending', []), setPending: (v) => set('pending', v.slice(-20)),
}

// Line up a finished run for Kontour on the phone.
export function queueRun(R, route) {
  store.setOut(store.out().filter((x) => x.id !== R.id).concat([runOf(R, route)]))
  R.up = 'wait'
}
// Why the last run didn't go, for the home screen.
export const why = { text: '' }
// Leave a finished run under the watch's code, where Kontour picks it up for the finish page.
// This is a plain web request, which ZML's phone half passes on by itself. Updating the watch app doesn't
// reliably update the phone half, and an older one never answers a message it doesn't know.
async function putRun(page, r) {
  const c = store.link().code
  if (!c) { why.text = 'no watch code yet'; return 'retry' }
  try {
    const a = await page.httpRequest({
      url: SB + '/rest/v1/rpc/watch_run_put', method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ c, r }),
    }, { timeout: 30000 })
    const s = (a && a.status) || 0
    if (s === 400 || s === 413 || s === 422) { why.text = 'refused, ' + s; return 'refused' }
    // Zepp hands some phones a string and others the parsed value
    if ((!s || (s >= 200 && s < 300)) && a && (a.body === true || String(a.body).trim() === 'true')) { why.text = ''; return 'ok' }
    why.text = 'server said ' + s + ' ' + String(a && typeof a.body === 'object' ? JSON.stringify(a.body) : a && a.body).slice(0, 40)
  } catch (e) { why.text = String((e && (e.message || e.reason || e.code)) || e).slice(0, 60) }
  return 'retry'
}
// Send any results and runs still waiting. `page` is a ZML page, which carries the message to the phone.
export async function flush(page) {
  for (const r of store.pending()) {
    let a = null
    try { a = await page.request({ method: 'post', params: r }, { timeout: 15000 }) } catch (e) { return false }
    if (!a || a.state === 'retry') return false
    // 'ok', or refused for good: either way it no longer waits
    store.setPending(store.pending().filter((x) => x.run_id !== r.run_id))
    const l = store.last()
    if (l && l.id === r.run_id) { l.post = a.state === 'ok' ? 'ok' : 'refused'; store.setLast(l) }
  }
  for (const r of store.out()) {
    const state = await putRun(page, r)
    if (state === 'retry') return false
    store.setOut(store.out().filter((x) => x.id !== r.id))
    const l = store.last()
    if (l && l.id === r.id) { l.up = state; store.setLast(l) }
  }
  return true
}
