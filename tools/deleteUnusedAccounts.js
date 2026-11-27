const {MongoClient} = require('mongodb')
const nodemailer = require('nodemailer')
const config = require('../config_loader')

const dryRun = parseDryRun(process.argv.slice(2))

let client = new MongoClient(config.mongodb.url)
client.connect().then(async () => {
	let db = client.db(config.mongodb.dbName)
	
	let transporter = dryRun ? null : nodemailer.createTransport(config.mail.transport)

	let maxDate = new Date(Date.now() - config.accountPruning.deleteInterval)
	// Users who never logged in have no lastLogin; compare signupDate instead.
	const cursor = await db.collection('users').find({
		$or: [
			{lastLogin: {$lt: maxDate}},
			{lastLogin: null, signupDate: {$lt: maxDate}}
		],
		loginReminderDate: {$gt: maxDate},
		noDelete: {$ne: true}
	})
	let count = 0
	while (await cursor.hasNext()) {
		let user = await cursor.next()
		count++

		if (dryRun) {
			console.log(`[dry-run] would delete ${user.username} <${user.accountEmail}> (${describeActivity(user)}, loginReminderDate ${formatDate(user.loginReminderDate)}), send the deletion email, and remove their triggers`)
			continue
		}

		let mail = {
			from: 'do-not-reply@hamalert.org',
			to: user.accountEmail,
			subject: 'HamAlert account deleted',
			text: `Dear HamAlert user,

As announced about a month ago, your HamAlert account with the username
"${user.username}" has now been deleted as there has been no login with it
for more than half a year.

You will thus no longer receive any alerts with this account. If you would
like to use HamAlert again in the future, simply create a new account (you can
use the same username/callsign), and set up your triggers again.

vy 73,

The HamAlert team
`
		}

		await transporter.sendMail(mail)
		await db.collection('users').deleteOne({_id: user._id})
		await db.collection('triggers').deleteMany({user_id: user._id})
	}

	if (dryRun) {
		console.log(`[dry-run] ${count} account(s) would be deleted`)
	}

	client.close()
}).catch((err) => {
	console.error(err)
	process.exit(1)
})

function describeActivity(user) {
	if (user.lastLogin != null) {
		return `lastLogin ${formatDate(user.lastLogin)}`
	}
	return `no lastLogin, signupDate ${formatDate(user.signupDate)}`
}

function formatDate(value) {
	return value instanceof Date ? value.toISOString() : String(value)
}

function parseDryRun(argv) {
	let dryRun = false
	for (let arg of argv) {
		if (arg === '--dry-run') {
			dryRun = true
		} else {
			console.error(`Unknown argument: ${arg}`)
			console.error('Usage: node tools/deleteUnusedAccounts.js [--dry-run]')
			process.exit(1)
		}
	}
	return dryRun
}
