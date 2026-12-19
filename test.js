const parser = require("./parser.js");
const assert = require("assert");

const MSGS = require("./test/examples.js");
let passed = 0;
let failed = 0;

function compare(o1,o2) {
	if(o1==null && o2==null) return true;

	let keys = Object.keys(o1);
	for(let i=0;i<keys.length;i++)  {
		let f1 = o1[keys[i]];
		let f2 = o2[keys[i]];
		if(typeof(f1)!=typeof(f2)) return false;
		else if(typeof(f1)!="object") {
			if(f1!=f2) return false;
		}
		else if(!compare(f1,f2)) return false;
	}
	return true;
}

function test(name,run) {
	try {
		run();
		passed++;
		console.log("PASS " + name);
	}
	catch(err) {
		failed++;
		console.error("FAIL " + name + ": " + err.message);
	}
}

function parseIsoBsd(timestamp) {
	return parser(timestamp + " 3-host_name app: msg",{generateTimestamp:false});
}

test("existing message fixtures (" + MSGS.length + " messages)",()=>{
	let errors = [];
	MSGS.forEach(message=>{
		let expected = JSON.parse(JSON.stringify(message));
		let result = parser(message.originalMessage);
		result.ts = expected.ts = null;
		result = JSON.parse(JSON.stringify(result));

		if(Array.isArray(expected.fields) && expected.fields.length===0)
			delete expected.fields;

		if(!compare(expected,result))
			errors.push({result:result,expected:expected});
	});

	assert.strictEqual(errors.length,0,JSON.stringify(errors.slice(0,3),null,2));
});

test("rejects PRI values above 191",()=>{
	const result = parser("<192>host app: hello");
	assert.strictEqual(result.err.name,"RangeError");
	assert(result.err.message.includes("0 and 191"));
	assert(JSON.stringify(result).includes("PRI value"));
});

test("parses escaped RFC 5424 structured data",()=>{
	const result = parser(String.raw`<34>1 2020-01-01T00:00:00Z host app 1 - [id key="a\"b\]c\\d"] msg`,{generateTimestamp:false});
	assert.deepStrictEqual(result.structuredData,[{"$id":"id",key:'a"b]c\\d'}]);
	assert.strictEqual(result.message,"msg");
});

test("parses RFC 5424 structured data without parameters",()=>{
	const result = parser("<34>1 2020-01-01T00:00:00Z host app 1 - [id] msg",{generateTimestamp:false});
	assert.deepStrictEqual(result.structuredData,[{"$id":"id"}]);
	assert.strictEqual(result.message,"msg");
});

test("extracts comma-separated key/value fields",()=>{
	const result = parser("<34>Oct 11 22:14:15 host app: a=1,b=2",{generateTimestamp:false});
	assert.deepStrictEqual(JSON.parse(JSON.stringify(result.fields)),{a:"1",b:"2"});
});

test("preserves field parsing for empty values, duplicates, and extra equals signs",()=>{
	const result = parser("<34>Oct 11 22:14:15 host app: a=1,b=2=3,empty=,=value,=,a=last",{generateTimestamp:false});
	assert.deepStrictEqual(JSON.parse(JSON.stringify(result.fields)),{a:"last",empty:"","":""});
});

test("preserves repeated spaces in the message body",()=>{
	const result = parser("Oct 11 22:14:15 host app: first  second",{generateTimestamp:false});
	assert.strictEqual(result.message,"first  second");
});

[
	{host:"3server",reason:"starts with a digit"},
	{host:"123",reason:"is entirely numeric"},
	{host:"server-east",reason:"contains a hyphen"},
	{host:"server_name",reason:"contains an underscore"},
	{host:"3-server_name",reason:"combines digits, hyphen, and underscore"}
].forEach(({host,reason})=>{
	test("accepts hostname that " + reason,()=>{
		const result = parser("Oct 11 22:14:15 " + host + " app: msg",{generateTimestamp:false});
		assert.strictEqual(result.type,"BSD");
		assert.strictEqual(result.host,host);
		assert.strictEqual(result.appName,"app");
		assert.strictEqual(result.message,"msg");
	});
});

test("accepts relaxed hostname in RFC 5424 messages",()=>{
	const result = parser("<34>1 2020-01-01T00:00:00Z 3-host_name app 1 - msg",{generateTimestamp:false});
	assert.strictEqual(result.type,"RFC5424");
	assert.strictEqual(result.host,"3-host_name");
	assert.strictEqual(result.message,"msg");
});

