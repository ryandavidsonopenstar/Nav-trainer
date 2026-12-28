import { BaseSideService } from '@zeppos/zml/base-side'
import { decodeCourse, readLink } from '../lib/core'

const SB = 'https://haiwzatofhubcqxarlwi.supabase.co'
const KEY = 'sb_publishable_MBb_8H0QvRgzIf_5NZ7dGg_yfJcpy8x'
const post = (url, body, extra) => fetch({ url: SB + url, method: 'POST', headers: Object.assign({ apikey: KEY, 'Content-Type': 'application/json' }, extra), body: JSON.stringify(body) })
const box = () => settings.settingsStorage
const get = (k, d) => { const v = box().getItem(k); if (!v) return d; try { return JSON.parse(v) } catch (e) { return v } }
// Text typed on the settings page is saved raw, so don't let "2e34567" be read as a number
const text = (k) => { const v = box().getItem(k); if (v == null) return ''; if (String(v)[0] === '"') try { return JSON.parse(v) } catch (e) {} return String(v) }

// Settings holds the link you pasted. Turn it into a course and put it at the top of the list.
let queue = Promise.resolve()
const addLink = () => (queue = queue.then(add).catch(() => {}))
async function add() {
  const raw = text('link').trim()
  if (!raw) return
  const l = readLink(raw), say = (m) => box().setItem('note', JSON.stringify(m))
  if (!l) { say('That isn’t a Kontour course link. Copy the whole link and try again.'); box().setItem('link', ''); return }
  let p = l.long
  if (!p) {
    let r
    try { r = await post('/rest/v1/rpc/open_course', { c: l.code }) } catch (e) { say('No signal. The course will load next time you open Kontour on the watch.'); return }
    if (r.status && r.status >= 500) { say('The course server isn’t answering. Try again shortly.'); return }
    let b = r.body
    if (typeof b === 'string') { try { b = JSON.parse(b) } catch (e) {} }
    p = typeof b === 'string' ? b : null
  }
  box().setItem('link', '')
  if (!p) { say('No course found for that link. Check it was copied in full.'); return }
  try {
    const c = decodeCourse(p)
    box().setItem('courses', JSON.stringify([c].concat(get('courses', []).filter((x) => x.key !== c.key)).slice(0, 12)))
    say('Added ' + c.name)
  } catch (e) { say('That course couldn’t be read. Share it again from Kontour.') }
}

AppSideService(BaseSideService({
  onInit() { addLink() },
  onSettingsChange({ key }) { if (key === 'link') addLink() },
  onRequest(req, res) {
    if (req.method === 'courses') {
      Promise.resolve(addLink()).then(() => res(null, { courses: get('courses', []), runner: text('runner').trim(), note: '' }), (e) => res(String(e)))
    } else if (req.method === 'post') {
      // 409 means this run is already on the board
      post('/rest/v1/results', req.params, { Prefer: 'return=minimal' }).then(
        (r) => { const s = r.status; res(null, { state: (s >= 200 && s < 300) || s === 409 ? 'ok' : !s || s >= 500 || s === 429 || s === 408 ? 'retry' : 'refused' }) },
        () => res(null, { state: 'retry' }))
    }
  },
  onRun() {}, onDestroy() {},
}))
