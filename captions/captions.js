// captions.js
// Plain ES2015. No dependencies. Browser script tag and Node.
// Input: words = [{ text, start, end }], times in seconds.
// Options: { maxChars (default 32), maxLines (default 2), maxGap (default 1.0) }.

(function (root) {
  'use strict';

  // ---- number token test ----
  // A token is a number if, after stripping a single leading sign and an optional
  // currency prefix, and a single trailing percent, it matches a simple decimal form
  // with optional thousands commas. The regex is anchored and does not backtrack
  // beyond a fixed shape. No locale variants, no fractions like 1/2.
  var NUM_RE = /^[+\-\u2212]?(?:[$€£¥])?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?%?$/;
  function isNumberToken(t) {
    if (!t) return false;
    return NUM_RE.test(t);
  }

  // ---- time formatting ----
  // SRT requires HH:MM:SS,mmm with zero padding and a comma. Negative times clamp to zero.
  // Rounding: floor to millisecond, not nearest, so a cue never starts later than the word.
  function pad(n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; }
  function toSrtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var totalMs = Math.floor(sec * 1000);
    var ms = totalMs % 1000;
    var totalS = Math.floor(totalMs / 1000);
    var s = totalS % 60;
    var totalM = Math.floor(totalS / 60);
    var m = totalM % 60;
    var h = Math.floor(totalM / 60);
    return pad(h, 2) + ':' + pad(m, 2) + ':' + pad(s, 2) + ',' + pad(ms, 3);
  }

  // ---- greedy line filling ----
  // Walk the words of one cue in order, adding a word plus a single space if the line
  // stays within maxChars. Never break a number token: the token is atomic, so the
  // only break points are the spaces between tokens.
  // If a single token is longer than maxChars, it becomes its own line (no mid-token break).
  function fillLines(tokens, maxChars) {
    var lines = [];
    var cur = '';
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (cur === '') {
        cur = t;
        continue;
      }
      if (cur.length + 1 + t.length <= maxChars) {
        cur = cur + ' ' + t;
      } else {
        lines.push(cur);
        cur = t;
      }
    }
    if (cur !== '') lines.push(cur);
    return lines;
  }

  // ---- cue building ----
  // Group consecutive words into cues of at most maxLines lines of maxChars.
  // A cue closes when adding the next word would exceed the line budget.
  // Cue time spans the first word's start to the last word's end.
  // If the gap between this cue's last end and the next word's start exceeds maxGap,
  // the cue closes too, so a long pause does not stretch one cue over silence.
  function buildCues(words, options) {
    options = options || {};
    var maxChars = options.maxChars === undefined ? 32 : options.maxChars;
    var maxLines = options.maxLines === undefined ? 2 : options.maxLines;
    var maxGap = options.maxGap === undefined ? 1.0 : options.maxGap;

    var cues = [];
    var i = 0;
    while (i < words.length) {
      var group = [words[i]];
      var start = words[i].start;
      var end = words[i].end;
      var tokens = [words[i].text];
      var lines = fillLines(tokens, maxChars);

      // Try to extend the group.
      var j = i + 1;
      while (j < words.length) {
        var w = words[j];
        if (w.start - end > maxGap) break;
        var tryTokens = tokens.concat([w.text]);
        var tryLines = fillLines(tryTokens, maxChars);
        if (tryLines.length > maxLines) break;
        tokens = tryTokens;
        lines = tryLines;
        end = w.end;
        j++;
      }
      cues.push({ start: start, end: end, lines: lines });
      i = j;
    }
    return cues;
  }

  // ---- SRT render ----
  // Number cues from 1, join blocks with a blank line, and use CRLF or LF depending on option.
  // The output has a trailing newline.
  function toSrt(cues, options) {
    options = options || {};
    var nl = options.crlf ? '\r\n' : '\n';
    var out = [];
    for (var i = 0; i < cues.length; i++) {
      var c = cues[i];
      out.push(String(i + 1));
      out.push(toSrtTime(c.start) + ' --> ' + toSrtTime(c.end));
      out.push(c.lines.join(nl));
      out.push('');
    }
    return out.join(nl) + (out.length ? nl : '');
  }

  // ---- public entry ----
  function build(words, options) {
    var cues = buildCues(words, options);
    return { cues: cues, srt: toSrt(cues, options) };
  }

  var api = {
    build: build,
    buildCues: buildCues,
    toSrt: toSrt,
    toSrtTime: toSrtTime,
    isNumberToken: isNumberToken,
    fillLines: fillLines
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Captions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
