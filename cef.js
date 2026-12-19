const FIELD_START = /(?:^|\s)([a-zA-Z][a-zA-Z0-9]*)=/g;
const CEP_FIELDS = [
	"version",
	"deviceVendor",
	"deviceProduct",
	"deviceVersion",
	"deviceEventClassID",
	"name",
	"severity",
	"extension"
]

function splitHeaders(text) {
	var arr = [], map = {};
	var scape = false;
	var fields = 7;
	var curr = "";

	for(let i=0;i<text.length;i++) {
		let ch = text[i];
		if(!fields) {
			curr += ch;
		}
		else {
			if(ch=="|") {
				if(scape) {
					scape = false;
					curr += ch;
				}
				else {
					arr.push(curr);
					curr = "";
					fields--;
				}
			}
			else if(ch=="\\") {
				curr += ch;
				scape = !scape;
			}
			else {
				scape = false;
				curr += ch;
			}
		}
	}

	if(curr.length)
		arr.push(curr);

	CEP_FIELDS.forEach((f,i)=>map[f]=arr[i]);
	return map;
}

function splitFields(msg) {
	let map = {};
	let matches = [];
	let match;

	while((match=FIELD_START.exec(msg))!==null) {
		matches.push({
			key:match[1],
			valueStart:match.index+match[0].length,
			start:match.index
		});
	}

	for(let i=0;i<matches.length;i++) {
		let field = matches[i];
		let end = i+1<matches.length ? matches[i+1].start : msg.length;
		map[field.key] = msg.substring(field.valueStart,end).replace(/\\([\\=nr])/g,(match,escaped)=>{
			if(escaped==="n") return "\n";
			if(escaped==="r") return "\r";
			return escaped;
		});
	}

	return map;
}

module.exports = {
	parse(text) {
		var headers = splitHeaders(text);
		var fields = splitFields(headers.extension || "");
		return {
			headers : headers,
			fields : fields
		}
	}
}
