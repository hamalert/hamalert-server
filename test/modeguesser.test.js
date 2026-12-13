// modeguesser.js loads config at import time.
process.env.HAMALERT_CONFIG = process.env.HAMALERT_CONFIG || 'config-local.js';

const test = require('node:test');
const assert = require('node:assert/strict');
const ModeGuesser = require('../modeguesser');

const guesser = new ModeGuesser();

function guess(frequency, extra = {}) {
	return guesser.guessMode(Object.assign({frequency}, extra));
}

test('segment end is exclusive and the start of the next segment', () => {
	// 18.095 is the start of the 17 m digital segment, not CW.
	assert.equal(guess(18.095), undefined);
	assert.equal(guess(18095 / 1000), undefined);
	assert.equal(guess(18.094), 'cw');
	assert.equal(guess(18.068), 'cw');

	// Same boundary on the other CW/digital edges copied from the band plan.
	assert.equal(guess(7.039), 'cw');
	assert.equal(guess(7.040), undefined);
	assert.equal(guess(10.130), undefined);
	assert.equal(guess(14.070), undefined);
	assert.equal(guess(21.070), undefined);
	assert.equal(guess(28.070), undefined);

	// 12 m CW runs to 24.915; the old 24.914 end was 1 kHz short.
	assert.equal(guess(24.914), 'cw');
	assert.equal(guess(24914 / 1000), 'cw');
	assert.equal(guess(24.915), undefined);
	assert.equal(guess(24915 / 1000), undefined);
});

test('a shared endpoint belongs to the segment that starts there', () => {
	assert.equal(guess(50.099), 'cw');
	assert.equal(guess(50.100), 'ssb');
	assert.equal(guess(28.999), 'ssb');
	assert.equal(guess(29.000), 'fm');
	assert.equal(guess(29.100), 'fm');
});

test('QO-100 segments include the last kilohertz and exclude the next segment start', () => {
	assert.equal(guess(10489.539), 'cw');
	assert.equal(guess(10489.540), undefined);
	assert.equal(guess(10489539 / 1000), 'cw');
	assert.equal(guess(10489540 / 1000), undefined);
	assert.equal(guess(10489.744), 'ssb');
	assert.equal(guess(10489.745), undefined);
	assert.equal(guess(10489.849), 'ssb');
	assert.equal(guess(10489.850), undefined);
});

test('60 m channel centers still match when from and to are equal', () => {
	assert.equal(guess(5.373), 'cw');
	assert.equal(guess(5373 / 1000), 'cw');
	assert.equal(guess(5.405), 'cw');
	assert.equal(guess(5405 / 1000), 'cw');
	assert.equal(guess(5.372), undefined);
	assert.equal(guess(5.371), 'ssb');
});

test('an explicit mode or a mode in the comment is left to the caller', () => {
	assert.equal(guess(18.080, {mode: 'ssb'}), undefined);
	assert.equal(guess(18.095, {comment: 'FT8 CQ'}), 'ft8');
	assert.equal(guess(14.074, {comment: 'F/H'}), 'ft8');
});
