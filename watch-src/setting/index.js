const read = (s, k, d) => { const v = s.getItem(k); if (!v) return d; try { return JSON.parse(v) } catch (e) { return v } }
const P = (t, more) => Text({ paragraph: true, style: Object.assign({ fontSize: '15px', color: '#45544b', margin: '4px 0 0', lineHeight: '1.4' }, more) }, t)
const H = (t) => Text({ paragraph: true, style: { fontSize: '19px', fontWeight: '800', color: '#14201a', margin: '26px 0 0' } }, t)

// Saved text may be raw (typed into a field) or JSON (written by the phone side)
const str = (s, k) => {
  const v = s.getItem(k)
  if (v === null || v === undefined) return ''
  if (String(v)[0] === '"') try { return JSON.parse(v) } catch (e) {}
  return String(v)
}
// In Zepp the label is part of what you tap, so a field must always have one. settingsKey lets Zepp save the text itself.
const input = (label, key, onChange) => View({ style: { border: '2px solid #14201a', borderRadius: '8px', padding: '8px 12px', margin: '10px 0 0' } }, [
  TextInput({ label, settingsKey: key, labelStyle: { fontSize: '17px', fontWeight: '700', color: '#a3238e' }, onChange }),
])

AppSettingsPage({
  build({ settingsStorage: s }) {
    const courses = read(s, 'courses', []), note = str(s, 'note'), runner = str(s, 'runner').trim()
    const del = (key) => s.setItem('courses', JSON.stringify(read(s, 'courses', []).filter((c) => c.key !== key)))
    return View({ style: { padding: '8px 20px 40px', background: '#fff', minHeight: '100vh' } }, [
      H('Your name'),
      P(runner ? 'On the leaderboard you are ' + runner + '.' : 'Shown on the leaderboard. Use the same name as in Kontour.'),
      input(runner ? 'Tap to change your name' : 'Tap to add your name', 'runner', () => {}),
      H('Add a course'),
      P('In Kontour, open the course and tap Share, then Copy link.'),
      input('Tap to paste the course link', 'link', (v) => { if (String(v).trim()) s.setItem('note', JSON.stringify('Got it. Now tap Refresh in Kontour on the watch.')) }),
      note ? P(note, { color: '#a3238e', fontWeight: '700' }) : null,
      H('On your watch'),
      courses.length ? null : P('No courses yet.'),
      ...courses.map((c) => View({ style: { display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #dfe6d8', padding: '10px 0' } }, [
        View({ style: { flex: 1 } }, [Text({ paragraph: true, style: { fontSize: '17px', fontWeight: '700', color: '#14201a' } }, c.name), P(c.cps.length + ' controls, ' + (c.ordered ? 'in order' : 'any order'))]),
        Button({ label: 'Remove', style: { fontSize: '14px', color: '#c8102e', background: '#fff', border: '2px solid #dfe6d8', borderRadius: '8px' }, onClick: () => del(c.key) }),
      ])),
    ].filter(Boolean))
  },
})
