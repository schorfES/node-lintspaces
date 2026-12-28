const extend = require('deep-extend');
const fs = require('fs');
const path = require('path');
const {
	chdir,
	cwd,
} = require('process');

const Defaults = require('./constants/defaults');
const Messages = require('./constants/messages');
const Patterns = require('./constants/ignorePatterns');
const Validator = require('./Validator');

const __fromFixtures = (...args) => path.join.apply(null, [__dirname, '__fixtures__'].concat(args));

describe('the validator', () => {
	// Static
	// -------------------------------------------------------------------------
	describe('static', () => {
		it('should export appname', () => {
			expect(Validator.APPNAME).toBe('lintspaces');
		});

		it('should export defaults', () => {
			expect(Validator.DEFAULTS).toEqual(Defaults);
		});

		it('should export messages', () => {
			expect(Validator.MESSAGES).toEqual(Messages);
		});

		it('should export ignore patterns', () => {
			expect(Validator.PATTERNS).toEqual(Patterns);
		});
	});

	// Core
	// -------------------------------------------------------------------------
	describe('core', () => {
		it('should throw if file does not exist', () => {
			const validator = new Validator({trailingspaces: true});
			const cases = [path.join('this', 'file', 'does', 'not', 'exists.js')];

			cases.forEach(file => {
				const message = Messages.PATH_INVALID.message.replace('{a}', file);
				const error = new Error(message);

				expect(() => validator.validate(file)).toThrow(error);
			});
		});

		it('should throw if file is not a file', () => {
			const validator = new Validator({trailingspaces: true});
			const cases = [
				'.',
				__dirname,
				__fromFixtures(),
			];

			cases.forEach(file => {
				const message = Messages.PATH_ISNT_FILE.message.replace('{a}', file);
				const error = new Error(message);

				expect(() => validator.validate(file)).toThrow(error);
			});
		});

		describe('rcconfig', () => {
			it('should override settings', () => {
				// Fake loading:
				const validator = new Validator({
					trailingspaces: false,
					newlineMaximum: false,
					indentation: 'tabs',
					spaces: 'tab',
					newline: true,
					ignores: ['js-comments'],
					rcconfig: __fromFixtures('.lintspacesrc'),
				});
				validator._path = __filename;
				validator._loadSettings();

				expect(validator._settings.trailingspaces).toBeFalsy();
				expect(validator._settings.newline).toBeFalsy();
				expect(validator._settings.indentation).toBe('spaces');
				expect(validator._settings.spaces).toBe(4);

				// Unchanged:
				expect(validator._settings.newlineMaximum).toBe(false);
				expect(validator._settings.ignores).toEqual(['js-comments']);
			});

			it('should load by appname', () => {
				const config = path.join(__dirname, '..', `.${Validator.APPNAME}rc`);

				// Create config file:
				fs.writeFileSync(config, JSON.stringify({
					indentation: 'spaces',
					trailingspaces: true,
				}));

				// Fake loading:
				const validator = new Validator({rcconfig: true});
				validator._path = __filename;
				validator._loadSettings();

				expect(validator._settings.indentation).toBe('spaces');
				expect(validator._settings.trailingspaces).toBeTruthy();

				// Remove config file:
				fs.unlinkSync(config);
			});

			it('should throw if is not a file', () => {
				const file = __fromFixtures('core.fixture');
				[
					'.',
					__dirname,
				].forEach(rcconfig => {
					const message = Messages.PATH_ISNT_FILE.message.replace('{a}', rcconfig);
					const error = new Error(message);

					expect(() => new Validator({rcconfig}).validate(file)).toThrow(error);
				});
			});

			it('should throw if file does not exist', () => {
				const file = __fromFixtures('core.fixture');
				[
					path.join(__dirname, 'path', 'that', 'doesnt', 'existis', '.rcconfig'),
				].forEach(rcconfig => {
					const message = Messages.RCCONFIG_NOTFOUND.message.replace('{a}', rcconfig);
					const error = new Error(message);

					expect(() => new Validator({rcconfig}).validate(file)).toThrow(error);
				});
			});

			it('should throw on invalid value', () => {
				const file = __fromFixtures('core.fixture');
				const message = 'Unsupported "rcconfig" setting type.';
				const error = new Error(message);
				expect(() => new Validator({rcconfig: 42}).validate(file)).toThrow(error);
			});
		});

		describe('editorconfig', () => {
			const originalCwd = cwd();

			afterEach(() => {
				chdir(originalCwd);
			});

			it('should override settings', () => {
				// Fake loading:
				const validator = new Validator({
					editorconfig: '.editorconfig',

					trailingspaces: true,
					newline: true,

					indentation: 'spaces',
					spaces: 2,
					endOfLine: false,

					newlineMaximum: false,
					ignores: ['js-comments'],
				});
				validator._path = __fromFixtures('core.fixture');
				validator._loadSettings();

				expect(validator._settings.trailingspaces).toBeFalsy();
				expect(validator._settings.newline).toBeFalsy();
				expect(validator._settings.indentation).toBe('tabs');
				expect(validator._settings.spaces).toBe(false);
				expect(validator._settings.endOfLine).toBe('lf');

				// Unchanged:
				expect(validator._settings.newlineMaximum).toBe(false);
				expect(validator._settings.ignores).toEqual(['js-comments']);
			});

			it('should load specific settings by extension', () => {
				// Fake loading:
				const validator = new Validator({
					editorconfig: '.editorconfig',

					trailingspaces: true,
					newline: true,

					indentation: 'spaces',
					spaces: 2,
					endOfLine: false,

					newlineMaximum: false,
					ignores: ['js-comments'],
				});

				// Load editorconfig with extension where options are disabled:
				validator._path = __fromFixtures('core.fixture');
				validator._loadSettings();

				expect(validator._settings.trailingspaces).toBeFalsy();
				expect(validator._settings.newline).toBeFalsy();
				expect(validator._settings.endOfLine).toBe('lf');

				// Load editorconfig with extension where options are enabled:
				validator._path = __fromFixtures('corer.other-fixture');
				validator._loadSettings();

				expect(validator._settings.trailingspaces).toBeTruthy();
				expect(validator._settings.newline).toBeTruthy();
				expect(validator._settings.endOfLine).toBe('crlf');
			});

			it('should be more relevant than rcconfig', () => {
				// Fake loading:
				const validator = new Validator({
					rcconfig: __fromFixtures('.lintspacesrc'),
					editorconfig: '.editorconfig',
					newline: 'foo',
				});
				validator._path = __fromFixtures('corer.other-fixture');
				validator._loadSettings();

				// Test for expected properties by editorconfig:
				expect(validator._settings.indentation).toBe('tabs');
				expect(validator._settings.spaces).toBe(false);
				expect(validator._settings.trailingspaces).toBeTruthy();
				expect(validator._settings.newline).toBeTruthy();
			});

			it('should parse "unset" value as false', () => {
				// Fake loading:
				const validator = new Validator({
					editorconfig: '.editorconfig.unset',

					trailingspaces: true,
					newline: true,

					indentation: 'spaces',
					spaces: 2,
					endOfLine: true,
				});

				// Load editorconfig with extension where options are disabled:
				validator._path = __fromFixtures('core.fixture');
				validator._loadSettings();

				expect(validator._settings).toEqual(expect.objectContaining({
					trailingspaces: false,
					newline: false,
					indentation: false,
					spaces: false,
					endOfLine: false,
				}));
			});

			it('should parse invalid value as false', () => {
				// Fake loading:
				const validator = new Validator({
					editorconfig: '.editorconfig.invalid',

					trailingspaces: true,
					newline: true,

					indentation: 'spaces',
					spaces: 2,
					endOfLine: true,
				});

				// Load editorconfig with extension where options are disabled:
				validator._path = __fromFixtures('core.fixture');
				validator._loadSettings();

				expect(validator._settings).toEqual(expect.objectContaining({
					trailingspaces: false,
					newline: false,
					indentation: false,
					spaces: false,
					endOfLine: false,
				}));
			});

			it('should not throw if file does not exist', () => {
				// Fake loading:
				const validator = new Validator({
					editorconfig: '.editorconfig.notexists',

					trailingspaces: true,
					newline: true,

					indentation: 'spaces',
					spaces: 2,
					endOfLine: false,

					newlineMaximum: false,
					ignores: ['js-comments'],
				});
				validator._path = __fromFixtures('core.fixture');
				validator._loadSettings();

				expect(validator._settings.trailingspaces).toBeTruthy();
				expect(validator._settings.newline).toBeTruthy();
				expect(validator._settings.indentation).toBe('spaces');
				expect(validator._settings.spaces).toBe(2);
				expect(validator._settings.endOfLine).toBeFalsy();

				// Unchanged:
				expect(validator._settings.newlineMaximum).toBe(false);
				expect(validator._settings.ignores).toEqual(['js-comments']);
			});

			it('should allow working from another directory', () => {
				chdir(path.resolve(__dirname, '__fixtures__/deep'));

				// Fake loading:
				const validator = new Validator({
					editorconfig: '.editorconfig',

					trailingspaces: true,
					newline: true,

					indentation: 'spaces',
					spaces: 2,
					endOfLine: false,

					newlineMaximum: false,
					ignores: ['js-comments'],
				});
				validator._path = __fromFixtures('core.fixture');
				validator._loadSettings();

				expect(validator._settings.trailingspaces).toBeFalsy();
				expect(validator._settings.newline).toBeFalsy();
				expect(validator._settings.indentation).toBe('tabs');
				expect(validator._settings.spaces).toBe(false);
				expect(validator._settings.endOfLine).toBe('lf');

				// Unchanged:
				expect(validator._settings.newlineMaximum).toBe(false);
				expect(validator._settings.ignores).toEqual(['js-comments']);
			});

			it('will correctly read editorconfig hierarchically', () => {
				// Fake loading:
				const validator = new Validator({
					editorconfig: '.editorconfig',
				});
				validator._path = __fromFixtures('deep/core.fixture');
				validator._loadSettings();

				expect(validator._settings.newline).toBeTruthy();

				validator._path = __fromFixtures('core.fixture');
				validator._loadSettings();

				expect(validator._settings.newline).toBeFalsy();
			});
		});
	});

	// Reports
	// -------------------------------------------------------------------------
	describe('reports', () => {
		describe('invalid files', () => {
			it('should initially be empty', () => {
				const validator = new Validator({endOfLine: 'CR'});
				const report = validator.getInvalidFiles();

				expect(report).toEqual({});
			});

			it('should return all invalid files', () => {
				const validator = new Validator({endOfLine: 'CR'});

				const file1 = __fromFixtures('endofline.lf.fixture');
				validator.validate(file1);

				const file2 = __fromFixtures('endofline.cr.fixture');
				validator.validate(file2);

				// This would cause a BREAKING CHANGE and might change in an later version:
				// eslint-disable-next-line camelcase
				const payload = {expected: 'CR', end_of_line: 'LF'};
				const defaults = extend({payload}, Messages.END_OF_LINE);
				const report = validator.getInvalidFiles();

				expect(report).toEqual({
					[file1]: {
						1: [extend({}, defaults, {line: 1})],
						2: [extend({}, defaults, {line: 2})],
						3: [extend({}, defaults, {line: 3})],
						4: [extend({}, defaults, {line: 4})],
						5: [extend({}, defaults, {line: 5})],
						6: [extend({}, defaults, {line: 6})],
						7: [extend({}, defaults, {line: 7})],
					},
				});
			});
		});

		describe('invalid lines by file', () => {
			it('should be empty when passing invalid path', () => {
				const validator = new Validator({endOfLine: 'CR'});
				const report = validator.getInvalidLines('foo/bar/');

				expect(report).toEqual({});
			});

			it('should be empty when passing validation', () => {
				const validator = new Validator({endOfLine: 'CR'});
				const file = __fromFixtures('endofline.cr.fixture');
				validator.validate(file);

				const report = validator.getInvalidLines(file);

				expect(report).toEqual({});
			});

			it('should return invalid lines', () => {
				const validator = new Validator({endOfLine: 'CR'});
				const file = __fromFixtures('endofline.lf.fixture');
				validator.validate(file);

				// This would cause a BREAKING CHANGE and might change in an later version:
				// eslint-disable-next-line camelcase
				const payload = {expected: 'CR', end_of_line: 'LF'};
				const defaults = extend({payload}, Messages.END_OF_LINE);
				const report = validator.getInvalidLines(file);

				expect(report).toEqual({
					1: [extend({}, defaults, {line: 1})],
					2: [extend({}, defaults, {line: 2})],
					3: [extend({}, defaults, {line: 3})],
					4: [extend({}, defaults, {line: 4})],
					5: [extend({}, defaults, {line: 5})],
					6: [extend({}, defaults, {line: 6})],
					7: [extend({}, defaults, {line: 7})],
				});
			});
		});

		describe('processed files', () => {
			it('should return number of processed files', () => {
				const validator = new Validator({endOfLine: 'CR'});

				expect(validator.getProcessedFiles()).toBe(0);

				let file = __fromFixtures('endofline.cr.fixture');
				validator.validate(file);

				expect(validator.getProcessedFiles()).toBe(1);

				file = __fromFixtures('endofline.lf.fixture');
				validator.validate(file);

				expect(validator.getProcessedFiles()).toBe(2);
			});

			it('should not increase number of processed files when validate file twice', () => {
				const validator = new Validator({endOfLine: 'CR'});

				expect(validator.getProcessedFiles()).toBe(0);

				const file = __fromFixtures('endofline.cr.fixture');
				validator.validate(file);
				validator.validate(file);

				expect(validator.getProcessedFiles()).toBe(1);
			});
		});
	});

	// Validations
	// -------------------------------------------------------------------------
	describe('validations', () => {
		// End of line
		// ---------------------------------------------------------------------
		describe('end of line', () => {
			it('should throw on invalid value', () => {
				const file = __fromFixtures('core.fixture');
				const message = 'Unsupported "endOfLine" setting value.';
				const error = new Error(message);
				expect(() => new Validator({endOfLine: 'unknown'}).validate(file)).toThrow(error);
			});

			describe('carriage return', () => {
				it('should pass', () => {
					const file = __fromFixtures('endofline.cr.fixture');
					const validator = new Validator({endOfLine: 'CR'});
					validator.validate(file);

					expect(validator.getInvalidFiles()).toEqual({});
				});

				it('should fail on line feed files', () => {
					const file = __fromFixtures('endofline.lf.fixture');
					const validator = new Validator({endOfLine: 'CR'});
					validator.validate(file);

					// This would cause a BREAKING CHANGE and might change in an later version:
					// eslint-disable-next-line camelcase
					const payload = {expected: 'CR', end_of_line: 'LF'};
					const defaults = extend({payload}, Messages.END_OF_LINE);
					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							1: [extend({}, defaults, {line: 1})],
							2: [extend({}, defaults, {line: 2})],
							3: [extend({}, defaults, {line: 3})],
							4: [extend({}, defaults, {line: 4})],
							5: [extend({}, defaults, {line: 5})],
							6: [extend({}, defaults, {line: 6})],
							7: [extend({}, defaults, {line: 7})],
						},
					});
				});

				it('should fail on carriage return line feed files', () => {
					const file = __fromFixtures('endofline.crlf.fixture');
					const validator = new Validator({endOfLine: 'CR'});
					validator.validate(file);

					// This would cause a BREAKING CHANGE and might change in an later version:
					// eslint-disable-next-line camelcase
					const payload = {expected: 'CR', end_of_line: 'CRLF'};
					const defaults = extend({payload}, Messages.END_OF_LINE);
					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							1: [extend({}, defaults, {line: 1})],
							2: [extend({}, defaults, {line: 2})],
							3: [extend({}, defaults, {line: 3})],
						},
					});
				});

				it('should fail on mixed files', () => {
					const file = __fromFixtures('endofline.mixed.fixture');
					const validator = new Validator({endOfLine: 'CR'});
					validator.validate(file);

					const payload = {expected: 'CR'};
					const defaults = extend({payload}, Messages.END_OF_LINE);
					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							// This would cause a BREAKING CHANGE and might change in an later version:
							// eslint-disable-next-line camelcase
							2: [extend({}, defaults, {line: 2}, {payload: {end_of_line: 'LF'}})],

							// This would cause a BREAKING CHANGE and might change in an later version:
							// eslint-disable-next-line camelcase
							3: [extend({}, defaults, {line: 3}, {payload: {end_of_line: 'CRLF'}})],
						},
					});
				});
			});

			describe('line feed', () => {
				it('should pass', () => {
					const file = __fromFixtures('endofline.lf.fixture');
					const validator = new Validator({endOfLine: 'LF'});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({});
				});

				it('should fail on carriage return files', () => {
					const file = __fromFixtures('endofline.cr.fixture');
					const validator = new Validator({endOfLine: 'LF'});
					validator.validate(file);

					// This would cause a BREAKING CHANGE and might change in an later version:
					// eslint-disable-next-line camelcase
					const payload = {expected: 'LF', end_of_line: 'CR'};
					const defaults = extend({payload}, Messages.END_OF_LINE);
					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							1: [extend({}, defaults, {line: 1})],
							2: [extend({}, defaults, {line: 2})],
							3: [extend({}, defaults, {line: 3})],
							4: [extend({}, defaults, {line: 4})],
							5: [extend({}, defaults, {line: 5})],
							6: [extend({}, defaults, {line: 6})],
							7: [extend({}, defaults, {line: 7})],
						},
					});
				});

				it('should fail on carriage return line feed files', () => {
					const file = __fromFixtures('endofline.crlf.fixture');
					const validator = new Validator({endOfLine: 'LF'});
					validator.validate(file);

					// This would cause a BREAKING CHANGE and might change in an later version:
					// eslint-disable-next-line camelcase
					const payload = {expected: 'LF', end_of_line: 'CRLF'};
					const defaults = extend({payload}, Messages.END_OF_LINE);
					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							1: [extend({}, defaults, {line: 1})],
							2: [extend({}, defaults, {line: 2})],
							3: [extend({}, defaults, {line: 3})],
						},
					});
				});

				it('should fail on mixed files', () => {
					const file = __fromFixtures('endofline.mixed.fixture');
					const validator = new Validator({endOfLine: 'LF'});
					validator.validate(file);

					const payload = {expected: 'LF'};
					const defaults = extend({payload}, Messages.END_OF_LINE);
					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							// This would cause a BREAKING CHANGE and might change in an later version:
							// eslint-disable-next-line camelcase
							1: [extend({}, defaults, {line: 1}, {payload: {end_of_line: 'CR'}})],

							// This would cause a BREAKING CHANGE and might change in an later version:
							// eslint-disable-next-line camelcase
							3: [extend({}, defaults, {line: 3}, {payload: {end_of_line: 'CRLF'}})],
						},
					});
				});
			});

			describe('carriage return, line feed', () => {
				it('should pass', () => {
					const file = __fromFixtures('endofline.crlf.fixture');
					const validator = new Validator({endOfLine: 'CRLF'});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({});
				});

				it('should fail on carriage return files', () => {
					const file = __fromFixtures('endofline.cr.fixture');
					const validator = new Validator({endOfLine: 'CRLF'});
					validator.validate(file);

					// This would cause a BREAKING CHANGE and might change in an later version:
					// eslint-disable-next-line camelcase
					const payload = {expected: 'CRLF', end_of_line: 'CR'};
					const defaults = extend({payload}, Messages.END_OF_LINE);
					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							1: [extend({}, defaults, {line: 1})],
							2: [extend({}, defaults, {line: 2})],
							3: [extend({}, defaults, {line: 3})],
							4: [extend({}, defaults, {line: 4})],
							5: [extend({}, defaults, {line: 5})],
							6: [extend({}, defaults, {line: 6})],
							7: [extend({}, defaults, {line: 7})],
						},
					});
				});

				it('should fail on line feed files', () => {
					const file = __fromFixtures('endofline.lf.fixture');
					const validator = new Validator({endOfLine: 'CRLF'});
					validator.validate(file);

					// This would cause a BREAKING CHANGE and might change in an later version:
					// eslint-disable-next-line camelcase
					const payload = {expected: 'CRLF', end_of_line: 'LF'};
					const defaults = extend({payload}, Messages.END_OF_LINE);
					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							1: [extend({}, defaults, {line: 1})],
							2: [extend({}, defaults, {line: 2})],
							3: [extend({}, defaults, {line: 3})],
							4: [extend({}, defaults, {line: 4})],
							5: [extend({}, defaults, {line: 5})],
							6: [extend({}, defaults, {line: 6})],
							7: [extend({}, defaults, {line: 7})],
						},
					});
				});

				it('should fail on mixed files', () => {
					const file = __fromFixtures('endofline.mixed.fixture');
					const validator = new Validator({endOfLine: 'CRLF'});
					validator.validate(file);

					const payload = {expected: 'CRLF'};
					const defaults = extend({payload}, Messages.END_OF_LINE);
					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							// This would cause a BREAKING CHANGE and might change in an later version:
							// eslint-disable-next-line camelcase
							1: [extend({}, defaults, {line: 1}, {payload: {end_of_line: 'CR'}})],

							// This would cause a BREAKING CHANGE and might change in an later version:
							// eslint-disable-next-line camelcase
							2: [extend({}, defaults, {line: 2}, {payload: {end_of_line: 'LF'}})],
						},
					});
				});
			});
		});

		// Indentation
		// ---------------------------------------------------------------------
		describe('indentation', () => {
			it('should throw on invalid value', () => {
				const file = __fromFixtures('core.fixture');
				const message = 'Unsupported "indentation" setting value.';
				const error = new Error(message);
				expect(() => new Validator({indentation: 'unknown'}).validate(file)).toThrow(error);
			});

			describe('tabs', () => {
				it('should pass', () => {
					const file = __fromFixtures('indentation.tabs.fixture');
					const validator = new Validator({indentation: 'tabs'});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({});
				});

				it('should report spaces', () => {
					const file = __fromFixtures('indentation.mixed.fixture');
					const validator = new Validator({indentation: 'tabs'});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							5: [extend({}, Messages.INDENTATION_TABS, {line: 5})],
							6: [extend({}, Messages.INDENTATION_TABS, {line: 6})],
						},
					});
				});

				it('should pass file with allowed BOM', () => {
					const file = __fromFixtures('indentation.tabs.bom.fixture');
					const validator = new Validator({
						indentation: 'tabs',
						allowsBOM: true,
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({});
				});

				it('should report file with disallowed BOM', () => {
					const file = __fromFixtures('indentation.tabs.bom.fixture');
					const validator = new Validator({
						indentation: 'tabs',
						allowsBOM: false,
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							1: [extend({}, Messages.INDENTATION_TABS, {line: 1})],
						},
					});
				});
			});

			describe('spaces', () => {
				it('should pass', () => {
					const file = __fromFixtures('indentation.spaces.fixture');
					const validator = new Validator({indentation: 'spaces'});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({});
				});

				it('should report tabs', () => {
					const file = __fromFixtures('indentation.tabs.fixture');
					const validator = new Validator({indentation: 'spaces'});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							2: [extend({}, Messages.INDENTATION_SPACES, {line: 2})],
							3: [extend({}, Messages.INDENTATION_SPACES, {line: 3})],
							4: [extend({}, Messages.INDENTATION_SPACES, {line: 4})],
							5: [extend({}, Messages.INDENTATION_SPACES, {line: 5})],
							6: [extend({}, Messages.INDENTATION_SPACES, {line: 6})],
							7: [extend({}, Messages.INDENTATION_SPACES, {line: 7})],
						},
					});
				});

				it('should report mixed', () => {
					const file = __fromFixtures('indentation.mixed.fixture');
					const validator = new Validator({indentation: 'spaces'});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							2: [extend({}, Messages.INDENTATION_SPACES, {line: 2})],
							3: [extend({}, Messages.INDENTATION_SPACES, {line: 3})],
							4: [extend({}, Messages.INDENTATION_SPACES, {line: 4})],
							5: [extend({}, Messages.INDENTATION_SPACES, {line: 5})],
							7: [extend({}, Messages.INDENTATION_SPACES, {line: 7})],
						},
					});
				});

				it('should report incorrect', () => {
					const file = __fromFixtures('indentation.spaces.invalid.fixture');
					const validator = new Validator({
						indentation: 'spaces',
						spaces: 4,
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							3: [extend({}, Messages.INDENTATION_SPACES_AMOUNT, {
								message: Messages
									.INDENTATION_SPACES_AMOUNT
									.message
									.replace('{a}', 4)
									.replace('{b}', 5),
								line: 3,
								payload: {
									expected: 4,
									indent: 5,
								},
							})],
							5: [extend({}, Messages.INDENTATION_SPACES_AMOUNT, {
								message: Messages
									.INDENTATION_SPACES_AMOUNT
									.message
									.replace('{a}', 12)
									.replace('{b}', 10),
								line: 5,
								payload: {
									expected: 12,
									indent: 10,
								},
							})],
						},
					});
				});

				it('should pass file with allowed BOM', () => {
					const file = __fromFixtures('indentation.spaces.bom.fixture');
					const validator = new Validator({
						indentation: 'spaces',
						allowsBOM: true,
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({});
				});

				it('should report file with disallowed BOM', () => {
					const file = __fromFixtures('indentation.spaces.bom.fixture');
					const validator = new Validator({
						indentation: 'spaces',
						allowsBOM: false,
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							1: [extend({}, Messages.INDENTATION_SPACES, {line: 1})],
						},
					});
				});
			});

			describe('guess', () => {
				it('should guess incorrect using tabs', () => {
					const file = __fromFixtures('indentation.guess.tabs.fixture');
					const validator = new Validator({
						indentation: 'tabs',
						indentationGuess: true,
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							10: [extend({}, Messages.INDENTATION_GUESS, {
								message: Messages
									.INDENTATION_GUESS
									.message
									.replace('{a}', 2)
									.replace('{b}', 4),
								line: 10,
								payload: {
									indentation: 4,
									expected: 2,
								},
							})],
							15: [extend({}, Messages.INDENTATION_GUESS, {
								message: Messages
									.INDENTATION_GUESS
									.message
									.replace('{a}', 3)
									.replace('{b}', 4),
								line: 15,
								payload: {
									indentation: 4,
									expected: 3,
								},
							})],
						},
					});
				});

				it('should guess incorrect using spaces', () => {
					const file = __fromFixtures('indentation.guess.spaces.fixture');
					const validator = new Validator({
						indentation: 'spaces',
						spaces: 4,
						indentationGuess: true,
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							10: [extend({}, Messages.INDENTATION_GUESS, {
								message: Messages
									.INDENTATION_GUESS
									.message
									.replace('{a}', 2)
									.replace('{b}', 4),
								line: 10,
								payload: {
									indentation: 4,
									expected: 2,
								},
							})],
							15: [extend({}, Messages.INDENTATION_GUESS, {
								message: Messages
									.INDENTATION_GUESS
									.message
									.replace('{a}', 3)
									.replace('{b}', 4),
								line: 15,
								payload: {
									indentation: 4,
									expected: 3,
								},
							})],
						},
					});
				});

				it('should skip newlines', () => {
					const file = __fromFixtures('indentation.guess.newline.fixture');
					const validator = new Validator({
						indentation: 'tabs',
						indentationGuess: true,
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							7: [extend({}, Messages.INDENTATION_GUESS, {
								message: Messages
									.INDENTATION_GUESS
									.message
									.replace('{a}', 2)
									.replace('{b}', 3),
								line: 7,
								payload: {
									indentation: 3,
									expected: 2,
								},
							})],
						},
					});
				});

				it('should be silent', () => {
					const file = __fromFixtures('indentation.guess.tabs.fixture');
					const validator = new Validator({indentation: 'spaces'});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							2: [extend({}, Messages.INDENTATION_SPACES, {line: 2})],
							3: [extend({}, Messages.INDENTATION_SPACES, {line: 3})],
							5: [extend({}, Messages.INDENTATION_SPACES, {line: 5})],
							6: [extend({}, Messages.INDENTATION_SPACES, {line: 6})],
							7: [extend({}, Messages.INDENTATION_SPACES, {line: 7})],
							9: [extend({}, Messages.INDENTATION_SPACES, {line: 9})],
							10: [extend({}, Messages.INDENTATION_SPACES, {line: 10})],
							11: [extend({}, Messages.INDENTATION_SPACES, {line: 11})],
							13: [extend({}, Messages.INDENTATION_SPACES, {line: 13})],
							14: [extend({}, Messages.INDENTATION_SPACES, {line: 14})],
							15: [extend({}, Messages.INDENTATION_SPACES, {line: 15})],
							16: [extend({}, Messages.INDENTATION_SPACES, {line: 16})],
							17: [extend({}, Messages.INDENTATION_SPACES, {line: 17})],
							18: [extend({}, Messages.INDENTATION_SPACES, {line: 18})],
							19: [extend({}, Messages.INDENTATION_SPACES, {line: 19})],
							20: [extend({}, Messages.INDENTATION_SPACES, {line: 20})],
						},
					});
				});
			});
		});

		// Trailing spaces
		// ---------------------------------------------------------------------
		describe('trailingspaces', () => {
			it('should pass', () => {
				const file = __fromFixtures('trailingspaces.valid.fixture');
				const validator = new Validator({trailingspaces: true});
				validator.validate(file);

				const report = validator.getInvalidFiles();

				expect(report).toEqual({});
			});

			it('should report errors', () => {
				const file = __fromFixtures('trailingspaces.invalid.fixture');
				const validator = new Validator({trailingspaces: true});
				validator.validate(file);

				const report = validator.getInvalidFiles();

				expect(report).toEqual({
					[file]: {
						2: [extend({}, Messages.TRAILINGSPACES, {line: 2})],
						5: [extend({}, Messages.TRAILINGSPACES, {line: 5})],
						8: [extend({}, Messages.TRAILINGSPACES, {line: 8})],
					},
				});
			});

			it('should ignore comments', () => {
				const file = __fromFixtures('trailingspaces.ignores.fixture');
				const validator = new Validator({
					trailingspaces: true,
					trailingspacesToIgnores: true,
					ignores: ['js-comments'],
				});
				validator.validate(file);

				const report = validator.getInvalidFiles();

				expect(report).toEqual({
					[file]: {
						9: [extend({}, Messages.TRAILINGSPACES, {line: 9})], // Singleline
						11: [extend({}, Messages.TRAILINGSPACES, {line: 11})], // Singleline
						15: [extend({}, Messages.TRAILINGSPACES, {line: 15})], // Multiline
						17: [extend({}, Messages.TRAILINGSPACES, {line: 17})], // Singleline
						21: [extend({}, Messages.TRAILINGSPACES, {line: 21})], // Multiline
						26: [extend({}, Messages.TRAILINGSPACES, {line: 26})], // Multiline
					},
				});
			});

			it('should skip blank lines', () => {
				const file = __fromFixtures('trailingspaces.invalid.fixture');
				const validator = new Validator({
					trailingspaces: true,
					trailingspacesSkipBlanks: true,
				});
				validator.validate(file);

				const report = validator.getInvalidFiles();

				expect(report).toEqual({
					[file]: {
						2: [extend({}, Messages.TRAILINGSPACES, {line: 2})],
						8: [extend({}, Messages.TRAILINGSPACES, {line: 8})],
					},
				});
			});
		});

		// Newline (at the end of file)
		// ---------------------------------------------------------------------
		describe('newline (at the end of file)', () => {
			it('should pass', () => {
				const file = __fromFixtures('newlines.endoffile.valid.fixture');
				const validator = new Validator({newline: true});
				validator.validate(file);

				const report = validator.getInvalidFiles();

				expect(report).toEqual({});
			});

			it('should report missing', () => {
				const file = __fromFixtures('newlines.endoffile.invalid.less.fixture');
				const validator = new Validator({newline: true});
				validator.validate(file);

				const report = validator.getInvalidFiles();

				expect(report).toEqual({
					[file]: {
						8: [extend({}, Messages.NEWLINE, {line: 8})],
					},
				});
			});

			it('should report missing on singleline file', () => {
				const file = __fromFixtures('newlines.endoffile.singleline.fixture');
				const validator = new Validator({newline: true});
				validator.validate(file);

				const report = validator.getInvalidFiles();

				expect(report).toEqual({
					[file]: {
						1: [extend({}, Messages.NEWLINE, {line: 1})],
					},
				});
			});

			it('should report too much', () => {
				const file = __fromFixtures('newlines.endoffile.invalid.much.fixture');
				const validator = new Validator({newline: true});
				validator.validate(file);

				const report = validator.getInvalidFiles();

				expect(report).toEqual({
					[file]: {
						12: [extend({}, Messages.NEWLINE_AMOUNT, {line: 12})],
					},
				});
			});

			it('should disable check when newline is false', () => {
				const withNewline = __fromFixtures('newlines.endoffile.valid.fixture');
				const withoutNewline = __fromFixtures('newlines.endoffile.invalid.less.fixture');
				const withMultipleNewlines = __fromFixtures('newlines.endoffile.invalid.much.fixture');
				const validator = new Validator({newline: false});

				validator.validate(withNewline);
				validator.validate(withoutNewline);
				validator.validate(withMultipleNewlines);

				expect(validator.getInvalidFiles()).toEqual({});
			});

			it('should disable check when newline is undefined', () => {
				const withNewline = __fromFixtures('newlines.endoffile.valid.fixture');
				const withoutNewline = __fromFixtures('newlines.endoffile.invalid.less.fixture');
				const validator = new Validator({newline: undefined});

				validator.validate(withNewline);
				validator.validate(withoutNewline);

				expect(validator.getInvalidFiles()).toEqual({});
			});
		});

		// Newlines maximum
		// ---------------------------------------------------------------------
		describe('newlines maximum', () => {
			it('should pass', () => {
				const file = __fromFixtures('newlines.blocks.fixture');
				const validator = new Validator({newlineMaximum: 4});
				validator.validate(file);

				const report = validator.getInvalidFiles();

				expect(report).toEqual({});
			});

			it('should report errors', () => {
				const file = __fromFixtures('newlines.blocks.fixture');
				const validator = new Validator({newlineMaximum: 2});
				validator.validate(file);

				const report = validator.getInvalidFiles();

				expect(report).toEqual({
					[file]: {
						8: [extend({}, Messages.NEWLINE_MAXIMUM, {
							message: Messages.NEWLINE_MAXIMUM
								.message
								.replace('{a}', 3)
								.replace('{b}', 2),
							line: 8,
							payload: {
								amount: 3,
								maximum: 2,
							},
						})],
						16: [extend({}, Messages.NEWLINE_MAXIMUM, {
							message: Messages.NEWLINE_MAXIMUM
								.message
								.replace('{a}', 4)
								.replace('{b}', 2),
							line: 16,
							payload: {
								amount: 4,
								maximum: 2,
							},
						})],
					},
				});
			});

			it('should throw if newlineMaximum is less than 0', () => {
				const file = __fromFixtures('newlines.blocks.fixture');
				const validator = new Validator({newlineMaximum: -2});

				expect(() => validator.validate(file)).toThrow(Error);
			});
		});

		// Ignores
		// ---------------------------------------------------------------------
		describe('ignores', () => {
			describe('build in', () => {
				it('should ignore indentaion', () => {
					const file = __fromFixtures('ignores.buildin.js.fixture');
					const validator = new Validator({
						indentation: 'tabs',
						ignores: ['js-comments'],
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							16: [extend({}, Messages.INDENTATION_TABS, {line: 16})],
						},
					});
				});

				it('should ignore trailingspaces', () => {
					const file = __fromFixtures('ignores.buildin.js.fixture');
					const validator = new Validator({
						trailingspaces: true,
						ignores: ['js-comments'],
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							3: [extend({}, Messages.TRAILINGSPACES, {line: 3})],
							11: [extend({}, Messages.TRAILINGSPACES, {line: 11})],
							19: [extend({}, Messages.TRAILINGSPACES, {line: 19})],
							28: [extend({}, Messages.TRAILINGSPACES, {line: 28})],
						},
					});
				});

				it('should ignore newlines', () => {
					const file = __fromFixtures('ignores.buildin.js.fixture');
					const validator = new Validator({
						indentation: 'tabs',
						trailingspaces: true,
						newlineMaximum: 2,
						ignores: ['js-comments'],
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							3: [extend({}, Messages.TRAILINGSPACES, {line: 3})],
							11: [extend({}, Messages.TRAILINGSPACES, {line: 11})],
							16: [extend({}, Messages.INDENTATION_TABS, {line: 16})],
							19: [extend({}, Messages.TRAILINGSPACES, {line: 19})],
							28: [extend({}, Messages.TRAILINGSPACES, {line: 28})],
						},
					});
				});
			});

			describe('user defined', () => {
				it('should ignore indentaion', () => {
					const file = __fromFixtures('ignores.userdefined.fixture');
					const validator = new Validator({
						indentation: 'tabs',
						ignores: [
							/<comment>[\s\S]*?<\/comment>/gv,
						],
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							1: [extend({}, Messages.INDENTATION_TABS, {line: 1})],
							4: [extend({}, Messages.INDENTATION_TABS, {line: 4})],
							10: [extend({}, Messages.INDENTATION_TABS, {line: 10})],
							11: [extend({}, Messages.INDENTATION_TABS, {line: 11})],
						},
					});
				});

				it('should ignore trailingspaces', () => {
					const file = __fromFixtures('ignores.userdefined.fixture');
					const validator = new Validator({
						trailingspaces: true,
						ignores: [
							/<comment>[\s\S]*?<\/comment>/gv,
						],
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							7: [extend({}, Messages.TRAILINGSPACES, {line: 7})],
						},
					});
				});

				it('should ignore newlines', () => {
					const file = __fromFixtures('ignores.userdefined.fixture');
					const validator = new Validator({
						indentation: 'tabs',
						trailingspaces: true,
						newlineMaximum: 2,
						ignores: [
							/<comment>[\s\S]*?<\/comment>/gv,
						],
					});
					validator.validate(file);

					const report = validator.getInvalidFiles();

					expect(report).toEqual({
						[file]: {
							1: [extend({}, Messages.INDENTATION_TABS, {line: 1})],
							4: [extend({}, Messages.INDENTATION_TABS, {line: 4})],
							7: [extend({}, Messages.TRAILINGSPACES, {line: 7})],
							10: [extend({}, Messages.INDENTATION_TABS, {line: 10})],
							11: [extend({}, Messages.INDENTATION_TABS, {line: 11})],
						},
					});
				});
			});
		});
	});
});
