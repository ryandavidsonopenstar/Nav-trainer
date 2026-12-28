const read = (s, k, d) => { const v = s.getItem(k); if (!v) return d; try { return JSON.parse(v) } catch (e) { return v } }
const field = { border: '2px solid #dfe6d8', borderRadius: '8px', padding: '10px 12px', margin: '6px 0 0', background: '#fff' }
const P = (t, more) => Text({ paragraph: true, style: Object.assign({ fontSize: '15px', color: '#45544b', margin: '4px 0 0', lineHeight: '1.4' }, more) }, t)
const H = (t) => Text({ paragraph: true, style: { fontSize: '19px', fontWeight: '800', color: '#14201a', margin: '26px 0 0' } }, t)

AppSettingsPage({
  build({ settingsStorage: s }) {
    const courses = read(s, 'courses', []), note = read(s, 'note', ''), runner = read(s, 'runner', ''), link = read(s, 'link', '')
    const del = (key) => s.setItem('courses', JSON.stringify(read(s, 'courses', []).filter((c) => c.key !== key)))
    return View({ style: { padding: '8px 20px 40px', background: '#fff', minHeight: '100vh' } }, [
      H('Your name'),
      P('Shown on the leaderboard. Use the same name as in Kontour.'),
      View({ style: field }, [TextInput({ label: '', placeholder: 'Your name', value: String(runner), maxLength: 40, subStyle: { fontSize: '17px', color: '#14201a' }, onChange: (v) => s.setItem('runner', JSON.stringify(String(v).trim())) })]),
      H('Add a course'),
      P('In Kontour, open the course and tap Share, then Copy link. Paste it here.'),
      View({ style: field }, [TextInput({ label: '', placeholder: 'Course link', value: String(link), subStyle: { fontSize: '17px', color: '#14201a' }, onChange: (v) => { if (String(v).trim()) { s.setItem('note', JSON.stringify('Added when you next open Kontour on the watch.')); s.setItem('link', JSON.stringify(String(v).trim())) } } })]),
      note ? P(String(note), { color: '#a3238e', fontWeight: '700' }) : null,
      H('On your watch'),
      courses.length ? null : P('No courses yet.'),
      ...courses.map((c) => View({ style: { display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #dfe6d8', padding: '10px 0' } }, [
        View({ style: { flex: 1 } }, [Text({ paragraph: true, style: { fontSize: '17px', fontWeight: '700', color: '#14201a' } }, c.name), P(c.cps.length + ' controls, ' + (c.ordered ? 'in order' : 'any order'))]),
        Button({ label: 'Remove', style: { fontSize: '14px', color: '#c8102e', background: '#fff', border: '2px solid #dfe6d8', borderRadius: '8px' }, onClick: () => del(c.key) }),
      ])),
    ].filter(Boolean))
  },
})
