const {MongoClient} = require('mongodb');
const nodemailer = require('nodemailer');
const config = require('../config_loader');

const dryRun = parseDryRun(process.argv.slice(2));

let client = new MongoClient(config.mongodb.url)
client.connect().then(async () => {
	let db = client.db(config.mongodb.dbName);
	
	let transporter = dryRun ? null : nodemailer.createTransport(config.mail.transport);

	let maxDate = new Date(Date.now() - config.accountPruning.reminderInterval);
	// Users who never logged in have no lastLogin; compare signupDate instead.
	const cursor = await db.collection('users').find({
		$and: [
			{$or: [
				{lastLogin: {$lt: maxDate}},
				{lastLogin: null, signupDate: {$lt: maxDate}}
			]},
			{$or: [{loginReminderDate: {$lt: maxDate}}, {loginReminderDate: undefined}]}
		],
		noDelete: {$ne: true}
	})

	let count = 0;
	while (await cursor.hasNext()) {
		let user = await cursor.next()
		count++;
		if (dryRun) {
			console.log(`[dry-run] would send login reminder to ${user.accountEmail} (${user.username}, ${describeActivity(user)}) and set loginReminderDate`);
			continue;
		}

		let mail = {
			from: 'do-not-reply@hamalert.org',
			to: user.accountEmail,
			subject: 'Your HamAlert account has not been used for 180 days',
			text: `Dear HamAlert user,

Your HamAlert account with the username "${user.username}" has not been used for 180 days.

If you would like to continue using HamAlert to receive spot notifications,
please login again at https://hamalert.org within the next 30 days to show
that you are still using your account. Otherwise your account will be deleted
after 30 days.

vy 73,

The HamAlert team
`
		};
		
		await transporter.sendMail(mail)
		await db.collection('users').updateOne({_id: user._id}, {$set: {loginReminderDate: new Date()}})
	};

	if (dryRun) {
		console.log(`[dry-run] ${count} login reminder(s) would be sent`);
	}

	client.close();
}).catch((err) => {
	console.error(err);
	process.exit(1);
});

function describeActivity(user) {
	if (user.lastLogin != null) {
		return `lastLogin ${formatDate(user.lastLogin)}`;
	}
	return `no lastLogin, signupDate ${formatDate(user.signupDate)}`;
}

function formatDate(value) {
	return value instanceof Date ? value.toISOString() : String(value);
}

function parseDryRun(argv) {
	let dryRun = false;
	for (let arg of argv) {
		if (arg === '--dry-run') {
			dryRun = true;
		} else {
			console.error(`Unknown argument: ${arg}`);
			console.error('Usage: node tools/sendLoginReminder.js [--dry-run]');
			process.exit(1);
		}
	}
	return dryRun;
}
