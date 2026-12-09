process.env.HAMALERT_CONFIG = process.env.HAMALERT_CONFIG || 'config-local.js';

const test = require('node:test');
const assert = require('node:assert/strict');
const RbnReceiver = require('../rbn');

function parse(line) {
	let receiver = new RbnReceiver({timeout: 60000});
	receiver.resetTimer = () => {};
	let spots = [];
	receiver.on('spot', (spot) => spots.push(spot));
	receiver.handleLine(line);
	assert.equal(spots.length, 1, line);
	return spots[0];
}

test('parses HF spots that have padding after the colon', () => {
	let spot = parse('DX de K3LR-#:  14025.0  W1AW           CW    23 dB  28 WPM  CQ      1234Z');
	assert.equal(spot.spotter, 'K3LR');
	assert.equal(spot.fullCallsign, 'W1AW');
	assert.equal(spot.frequency, '14.0250');
	assert.equal(spot.mode, 'CW');
	assert.equal(spot.snr, 23);
	assert.equal(spot.speed, 28);
	assert.equal(spot.time, '12:34');
	assert.equal(spot.source, 'rbn');
});

test('parses HF FT8 spots with no WPM field', () => {
	let spot = parse('DX de DL8LAS-#:  14074.0  EA8/DH5FS      FT8   -8 dB          CQ      1234Z');
	assert.equal(spot.spotter, 'DL8LAS');
	assert.equal(spot.fullCallsign, 'EA8/DH5FS');
	assert.equal(spot.frequency, '14.0740');
	assert.equal(spot.mode, 'FT8');
	assert.equal(spot.snr, -8);
	assert.equal(spot.speed, undefined);
});

test('parses VHF and UHF spots whose frequency fills the field', () => {
	let cw = parse('DX de HA1VHF-#:144433.80  9A0BVH         CW    17 dB  17 WPM  DX      0737Z');
	assert.equal(cw.spotter, 'HA1VHF');
	assert.equal(cw.fullCallsign, '9A0BVH');
	assert.equal(cw.frequency, '144.4338');
	assert.equal(cw.mode, 'CW');
	assert.equal(cw.snr, 17);
	assert.equal(cw.speed, 17);
	assert.equal(cw.time, '07:37');

	let ft8 = parse('DX de JI1HFJ-#:430510.00  7N1OVK         FT8   21 dB          CQ      1138Z');
	assert.equal(ft8.spotter, 'JI1HFJ');
	assert.equal(ft8.fullCallsign, '7N1OVK');
	assert.equal(ft8.frequency, '430.5100');
	assert.equal(ft8.mode, 'FT8');
	assert.equal(ft8.snr, 21);
	assert.equal(ft8.speed, undefined);
	assert.equal(ft8.time, '11:38');

	let uhfCw = parse('DX de JI1HFJ-#:430057.40  JL1NSE         CW    11 dB  15 WPM  CQ      1042Z');
	assert.equal(uhfCw.spotter, 'JI1HFJ');
	assert.equal(uhfCw.fullCallsign, 'JL1NSE');
	assert.equal(uhfCw.frequency, '430.0574');
	assert.equal(uhfCw.mode, 'CW');
	assert.equal(uhfCw.snr, 11);
	assert.equal(uhfCw.speed, 15);
	assert.equal(uhfCw.time, '10:42');
});
