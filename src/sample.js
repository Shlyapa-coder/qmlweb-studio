export const sampleQml = `import QtQuick 2.0

Rectangle {
    width: 560
    height: 360
    color: "#111827"
    radius: 24

    property int clickCount: 0

    Rectangle {
        id: card
        width: 420
        height: 230
        radius: 20
        color: mouseArea.pressed ? "#1f2937" : "#172033"
        anchors.centerIn: parent

        Text {
            id: title
            text: "QML работает в браузере"
            color: "white"
            font.pixelSize: 26
            anchors.horizontalCenter: parent.horizontalCenter
            y: 46
        }

        Text {
            text: "Нажатий: " + clickCount
            color: "#93c5fd"
            font.pixelSize: 20
            anchors.horizontalCenter: parent.horizontalCenter
            y: 105
        }

        Rectangle {
            width: 190
            height: 48
            radius: 12
            color: "#2563eb"
            anchors.horizontalCenter: parent.horizontalCenter
            y: 155

            Text {
                text: "Нажми"
                color: "white"
                font.pixelSize: 18
                anchors.centerIn: parent
            }

            MouseArea {
                id: mouseArea
                anchors.fill: parent
                onClicked: clickCount = clickCount + 1
            }
        }
    }
}`;
