// Pure course and run logic, shared by the watch, the phone side and the tests.
// The course key and link format must match index.html, or results land on the wrong leaderboard.
const cyrb = (s, seed) => {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}
export function keyOf(c) {
  const s = [c.ordered ? 1 : 0, c.radius, c.cps.map((p) => p.lat.toFixed(5) + ',' + p.lng.toFixed(5)).join(';')].join('|') +
    (c.start ? '|S' + c.start.lat.toFixed(5) + ',' + c.start.lng.toFixed(5) : '')
  return cyrb(s, 1).toString(16).padStart(14, '0') + cyrb(s, 2).toString(16).padStart(14, '0')
}
export function decodeCourse(s) {
  const [n, o, r, p, nt, st] = s.replace(/%7C/gi, '|').replace(/%5E/gi, '^').split('|')
  const u = (x) => decodeURIComponent((x || '').replace(/\+/g, ' '))
  let a = 0, b = 0
  const q = (x) => {
    const [y, z] = x.split('.').map((v) => parseInt(v, 36))
    a += y; b += z
    return { lat: a / 1e5, lng: b / 1e5 }
  }
  const notes = (nt || '').split('^')
  const cps = p.split('_').map((x, i) => Object.assign(q(x), { note: u(notes[i]).slice(0, 60) }))
  const start = st ? q(st) : null
  if (!cps.length || cps.some((c) => !isFinite(c.lat) || !isFinite(c.lng))) throw new Error('bad course')
  const c = { name: (u(n) || 'Course').slice(0, 60), ordered: o === '1', radius: Math.min(500, Math.max(5, +r || 25)), cps }
  if (start) c.start = start
  c.key = keyOf(c)
  return c
}
// 'https://…/#k7m2pa9', '#k7m2pa9' or just 'k7m2pa9' -> {code}; a long link -> {long}
export function readLink(t) {
  t = String(t || '').trim()
  let m = t.match(/#c3=(\S+)/)
  if (m) return { long: m[1] }
  m = t.match(/#([a-hjkmnp-z2-9]{7})(?![\w=%-])/i) || t.match(/^([a-hjkmnp-z2-9]{7})$/i)
  return m ? { code: m[1].toLowerCase() } : null
}
export function dist(a, b, c, d) {
  const r = Math.PI / 180
  const x = Math.pow(Math.sin(((c - a) * r) / 2), 2) + Math.cos(a * r) * Math.cos(c * r) * Math.pow(Math.sin(((d - b) * r) / 2), 2)
  return 2 * 6371000 * Math.asin(Math.sqrt(x))
}
export function fmt(ms) {
  const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60
  const p = (v) => String(v).padStart(2, '0')
  return (h ? h + ':' + p(m) : m) + ':' + p(x)
}
export function km(m) { return m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 1 : 2) + ' km' : Math.round(m) + ' m' }
export function lengthOf(c) {
  const p = c.start ? [c.start].concat(c.cps) : c.cps
  let d = 0
  for (let i = 1; i < p.length; i++) d += dist(p[i - 1].lat, p[i - 1].lng, p[i].lat, p[i].lng)
  return d
}

// ---- a run: {id, course, start, punches:[{i,t}], skips:[], misses, wrong:[[lat,lng,t,i]]?, off?, end?} ----
// off = started away from the start triangle, by choice
export const remaining = (R) => R.course.cps.map((_, i) => i).filter((i) => !R.punches.some((p) => p.i === i) && !R.skips.includes(i))
export const nextIdx = (R) => { const r = remaining(R); return r.length ? r[0] : -1 }
export const target = (R) => R.course.cps.length - R.skips.length

// The watch gives a position but no accuracy figure, so estimate one from how many satellites it is
// using and how much the last few positions wander. Deliberately pessimistic.
export function fixFrom(samples, sats) {
  if (!samples.length) return null
  const n = samples.length
  const lat = samples.reduce((a, s) => a + s.lat, 0) / n, lng = samples.reduce((a, s) => a + s.lng, 0) / n
  const spread = Math.max(...samples.map((s) => dist(lat, lng, s.lat, s.lng)))
  const base = sats == null ? 12 : sats >= 10 ? 8 : sats >= 7 ? 12 : sats >= 5 ? 22 : 45
  return { lat, lng, acc: Math.round(base + spread) }
}
// Same rule as the phone app. Yes needs a tight fix inside the circle. No needs the control to be out
// of reach even allowing for the error. Anything between is unsure and doesn't count against you.
export function judge(R, fix) {
  const c = R.course
  let near = Infinity, i = -1
  for (const k of c.ordered ? [nextIdx(R)] : remaining(R)) {
    if (k < 0) continue
    const d = dist(fix.lat, fix.lng, c.cps[k].lat, c.cps[k].lng)
    if (d < near) { near = d; i = k }
  }
  const inside = near <= c.radius, tight = fix.acc <= Math.max(c.radius, 20)
  return { i, near, verdict: inside && tight ? 'yes' : near > c.radius + (tight ? 0 : fix.acc) ? 'no' : 'unsure' }
}
// Is this fix inside the start area? Same rule as the phone app. Returns '' if so, or what to tell the runner.
export function startCheck(c, fix) {
  const d = dist(fix.lat, fix.lng, c.start.lat, c.start.lng), zone = Math.max(c.radius, 20), good = fix.acc <= Math.max(40, c.radius * 2)
  if (good && d <= zone) return ''
  if (d > zone + (fix.acc <= zone ? 0 : fix.acc)) return 'You’re ' + km(d) + ' from the start triangle'
  return 'GPS is too weak to tell if you’re at the start'
}
export function resultOf(R, runner) {
  return Object.assign({
    run_id: R.id, course_key: R.course.key, course_name: R.course.name.slice(0, 80), runner: String(runner).trim().slice(0, 40),
    time_ms: Math.max(1, R.end - R.start), found: R.punches.length, total: R.course.cps.length,
    mode: 'check', misses: Math.min(999, R.misses || 0), peeks: 0, assisted: false,
  }, R.off ? { off_start: true } : {})
}
export function splits(R) {
  let prev = R.start
  return R.punches.slice().sort((a, b) => a.t - b.t).map((p) => {
    const s = { n: p.i + 1, name: R.course.cps[p.i].note || 'Control ' + (p.i + 1), leg: p.t - prev, total: p.t - R.start }
    prev = p.t
    return s
  })
}

// ---- the route: points every 10 m or so, kept as short text because the watch has little room ----
// Each point is lat.lng.seconds as steps from the one before, in base 36, with latitude and longitude in
// 1/100000 degrees. A ! in front means the watch lost you before that point: Kontour was closed or had no GPS.
const ROUTE_MAX = 1500, ROUTE_LOST = 30000
const near = (v) => Math.round(v * 1e5)
function routeText(p) {
  let a = 0, b = 0, c = 0
  return p.map((q) => {
    const s = (q[3] ? '!' : '') + [q[0] - a, q[1] - b, q[2] - c].map((v) => v.toString(36)).join('.')
    a = q[0]; b = q[1]; c = q[2]
    return s
  }).join('_')
}
export function readRoute(s) {
  let a = 0, b = 0, c = 0
  return !s ? [] : s.split('_').map((x) => {
    const gap = x[0] === '!', q = (gap ? x.slice(1) : x).split('.').map((v) => parseInt(v, 36))
    a += q[0]; b += q[1]; c += q[2]
    return gap ? [a, b, c, 1] : [a, b, c]
  })
}
// kept = what was saved for this run, if it was already going
export const openRoute = (kept) => ({ p: readRoute(kept && kept.s), step: (kept && kept.step) || 10, seen: 0, fresh: false })
export const packRoute = (T) => ({ step: T.step, s: routeText(T.p) })
// Called twice a second with the positions of the last few seconds. `force` is for reaching a control.
export function addToRoute(T, seen, now, start, force) {
  const s = seen.filter((x) => now - x.t <= 2500)
  if (s.length < 3) return false
  const lat = s.reduce((a, x) => a + x.lat, 0) / s.length, lng = s.reduce((a, x) => a + x.lng, 0) / s.length
  if (s.some((x) => dist(lat, lng, x.lat, x.lng) > 25)) return false // jumping about
  const last = T.p[T.p.length - 1], sec = Math.max(last ? last[2] : 0, Math.round((now - start) / 1000)), lost = !!last && now - T.seen > ROUTE_LOST
  if (last && !lost) {
    const d = dist(last[0] / 1e5, last[1] / 1e5, lat, lng)
    if (d > 15 * Math.max(1, sec - last[2]) + 10) return false // faster than anyone runs
    T.seen = now
    if (d < (force ? 2 : T.step)) return false
  }
  T.seen = now; T.fresh = true
  T.p.push(lost ? [near(lat), near(lng), sec, 1] : [near(lat), near(lng), sec])
  if (T.p.length > ROUTE_MAX) { // a long run: drop every second point and space them wider
    T.p = T.p.filter((q, i) => i % 2 === 0 || q[3] || (T.p[i + 1] && T.p[i + 1][3]) || i === T.p.length - 1)
    T.step *= 2
  }
  return true
}
// What goes to Kontour for the finish page. It isn't the leaderboard post, which you choose to make.
export const runOf = (R, route) => ({
  id: R.id, key: R.course.key, start: R.start, end: R.end, off: !!R.off, punches: R.punches, skips: R.skips, misses: Math.min(999, R.misses || 0), wrong: R.wrong || [],
  course: { name: R.course.name, ordered: R.course.ordered, radius: R.course.radius, cps: R.course.cps, start: R.course.start || null }, route: route || '',
})
