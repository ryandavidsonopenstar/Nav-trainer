import { LocalStorage } from '@zos/storage'

const ls = new LocalStorage()
const get = (k, d) => { try { const v = ls.getItem(k); return v ? JSON.parse(v) : d } catch (e) { return d } }
const set = (k, v) => ls.setItem(k, JSON.stringify(v))

export const store = {
  courses: () => get('courses', []), setCourses: (v) => set('courses', v),
  runner: () => get('runner', ''), setRunner: (v) => set('runner', v),
  link: () => get('link', { code: '', linked: false }), setLink: (v) => set('link', v),
  run: () => get('run', null), setRun: (v) => set('run', v),
  last: () => get('last', null), setLast: (v) => set('last', v),
  pending: () => get('pending', []), setPending: (v) => set('pending', v.slice(-20)),
}

// Send any results still waiting. `page` is a ZML page, which carries the message to the phone.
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
  return true
}
