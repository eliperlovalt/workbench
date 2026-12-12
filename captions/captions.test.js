// captions.test.js
// Run with: node captions.test.js
var C = require('./captions.js');
var pass = 0, fail = 0;
function check(name, cond) {
  console.assert(cond, name);
  cond ? pass++ : fail++;
}
function w(text, s, e) { return { text: text, start: s, end: e }; }

// ---- SRT time format ----
check('srt zero', C.toSrtTime(0) === '00:00:00,000');
check('srt one second', C.toSrtTime(1) === '00:00:01,000');
check('srt sub-second', C.toSrtTime(1.5) === '00:00:01,500');
check('srt minute roll', C.toSrtTime(61) === '00:01:01,000');
check('srt hour roll', C.toSrtTime(3661) === '01:01:01,000');
check('srt negative clamps', C.toSrtTime(-1) === '00:00:00,000');
check('srt millisecond floor', C.toSrtTime(0.0009) === '00:00:00,000');
check('srt ms floor two', C.toSrtTime(0.0019) === '00:00:00,001');

// ---- number token test ----
check('num int', C.isNumberToken('42') === true);
check('num decimal', C.isNumberToken('3.14') === true);
check('num comma', C.isNumberToken('1,234') === true);
check('num currency', C.isNumberToken('$12.50') === true);
check('num percent', C.isNumberToken('87%') === true);
check('num negative', C.isNumberToken('-3') === true);
check('num mixed is not number', C.isNumberToken('B12') === false);
check('num ordinal is not number', C.isNumberToken('3rd') === false);
check('num empty is not number', C.isNumberToken('') === false);

// ---- fillLines keeps numbers whole ----
var lines1 = C.fillLines(['the', 'price', 'is', '1,234', 'dollars', 'today'], 20);
var allLines1 = lines1.join(' ');
check('number stays whole across line breaks', allLines1.indexOf('1,234') !== -1);
check('no line splits 1,234', lines1.every(function (l) { return l.indexOf('1,') === -1 || l.indexOf('1,234') !== -1; }));

// ---- single number token longer than maxChars goes on its own line ----
var lines2 = C.fillLines(['$1,234,567', 'total'], 8);
check('long number on its own line', lines2[0] === '$1,234,567');

// ---- fillLines basic ----
var lines3 = C.fillLines(['a', 'b', 'c'], 3);
check('fillLines fits as one line', lines3.length === 1 && lines3[0] === 'a b');

// ---- buildCues simple ----
var cues1 = C.buildCues([w('hello', 0, 0.5), w('world', 0.6, 1.0)], { maxChars: 32, maxLines: 2, maxGap: 2 });
check('simple cue count', cues1.length === 1);
check('simple cue span', cues1[0].start === 0 && cues1[0].end === 1.0);
check('simple cue line', cues1[0].lines.length === 1 && cues1[0].lines[0] === 'hello world');

// ---- long gap splits cues ----
var cues2 = C.buildCues([w('hello', 0, 0.5), w('world', 5.0, 5.5)], { maxChars: 32, maxLines: 2, maxGap: 1 });
check('long gap splits cues', cues2.length === 2);

// ---- maxLines enforced ----
var words = [];
for (var i = 0; i < 20; i++) words.push(w('word' + i, i * 0.5, i * 0.5 + 0.4));
var cues3 = C.buildCues(words, { maxChars: 10, maxLines: 2, maxGap: 10 });
check('cues never exceed maxLines', cues3.every(function (c) { return c.lines.length <= 2; }));
check('cues never exceed maxChars per line', cues3.every(function (c) { return c.lines.every(function (l) { return l.length <= 10; }); }));

// ---- toSrt basic ----
var srt1 = C.toSrt([{ start: 0, end: 1, lines: ['hi'] }]);
check('srt block has number', srt1.indexOf('1\n') === 0);
check('srt block has time arrow', srt1.indexOf(' --> ') !== -1);
check('srt block ends with newline', srt1.endsWith('\n'));

// ---- toSrt multiple blocks ----
var srt2 = C.toSrt([{ start: 0, end: 1, lines: ['a'] }, { start: 2, end: 3, lines: ['b'] }]);
check('srt two blocks numbered', srt2.indexOf('1\n') === 0 && srt2.indexOf('2\n') !== -1);

// ---- full build ----
var res = C.build([w('hello', 0, 0.5), w('world', 0.6, 1.0)], { maxGap: 2 });
check('build returns cues and srt', res.cues.length === 1 && typeof res.srt === 'string');
check('build srt includes hello world', res.srt.indexOf('hello world') !== -1);

// ---- CRLF option ----
var srt3 = C.toSrt([{ start: 0, end: 1, lines: ['a'] }], { crlf: true });
check('crlf used', srt3.indexOf('\r\n') !== -1);

// ---- empty input ----
var empty = C.build([]);
check('empty build no cues', empty.cues.length === 0);
check('empty srt is empty or trailing newline', empty.srt === '' || empty.srt === '\n');

// ---- maxGap exactly at threshold does not split ----
var cues4 = C.buildCues([w('a', 0, 1), w('b', 2, 3)], { maxGap: 1 });
check('gap exactly maxGap stays together', cues4.length === 1);

// ---- maxGap just above threshold splits ----
var cues5 = C.buildCues([w('a', 0, 1), w('b', 2.001, 3)], { maxGap: 1 });
check('gap just above maxGap splits', cues5.length === 2);

// ---- number across cue boundary stays whole ----
var cues6 = C.buildCues([w('the', 0, 0.3), w('price', 0.4, 0.6), w('1,234', 0.7, 0.9)], { maxChars: 12, maxLines: 2, maxGap: 2 });
var joined = cues6.map(function (c) { return c.lines.join(' '); }).join(' ');
check('number appears intact in cues', joined.indexOf('1,234') !== -1);

// ---- single word longer than maxChars is its own cue line ----
var cues7 = C.buildCues([w('supercalifragilisticexpialidocious', 0, 1)], { maxChars: 10, maxLines: 2, maxGap: 2 });
check('long word not split', cues7[0].lines[0] === 'supercalifragilisticexpialidocious');

console.log('SUMMARY pass=' + pass + ' fail=' + fail);
