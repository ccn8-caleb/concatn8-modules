# Common tasks. CI runs the same checks.
GO ?= go

.PHONY: check test docs docs-export

# Everything CI checks: the module tests, then the docs server.
check: test
	test -z "$$(gofmt -l tools)" || { gofmt -l tools; exit 1; }
	$(GO) vet ./...
	$(GO) test ./...

test:
	bash -n tools/*.sh
	node --test tests/*.test.mjs

# Live docs site on http://localhost:6060, with the playground at /playground/.
docs:
	$(GO) run ./tools/docs

# Static export into _site/, as CI deploys it. _site must be empty or missing.
docs-export:
	$(GO) run ./tools/docs -export _site
