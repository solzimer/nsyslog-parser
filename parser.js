const
	Pri = require("./pri.js"),
	CEF = require("./cef.js"),
	LEEF = require('./leef.js');

const RXS = {
	"pri" : /^<\d+>/,
	"prinmr" : /^\d+ /,
	"prival" : /<(\d+)>/,
	"month" : /^[A-Za-z][a-z]{2} /,
	"day" : /^\d{1,2} /,
	"time" : /^\d+:\d+:\d+ /,
	"ts" : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\S+ /,
	"isoTs" : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})? /,
	"invalid" : /[^a-zA-Z0-9\.\$\-_#%\/\[\]\(\)]/,
	"cef" : /^CEF:\d+/,
	"leef" : /^LEEF:(1|2)\.0/
}

const DOPS = {
	cef : true,
	leef : true,
	fields : true,
	pid : true,
	headerOnly: false,
	generateTimestamp: true
}

function assign(entry,item) {
	if(!entry.host) entry.host = item.trim();
	else if(!entry.appName) entry.appName = item.trim();
	else if(!entry.pid) entry.pid = item.trim();
	else if(!entry.messageid) entry.messageid = item.trim();
	else if(!entry.structuredData) {
		entry.structuredData = item.trim();
		return false;
	}
	else return true;
}

function parseStructuredDataElement(text,start) {
	if(text[start]!=="[") return null;

	let index = start+1;
	let idStart = index;
	while(index<text.length && text[index]!==" " && text[index]!=="]") index++;
	if(index===idStart || index>=text.length) return null;

	let map = {"$id":text.substring(idStart,index)};
	let parameterCount = 0;
	while(index<text.length && text[index]!=="]") {
		if(text[index]===" ") {
			index++;
			continue;
		}

		let keyStart = index;
		while(index<text.length && text[index]!=="=" && text[index]!==" " && text[index]!=="]") index++;
		if(index===keyStart || text[index]!=="=") return null;

		let key = text.substring(keyStart,index);
		index++;
		if(text[index]!=="\"") return null;
		index++;

		let value = "";
		let closed = false;
		while(index<text.length) {
			let ch = text[index++];
			if(ch==="\\") {
				if(index<text.length) value += text[index++];
				else value += "\\";
			}
			else if(ch==="\"") {
				closed = true;
				break;
			}
			else value += ch;
		}
		if(!closed || (text[index]!=="]" && text[index]!==" ")) return null;
		map[key] = value;
		parameterCount++;
	}

	if(text[index]!=="]") return null;
	return {value:map,end:index+1,parameterCount:parameterCount};
}

function findStructuredData(text,messageOffset,hasHeaderStructuredData) {
	let elements = [];
	if(text.indexOf("[")<0) return elements;

	for(let index=0;index<text.length;) {
		if(text[index]!=="[") {
			index++;
			continue;
		}
		let element = parseStructuredDataElement(text,index);
		if(element && (element.parameterCount || (hasHeaderStructuredData && index<messageOffset))) {
			elements.push({value:element.value,start:index,end:element.end});
			index = element.end;
		}
		else index++;
	}
	return elements;
}

function findHeaderStructuredData(text) {
	let elements = [];

	for(let index=0;index<text.length && text[index]==="[";) {
		let element = parseStructuredDataElement(text,index);
		if(!element) break;
		elements.push({value:element.value,start:index,end:element.end});
		index = element.end;
	}

	return elements;
}

function parseFields(message) {
	if(message.indexOf("=")<0) return [];

	let fields = {};
	let start = 0;

	while(start<=message.length) {
		let end = message.indexOf(",",start);
		if(end<0) end = message.length;

		let equals = message.indexOf("=",start);
		if(equals>=start && equals<end) {
			let nextEquals = message.indexOf("=",equals+1);
			if(nextEquals<0 || nextEquals>=end)
				fields[message.substring(start,equals)] = message.substring(equals+1,end);
		}

		if(end===message.length) break;
		start = end+1;
	}

	return Object.keys(fields).length ? fields : [];
}

