import XCTest

final class Reader: XCTestCase {
    @MainActor
    func testControls() throws {
        let device = XCUIDevice.shared
        let app = XCUIApplication()
        device.orientation = .portrait
        defer { device.orientation = .portrait }
        app.launch()
        let theme = app.switches["light mode"].firstMatch
        XCTAssertTrue(theme.waitForExistence(timeout: 30), app.debugDescription)
        theme.tap()
        XCTAssertTrue(theme.isSelected || theme.value as? String == "1", theme.debugDescription)
        device.orientation = .landscapeLeft
        XCTAssertTrue(app.switches["continuous"].waitForExistence(timeout: 10))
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
        for section in ["probe", "options", "filters"] {
            let filters = section == "filters"
            let probe = section == "probe"
            app.launchArguments = ["-" + section]
            app.launch()
            let ready = probe ? app.buttons["Native next"].firstMatch :
                filters ? app.staticTexts.matching(NSPredicate(format: "label ENDSWITH ' entries'")).firstMatch : app.switches["light mode"].firstMatch
            guard ready.waitForExistence(timeout: 30) else { return XCTFail(app.debugDescription) }
            XCTAssertTrue(voice.isEnabled)
            print(voice.debugDescription)
            func read(_ command: () throws -> XCUIVoiceOverService.Output) throws -> String {
                for _ in 0..<3 {
                    do { return try command().utterance }
                    catch {
                        print("Waiting for VoiceOver: " + error.localizedDescription)
                        RunLoop.current.run(until: Date().addingTimeInterval(2))
                    }
                }
                return try command().utterance
            }
            if probe {
                do {
                    print("Native VoiceOver forward: " + (try read { try voice.moveForward() }))
                } catch {
                    print("Native VoiceOver probe failed: " + String(describing: error))
                }
                app.terminate()
                continue
            }
            let expected = filters ? ["project", "category"] :
                ["light mode", "continuous", "discrete", "geometry guides"]
            var heard = Set<String>()
            for index in 0..<40 {
                // An initial focus event isn't guaranteed on a freshly loaded web view.
                let phrase: String
                if index == 0, let initial = try? voice.currentSpeech() {
                    phrase = initial.utterance
                } else {
                    phrase = try read { try voice.moveForward() }
                }
                print("VoiceOver forward: " + phrase)
                for name in expected where phrase.lowercased().contains(name) {
                    heard.insert(name)
                }
                if heard.count == expected.count { break }
            }
            XCTAssertEqual(heard, Set(expected))
            let previous = try read { try voice.moveBackward() }
            print("VoiceOver backward: " + previous)
            XCTAssertFalse(previous.isEmpty)
            app.terminate()
        }
    }
}
