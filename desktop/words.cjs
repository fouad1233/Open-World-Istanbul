/** What the program itself says. It cannot know the language the player chose in the game, so both are there. */

const NO_CARD = {
  title: 'Open World İstanbul',
  message: 'Ekran kartına ulaşılamadı\nThe graphics card cannot be reached',
  detail: [
    "Şehri çizmek için WebGPU ya da WebGL2 gerekiyor; bu bilgisayarda ikisi de açılmadı. Çoğu zaman ekran kartının sürücüsünü, Mac'te macOS'i güncelleyip bilgisayarı yeniden başlatmak yeter. Uzak masaüstünde ve sanal makinelerde oyun açılmayabilir.",
    'The city is drawn with WebGPU or WebGL2, and neither starts on this computer. It usually helps to update the driver of the graphics card, on a Mac macOS itself, and to restart. The game may not open over remote desktop or in a virtual machine.',
  ].join('\n\n'),
  buttons: ['Kapat / Close'],
};

const DEAD = {
  title: 'Open World İstanbul',
  message: 'Oyun beklenmedik biçimde durdu\nThe game stopped unexpectedly',
  detail: [
    'Bilgisayarın belleği dolmuş olabilir; başka programları kapatmak işe yarar. Son kaydından devam edebilirsin.',
    'The computer may have run out of memory; closing other programs helps. You can go on from your last save.',
  ].join('\n\n'),
  buttons: ['Yeniden başlat / Restart', 'Kapat / Close'],
  defaultId: 0,
  cancelId: 1,
};

module.exports = { DEAD, NO_CARD };
