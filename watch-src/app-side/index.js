import { BaseSideService } from '@zeppos/zml/base-side'
import { decodeCourse } from '../lib/core'

const SB = 'https://haiwzatofhubcqxarlwi.supabase.co'
const KEY = 'sb_publishable_MBb_8H0QvRgzIf_5NZ7dGg_yfJcpy8x'
const post = (url, body, extra) => fetch({ url: SB + url, method: 'POST', headers: Object.assign({ apikey: KEY, 'Content-Type': 'application/json' }, extra), body: JSON.stringify(body) })
const box = () => settings.settingsStorage
const get = (k, d) => { const v = box().getItem(k); if (!v) return d; try { return JSON.parse(v) } catch (e) { return d } }
const put = (k, v) => box().setItem(k, JSON.stringify(v))
// Zepp hands some phones a string and others the parsed value
const value = (b) => { if (typeof b === 'string') try { return JSON.parse(b) } catch (e) {} return b }
async function rpc(name, body) {
  const r = await post('/rest/v1/rpc/' + name, body)
  if (r.status && (r.status < 200 || r.status > 299)) throw new Error('Server said ' + r.status)
  return value(r.body)
}

// The watch is linked to Kontour by a code. The first time, ask the server for one. After that,
// collect whatever Kontour has put under it.
async function collect() {
  let code = get('code', ''), g = code ? value(await rpc('watch_get', { c: code })) : null
  if (!g) {
    code = await rpc('watch_new', {})
    if (typeof code !== 'string' || code.length !== 6) throw new Error('No code came back')
    put('code', code)
    g = { runner: '', courses: [], linked: false }
  }
  const courses = []
  for (const p of g.courses || []) try { courses.push(decodeCourse(p)) } catch (e) {}
  put('state', { linked: !!g.linked, courses, runner: g.runner || '' })
}

// Leave a finished run under the watch's code, where Kontour picks it up for the finish page.
async function sendRun(r) {
  if (!get('code', '')) await collect()
  const a = await post('/rest/v1/rpc/watch_run_put', { c: get('code', ''), r }), s = a.status
  if (s === 400 || s === 413 || s === 422) return 'refused'
  return (!s || (s >= 200 && s < 300)) && value(a.body) === true ? 'ok' : 'retry'
}

AppSideService(BaseSideService({
  onInit() {},
  onRequest(req, res) {
    if (req.method === 'courses') {
      const answer = (note) => res(null, Object.assign({ linked: false, courses: [], runner: '' }, get('state', {}), { code: get('code', ''), note }))
      collect().then(() => { put('err', ''); answer('') }, (e) => { const m = String((e && e.message) || e).slice(0, 60); put('err', m); answer((get('state', {}).courses || []).length ? 'No internet on your phone. Saved courses still work.' : 'Phone can’t reach Kontour: ' + m) })
    } else if (req.method === 'post') {
      // 409 means this run is already on the board
      post('/rest/v1/results', req.params, { Prefer: 'return=minimal' }).then(
        (r) => { const s = r.status; res(null, { state: (s >= 200 && s < 300) || s === 409 ? 'ok' : !s || s >= 500 || s === 429 || s === 408 ? 'retry' : 'refused' }) },
        () => res(null, { state: 'retry' }))
    } else if (req.method === 'run') {
      sendRun(req.params).then((state) => res(null, { state }), () => res(null, { state: 'retry' }))
    }
  },
  onRun() {}, onDestroy() {},
}))
