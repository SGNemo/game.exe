// Steam-Demo bauen (vorher im Hauptordner `npm run build:demo`): wie die Steam-Fassung, aber mit eigenem Namen und
// eigenem Ordner für den Spielstand, damit Demo und volles Spiel sich nie überschreiben. Hochgeladen wird hier nichts.
const steam = require('./steam.config.cjs');

module.exports = {
  ...steam,
  appId: 'de.sgnemo.kruemelbruch.demo',
  productName: 'Krümelbruch Demo',
  extraMetadata: { ...steam.extraMetadata, name: 'kruemelbruch-demo', productName: 'Krümelbruch Demo', demo: true },
  directories: { output: 'release-demo' },
  win: { ...steam.win, executableName: 'KruemelbruchDemo' },
  linux: { ...steam.linux, executableName: 'kruemelbruch-demo' },
};
