URL=https://inflacni-kalkulacka.cz/

install-dependencies:
	npm ci

install-pre-commit:
	python -m pip install -U pip
	python -m pip install -r requirements-dev.txt
	pre-commit install

update:
	npm update

check-all: npm-lint npm-test npm-build test-e2e

# Legacy URLs of the old PHP site. Local preview: make check-web URL=http://localhost:4173/
check-web:
	node scripts/check-legacy-prod.mjs $(URL)

test-e2e:
	npm run test:e2e

npm-install: install-dependencies

npm-test:
	npm run test:coverage

npm-build:
	npm run build

npm-lint:
	npm run lint