[
	{timestamp:"2020-01-02T03:04:05Z",expected:"2020-01-02T03:04:05.000Z"},
	{timestamp:"2020-01-02T03:04:05.123Z",expected:"2020-01-02T03:04:05.123Z"},
	{timestamp:"2020-01-02T03:04:05+02:30",expected:"2020-01-02T00:34:05.000Z"},
	{timestamp:"2020-01-02T03:04:05-05:00",expected:"2020-01-02T08:04:05.000Z"}
].forEach(({timestamp,expected})=>{
	test("parses BSD ISO timestamp " + timestamp,()=>{
		const result = parseIsoBsd(timestamp);
		assert.strictEqual(result.type,"BSD");
		assert.strictEqual(result.ts.toISOString(),expected);
		assert.strictEqual(result.host,"3-host_name");
		assert.strictEqual(result.appName,"app");
		assert.strictEqual(result.message,"msg");
	});
});

test("parses BSD ISO timestamp without a timezone",()=>{
	const timestamp = "2020-01-02T03:04:05";
	const result = parseIsoBsd(timestamp);
	assert.strictEqual(result.type,"BSD");
	assert.strictEqual(result.ts.getTime(),Date.parse(timestamp));
});

test("parses ISO timestamp after a PRI field",()=>{
	const result = parser("<34>2020-01-02T03:04:05Z 3-host_name app: msg",{generateTimestamp:false});
	assert.strictEqual(result.type,"BSD");
	assert.strictEqual(result.prival,34);
	assert.strictEqual(result.ts.toISOString(),"2020-01-02T03:04:05.000Z");
	assert.strictEqual(result.host,"3-host_name");
});

test("keeps RFC 5424 ISO timestamp parsing",()=>{
	const result = parser("<34>1 2020-01-02T03:04:05.123Z 3-host_name app 1 - msg",{generateTimestamp:false});
	assert.strictEqual(result.type,"RFC5424");
	assert.strictEqual(result.ts.toISOString(),"2020-01-02T03:04:05.123Z");
	assert.strictEqual(result.host,"3-host_name");
});

test("does not mistake malformed ISO-looking date for a BSD timestamp",()=>{
	const line = "2020-01-02X03:04:05Z host app: msg";
	const result = parser(line,{generateTimestamp:false});
	assert.strictEqual(result.type,"UNKNOWN");
	assert.strictEqual(result.ts,undefined);
	assert.strictEqual(result.message,line);
});

test("header-only mode skips CEF body parsing",()=>{
	const line = "Jan 18 11:07:53 host CEF:0|vendor|product|1|id|name|5|src=10.0.0.1";
	const result = parser(line,{generateTimestamp:false,headerOnly:true});
	assert.strictEqual(result.type,"BSD");
	assert.strictEqual(result.host,"host");
	assert.strictEqual(result.header,"Jan 18 11:07:53 host ");
	assert.strictEqual(Object.prototype.hasOwnProperty.call(result,"message"),false);
	assert.strictEqual(Object.prototype.hasOwnProperty.call(result,"cef"),false);
	assert.strictEqual(Object.prototype.hasOwnProperty.call(result,"fields"),false);
});

test("header-only mode retains header structured data but skips body structured data",()=>{
	const line = '<34>1 2020-01-01T00:00:00Z host app 1 - [header key="value"][second key="also"] body [body key="ignored"]';
	const full = parser(line,{generateTimestamp:false});
	const result = parser(line,{generateTimestamp:false,headerOnly:true});
	assert.strictEqual(result.type,"RFC5424");
	assert.deepStrictEqual(result.structuredData,[{"$id":"header",key:"value"},{"$id":"second",key:"also"}]);
	assert.strictEqual(full.structuredData.length,3);
	assert.strictEqual(result.header,'<34>1 2020-01-01T00:00:00Z host app 1 - [header key="value"][second key="also"] ');
	assert.strictEqual(Object.prototype.hasOwnProperty.call(result,"message"),false);
});

test("parses CEF escaped equals signs",()=>{
	const result = parser(String.raw`CEF:0|v|p|1|id|name|5|msg=a\=b next=ok`);
	assert.deepStrictEqual(result.fields,{msg:"a=b",next:"ok"});
});

test("parses LEEF fields",()=>{
	const result = parser("LEEF:2.0|v|p|1|id|^|msg=a=b^next=ok");
	assert.deepStrictEqual(result.fields,{msg:"a=b",next:"ok"});
});

console.log("Test summary: " + passed + " passed, " + failed + " failed");
if(failed)
	process.exitCode = 1;
