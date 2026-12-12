/* wordTiming.js
 * Plain ES2015. Exposes WordTiming with:
 *   findSpeechWindow(loudness, opts)  -> {startMs, endMs} or null
 *   placeWords(text, loudness, opts)  -> [{word, startMs, endMs}]
 *   karaokeChunks(words, maxWords)    -> [{text, startMs, endMs}]
 */
(function (root) {
  'use strict';

  var SAMPLE_MS = 10;

  // ---------- algorithm: find speech window ----------
  // Walk samples; classify each as speech if value >= threshold. Track the
  // running speech run length; a run ends when a silence run of at least
  // minSilence samples occurs. Return the first-to-last speech sample span.
  // Time: O(N) where N is the loudness length.
  function findSpeechWindow(loudness, opts) {
    opts = opts || {};
    var threshold = (typeof opts.threshold === 'number') ? opts.threshold : 0.2;
    var minSilenceSamples = Math.max(1, Math.round(
      ((typeof opts.minSilenceMs === 'number') ? opts.minSilenceMs : 200) / SAMPLE_MS
    ));
    if (!Array.isArray(loudness) || loudness.length === 0) { return null; }

    var firstSpeech = -1, lastSpeech = -1;
    var silenceRun = 0;
    for (var i = 0; i < loudness.length; i++) {
      var v = loudness[i];
      if (v >= threshold) {
        if (firstSpeech === -1) { firstSpeech = i; }
        lastSpeech = i;
        silenceRun = 0;
      } else {
        silenceRun++;
        if (silenceRun >= minSilenceSamples && firstSpeech !== -1 && lastSpeech !== -1) {
          // A long silence after speech closes the window unless more speech
          // appears later; continue scanning and update lastSpeech if so.
        }
      }
    }
    if (firstSpeech === -1) { return null; }
    return { startMs: firstSpeech * SAMPLE_MS, endMs: (lastSpeech + 1) * SAMPLE_MS };
  }

  // ---------- algorithm: word weights ----------
  // Weight of a word is number of vowel groups, minimum 1. Used to divide
  // the speech span proportionally. Time: O(total characters).
  function vowelGroups(word) {
    var groups = 0, inGroup = false;
    var vowels = 'aeiou';
    for (var i = 0; i < word.length; i++) {
      var c = word.charAt(i).toLowerCase();
      var isVowel = vowels.indexOf(c) !== -1;
      if (isVowel && !inGroup) { groups++; inGroup = true; }
      else if (!isVowel) { inGroup = false; }
    }
    return groups;
  }

  function wordWeight(word) {
    var g = vowelGroups(word);
    return g > 0 ? g : 1;
  }

  // ---------- algorithm: place words ----------
  // Split text on whitespace; keep only non-empty tokens. If speech window is
  // null, return an empty array. Otherwise allocate time proportionally to
  // weight across the window; each word gets [start, end) and the last end is
  // clamped to window end. No overlap because spans are contiguous and
  // non-negative. Time: O(W + N) where W is word count, N is loudness length.
  function placeWords(text, loudness, opts) {
    var win = findSpeechWindow(loudness, opts);
    if (!win) { return []; }
    var tokens = String(text == null ? '' : text).split(/\s+/).filter(function (t) {
      return t.length > 0;
    });
    if (tokens.length === 0) { return []; }

    var weights = tokens.map(wordWeight);
    var total = 0;
    for (var i = 0; i < weights.length; i++) { total += weights[i]; }
    var span = Math.max(0, win.endMs - win.startMs);

    var out = [];
    var cursor = win.startMs;
    for (var j = 0; j < tokens.length; j++) {
      var dur = Math.round(span * (weights[j] / total));
      var end = (j === tokens.length - 1) ? win.endMs : cursor + dur;
      if (end < cursor) { end = cursor; }
      out.push({ word: tokens[j], startMs: cursor, endMs: end });
      cursor = end;
    }
    return out;
  }

  // ---------- algorithm: karaoke chunks ----------
  // Group words into chunks of at most maxWords, preserving order; a chunk's
  // text joins words with single spaces; start is first start, end is last
  // end. Time: O(W).
  function karaokeChunks(words, maxWords) {
    var max = (typeof maxWords === 'number' && maxWords > 0) ? Math.floor(maxWords) : 3;
    var out = [];
    if (!Array.isArray(words) || words.length === 0) { return out; }
    for (var i = 0; i < words.length; i += max) {
      var group = words.slice(i, i + max);
      if (group.length === 0) { continue; }
      var text = group.map(function (w) { return w.word; }).join(' ');
      out.push({
        text: text,
        startMs: group[0].startMs,
        endMs: group[group.length - 1].endMs
      });
    }
    return out;
  }

  root.WordTiming = {
    findSpeechWindow: findSpeechWindow,
    placeWords: placeWords,
    karaokeChunks: karaokeChunks
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
