const get = (s, k, d) => { const v = s.getItem(k); if (!v) return d; try { return JSON.parse(v) } catch (e) { return d } }
const P = (t, more) => Text({ paragraph: true, style: Object.assign({ fontSize: '16px', color: '#45544b', margin: '6px 0 0', lineHeight: '1.45' }, more) }, t)
const H = (t) => Text({ paragraph: true, style: { fontSize: '20px', fontWeight: '800', color: '#14201a', margin: '22px 0 0' } }, t)

// Nothing to set here: the name and courses come from Kontour. This page shows the link and any trouble.
AppSettingsPage({
  build({ settingsStorage: s }) {
    const code = get(s, 'code', ''), st = get(s, 'state', {}), err = get(s, 'err', ''), cs = st.courses || []
    return View({ style: { padding: '8px 20px 40px', background: '#fff', minHeight: '100vh' } }, [
      H('Watch code'),
      code ? P(code.toUpperCase(), { fontSize: '34px', fontWeight: '800', color: '#a3238e', letterSpacing: '0.1em' }) : P('Open Kontour on your watch to get a code.'),
      P(st.linked ? 'Linked as ' + st.runner + '.' : 'In Kontour, open Menu, then Watch, then Amazfit, and enter the code. Then tap Refresh on the watch.'),
      H('On your watch'),
      cs.length ? null : P('No courses yet.'),
      ...cs.map((c) => P(c.name + ', ' + c.cps.length + ' controls')),
      err ? P('Last problem: ' + err, { color: '#c8102e' }) : null,
    ].filter(Boolean))
  },
})
