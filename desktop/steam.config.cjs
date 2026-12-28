// Steam-Fassung bauen: fertiger Ordner statt Setup/Portable, ohne eingebauten Updater (Steam aktualisiert selbst).
// `kanal: 'steam'` landet in der package.json der Fassung, main.cjs schaltet danach um.
// Kein Steam-Konto nötig; hochgeladen wird hier nichts.
const { build } = require('./package.json');

const { publish, portable, nsis, ...base } = build;
module.exports = {
  ...base,
  extraMetadata: { kanal: 'steam' },
  directories: { output: 'release-steam' },
  // electron-updater ist die einzige Abhängigkeit und bleibt draußen
  files: [...build.files.filter((f) => !['update.cjs', 'spielpaket.cjs', 'ablage.json'].includes(f)), '!node_modules/**/*'],
  publish: null,
  // Startdatei ohne Umlaut, sie wird in Steam als Start-Option eingetragen
  win: { target: [{ target: 'dir', arch: ['x64'] }], executableName: 'Kruemelbruch' },
  linux: { target: [{ target: 'dir', arch: ['x64'] }], executableName: 'kruemelbruch', category: 'Game' },
};
