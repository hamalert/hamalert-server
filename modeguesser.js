const config = require('./config_loader');

const fhRegex = /\bf\/h\b/i;

class ModeGuesser {
	guessMode(spot) {
		if (spot.mode)
			return undefined;
		
		// Attempt to extract mode from comment
		if (spot.comment) {
			let matches = config.modeguesser.commentPattern.exec(spot.comment);
			if (matches) {
				return matches[1].toLowerCase();
			} else {
				// Handle "F/H" (fox-and-hound) => FT8
				if (fhRegex.test(spot.comment)) {
					return "ft8";
				}
			}
		}
		
		// Band-plan segments are [from, to): the end frequency is the start of the
		// next segment. A range with from === to is a single channel center.
		for (let range of config.modeguesser.ranges) {
			let onChannelCenter = range.from === range.to && spot.frequency === range.from;
			if (onChannelCenter || (range.from <= spot.frequency && spot.frequency < range.to))
				return range.mode;
		}
		
		return undefined;
	}
}

module.exports = ModeGuesser;
