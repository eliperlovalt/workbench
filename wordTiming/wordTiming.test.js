/* wordTiming.test.js
 * console.assert only. Ends with PASS/FAIL summary.
 */
(function () {
  'use strict';
  if (typeof require === 'function') { require('./wordTiming.js'); }
  var WT = (typeof globalThis !== 'undefined' ? globalThis : this).WordTiming;

  var passed = 0, failed = 0;
  function check(cond, label) {
    if (cond) { passed++; } else { failed++; console.assert(cond, 'FAIL: ' + label); }
  }

  // helper: build loudness of n samples, all quiet, then fill a range
  function loud(n, start, end, val) {
    var a = new Array(n);
    for (var i = 0; i < n; i++) { a[i] = (i >= start && i < end) ? val : 0; }
    return a;
  }

  // 1. Empty loudness => null window
  check(WT.findSpeechWindow([], {}) === null, 'empty null');

  // 2. All quiet => null
  check(WT.findSpeechWindow(loud(10, 0, 0, 1), {}) === null, 'all quiet null');

  // 3. Single loud sample
  var w = WT.findSpeechWindow(loud(10, 3, 4, 1), {});
  check(w.startMs === 30 && w.endMs === 40, 'single sample window');

  // 4. Loud range 2..5 => 20..60
  w = WT.findSpeechWindow(loud(10, 2, 6, 1), {});
  check(w.startMs === 20 && w.endMs === 60, 'range window');

  // 5. Threshold custom
  var arr = [0, 0.1, 0.3, 0.4, 0];
  w = WT.findSpeechWindow(arr, { threshold: 0.35 });
  check(w.startMs === 30 && w.endMs === 40, 'custom threshold');

  // 6. Below threshold ignored
  w = WT.findSpeechWindow([0.1, 0.1, 0.1], { threshold: 0.5 });
  check(w === null, 'below threshold null');

  // 7. placeWords on empty text
  check(WT.placeWords('', loud(10, 0, 5, 1), {}).length === 0, 'empty text');

  // 8. placeWords on no speech
  check(WT.placeWords('hello world', loud(10, 0, 0, 1), {}).length === 0, 'no speech no words');

  // 9. placeWords simple: 2 words over 200ms, weights equal
  var l1 = loud(20, 0, 20, 1);
  var words = WT.placeWords('cat dog', l1, {});
  check(words.length === 2, 'two words');
  check(words[0].word === 'cat' && words[1].word === 'dog', 'word text');
  check(words[0].startMs === 0, 'first start 0');
  check(words[1].endMs === 200, 'last end 200');
  check(words[0].endMs <= words[1].startMs, 'no overlap');

  // 10. Vowel weighting: "a" has 1 group, "strengths" has 1 group
  var l2 = loud(20, 0, 20, 1);
  var w2 = WT.placeWords('a strengths', l2, {});
  check(w2.length === 2, 'weight words count');
  check(w2[0].endMs <= w2[1].startMs, 'weight no overlap');

  // 11. "beautiful" has 4 vowel groups (eau, i, u, ... check: e,a,u -> group, i -> group, u -> group, so 3)
  var l3 = loud(100, 0, 100, 1);
  var w3 = WT.placeWords('beautiful', l3, {});
  check(w3.length === 1, 'single beautiful');
  check(w3[0].startMs === 0 && w3[0].endMs === 1000, 'single word spans window');

  // 12. Word with no vowels gets weight 1
  var l4 = loud(20, 0, 20, 1);
  var w4 = WT.placeWords('hmm cat', l4, {});
  check(w4.length === 2, 'no vowel word kept');
  check(w4[0].endMs <= w4[1].startMs, 'no vowel no overlap');

  // 13. Multiple spaces collapse
  var l5 = loud(20, 0, 20, 1);
  var w5 = WT.placeWords('  cat   dog  ', l5, {});
  check(w5.length === 2, 'collapse whitespace');

  // 14. Words never overlap for 5 words
  var l6 = loud(50, 0, 50, 1);
  var w6 = WT.placeWords('one two three four five', l6, {});
  var ok = true;
  for (var i = 1; i < w6.length; i++) {
    if (w6[i].startMs < w6[i-1].endMs) { ok = false; }
  }
  check(ok, 'five words no overlap');

  // 15. Last word ends at window end
  check(w6[w6.length - 1].endMs === 500, 'last end matches window');

  // 16. First word starts at window start (with leading silence)
  var l7 = loud(40, 10, 30, 1); // starts 100, ends 300
  var w7 = WT.placeWords('a b', l7, {});
  check(w7[0].startMs === 100, 'leading silence respected');
  check(w7[1].endMs === 300, 'trailing silence respected');

  // 17. karaokeChunks empty
  check(WT.karaokeChunks([], 3).length === 0, 'karaoke empty');

  // 18. karaokeChunks groups of 3
  var l8 = loud(100, 0, 100, 1);
  var w8 = WT.placeWords('a b c d e f g', l8, {});
  var k = WT.karaokeChunks(w8, 3);
  check(k.length === 3, 'karaoke three chunks');
  check(k[0].text === 'a b c', 'chunk one text');
  check(k[1].text === 'd e f', 'chunk two text');
  check(k[2].text === 'g', 'chunk three text');

  // 19. Chunk times use first and last word
  check(k[0].startMs === w8[0].startMs, 'chunk start');
  check(k[0].endMs === w8[2].endMs, 'chunk end');
  check(k[2].startMs === w8[6].startMs, 'last chunk start');

  // 20. maxWords of 1 gives one word per chunk
  var k1 = WT.karaokeChunks(w8, 1);
  check(k1.length === 7, 'one word chunks');
  check(k1[0].text === 'a', 'one word text');

  // 21. maxWords of 0 falls back to 3
  var k0 = WT.karaokeChunks(w8, 0);
  check(k0.length === 3, 'zero max falls back to 3');

  // 22. Negative maxWords falls back to 3
  var kn = WT.karaokeChunks(w8, -5);
  check(kn.length === 3, 'negative max falls back to 3');

  // 23. Non-integer maxWords floored
  var kf = WT.karaokeChunks(w8, 2.9);
  check(kf.length === 4, 'float max floors to 2');

  // 24. Large minSilence still returns first-to-last speech span
  var l9 = loud(30, 5, 6, 1).concat(loud(30, 25, 26, 1));
  var w9 = WT.findSpeechWindow(l9, { minSilenceMs: 1000 });
  check(w9.startMs === 50, 'long silence start');
  check(w9.endMs === 510, 'long silence end at last speech');

  // 25. Custom threshold above all samples but equal one sample
  var l10 = [0.5, 0.5, 0.5];
  var w10 = WT.findSpeechWindow(l10, { threshold: 0.5 });
  check(w10.startMs === 0 && w10.endMs === 30, 'equal threshold counts as speech');

  // 26. Text null treated as empty
  check(WT.placeWords(null, loud(10, 0, 10, 1), {}).length === 0, 'null text');

  // 27. karaoke text joins with single space
  var l11 = loud(30, 0, 30, 1);
  var w11 = WT.placeWords('x  y z', l11, {});
  var kk = WT.karaokeChunks(w11, 3);
  check(kk.length === 1 && kk[0].text === 'x y z', 'joined single spaces');

  // summary
  var total = passed + failed;
  if (failed === 0) {
    console.log('SUMMARY: PASS (' + passed + '/' + total + ')');
  } else {
    console.log('SUMMARY: FAIL (' + failed + ' failed of ' + total + ')');
  }
})();
