export const GAMES = {
  ttt: {
    id: 'ttt',
    title: 'Зникаючі хрестики-нулики',
    shortDesc: 'Максимум 3 фігури на гравця. 4-й хід стирає найстарішу!',
    accent: 'from-cyan-500 to-blue-600',
    defaultSettings: {
      winTarget: 3,
      turnTimer: 15,
    },
    settingsSchema: [
      {
        key: 'winTarget',
        label: 'Граємо до перемог',
        options: [
          { value: 1, label: '1 перемога' },
          { value: 3, label: 'До 3' },
          { value: 5, label: 'До 5' },
        ],
      },
      {
        key: 'turnTimer',
        label: 'Час на хід',
        options: [
          { value: 0, label: 'Без таймера' },
          { value: 10, label: '10 сек' },
          { value: 15, label: '15 сек' },
          { value: 30, label: '30 сек' },
        ],
      },
    ],
  },
  rps: {
    id: 'rps',
    title: 'Камінь-ножиці-папір',
    shortDesc: 'Класична дуель на психологію або розширений режим зі Споком.',
    accent: 'from-amber-500 to-orange-600',
    defaultSettings: {
      winTarget: 5,
      mode: 'classic',
      turnTimer: 10,
    },
    settingsSchema: [
      {
        key: 'winTarget',
        label: 'Граємо до перемог',
        options: [
          { value: 3, label: 'До 3' },
          { value: 5, label: 'До 5' },
          { value: 10, label: 'До 10' },
        ],
      },
      {
        key: 'mode',
        label: 'Режим гри',
        options: [
          { value: 'classic', label: 'Класика (3)' },
          { value: 'spock', label: 'Ящірка-Спок (5)' },
          { value: 'elements7', label: 'Стихії (7)' },
        ],
      },
      {
        key: 'turnTimer',
        label: 'Таймер вибору',
        options: [
          { value: 0, label: 'Без таймера' },
          { value: 5, label: '5 сек' },
          { value: 10, label: '10 сек' },
        ],
      },
    ],
  },
  penalty: {
    id: 'penalty',
    title: 'Пенальті',
    shortDesc: 'По черзі б’єте та ловите м’яч. Вгадай кут суперника!',
    accent: 'from-emerald-500 to-teal-600',
    defaultSettings: {
      kicks: 5,
      turnTimer: 10,
    },
    settingsSchema: [
      {
        key: 'kicks',
        label: 'Формат серії',
        options: [
          { value: 3, label: '3 удари' },
          { value: 5, label: '5 ударів' },
          { value: 1, label: 'До першого промаху' },
        ],
      },
      {
        key: 'turnTimer',
        label: 'Час на вибір кута',
        options: [
          { value: 0, label: 'Без таймера' },
          { value: 10, label: '10 сек' },
        ],
      },
    ],
  },
  auction: {
    id: 'auction',
    title: 'Аукціон блефу',
    shortDesc: '100 монет на всю партію. Став таємно і забирай раунди.',
    accent: 'from-purple-500 to-pink-600',
    defaultSettings: {
      rounds: 5,
      startCoins: 100,
    },
    settingsSchema: [
      {
        key: 'rounds',
        label: 'Кількість раундів',
        options: [
          { value: 5, label: '5 раундів' },
          { value: 7, label: '7 раундів' },
        ],
      },
      {
        key: 'startCoins',
        label: 'Стартовий банк',
        options: [
          { value: 100, label: '100 монет' },
          { value: 250, label: '250 монет' },
        ],
      },
    ],
  },
};

export const GAMES_LIST = Object.values(GAMES);