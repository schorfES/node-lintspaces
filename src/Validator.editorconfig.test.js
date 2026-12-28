const fs = require('fs');
const os = require('os');
const path = require('path');

const Messages = require('./constants/messages');
const Validator = require('./Validator');

const __fromFixtures = (...args) => path.join(__dirname, '__fixtures__', ...args);

describe('the validator (editorconfig insert_final_newline)', () => {
	let tempDir;

	const writeTempFile = (relativePath, content) => {
		const fullPath = path.join(tempDir, relativePath);
		fs.mkdirSync(path.dirname(fullPath), {recursive: true});
		fs.writeFileSync(fullPath, content, 'utf8');
		return fullPath;
	};

	beforeAll(() => {
		tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lintspaces-eof-'));
		writeTempFile('.editorconfig', [
			'root = true',
			'',
			'[*.no-eof]',
			'insert_final_newline = false',
			'',
			'[*.req-eof]',
			'insert_final_newline = true',
			'',
			'[*.unset-eof]',
			'insert_final_newline = unset',
			'',
			'[*.invalid-eof]',
			'insert_final_newline = qux',
			'',
			'[*.omitted-eof]',
			'trim_trailing_whitespace = false',
			'',
		].join('\n'));
		writeTempFile('override-unset/.editorconfig', [
			'root = true',
			'',
			'[*]',
			'insert_final_newline = false',
			'',
			'[*.unset-eof]',
			'insert_final_newline = unset',
			'',
			'[*.invalid-eof]',
			'insert_final_newline = qux',
			'',
		].join('\n'));
	});

	afterAll(() => {
		fs.rmSync(tempDir, {recursive: true, force: true});
	});

	it('should report final LF newline when insert_final_newline is false', () => {
		const singleLine = writeTempFile('single-lf.no-eof', 'test\n');
		const multiLine = writeTempFile('multi-lf.no-eof', 'foo\nbar\n');
		const validator = new Validator({editorconfig: '.editorconfig'});

		validator.validate(singleLine);
		validator.validate(multiLine);

		expect(validator.getInvalidFiles()).toEqual({
			[singleLine]: {
				2: [{...Messages.NEWLINE_AMOUNT, line: 2}],
			},
			[multiLine]: {
				3: [{...Messages.NEWLINE_AMOUNT, line: 3}],
			},
		});
	});

	it('should report final CRLF newline when insert_final_newline is false', () => {
		const singleLine = writeTempFile('single-crlf.no-eof', 'test\r\n');
		const multiLine = writeTempFile('multi-crlf.no-eof', 'foo\r\nbar\r\n');
		const validator = new Validator({editorconfig: '.editorconfig'});

		validator.validate(singleLine);
		validator.validate(multiLine);

		expect(validator.getInvalidFiles()).toEqual({
			[singleLine]: {
				2: [{...Messages.NEWLINE_AMOUNT, line: 2}],
			},
			[multiLine]: {
				3: [{...Messages.NEWLINE_AMOUNT, line: 3}],
			},
		});
	});

	it('should report multiple trailing newlines when insert_final_newline is false', () => {
		const multiLf = writeTempFile('many-lf.no-eof', 'test\n\n\n');
		const multiCrlf = writeTempFile('many-crlf.no-eof', 'test\r\n\r\n');
		const validator = new Validator({editorconfig: '.editorconfig'});

		validator.validate(multiLf);
		validator.validate(multiCrlf);

		expect(validator.getInvalidFiles()).toEqual({
			[multiLf]: {
				4: [{...Messages.NEWLINE_AMOUNT, line: 4}],
			},
			[multiCrlf]: {
				3: [{...Messages.NEWLINE_AMOUNT, line: 3}],
			},
		});
	});

	it('should pass files without final newline when insert_final_newline is false', () => {
		const singleLine = writeTempFile('no-nl-single.no-eof', 'test');
		const multiLf = writeTempFile('no-nl-lf.no-eof', 'foo\nbar');
		const multiCrlf = writeTempFile('no-nl-crlf.no-eof', 'foo\r\nbar');
		const validator = new Validator({editorconfig: '.editorconfig'});

		validator.validate(singleLine);
		validator.validate(multiLf);
		validator.validate(multiCrlf);

		expect(validator.getInvalidFiles()).toEqual({});
	});

	it('should pass empty file and report newline-only files when insert_final_newline is false', () => {
		const emptyFile = writeTempFile('empty.no-eof', '');
		const lfOnly = writeTempFile('lf-only.no-eof', '\n');
		const crlfOnly = writeTempFile('crlf-only.no-eof', '\r\n');
		const validator = new Validator({editorconfig: '.editorconfig'});

		validator.validate(emptyFile);
		validator.validate(lfOnly);
		validator.validate(crlfOnly);

		expect(validator.getInvalidFiles()).toEqual({
			[lfOnly]: {
				2: [{...Messages.NEWLINE_AMOUNT, line: 2}],
			},
			[crlfOnly]: {
				2: [{...Messages.NEWLINE_AMOUNT, line: 2}],
			},
		});
	});

	it('should validate existing fixture files with insert_final_newline = false', () => {
		const withNewline = __fromFixtures('newlines.endoffile.valid.fixture');
		const withoutNewline = __fromFixtures('newlines.endoffile.invalid.less.fixture');
		const withMuch = __fromFixtures('newlines.endoffile.invalid.much.fixture');
		const emptyFile = __fromFixtures('core.fixture');
		const validator = new Validator({editorconfig: '.editorconfig'});

		validator.validate(withNewline);
		validator.validate(withoutNewline);
		validator.validate(withMuch);
		validator.validate(emptyFile);

		expect(validator.getInvalidFiles()).toEqual({
			[withNewline]: {
				9: [{...Messages.NEWLINE_AMOUNT, line: 9}],
			},
			[withMuch]: {
				12: [{...Messages.NEWLINE_AMOUNT, line: 12}],
			},
		});
	});

	it('should override constructor and rcconfig newline = true when insert_final_newline is false', () => {
		const rcFile = writeTempFile('.customrc', JSON.stringify({newline: true}));
		const withNewline = writeTempFile('override-with.no-eof', 'test\n');
		const withoutNewline = writeTempFile('override-without.no-eof', 'test');
		const validator = new Validator({
			newline: true,
			rcconfig: rcFile,
			editorconfig: '.editorconfig',
		});

		validator.validate(withNewline);
		validator.validate(withoutNewline);

		expect(validator.getInvalidFiles()).toEqual({
			[withNewline]: {
				2: [{...Messages.NEWLINE_AMOUNT, line: 2}],
			},
		});
	});

	it('should still require final newline when insert_final_newline is true', () => {
		const validLf = writeTempFile('valid-lf.req-eof', 'foo\nbar\n');
		const validCrlf = writeTempFile('valid-crlf.req-eof', 'foo\r\nbar\r\n');
		const missing = writeTempFile('missing.req-eof', 'foo\nbar');
		const tooMuch = writeTempFile('much.req-eof', 'foo\n\n');
		const validator = new Validator({editorconfig: '.editorconfig'});

		validator.validate(validLf);
		validator.validate(validCrlf);
		validator.validate(missing);
		validator.validate(tooMuch);

		expect(validator.getInvalidFiles()).toEqual({
			[missing]: {
				2: [{...Messages.NEWLINE, line: 2}],
			},
			[tooMuch]: {
				3: [{...Messages.NEWLINE_AMOUNT, line: 3}],
			},
		});
	});

	it('should disable check when insert_final_newline is unset or invalid', () => {
		const unsetWith = writeTempFile('with.unset-eof', 'test\n');
		const unsetWithout = writeTempFile('without.unset-eof', 'test');
		const unsetOverridingFalse = writeTempFile('override-unset/with.unset-eof', 'test\n');
		const invalidOverridingFalse = writeTempFile('override-unset/with.invalid-eof', 'test\n');
		const validator = new Validator({
			newline: true,
			editorconfig: '.editorconfig',
		});

		validator.validate(unsetWith);
		validator.validate(unsetWithout);
		validator.validate(unsetOverridingFalse);
		validator.validate(invalidOverridingFalse);

		expect(validator.getInvalidFiles()).toEqual({});
	});

	it('should not check when insert_final_newline is omitted and default newline is false', () => {
		const omittedWith = writeTempFile('with.omitted-eof', 'test\n');
		const omittedWithout = writeTempFile('without.omitted-eof', 'test');
		const validator = new Validator({editorconfig: '.editorconfig'});

		validator.validate(omittedWith);
		validator.validate(omittedWithout);

		expect(validator.getInvalidFiles()).toEqual({});
	});

	it('should preserve constructor newline = true when insert_final_newline is omitted', () => {
		const omittedWith = writeTempFile('keep-with.omitted-eof', 'test\n');
		const omittedWithout = writeTempFile('keep-without.omitted-eof', 'test');
		const validator = new Validator({
			newline: true,
			editorconfig: '.editorconfig',
		});

		validator.validate(omittedWith);
		validator.validate(omittedWithout);

		expect(validator.getInvalidFiles()).toEqual({
			[omittedWithout]: {
				1: [{...Messages.NEWLINE, line: 1}],
			},
		});
	});

	it('should not leak insert_final_newline = false state across validated files', () => {
		const noEofFile = writeTempFile('seq-1.no-eof', 'test\n');
		const reqEofFile = writeTempFile('seq-2.req-eof', 'test\n');
		const unsetEofFile = writeTempFile('seq-3.unset-eof', 'test\n');
		const omittedEofFile = writeTempFile('seq-4.omitted-eof', 'test\n');
		const validator = new Validator({editorconfig: '.editorconfig'});

		validator.validate(noEofFile);
		validator.validate(reqEofFile);
		validator.validate(unsetEofFile);
		validator.validate(omittedEofFile);

		expect(validator.getInvalidFiles()).toEqual({
			[noEofFile]: {
				2: [{...Messages.NEWLINE_AMOUNT, line: 2}],
			},
		});
	});
});