function parse(line,opts) {
	if(opts)
		opts = Object.assign({},DOPS,opts);
	else
		opts = DOPS;

	if(typeof line!=="string")
		throw new TypeError("Syslog message must be a string");

	var pri = line.match(RXS.pri);
	var entry = {
		originalMessage : line
	};

	// First priority
	if(pri) {
		entry.pri = pri[0];
		entry.prival = parseInt(entry.pri.match(RXS.prival)[1]);
		if(entry.prival>191)
			throw new RangeError("PRI value must be between 0 and 191");
		var prival = Pri.get(entry.prival);
		entry.facilityval = prival.facility;
		entry.levelval = prival.level;
		entry.facility = Pri.FACILITY[prival.facility].id;
		entry.level = Pri.LEVEL[prival.level].id;
	}
	else {
		entry.pri = "";
		entry.prival = NaN;
	}

	// Tokenize message lazily to avoid allocating and shifting an array per line.
	var tokenText = line.substring(entry.pri.length);
	let tokenIndex = 0;
	let pendingItem;
	let hasPendingItem = false;

	function nextItem() {
		if(hasPendingItem) {
			hasPendingItem = false;
			return pendingItem;
		}

		while(tokenIndex<=tokenText.length) {
			let end = tokenText.indexOf(" ",tokenIndex);
			let itemEnd = end<0 ? tokenText.length : end;
			let item = tokenText.substring(tokenIndex,itemEnd).trim();
			tokenIndex = end<0 ? tokenText.length+1 : end+1;
			if(item) return item;
		}

		return undefined;
	}

	function pushItem(item) {
		pendingItem = item;
		hasPendingItem = true;
	}

	function remainingItems() {
		if(!hasPendingItem) return tokenText.substring(tokenIndex);
		return pendingItem + (tokenIndex<=tokenText.length ? " "+tokenText.substring(tokenIndex) : "");
	}

	// Date search
	var endparse = false;
	while(line.length && !endparse) {
		var item = nextItem()+" ";

		// RFC RFC5424
		if(RXS.prinmr.test(item)) {
			entry.version = parseInt(item);
			entry.type = "RFC5424";
			item = nextItem()+" ";
			if(RXS.ts.test(item)) {
				entry.ts = new Date(Date.parse(item.trim()));
			}
		}
		else if(RXS.isoTs.test(item)) {
			entry.type = "BSD";
			entry.ts = new Date(Date.parse(item.trim()));
		}
		// BSD
		else if(RXS.month.test(item)) {
			entry.type = "BSD";
			var month = item.trim();
			var day = nextItem();
			var time = nextItem();
			var year = new Date().getYear() + 1900
			entry.ts = new Date(Date.parse(year+" "+month+" "+day+" "+time));
		}
		else {
			entry.type = "UNKNOWN";
			pushItem(item.trim());
		}
		endparse = true;
	}

	// No timestamp
	if(!entry.ts && opts.generateTimestamp) entry.ts = new Date();

	// Is a standard syslog message
	if(entry.type) {
		endparse = false;

		function invalidate(item) {
			pushItem(item);
			entry.message = remainingItems();
			endparse = true;
		}

		while(line.length && !endparse) {
			var item = nextItem();
			if(!item) {
				endparse = true;
			}
			else if(item.endsWith(":")){
				let eitem = item.replace(/:$/,"").trim();
				if(RXS.invalid.test(eitem)) {
					invalidate(item);
				}
				else {
					assign(entry,eitem)
					entry.message = remainingItems();
					endparse = true;
				}
			}
			else if(tokenIndex>tokenText.length && !hasPendingItem) {
				invalidate(item);
			}
			else {
				// Invalid item (malformed message)
				if(RXS.invalid.test(item)) {
					invalidate(item);
				}
				else {
					var r = assign(entry,item.replace(/: $/,"").trim())
					if(r===true) {
						pushItem(item);
						entry.message = remainingItems();
						endparse = true;
					}
					else if(r===false) {
						entry.message = remainingItems();
						endparse = true;
					}
				}
			}
		}
	}
	else {
		entry.message = tokenText;
	}

	// Chained hostnames
	entry.chain = (entry.host||"").split("/");
	entry.host = entry.chain.pop();

	// Structured data
	if(entry.type=="RFC5424") {
		let rawStructuredData = typeof entry.structuredData==="string" ? entry.structuredData : "";
		let messageOffset = rawStructuredData ? rawStructuredData.length+1 : 0;
		let text;
		let elements;
		if(opts.headerOnly) {
			text = rawStructuredData.charAt(0)==="[" ? rawStructuredData+" "+entry.message : "";
			elements = findHeaderStructuredData(text);
		}
		else {
			text = rawStructuredData ? rawStructuredData+" "+entry.message : entry.message;
			elements = findStructuredData(text,messageOffset,rawStructuredData.charAt(0)==="[");
		}
		entry.structuredData = elements.map(element=>element.value);

		if(elements.length) {
			let first = elements[0];
			if(first.start<messageOffset) {
				let prefixElements = [first];
				for(let i=1;i<elements.length;i++) {
					if(text.substring(prefixElements[prefixElements.length-1].end,elements[i].start).trim()) break;
					prefixElements.push(elements[i]);
				}
				let end = prefixElements[prefixElements.length-1].end;
				if(end>messageOffset)
					entry.message = entry.message.substring(end-messageOffset).replace(/^\s+/,"");
			}
			else {
				entry.header = line.substring(0,line.length-entry.message.length);
				let firstIndex = first.start-messageOffset;
				if(!entry.message.substring(0,firstIndex).trim()) {
					let prefixElements = [first];
					for(let i=1;i<elements.length;i++) {
						if(text.substring(prefixElements[prefixElements.length-1].end,elements[i].start).trim()) break;
						prefixElements.push(elements[i]);
					}
					let end = prefixElements[prefixElements.length-1].end-messageOffset;
					entry.message = entry.message.substring(end).replace(/^\s+/,"");
				}
				else entry.message = entry.message.substring(0,firstIndex).replace(/\s+$/,"");
			}
		}
	}

	// CEF Event message
	if(!opts.headerOnly && opts.cef!==false && RXS.cef.test(entry.message)) {
		entry.type = "CEF";
		let cef = CEF.parse(entry.message);
		entry.cef = cef.headers;
		entry.fields = cef.fields;
	}
	// LEEF Event message
	else if(!opts.headerOnly && opts.leef!==false && RXS.leef.test(entry.message)) {
		entry.type = "LEEF";
		let leef = LEEF.parse(entry.message);
		entry.leef = leef.headers;
		entry.fields = leef.fields;
	}
	// Default syslog message
	else if(!opts.headerOnly && opts.fields!==false && entry.type!="UNKNOWN"){
		entry.fields = parseFields(entry.message);
	}

	// header
	entry.header = entry.header || line.substring(0,line.length-entry.message.length);
	if(opts.headerOnly)
		delete entry.message;
	else
		entry.message = entry.message.trim();

	// PID
	if(opts.pid && entry.appName && entry.appName.endsWith("]")) {
		let idx = entry.appName.indexOf("[");
		if(idx>=0) {
			entry.pid = entry.appName.substring(idx+1,entry.appName.length-1);
			entry.appName = entry.appName.substring(0,idx);
		}
	}

	return entry;
}

module.exports = function(line,opts) {
	try {
		return parse(line,opts);
	}
	catch(err) {
		return {err:{name:err.name,message:err.message}};
	}
};
