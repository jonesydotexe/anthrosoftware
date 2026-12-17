.PHONY: test preview headless dependencies
test:
	python3 -m unittest discover -s tests -p 'test_*.py'
	sh -n session/start.sh session/nested.sh bin/deskctl bin/desk-menu bin/desk-control deploy/debian/install.sh
preview:
	sh session/nested.sh --terminal
headless:
	sh session/nested.sh --headless
dependencies:
	sh deploy/debian/install.sh --print
