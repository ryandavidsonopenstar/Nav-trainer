// Builds the way `zeus preview` does, without needing a Zepp login. A "production" build is for the
// store and may be refused when it's installed by QR code.
const path = require('path')
const { modules } = require('@zeppos/zeus-cli/private-modules/zeppos-app-utils')
const { version } = require('@zeppos/zeus-cli/package.json')
;(async () => {
  await modules.fetchDevices(version)
  const out = await modules.buildSupportV3Config(path.resolve(__dirname), 'preview', {})
  if (!out) process.exit(1)
  console.log('built', out)
  process.exit(0)
})()
