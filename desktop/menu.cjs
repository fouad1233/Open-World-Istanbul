/** Windows shows no menu at all. A Mac program without one cannot be closed or hidden with the usual keys, and nothing can be pasted. */
const { app, Menu } = require('electron');

/** No entry may have the letters of the game with ⌘ alone where a slip would hurt: ⌘W (close) is left out on purpose. */
function menu() {
  if (process.platform !== 'darwin') return null;
  const turkish = app.getPreferredSystemLanguages()[0]?.startsWith('tr'), say = (tr, en) => (turkish ? tr : en), name = app.getName();
  return Menu.buildFromTemplate([
    {
      label: name,
      submenu: [
        { role: 'about', label: say(`${name} Hakkında`, `About ${name}`) },
        { type: 'separator' },
        { role: 'hide', label: say(`${name} Uygulamasını Gizle`, `Hide ${name}`) },
        { role: 'hideOthers', label: say('Diğerlerini Gizle', 'Hide Others') },
        { role: 'unhide', label: say('Tümünü Göster', 'Show All') },
        { type: 'separator' },
        { role: 'quit', label: say(`${name} Uygulamasından Çık`, `Quit ${name}`) },
      ],
    },
    {
      label: say('Düzen', 'Edit'),
      submenu: [
        { role: 'cut', label: say('Kes', 'Cut') },
        { role: 'copy', label: say('Kopyala', 'Copy') },
        { role: 'paste', label: say('Yapıştır', 'Paste') },
        { role: 'selectAll', label: say('Tümünü Seç', 'Select All') },
      ],
    },
    {
      label: say('Pencere', 'Window'),
      role: 'window',
      submenu: [
        { role: 'minimize', label: say('Küçült', 'Minimize') },
        { role: 'togglefullscreen', label: say('Tam Ekran', 'Full Screen'), accelerator: 'Control+Command+F' },
      ],
    },
  ]);
}

module.exports = { menu };
