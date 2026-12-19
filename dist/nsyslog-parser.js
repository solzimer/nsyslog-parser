"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // pri.js
  var require_pri = __commonJS({
    "pri.js"(exports, module) {
      var FACILITY = [
        { id: "kern", label: "kernel messages" },
        { id: "user", label: "user-level messages" },
        { id: "mail", label: "mail system" },
        { id: "daemon", label: "system daemons" },
        { id: "auth", label: "security/authorization messages" },
        { id: "syslog", label: "messages generated internally by syslogd" },
        { id: "lpr", label: "line printer subsystem" },
        { id: "news", label: "network news subsystem" },
        { id: "uucp", label: "UUCP subsystem" },
        { id: "cron", label: "clock daemon" },
        { id: "authpriv", label: "security/authorization messages" },
        { id: "ftp", label: "FTP daemon" },
        { id: "ntp", label: "NTP subsystem" },
        { id: "security", label: "log audit" },
        { id: "console", label: "log alert" },
        { id: "solaris-cron", label: "clock daemon" },
        { id: "local0", label: "locally used facility 0" },
        { id: "local1", label: "locally used facility 0" },
        { id: "local2", label: "locally used facility 0" },
        { id: "local3", label: "locally used facility 0" },
        { id: "local4", label: "locally used facility 0" },
        { id: "local5", label: "locally used facility 0" },
        { id: "local6", label: "locally used facility 0" },
        { id: "local7", label: "locally used facility 0" }
      ];
      var LEVEL = [
        { id: "emerg", label: "system is unusable" },
        { id: "alert", label: "action must be taken immediately" },
        { id: "crit", label: "critical conditions" },
        { id: "error", label: "error conditions" },
        { id: "warn", label: "warning conditions" },
        { id: "notice", label: "normal but significant condition" },
        { id: "info", label: "informational messages" },
        { id: "debug", label: "debug-level messages" }
      ];
      var FACILITY_MAP = [];
      var LEVEL_MAP = [];
      FACILITY.forEach((f, i) => FACILITY_MAP[f.id] = i);
      LEVEL.forEach((l, i) => LEVEL_MAP[l.id] = i);
      module.exports.LEVEL = LEVEL;
      module.exports.FACILITY = FACILITY;
      module.exports.LEVELS = LEVEL_MAP;
      module.exports.FACILITIES = FACILITY_MAP;
      module.exports.get = function(val1, val2) {
        if (typeof val1 == "number" && typeof val2 == "undefined") {
          return {
            level: val1 & 7,
            facility: val1 >> 3
          };
        } else if (typeof val1 == "number" && typeof val2 == "number") {
          return val1 * 8 + val2;
        } else if (typeof val1 == "string" && typeof val2 == "number") {
          return (FACILITY_MAP[val1] || 0) * 8 + val2;
        } else if (typeof val1 == "number" && typeof val2 == "string") {
          return val1 * 8 + (LEVEL_MAP[val2] || 0);
        } else if (typeof val1 == "string" && typeof val2 == "string") {
          return (FACILITY_MAP[val1] || 0) * 8 + (LEVEL_MAP[val2] || 0);
        } else {
          return { level: 0, facility: 0 };
        }
      };
    }
  });

  // cef.js
  var require_cef = __commonJS({
    "cef.js"(exports, module) {
      var FIELD_START = /(?:^|\s)([a-zA-Z][a-zA-Z0-9]*)=/g;
      var CEP_FIELDS = [
        "version",
        "deviceVendor",
        "deviceProduct",
        "deviceVersion",
        "deviceEventClassID",
        "name",
        "severity",
        "extension"
      ];
      function splitHeaders(text) {
        var arr = [], map = {};
        var scape = false;
        var fields = 7;
        var curr = "";
        for (let i = 0; i < text.length; i++) {
          let ch = text[i];
          if (!fields) {
            curr += ch;
          } else {
            if (ch == "|") {
              if (scape) {
                scape = false;
                curr += ch;
              } else {
                arr.push(curr);
                curr = "";
                fields--;
              }
            } else if (ch == "\\") {
              curr += ch;
              scape = !scape;
            } else {
              scape = false;
              curr += ch;
            }
          }
        }
        if (curr.length)
          arr.push(curr);
        CEP_FIELDS.forEach((f, i) => map[f] = arr[i]);
        return map;
      }
      function splitFields(msg) {
        let map = {};
        let matches = [];
        let match;
        while ((match = FIELD_START.exec(msg)) !== null) {
          matches.push({
            key: match[1],
            valueStart: match.index + match[0].length,
            start: match.index
          });
        }
        for (let i = 0; i < matches.length; i++) {
          let field = matches[i];
          let end = i + 1 < matches.length ? matches[i + 1].start : msg.length;
          map[field.key] = msg.substring(field.valueStart, end).replace(/\\([\\=nr])/g, (match2, escaped) => {
            if (escaped === "n") return "\n";
            if (escaped === "r") return "\r";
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
            headers,
            fields
          };
        }
      };
    }
  });

  // leef.js
  var require_leef = __commonJS({
    "leef.js"(exports, module) {
      var LEEF_FIELDS = [
        { k: "leefVersion", v1: true, v2: true },
        { k: "vendor", v1: true, v2: true },
        { k: "product", v1: true, v2: true },
        { k: "version", v1: true, v2: true },
        { k: "eventID", v1: true, v2: true },
        { k: "delimiter", v1: false, v2: true },
        { k: "extension", v1: true, v2: true }
      ];
      var LLEN = LEEF_FIELDS.length;
      function splitHeaders(text) {
        var arr = [], map = {};
        var scape = false;
        var fields = 7;
        var curr = "";
        text.split("").forEach((ch) => {
          if (!fields) {
            curr += ch;
          } else {
            if (ch == "|") {
              if (scape) {
                scape = false;
                curr += ch;
              } else {
                arr.push(curr);
                curr = "";
                fields--;
              }
            } else if (ch == "\\") {
              curr += ch;
              scape = !scape;
            } else {
              scape = false;
              curr += ch;
            }
          }
        });
        if (curr.length)
          arr.push(curr);
        const ver = arr[0] == "LEEF:1.0" ? "v1" : "v2";
        for (let i = 0; i < LLEN; i++) {
          let f = LEEF_FIELDS[i];
          if (f[ver]) map[f.k] = arr.shift();
        }
        return map;
      }
      function splitFields(msg, delimiter) {
        delimiter = delimiter || "	";
        let tokens = msg.split(delimiter);
        let map = tokens.reduce((map2, token) => {
          let separator = token.indexOf("=");
          let key = separator < 0 ? token : token.substring(0, separator);
          map2[key] = separator < 0 ? void 0 : token.substring(separator + 1);
          return map2;
        }, {});
        return map;
      }
      module.exports = {
        parse(text) {
          var headers = splitHeaders(text);
          var fields = splitFields(headers.extension || "", headers.delimiter);
          return {
            headers,
            fields
          };
        }
      };
    }
  });

  // parser.js
  var require_parser = __commonJS({
    "parser.js"(exports, module) {
      var Pri = require_pri();
      var CEF = require_cef();
      var LEEF = require_leef();
      var RXS = {
        "pri": /^<\d+>/,
        "prinmr": /^\d+ /,
        "prival": /<(\d+)>/,
        "month": /^[A-Za-z][a-z]{2} /,
        "day": /^\d{1,2} /,
        "time": /^\d+:\d+:\d+ /,
        "ts": /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\S+ /,
        "isoTs": /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})? /,
        "invalid": /[^a-zA-Z0-9\.\$\-_#%\/\[\]\(\)]/,
        "cef": /^CEF:\d+/,
        "leef": /^LEEF:(1|2)\.0/
      };
      var DOPS = {
        cef: true,
        leef: true,
        fields: true,
        pid: true,
        headerOnly: false,
        generateTimestamp: true
      };
      function assign(entry, item) {
        if (!entry.host) entry.host = item.trim();
        else if (!entry.appName) entry.appName = item.trim();
        else if (!entry.pid) entry.pid = item.trim();
        else if (!entry.messageid) entry.messageid = item.trim();
        else if (!entry.structuredData) {
          entry.structuredData = item.trim();
          return false;
        } else return true;
      }
      function parseStructuredDataElement(text, start) {
        if (text[start] !== "[") return null;
        let index = start + 1;
        let idStart = index;
        while (index < text.length && text[index] !== " " && text[index] !== "]") index++;
        if (index === idStart || index >= text.length) return null;
        let map = { "$id": text.substring(idStart, index) };
        let parameterCount = 0;
        while (index < text.length && text[index] !== "]") {
          if (text[index] === " ") {
            index++;
            continue;
          }
          let keyStart = index;
          while (index < text.length && text[index] !== "=" && text[index] !== " " && text[index] !== "]") index++;
          if (index === keyStart || text[index] !== "=") return null;
          let key = text.substring(keyStart, index);
          index++;
          if (text[index] !== '"') return null;
          index++;
          let value = "";
          let closed = false;
          while (index < text.length) {
            let ch = text[index++];
            if (ch === "\\") {
              if (index < text.length) value += text[index++];
              else value += "\\";
            } else if (ch === '"') {
              closed = true;
              break;
            } else value += ch;
          }
          if (!closed || text[index] !== "]" && text[index] !== " ") return null;
          map[key] = value;
          parameterCount++;
        }
        if (text[index] !== "]") return null;
        return { value: map, end: index + 1, parameterCount };
      }
      function findStructuredData(text, messageOffset, hasHeaderStructuredData) {
        let elements = [];
        if (text.indexOf("[") < 0) return elements;
        for (let index = 0; index < text.length; ) {
          if (text[index] !== "[") {
            index++;
            continue;
          }
          let element = parseStructuredDataElement(text, index);
          if (element && (element.parameterCount || hasHeaderStructuredData && index < messageOffset)) {
            elements.push({ value: element.value, start: index, end: element.end });
            index = element.end;
          } else index++;
        }
        return elements;
      }
      function findHeaderStructuredData(text) {
        let elements = [];
        for (let index = 0; index < text.length && text[index] === "["; ) {
          let element = parseStructuredDataElement(text, index);
          if (!element) break;
          elements.push({ value: element.value, start: index, end: element.end });
          index = element.end;
        }
        return elements;
      }
      function parseFields(message) {
        if (message.indexOf("=") < 0) return [];
        let fields = {};
        let start = 0;
        while (start <= message.length) {
          let end = message.indexOf(",", start);
          if (end < 0) end = message.length;
          let equals = message.indexOf("=", start);
          if (equals >= start && equals < end) {
            let nextEquals = message.indexOf("=", equals + 1);
            if (nextEquals < 0 || nextEquals >= end)
              fields[message.substring(start, equals)] = message.substring(equals + 1, end);
          }
          if (end === message.length) break;
          start = end + 1;
        }
        return Object.keys(fields).length ? fields : [];
      }
      function parse(line, opts) {
        if (opts)
          opts = Object.assign({}, DOPS, opts);
        else
          opts = DOPS;
        if (typeof line !== "string")
          throw new TypeError("Syslog message must be a string");
        var pri = line.match(RXS.pri);
        var entry = {
          originalMessage: line
        };
        if (pri) {
          entry.pri = pri[0];
          entry.prival = parseInt(entry.pri.match(RXS.prival)[1]);
          if (entry.prival > 191)
            throw new RangeError("PRI value must be between 0 and 191");
          var prival = Pri.get(entry.prival);
          entry.facilityval = prival.facility;
          entry.levelval = prival.level;
          entry.facility = Pri.FACILITY[prival.facility].id;
          entry.level = Pri.LEVEL[prival.level].id;
        } else {
          entry.pri = "";
          entry.prival = NaN;
        }
        var tokenText = line.substring(entry.pri.length);
        let tokenIndex = 0;
        let pendingItem;
        let hasPendingItem = false;
        function nextItem() {
          if (hasPendingItem) {
            hasPendingItem = false;
            return pendingItem;
          }
          while (tokenIndex <= tokenText.length) {
            let end = tokenText.indexOf(" ", tokenIndex);
            let itemEnd = end < 0 ? tokenText.length : end;
            let item2 = tokenText.substring(tokenIndex, itemEnd).trim();
            tokenIndex = end < 0 ? tokenText.length + 1 : end + 1;
            if (item2) return item2;
          }
          return void 0;
        }
        function pushItem(item2) {
          pendingItem = item2;
          hasPendingItem = true;
        }
        function remainingItems() {
          if (!hasPendingItem) return tokenText.substring(tokenIndex);
          return pendingItem + (tokenIndex <= tokenText.length ? " " + tokenText.substring(tokenIndex) : "");
        }
        var endparse = false;
        while (line.length && !endparse) {
          var item = nextItem() + " ";
          if (RXS.prinmr.test(item)) {
            entry.version = parseInt(item);
            entry.type = "RFC5424";
            item = nextItem() + " ";
            if (RXS.ts.test(item)) {
              entry.ts = new Date(Date.parse(item.trim()));
            }
          } else if (RXS.isoTs.test(item)) {
            entry.type = "BSD";
            entry.ts = new Date(Date.parse(item.trim()));
          } else if (RXS.month.test(item)) {
            entry.type = "BSD";
            var month = item.trim();
            var day = nextItem();
            var time = nextItem();
            var year = (/* @__PURE__ */ new Date()).getYear() + 1900;
            entry.ts = new Date(Date.parse(year + " " + month + " " + day + " " + time));
          } else {
            entry.type = "UNKNOWN";
            pushItem(item.trim());
          }
          endparse = true;
        }
        if (!entry.ts && opts.generateTimestamp) entry.ts = /* @__PURE__ */ new Date();
        if (entry.type) {
          let invalidate2 = function(item2) {
            pushItem(item2);
            entry.message = remainingItems();
            endparse = true;
          };
          var invalidate = invalidate2;
          endparse = false;
          while (line.length && !endparse) {
            var item = nextItem();
            if (!item) {
              endparse = true;
            } else if (item.endsWith(":")) {
              let eitem = item.replace(/:$/, "").trim();
              if (RXS.invalid.test(eitem)) {
                invalidate2(item);
              } else {
                assign(entry, eitem);
                entry.message = remainingItems();
                endparse = true;
              }
            } else if (tokenIndex > tokenText.length && !hasPendingItem) {
              invalidate2(item);
            } else {
              if (RXS.invalid.test(item)) {
                invalidate2(item);
              } else {
                var r = assign(entry, item.replace(/: $/, "").trim());
                if (r === true) {
                  pushItem(item);
                  entry.message = remainingItems();
                  endparse = true;
                } else if (r === false) {
                  entry.message = remainingItems();
                  endparse = true;
                }
              }
            }
          }
        } else {
          entry.message = tokenText;
        }
        entry.chain = (entry.host || "").split("/");
        entry.host = entry.chain.pop();
        if (entry.type == "RFC5424") {
          let rawStructuredData = typeof entry.structuredData === "string" ? entry.structuredData : "";
          let messageOffset = rawStructuredData ? rawStructuredData.length + 1 : 0;
          let text;
          let elements;
          if (opts.headerOnly) {
            text = rawStructuredData.charAt(0) === "[" ? rawStructuredData + " " + entry.message : "";
            elements = findHeaderStructuredData(text);
          } else {
            text = rawStructuredData ? rawStructuredData + " " + entry.message : entry.message;
            elements = findStructuredData(text, messageOffset, rawStructuredData.charAt(0) === "[");
          }
          entry.structuredData = elements.map((element) => element.value);
          if (elements.length) {
            let first = elements[0];
            if (first.start < messageOffset) {
              let prefixElements = [first];
              for (let i = 1; i < elements.length; i++) {
                if (text.substring(prefixElements[prefixElements.length - 1].end, elements[i].start).trim()) break;
                prefixElements.push(elements[i]);
              }
              let end = prefixElements[prefixElements.length - 1].end;
              if (end > messageOffset)
                entry.message = entry.message.substring(end - messageOffset).replace(/^\s+/, "");
            } else {
              entry.header = line.substring(0, line.length - entry.message.length);
              let firstIndex = first.start - messageOffset;
              if (!entry.message.substring(0, firstIndex).trim()) {
                let prefixElements = [first];
                for (let i = 1; i < elements.length; i++) {
                  if (text.substring(prefixElements[prefixElements.length - 1].end, elements[i].start).trim()) break;
                  prefixElements.push(elements[i]);
                }
                let end = prefixElements[prefixElements.length - 1].end - messageOffset;
                entry.message = entry.message.substring(end).replace(/^\s+/, "");
              } else entry.message = entry.message.substring(0, firstIndex).replace(/\s+$/, "");
            }
          }
        }
        if (!opts.headerOnly && opts.cef !== false && RXS.cef.test(entry.message)) {
          entry.type = "CEF";
          let cef = CEF.parse(entry.message);
          entry.cef = cef.headers;
          entry.fields = cef.fields;
        } else if (!opts.headerOnly && opts.leef !== false && RXS.leef.test(entry.message)) {
          entry.type = "LEEF";
          let leef = LEEF.parse(entry.message);
          entry.leef = leef.headers;
          entry.fields = leef.fields;
        } else if (!opts.headerOnly && opts.fields !== false && entry.type != "UNKNOWN") {
          entry.fields = parseFields(entry.message);
        }
        entry.header = entry.header || line.substring(0, line.length - entry.message.length);
        if (opts.headerOnly)
          delete entry.message;
        else
          entry.message = entry.message.trim();
        if (opts.pid && entry.appName && entry.appName.endsWith("]")) {
          let idx = entry.appName.indexOf("[");
          if (idx >= 0) {
            entry.pid = entry.appName.substring(idx + 1, entry.appName.length - 1);
            entry.appName = entry.appName.substring(0, idx);
          }
        }
        return entry;
      }
      module.exports = function(line, opts) {
        try {
          return parse(line, opts);
        } catch (err) {
          return { err: { name: err.name, message: err.message } };
        }
      };
    }
  });

  // browser.js
  (function($) {
    var parser = require_parser();
    $.NSyslog = $.NSyslog || {};
    $.NSyslog.parse = parser;
  })(window);
})();
//# sourceMappingURL=nsyslog-parser.js.map
