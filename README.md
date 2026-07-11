QML Web Studio

Веб-среда для редактирования и запуска QML-интерфейсов прямо в браузере на основе QmlWeb.

Проект позволяет создавать многофайловые QML-приложения, проверять их в реальном времени и экспортировать как самостоятельные веб-сайты без Qt WebAssembly.

Демо

Онлайн-версия:
https://shlyapa-coder.github.io/qmlweb-studio/

Возможности

* запуск QML непосредственно в браузере;
* редактор кода на CodeMirror;
* подсветка синтаксиса и номера строк;
* поиск, Undo и Redo;
* запуск через Cmd/Ctrl + Enter;
* многофайловые QML-проекты;
* поддержка пользовательских компонентов;
* автоматическое создание qmldir;
* изменение размеров QML viewport;
* режим «Вписать в Preview»;
* предварительная проверка каждого .qml-файла;
* панель Problems с переходом к строке ошибки;
* Runtime-консоль;
* автоматическое сохранение проекта в localStorage;
* импорт и экспорт проекта в .qmlweb.json;
* экспорт готового standalone-сайта в ZIP;
* автоматическая публикация через GitHub Pages.

Пример

Main.qml:

import QtQuick 2.0
import "."
Rectangle {
    width: 560
    height: 360
    color: "#0f172a"
    Card {
        anchors.centerIn: parent
        title: "Отдельный компонент"
        value: 68
    }
}

Card.qml:

import QtQuick 2.0
Rectangle {
    width: 360
    height: 210
    radius: 22
    color: "#172033"
    property string title: "Карточка"
    property int value: 50
    Text {
        width: parent.width
        y: 35
        text: title
        color: "white"
        font.pointSize: 18
        horizontalAlignment: Text.AlignHCenter
    }
}

Технологии

* JavaScript;
* QML;
* QmlWeb;
* CodeMirror 6;
* Vite;
* JSZip;
* GitHub Actions;
* GitHub Pages.

Локальный запуск

Требуется Node.js 20 или новее.

git clone https://github.com/Shlyapa-coder/qmlweb-studio.git
cd qmlweb-studio
npm install
npm run dev

После запуска откройте адрес, показанный Vite:

http://localhost:5173

Production-сборка

npm run build
npm run preview

Готовая сборка создаётся в папке:

dist/

Работа с проектом

Создание QML-файла

Нажмите кнопку + в панели Files и укажите имя компонента:

Card.qml

Для использования компонента добавьте в Main.qml:

import "."

После этого компонент можно создавать по имени файла:

Card {
    anchors.centerIn: parent
}

Импорт и экспорт

Кнопка «Экспорт проекта» сохраняет:

* все QML-файлы;
* активный файл;
* размеры viewport;
* настройки Preview.

Проект сохраняется в формате:

.qmlweb.json

Кнопка «Импорт» восстанавливает сохранённый проект.

Экспорт сайта

Кнопка «Экспорт сайта» создаёт ZIP-архив с готовым веб-приложением.

В архив входят:

index.html
vendor/
qml/
project.qmlweb.json
README.txt

Для локального запуска экспортированного сайта:

python3 -m http.server 8080

Затем откройте:

http://localhost:8080

Структура проекта

qmlweb-studio/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml
├── public/
│   └── vendor/
│       ├── qt.js
│       └── qmlweb.parser.js
├── src/
│   ├── examples.js
│   ├── main.js
│   ├── preview-frame.js
│   └── style.css
├── index.html
├── package.json
├── vite.config.js
└── README.md

Архитектура

QML Web Studio состоит из двух изолированных частей:

Studio UI
    ↓
изолированный iframe
    ↓
QmlWeb runtime
    ↓
виртуальная файловая система
    ↓
Main.qml и пользовательские компоненты

Каждый запуск создаёт новый iframe, поэтому предыдущий экземпляр QML runtime не влияет на следующий запуск.

Ограничения

QmlWeb не является полной реализацией Qt Quick.

Возможны различия с нативным Qt в следующих областях:

* поддержка отдельных QML-компонентов;
* работа некоторых anchors;
* сложные анимации;
* Qt Quick Controls;
* C++-backend;
* нативные Qt-модули;
* системные API и файловая система.

Проект предназначен прежде всего для веб-прототипирования, демонстрации и разработки QML-интерфейсов без установки Qt.

Статус

Текущая версия: 1.0 MVP

Реализированы:

* QML Preview;
* многофайловые проекты;
* диагностика;
* полноценный редактор;
* импорт и экспорт;
* standalone web export;
* автоматический GitHub Pages deployment.

Возможные улучшения

* автодополнение QML;
* дерево QML-объектов;
* инспектор свойств;
* изменение размеров Preview мышью;
* поддержка изображений и ресурсов;
* загрузка ZIP-проектов;
* форматирование QML;
* расширение поддержки Qt Quick Controls;
* разделение production-бандла;
* набор автоматических regression-тестов.

Основа проекта

Проект использует открытый движок QmlWeb, который реализует QML runtime на JavaScript.

QML Web Studio является отдельной средой разработки и не входит в официальный Qt.

Лицензия

Перед публикацией производного проекта необходимо сохранить уведомления и соблюдать условия лицензии QmlWeb.

Для собственного кода проекта можно использовать, например, лицензию MIT.
