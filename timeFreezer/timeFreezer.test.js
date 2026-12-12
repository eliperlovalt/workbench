/* timeFreezer.test.js
 * Fakes are defined here. Only console.assert is used. Summary at end.
 */
(function () {
  'use strict';
  if (typeof require === 'function') { require('./timeFreezer.js'); }
  var TF = (typeof globalThis !== 'undefined' ? globalThis : this).TimeFreezer;

  var passed = 0, failed = 0;
  function check(cond, label) {
    if (cond) { passed++; } else { failed++; console.assert(cond, 'FAIL: ' + label); }
  }

  // ---------- fakes ----------
  function makeAnimation(startTime) {
    return {
      currentTime: (typeof startTime === 'number' ? startTime : 0),
      paused: false,
      pause: function () { this.paused = true; }
    };
  }
  function makeVideo(readyState) {
    return {
      currentTime: 0,
      paused: false,
      readyState: (typeof readyState === 'number' ? readyState : 4),
      pause: function () { this.paused = true; }
    };
  }
  function makeDoc(animations, videos) {
    var doc = {
      animations: animations || [],
      videos: videos || [],
      getAnimations: function () { return this.animations.slice(); },
      querySelectorAll: function (sel) {
        if (sel === 'video') { return this.videos.slice(); }
        return [];
      }
    };
    return doc;
  }

  // 1. No animations, no videos
  var d = makeDoc([], []);
  var r = TF.freezeAt(d, 1000);
  check(r.animationCount === 0, 'no anims count');
  check(r.videoCount === 0, 'no vids count');
  check(r.timeMs === 1000, 'time stored');

  // 2. One animation paused and sought
  var a1 = makeAnimation(50);
  d = makeDoc([a1], []);
  r = TF.freezeAt(d, 2000);
  check(a1.paused === true, 'anim paused');
  check(a1.currentTime === 2000, 'anim sought');
  check(r.animations[0].paused === true, 'report paused');
  check(r.animations[0].sought === true, 'report sought');

  // 3. One video paused and sought in seconds
  var v1 = makeVideo(4);
  d = makeDoc([], [v1]);
  r = TF.freezeAt(d, 3000);
  check(v1.paused === true, 'video paused');
  check(v1.currentTime === 3, 'video sought in seconds');
  check(r.videos[0].readyState === 4, 'video readyState reported');

  // 4. Multiple animations all touched
  var a2 = makeAnimation(0), a3 = makeAnimation(10);
  d = makeDoc([a2, a3], []);
  r = TF.freezeAt(d, 1500);
  check(r.animationCount === 2, 'two anims');
  check(a2.currentTime === 1500 && a3.currentTime === 1500, 'both sought');

  // 5. Multiple videos
  var v2 = makeVideo(2), v3 = makeVideo(3);
  d = makeDoc([], [v2, v3]);
  r = TF.freezeAt(d, 500);
  check(r.videoCount === 2, 'two videos');
  check(v2.paused && v3.paused, 'both paused');

  // 6. Missing getAnimations falls back to animations array
  var a4 = makeAnimation(0);
  d = { animations: [a4], videos: [] };
  r = TF.freezeAt(d, 250);
  check(a4.currentTime === 250, 'fallback animations array');

  // 7. Missing querySelectorAll falls back to videos array
  var v4 = makeVideo(1);
  d = { animations: [], videos: [v4] };
  r = TF.freezeAt(d, 250);
  check(v4.currentTime === 0.25, 'fallback videos array');

  // 8. Animation with no pause method
  var a5 = { currentTime: 7 };
  d = makeDoc([a5], []);
  r = TF.freezeAt(d, 100);
  check(r.animations[0].paused === false, 'no pause method reported false');
  check(a5.currentTime === 100, 'currentTime still set');

  // 9. Animation with no currentTime property
  var a6 = { pause: function () { this.p = true; } };
  d = makeDoc([a6], []);
  r = TF.freezeAt(d, 100);
  check(a6.p === true, 'pause called');
  check(r.animations[0].sought === false, 'no currentTime reported false');

  // 10. Video with no pause method
  var v5 = { currentTime: 0, readyState: 0 };
  d = makeDoc([], [v5]);
  r = TF.freezeAt(d, 1000);
  check(v5.currentTime === 1, 'video sought without pause');
  check(r.videos[0].paused === false, 'video pause false reported');

  // 11. Video with no readyState
  var v6 = { currentTime: 0, pause: function () { this.paused = true; }, paused: false };
  d = makeDoc([], [v6]);
  r = TF.freezeAt(d, 500);
  check(r.videos[0].readyState === null, 'no readyState reported null');

  // 12. Negative time is accepted as-is
  var a7 = makeAnimation(0);
  d = makeDoc([a7], []);
  r = TF.freezeAt(d, -100);
  check(a7.currentTime === -100, 'negative time set');
  check(r.timeMs === -100, 'negative time stored');

  // 13. Non-number time falls back to 0
  var a8 = makeAnimation(99);
  d = makeDoc([a8], []);
  r = TF.freezeAt(d, 'not a number');
  check(a8.currentTime === 0, 'string time coerced to 0');

  // 14. NaN time falls back to 0
  var a9 = makeAnimation(99);
  d = makeDoc([a9], []);
  r = TF.freezeAt(d, NaN);
  check(a9.currentTime === 0, 'NaN time coerced to 0');

  // 15. Undefined time falls back to 0
  var a10 = makeAnimation(99);
  d = makeDoc([a10], []);
  r = TF.freezeAt(d, undefined);
  check(a10.currentTime === 0, 'undefined time coerced to 0');

  // 16. Null doc does not throw
  var threw = false;
  try { r = TF.freezeAt(null, 100); } catch (e) { threw = true; }
  check(!threw, 'null doc no throw');
  check(r.animationCount === 0 && r.videoCount === 0, 'null doc empty report');

  // 17. Doc with throwing pause is caught
  var a11 = { pause: function () { throw new Error('nope'); }, currentTime: 0 };
  d = makeDoc([a11], []);
  threw = false;
  try { r = TF.freezeAt(d, 100); } catch (e) { threw = true; }
  check(!threw, 'throwing pause caught');
  check(r.animations[0].paused === false, 'throwing pause reports false');

  // 18. Mixed animations and videos counted separately
  d = makeDoc([makeAnimation(0), makeAnimation(0)], [makeVideo(4)]);
  r = TF.freezeAt(d, 1000);
  check(r.animationCount === 2 && r.videoCount === 1, 'separate counts');

  // 19. Report entries carry index
  d = makeDoc([makeAnimation(0), makeAnimation(0)], []);
  r = TF.freezeAt(d, 1000);
  check(r.animations[0].index === 0 && r.animations[1].index === 1, 'indexes');

  // 20. Video index independent of animation index
  d = makeDoc([makeAnimation(0)], [makeVideo(4), makeVideo(4)]);
  r = TF.freezeAt(d, 1000);
  check(r.videos[0].index === 0 && r.videos[1].index === 1, 'video indexes');

  // 21. Empty-string selector doc
  d = { querySelectorAll: function () { return []; }, getAnimations: function () { return []; } };
  r = TF.freezeAt(d, 42);
  check(r.animationCount === 0 && r.videoCount === 0, 'selector doc empty');

  // 22. getAnimations returns non-array is ignored, falls back to array
  var a12 = makeAnimation(0);
  d = {
    getAnimations: function () { return null; },
    animations: [a12],
    videos: []
  };
  r = TF.freezeAt(d, 100);
  check(a12.currentTime === 100, 'non-array fallback works');

  // 23. Video time conversion exact at zero
  var v7 = makeVideo(4);
  d = makeDoc([], [v7]);
  r = TF.freezeAt(d, 0);
  check(v7.currentTime === 0, 'video zero time');

  // 24. Very large time
  var a13 = makeAnimation(0);
  d = makeDoc([a13], []);
  r = TF.freezeAt(d, 1e12);
  check(a13.currentTime === 1e12, 'large time');

  // 25. Repeated call does not keep state
  var a14 = makeAnimation(0);
  d = makeDoc([a14], []);
  TF.freezeAt(d, 100);
  TF.freezeAt(d, 200);
  check(a14.currentTime === 200, 'second call wins');

  // summary
  var total = passed + failed;
  if (failed === 0) {
    console.log('SUMMARY: PASS (' + passed + '/' + total + ')');
  } else {
    console.log('SUMMARY: FAIL (' + failed + ' failed of ' + total + ')');
  }
})();
