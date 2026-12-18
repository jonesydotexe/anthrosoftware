import XCTest

final class Reader: XCTestCase {
    @MainActor
    func testControls() throws {
        let device = XCUIDevice.shared
        let app = XCUIApplication()
        device.orientation = .portrait
        defer { device.orientation = .portrait }
        app.launch()
        let theme = app.buttons["light mode"].firstMatch
        XCTAssertTrue(theme.waitForExistence(timeout: 30), app.debugDescription)
        theme.tap()
        XCTAssertTrue(theme.isSelected || theme.value as? String == "1", theme.debugDescription)
        device.orientation = .landscapeLeft
        XCTAssertTrue(app.buttons["continuous"].waitForExistence(timeout: 10))
        XCTAssertGreaterThan(app.frame.width, app.frame.height)
        device.orientation = .portrait
        XCTAssertGreaterThan(app.frame.height, app.frame.width)
        print("Simulator theme and portrait/landscape/portrait checks passed")
    }

    @MainActor
    func testVoiceOver() throws {
        let app = XCUIApplication()
        let voice = XCUIDevice.shared.voiceOverService
        try voice.enable()
        defer { try? voice.disable() }
        XCTAssertTrue(voice.isEnabled)
        for filters in [false, true] {
            app.launchArguments = filters ? ["-filters"] : []
            app.launch()
            let web = app.webViews.firstMatch
            XCTAssertTrue(web.waitForExistence(timeout: 30))
            let expected = filters ? ["project", "category"] :
                ["light mode", "continuous", "discrete", "geometry guides"]
            var heard = Set<String>()
            for _ in 0..<40 {
                let phrase = try voice.moveForward().utterance
                print("VoiceOver forward: " + phrase)
                for name in expected where phrase.lowercased().contains(name) {
                    heard.insert(name)
                }
                if heard.count == expected.count { break }
            }
            XCTAssertEqual(heard, Set(expected))
            let previous = try voice.moveBackward().utterance
            print("VoiceOver backward: " + previous)
            XCTAssertFalse(previous.isEmpty)
            app.terminate()
        }
    }
}
