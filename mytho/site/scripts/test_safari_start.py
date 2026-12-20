"""Run beside safari.py with the CI Selenium pin. No browser required."""
import unittest
from unittest.mock import MagicMock, patch

import safari


class StartupTests(unittest.TestCase):
    def setUp(self):
        self.service = self.enterContext(patch.object(safari, "Service"))
        self.services = [MagicMock(), MagicMock()]
        self.service.side_effect = self.services
        self.launch = self.enterContext(patch.object(safari.webdriver, "Safari"))
        self.warmup = self.enterContext(patch.object(safari.subprocess, "run"))
        self.sleep = self.enterContext(patch.object(safari.time, "sleep"))
        self.timeout = safari.SessionNotCreatedException(
            "The session timed out while connecting to a Safari instance.")

    def test_first_success(self):
        self.assertIs(safari.start_safari(), self.launch.return_value)
        self.sleep.assert_not_called()
        self.warmup.assert_not_called()
        self.services[0].stop.assert_not_called()

    def test_transient_timeout(self):
        browser = MagicMock()
        self.launch.side_effect = [self.timeout, browser]
        self.assertIs(safari.start_safari(), browser)
        self.services[0].stop.assert_called_once_with()
        self.warmup.assert_called_once_with(["/usr/bin/open", "-a", "Safari", "about:blank"], check=True, timeout=15)
        self.sleep.assert_called_once_with(5)
        self.launch.assert_called_with(service=self.services[1])

    def test_persistent_timeout(self):
        self.launch.side_effect = self.timeout
        with self.assertRaises(safari.SessionNotCreatedException):
            safari.start_safari()
        self.assertEqual(self.launch.call_count, 2)
        self.services[1].stop.assert_called_once_with()

    def test_other_session_error(self):
        self.launch.side_effect = safari.SessionNotCreatedException("Remote automation disabled")
        with self.assertRaises(safari.SessionNotCreatedException):
            safari.start_safari()
        self.launch.assert_called_once()
        self.sleep.assert_not_called()
        self.warmup.assert_not_called()

    def test_assertion_fails_immediately(self):
        with self.assertRaises(AssertionError):
            with safari.start_safari() as browser:
                browser.capabilities = {"browserName": "other", "browserVersion": "1",
                                        "platformName": "macOS"}
                safari.verify(browser, "about:blank")
        self.launch.assert_called_once()
        self.sleep.assert_not_called()
        self.warmup.assert_not_called()


if __name__ == "__main__":
    unittest.main()
