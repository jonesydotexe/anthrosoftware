import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import Quickshell
import Quickshell.Io
import Quickshell.Wayland
import "registry.js" as Registry

ShellRoot {
    id: root
    property int domainIndex: -1
    property int appIndex: -1
    property string feedback: ""
    readonly property var domain: domainIndex < 0 ? null : Registry.domains[domainIndex]
    readonly property var app: domain && appIndex >= 0 ? domain.categories[appIndex] : null
    component DeskButton: Button {
        palette.button: Registry.theme.bg
        palette.buttonText: Registry.theme.fg
        palette.highlight: Registry.theme.accent
        palette.highlightedText: Registry.theme.bg
    }
    function selectDomain(i) {
        if (domainIndex === i) {
            domainIndex = -1
            appIndex = -1
            return
        }
        domainIndex = i
        appIndex = -1
        feedback = ""
        switcher.exec(["hyprctl", "dispatch", 'hl.dsp.focus({ workspace = "' + (i + 1) + '" })'])
    }
    Process {
        id: switcher
        onExited: (code, status) => { if (code !== 0) root.feedback = "Workspace switch failed." }
    }
    Process {
        id: opener
        onExited: (code, status) => { if (code !== 0) root.feedback = "Could not open browser." }
    }
    PanelWindow {
        id: panel
        anchors { left: true; right: true; bottom: true }
        implicitHeight: content.implicitHeight + 16
        exclusiveZone: implicitHeight
        WlrLayershell.keyboardFocus: WlrKeyboardFocus.OnDemand
        color: Registry.theme.bg
        ColumnLayout {
            id: content
            anchors.fill: parent
            anchors.margins: 8
            spacing: 6
            Label {
                Layout.alignment: Qt.AlignHCenter
                visible: root.feedback !== ""
                text: root.feedback
                color: Registry.theme.fg
            }
            Flow {
                Layout.fillWidth: true
                visible: root.app !== null
                spacing: 8
                Repeater {
                    model: root.app ? root.app.operations : []
                    delegate: Label {
                        required property string modelData
                        text: modelData
                        padding: 6
                        color: Registry.theme.fg
                        background: Rectangle { color: "transparent"; border.color: Registry.theme.border; radius: 4 }
                    }
                }
                DeskButton {
                    text: "Open app demo"
                    onClicked: {
                        root.feedback = ""
                        opener.exec(["xdg-open", "http://127.0.0.1:8000/demos/#" + root.app.name])
                    }
                }
            }
            RowLayout {
                Layout.alignment: Qt.AlignHCenter
                visible: root.domain !== null
                Repeater {
                    model: root.domain ? root.domain.categories : []
                    delegate: DeskButton {
                        required property var modelData
                        required property int index
                        text: modelData.name
                        checkable: true
                        checked: root.appIndex === index
                        onClicked: root.appIndex = root.appIndex === index ? -1 : index
                    }
                }
            }
            RowLayout {
                Layout.alignment: Qt.AlignHCenter
                spacing: 8
                Repeater {
                    model: Registry.domains
                    delegate: DeskButton {
                        required property var modelData
                        required property int index
                        text: modelData.name
                        Accessible.name: modelData.name + " domain, workspace " + (index + 1)
                        implicitWidth: 108
                        implicitHeight: 44
                        checkable: true
                        checked: root.domainIndex === index
                        onClicked: root.selectDomain(index)
                        contentItem: Text {
                            text: parent.text
                            color: Registry.theme.fg
                            horizontalAlignment: Text.AlignHCenter
                            verticalAlignment: Text.AlignVCenter
                        }
                        background: Rectangle {
                            radius: 4
                            color: Registry.theme.bg
                            border.color: modelData.color
                            border.width: parent.checked || parent.activeFocus ? 3 : 1
                            Rectangle {
                                width: 6; height: 6; radius: 3
                                anchors { left: parent.left; leftMargin: 6; verticalCenter: parent.verticalCenter }
                                color: modelData.color
                            }
                        }
                    }
                }
                DeskButton {
                    text: "Apps"
                    onClicked: Quickshell.execDetached(["fuzzel"])
                }
            }
        }
    }
}
