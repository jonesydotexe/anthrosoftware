.PHONY: test preview headless dependencies
test:
	python3 -m unittest discover -s tests -p 'test_*.py'
	@for file in session/start.sh session/nested.sh bin/deskctl bin/desk-menu bin/desk-control bin/desk-launch session/launch.sh deploy/debian/install.sh deploy/debian/build.sh; do sh -n "$$file" || exit; done
preview:
	sh session/nested.sh --terminal
headless:
	sh session/nested.sh --headless
dependencies:
	sh deploy/debian/install.sh --print
