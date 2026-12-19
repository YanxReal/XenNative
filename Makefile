# XenNative - common development tasks (Apple silicon only).
#
# Everything here is a shortcut for a command documented in docs/building.md
# or docs/releasing.md. Run `make` (or `make help`) for the list.

SHELL := /bin/bash
.SHELLFLAGS := -eu -o pipefail -c
.DEFAULT_GOAL := help

CURDIR := $(shell pwd)
CMAKE ?= cmake
PNPM ?= pnpm
JOBS ?= $(shell sysctl -n hw.ncpu 2>/dev/null || echo 8)
CONFIG ?= Release
VERSION ?=

FRONTEND := src/xenia/app/blades_ui
BIN := build/bin/macOS/$(CONFIG)/XenNative
APP := build/dist/XenNative.app
DMG := build/dist/XenNative.dmg

PACKAGE_ARGS := $(if $(filter 1,$(NOTARIZE)),--notarize,--adhoc)
PACKAGE_ARGS += $(if $(VERSION),--version $(VERSION),)

.PHONY: help doctor setup submodules frontend-install frontend configure build \
	package release run check test tokens docs-check test-cpp format \
	format-check relocate reconfigure clean distclean

help: ## Show this help.
	@echo "XenNative make targets (Apple silicon):"
	@awk 'BEGIN {FS = ":.*##"} /^[a-zA-Z0-9_-]+:.*##/ {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@echo
	@echo "Variables: CONFIG=$(CONFIG) JOBS=$(JOBS) VERSION='$(VERSION)'"
	@echo "See docs/building.md and docs/releasing.md for the full commands."

doctor: ## Check the Apple silicon toolchain and submodules this checkout needs.
	@echo "macOS:        $$(sw_vers -productVersion 2>/dev/null || echo 'not macOS')"
	@echo "architecture: $$(uname -m) (Apple silicon arm64 required)"
	@printf "cmake:        "; $(CMAKE) --version 2>/dev/null | head -1 || echo missing
	@printf "ninja:        "; ninja --version 2>/dev/null || echo missing
	@printf "python3:      "; python3 --version 2>/dev/null || echo missing
	@printf "node:         "; node --version 2>/dev/null || echo missing
	@printf "pnpm:         "; (cd $(FRONTEND) && $(PNPM) --version 2>/dev/null) || echo missing
	@printf "xcode:        "; xcodebuild -version 2>/dev/null | head -1 || echo missing
	@printf "metal:        "; xcrun -f metal 2>/dev/null || echo 'missing (xcodebuild -downloadComponent MetalToolchain)'
	@if [ -f .gitmodules ]; then \
		missing=$$(git submodule status | awk '$$1 ~ /^-/ {print $$2}'); \
		if [ -n "$$missing" ]; then echo "submodules:   missing (run 'make submodules')"; \
		else echo "submodules:   present"; fi; \
	fi

setup: submodules frontend-install ## Fetch submodules and install the dashboard dependencies.
	@echo "Setup complete. Next: make build"

submodules: ## Initialise/update the third-party submodules.
	git submodule update --init --recursive

frontend-install: ## Install the dashboard's pnpm dependencies.
	$(PNPM) --dir $(FRONTEND) install --frozen-lockfile

frontend: ## Rebuild the dashboard into blades_ui/dist (checked in).
	$(PNPM) --dir $(FRONTEND) run build

configure: ## Configure the Apple silicon Release build (Metal renderer on).
	$(CMAKE) --preset default

build: ## Build the Apple silicon app into build/bin/macOS/Release/XenNative.
	@if [ ! -f build/build.ninja ]; then $(MAKE) configure; fi
	@if ! grep -q "CMAKE_HOME_DIRECTORY:INTERNAL=$(CURDIR)" build/CMakeCache.txt 2>/dev/null; then \
		echo "error: build/ was configured for another checkout."; \
		echo "       Run 'make relocate' to keep the objects, or 'make reconfigure' for a clean configure."; \
		exit 1; \
	fi
	python3 tools/build/generate_version_header.py --source-root . --output build/version.h
	$(CMAKE) --build build --config $(CONFIG) --target xenia-app -j $(JOBS)

package: ## Package the built Apple silicon app. Ad-hoc by default; NOTARIZE=1 to notarize.
	@test -x $(BIN) || { echo "error: $(BIN) not found; run 'make build' first."; exit 1; }
	tools/build/package_mac.sh --config $(CONFIG) $(PACKAGE_ARGS)
	@echo "App: $(APP)"
	@echo "DMG: $(DMG)"

release: ## Package a versioned release: make release VERSION=1.0.0 [NOTARIZE=1]
	@test -n "$(VERSION)" || { echo "error: set VERSION, for example 'make release VERSION=1.0.0'"; exit 1; }
	@test -x $(BIN) || { echo "error: $(BIN) not found; run 'make build' first."; exit 1; }
	tools/build/package_mac.sh --config $(CONFIG) $(PACKAGE_ARGS)
	@echo "Release $(VERSION) packaged in build/dist/"

run: ## Run the built app (optionally GAME=/path/to/game.iso).
	@test -x $(BIN) || { echo "error: $(BIN) not found; run 'make build' first."; exit 1; }
	$(BIN) $(GAME)

check: ## Fast dashboard checks (types, i18n, generated dist/menu strings).
	$(PNPM) --dir $(FRONTEND) run check

docs-check: ## Check relative links in the Markdown documentation.
	python3 tools/docs/check_links.py

test: ## Dashboard unit and headless UI tests.
	$(PNPM) --dir $(FRONTEND) test

tokens: ## Regenerate CSS tokens from design/tokens.json.
	$(PNPM) --dir $(FRONTEND) run gen:design

test-cpp: ## Run the C++ tests from an existing XENIA_BUILD_TESTS=ON build.
	ctest --test-dir build -C $(CONFIG) --output-on-failure

format: ## Format the lines changed since HEAD with clang-format.
	git clang-format --style=file HEAD -- src

format-check: ## Show the clang-format changes the current diff would need.
	git clang-format --diff --style=file HEAD -- src

relocate: ## Rewrite build/ paths after moving or renaming this checkout.
	tools/build/relocate_build_tree.sh

reconfigure: ## Delete build/ and configure it again from scratch.
	rm -rf build
	$(MAKE) configure

clean: ## Remove the native build directory (objects, app, package output).
	rm -rf build

distclean: clean ## Also remove node_modules and generated test data.
	rm -rf $(FRONTEND)/node_modules
	rm -rf src/xenia/cpu/ppc/testing/bin
