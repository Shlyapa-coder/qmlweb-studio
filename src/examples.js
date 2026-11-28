import { realScadaSensorFiles } from "./scada-real-example.js";

export const examples = {
  realScadaSensor: {
    scada: true,
    name: "SCADA · real Sensor + SchemaWrapper",
    note: "Первый запуск реального SCADA-компонента из архива: SchemaWrapper + Sensor + SensorCore. Периферийные desktop-функции адаптированы для браузера.",
    files: realScadaSensorFiles
  },

  scadaBridge: {
    scada: true,
    name: "SCADA Bridge · schemaUpdate",
    note: "Проверяет паттерн реальной SCADA: subscribe(KKS) → Qt-подобный сигнал schemaUpdate → Connections.",
    qml: `import QtQuick 2.15

Rectangle {
    width: 760
    height: 420
    color: "#111827"

    property string sensorKks: "H1HLB50CS001A"
    property real sensorValue: 0
    property int updateCount: 0

    Component.onCompleted: {
        console.log("[QML SCADA] Component.onCompleted; subscribe", sensorKks)
        input.subscribe([sensorKks])
    }

    Component.onDestruction: {
        input.unsubscribe([sensorKks])
    }

    Connections {
        target: input

        function onSchemaUpdate(
            catId,
            elementName,
            parameterName,
            parameterValue,
            groupParamName
        ) {
            if (elementName !== sensorKks)
                return

            if (parameterName !== "XQ01")
                return

            console.log(
                "[QML SCADA] onSchemaUpdate",
                elementName,
                parameterName,
                parameterValue
            )
            sensorValue = parseFloat(parameterValue)
            updateCount = updateCount + 1
        }
    }

    Text {
        x: 60
        y: 48
        width: 640
        text: "SCADA Web Bridge"
        color: "white"
        font.pointSize: 24
        font.bold: true
        horizontalAlignment: Text.AlignHCenter
    }

    Text {
        x: 60
        y: 102
        width: 640
        text: "KKS: " + sensorKks + "   ·   параметр: XQ01"
        color: "#94a3b8"
        font.pointSize: 13
        horizontalAlignment: Text.AlignHCenter
    }

    Rectangle {
        x: 180
        y: 165
        width: 400
        height: 145
        radius: 18
        color: "#172033"
        border.width: 1
        border.color: "#334155"

        Text {
            x: 25
            y: 24
            width: 350
            text: sensorValue.toFixed(2)
            color: sensorValue >= 80 ? "#fb7185" : "#86efac"
            font.pointSize: 35
            font.bold: true
            horizontalAlignment: Text.AlignHCenter
        }

        Text {
            x: 25
            y: 88
            width: 350
            text: "получено обновлений: " + updateCount
            color: "#cbd5e1"
            font.pointSize: 13
            horizontalAlignment: Text.AlignHCenter
        }
    }

    Text {
        x: 60
        y: 350
        width: 640
        text: "Меняй значение в панели SCADA Bridge сверху и нажимай «Отправить тег»"
        color: "#60a5fa"
        font.pointSize: 12
        horizontalAlignment: Text.AlignHCenter
    }
}`
  },

  multiFile: {
    name: "Многофайловый проект",
    note: "Main.qml использует отдельный компонент Card.qml через import \".\".",
    files: {
      "Main.qml": `import QtQuick 2.0
import "."

Rectangle {
    width: 560
    height: 360
    color: "#0f172a"

    property int progressValue: 68

    Card {
        anchors.centerIn: parent
        title: "Отдельный Card.qml"
        value: progressValue
    }

    Rectangle {
        x: 180
        y: 300
        width: 200
        height: 42
        radius: 10
        color: "#2563eb"

        Text {
            width: parent.width
            y: 10
            text: "Изменить значение"
            color: "white"
            font.pointSize: 13
            horizontalAlignment: Text.AlignHCenter
        }

        MouseArea {
            anchors.fill: parent
            onClicked: progressValue = progressValue >= 100 ? 18 : progressValue + 16
        }
    }
}`,
      "Card.qml": `import QtQuick 2.0

Rectangle {
    width: 360
    height: 210
    radius: 22
    color: "#172033"

    property string title: "Карточка"
    property int value: 50

    Text {
        x: 30
        y: 28
        width: 300
        text: title
        color: "white"
        font.pointSize: 19
        horizontalAlignment: Text.AlignHCenter
    }

    Text {
        x: 30
        y: 82
        width: 300
        text: value + "%"
        color: "#93c5fd"
        font.pointSize: 24
        horizontalAlignment: Text.AlignHCenter
    }

    Rectangle {
        x: 40
        y: 145
        width: 280
        height: 18
        radius: 9
        color: "#263247"

        Rectangle {
            width: parent.width * value / 100
            height: parent.height
            radius: 9
            color: "#22c55e"
        }
    }
}`
    }
  },

  brokenComponent: {
    name: "Ошибка в Card.qml",
    note: "Проверяет диагностику по файлам и переход к строке ошибки.",
    files: {
      "Main.qml": `import QtQuick 2.0
import "."

Rectangle {
    width: 560
    height: 360
    color: "#0f172a"

    BrokenCard {
        anchors.centerIn: parent
    }
}`,
      "BrokenCard.qml": `import QtQuick 2.0

Rectangle {
    width: 320
    height: 180
    radius: 18
    color: "#172033"

    Text {
        text: "В этом файле нет закрывающей скобки"
        color: "white"
        anchors.centerIn: parent
    }
`
    }
  },

  basic: {
    name: "Базовый пример",
    note: "Явные координаты, биндинг свойства и MouseArea.",
    qml: `import QtQuick 2.0

Rectangle {
    width: 560
    height: 360
    color: "#111827"
    radius: 24

    property int clickCount: 0

    Text {
        x: 130
        y: 60
        width: 300
        text: "QML работает в браузере"
        color: "white"
        font.pointSize: 20
        horizontalAlignment: Text.AlignHCenter
    }

    Text {
        x: 180
        y: 120
        width: 200
        text: "Нажатий: " + clickCount
        color: "#93c5fd"
        font.pointSize: 16
        horizontalAlignment: Text.AlignHCenter
    }

    Rectangle {
        x: 185
        y: 180
        width: 190
        height: 48
        radius: 12
        color: mouseArea.pressed ? "#1d4ed8" : "#2563eb"

        Text {
            x: 0
            y: 12
            width: 190
            text: "Нажми"
            color: "white"
            font.pointSize: 14
            horizontalAlignment: Text.AlignHCenter
        }

        MouseArea {
            id: mouseArea
            anchors.fill: parent
            onClicked: clickCount = clickCount + 1
        }
    }
}`
  },

  anchors: {
    name: "Проверка anchors",
    note: "Показывает centerIn и horizontalCenter — будущий regression-тест.",
    qml: `import QtQuick 2.0

Rectangle {
    width: 560
    height: 360
    color: "#0f172a"

    Rectangle {
        width: 360
        height: 220
        radius: 22
        color: "#172033"
        anchors.centerIn: parent

        Text {
            text: "anchors.centerIn"
            color: "white"
            font.pointSize: 18
            anchors.centerIn: parent
        }

        Rectangle {
            width: 180
            height: 6
            color: "#3b82f6"
            anchors.horizontalCenter: parent.horizontalCenter
            y: 162
        }
    }
}`
  },

  pixelSize: {
    name: "Проверка font.pixelSize",
    note: "Сравнивает pixelSize и pointSize в одном интерфейсе.",
    qml: `import QtQuick 2.0

Rectangle {
    width: 560
    height: 360
    color: "#111827"

    Text {
        x: 70
        y: 70
        width: 420
        text: "font.pixelSize: 28"
        color: "#f8fafc"
        font.pixelSize: 28
        horizontalAlignment: Text.AlignHCenter
    }

    Text {
        x: 70
        y: 150
        width: 420
        text: "font.pointSize: 21"
        color: "#93c5fd"
        font.pointSize: 21
        horizontalAlignment: Text.AlignHCenter
    }

    Rectangle {
        x: 70
        y: 235
        width: 420
        height: 2
        color: "#334155"
    }
}`
  },

  binding: {
    name: "Проверка биндингов",
    note: "Ширина полосы и текст реактивно зависят от value.",
    qml: `import QtQuick 2.0

Rectangle {
    width: 560
    height: 360
    color: "#0b1020"

    property int value: 25

    Text {
        x: 80
        y: 66
        width: 400
        text: "Значение: " + value + "%"
        color: "white"
        font.pointSize: 19
        horizontalAlignment: Text.AlignHCenter
    }

    Rectangle {
        x: 80
        y: 135
        width: 400
        height: 28
        radius: 14
        color: "#1e293b"

        Rectangle {
            width: parent.width * value / 100
            height: parent.height
            radius: 14
            color: "#22c55e"
        }
    }

    Rectangle {
        x: 180
        y: 215
        width: 200
        height: 48
        radius: 12
        color: "#2563eb"

        Text {
            x: 0
            y: 12
            width: 200
            text: "Увеличить"
            color: "white"
            font.pointSize: 14
            horizontalAlignment: Text.AlignHCenter
        }

        MouseArea {
            anchors.fill: parent
            onClicked: value = value >= 100 ? 0 : value + 25
        }
    }
}`
  },

  scaleAnchors: {
    name: "Проверка scale + anchors",
    note: "Regression-тест для открытой проблемы QmlWeb: центрирование дочернего элемента внутри масштабированного Item.",
    qml: `import QtQuick 2.0

Rectangle {
    width: 560
    height: 360
    color: "#0f172a"

    Rectangle {
        id: scaledPanel
        width: 220
        height: 120
        scale: 1.6
        color: "#1d4ed8"
        anchors.centerIn: parent

        Rectangle {
            width: 14
            height: 14
            radius: 7
            color: "#facc15"
            anchors.centerIn: parent
        }

        Text {
            text: "CENTER"
            color: "white"
            font.pointSize: 16
            anchors.horizontalCenter: parent.horizontalCenter
            y: 72
        }
    }

    Rectangle {
        width: 4
        height: 4
        radius: 2
        color: "#ef4444"
        anchors.centerIn: parent
    }
}`
  },

  syntaxError: {
    name: "Проверка ошибки",
    note: "Намеренно сломанный QML для проверки Runtime-консоли.",
    qml: `import QtQuick 2.0

Rectangle {
    width: 560
    height: 360
    color: "#111827"

    Text {
        text: "Здесь отсутствует закрывающая скобка"
        color: "white"
        anchors.centerIn: parent
    }
`
  }
};

export const defaultExampleId = "multiFile";
