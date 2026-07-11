# QML Web Studio Starter

Первый MVP современного playground поверх QmlWeb.

## Запуск

Требуется Node.js 20.19+ или 22.12+.

```bash
npm install
npm run dev
```

Откройте адрес, который покажет Vite.

## Как работает

1. QML редактируется в браузере.
2. При запуске создаётся новый sandboxed `iframe`.
3. Внутри загружается QmlWeb runtime.
4. QML передаётся в `QMLEngine.loadQML()`.
5. Результат и ошибки передаются в Studio через `postMessage`.

Новый iframe создаётся при каждом запуске намеренно: upstream QmlWeb допускает один активный `QMLEngine`, а его перезапуск считается экспериментальным.

## Локальная версия QmlWeb

Playground сначала ищет:

```text
public/vendor/qmlweb.js
```

При отсутствии используется CDN-версия `qmlweb@0.2.0`.

Чтобы подключить собственную сборку форка:

```bash
npm run engine:local -- ../qmlweb/lib/qmlweb.js
```

## Горячие клавиши

- macOS: `Cmd + Enter` — запустить.
- Windows/Linux: `Ctrl + Enter` — запустить.
- `Tab` — четыре пробела.

## Следующий технический шаг

Подключить исходники QmlWeb как workspace-пакет и заменить старый Gulp/Babel pipeline на ESM-сборку через Vite/Rollup, не меняя поведение QML runtime.
