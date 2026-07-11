# QML Web Studio — дорожная карта

## Этап 1. Playground MVP

- Редактор QML.
- Изолированный preview в iframe.
- `QMLEngine.loadQML()` без сохранения временных файлов.
- Вывод runtime-ошибок.
- Автосохранение в localStorage.

## Этап 2. Современная интеграция движка

- Форк QmlWeb как workspace-пакет.
- Замена Gulp/Babel 6 на Vite/Rollup.
- ESM-экспорт вместо глобального `QmlWeb`.
- Unit-тесты на Vitest и browser-тесты на Playwright.
- CI через GitHub Actions.

## Этап 3. Нормальный редактор

- CodeMirror 6.
- QML-подсветка синтаксиса.
- Диагностика скобок и свойств.
- Несколько `.qml`-файлов и дерево проекта.
- Импорты пользовательских компонентов.

## Этап 4. Совместимость и DevTools

- Матрица поддерживаемых типов QtQuick.
- Inspector дерева QML-объектов.
- Просмотр property binding и сигналов.
- Сравнительные screenshot-тесты с Qt `qmlscene`.

## Этап 5. Публичный продукт

- Импорт ZIP-проекта.
- Share-ссылки.
- Экспорт статического web-приложения.
- Vite-плагин для импорта `.qml`.
- Web Components API.
