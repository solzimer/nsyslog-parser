"use strict";

const parse = require("../parser");
const examples = require("./examples").map(example => example.originalMessage);
const cef = require("./cef");
const leef = require("./leef");

const iterations = Number(process.env.NSYSLOG_BENCH_ITERATIONS || 50000);
const samples = 3;

if (!Number.isInteger(iterations) || iterations < 1) {
	throw new Error("NSYSLOG_BENCH_ITERATIONS must be a positive integer");
}

function measure(messages, count, options) {
	let checksum = 0;
	const start = process.hrtime();

	if(options && options.headerOnly) {
		for (let i = 0; i < count; i++) {
			const result = parse(messages[i % messages.length],options);
			checksum += (result.header || "").length + (result.type || "").length;
		}
	}
	else {
		for (let i = 0; i < count; i++) {
			const result = parse(messages[i % messages.length]);
			checksum += result.message.length + (result.type || "").length;
		}
	}

	const elapsed = process.hrtime(start);
	const milliseconds = elapsed[0] * 1000 + elapsed[1] / 1e6;

	return {
		milliseconds: milliseconds,
		messagesPerSecond: count / (milliseconds / 1000),
		checksum: checksum
	};
}

function median(values) {
	values.sort((a, b) => a - b);
	return values[Math.floor(values.length / 2)];
}

const corpora = [
	{ name: "syslog examples", messages: examples },
	{ name: "syslog headers only", messages: examples, options: {headerOnly:true} },
	{ name: "CEF", messages: cef },
	{ name: "LEEF", messages: leef }
];

console.log(`Node ${process.version}; ${iterations} parses per sample; ${samples} samples`);

corpora.forEach(corpus => {
	measure(corpus.messages, Math.min(iterations, 10000), corpus.options);

	const durations = [];
	const throughputs = [];
	let checksum = 0;

	for (let i = 0; i < samples; i++) {
		const result = measure(corpus.messages, iterations, corpus.options);
		durations.push(result.milliseconds);
		throughputs.push(result.messagesPerSecond);
		checksum += result.checksum;
	}

	console.log(
		`${corpus.name}: median ${median(durations).toFixed(2)} ms, ` +
		`${Math.round(median(throughputs))} messages/s (checksum ${checksum})`
	);
});
