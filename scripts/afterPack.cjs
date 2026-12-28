const { execFileSync } = require('node:child_process')
const path = require('node:path')

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') {
    return
  }

  const projectDir = context.packager.projectDir
  const executable = path.join(context.appOutDir, 'GALBOARD.exe')
  const icon = path.join(projectDir, 'build', 'icon.ico')
  const rcedit = path.join(
    projectDir,
    'node_modules',
    'electron-winstaller',
    'vendor',
    'rcedit.exe'
  )

  execFileSync(rcedit, [
    executable,
    '--set-icon',
    icon,
    '--set-version-string',
    'FileDescription',
    'GALBOARD',
    '--set-version-string',
    'ProductName',
    'GALBOARD',
  ])
}
