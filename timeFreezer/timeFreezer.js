/* timeFreezer.js
 * Plain ES2015, no dependencies. Exposes TimeFreezer.freezeAt(doc, timeMs).
 * Works against a minimal fake document in tests; in a real browser the
 * document object provides getAnimations() and querySelectorAll().
 */
(function (root) {
  'use strict';

  // ---------- helper: safely call methods ----------
  function call(obj, name, args) {
    if (obj && typeof obj[name] === 'function') {
      try { return obj[name].apply(obj, args || []); } catch (e) { return undefined; }
    }
    return undefined;
  }

  // ---------- algorithm: freeze animations ----------
  // Collect all animations from doc.getAnimations() if present, else from
  // document.animations if that is an array (a common fake). For each, pause
  // it and set its currentTime to timeMs when the property is writable.
  // Time: O(A) where A is the number of animations.
  function freezeAnimations(doc, timeMs) {
    var touched = [];
    var anims = [];
    var fromGetter = call(doc, 'getAnimations', []);
    if (Array.isArray(fromGetter)) { anims = fromGetter; }
    else if (doc && Array.isArray(doc.animations)) { anims = doc.animations; }
    for (var i = 0; i < anims.length; i++) {
      var a = anims[i];
      var entry = { index: i, paused: false, sought: false };
      if (a && typeof a.pause === 'function') {
        try { a.pause(); entry.paused = true; } catch (e) { entry.paused = false; }
      }
      if (a && 'currentTime' in a) {
        try { a.currentTime = timeMs; entry.sought = true; }
        catch (e) { entry.sought = false; }
      }
      touched.push(entry);
    }
    return touched;
  }

  // ---------- algorithm: seek videos ----------
  // Find videos via doc.querySelectorAll('video') when available; otherwise
  // via doc.videos if it is an array. Pause and set currentTime when the
  // element supports it. readyState is reported but not required.
  // Time: O(V) where V is the number of video elements.
  function freezeVideos(doc, timeMs) {
    var touched = [];
    var videos = [];
    var list = call(doc, 'querySelectorAll', ['video']);
    if (list && typeof list.length === 'number') {
      for (var i = 0; i < list.length; i++) { videos.push(list[i]); }
    } else if (doc && Array.isArray(doc.videos)) {
      videos = doc.videos;
    }
    for (var j = 0; j < videos.length; j++) {
      var v = videos[j];
      var entry = { index: j, paused: false, sought: false, readyState: null };
      if (v && typeof v.pause === 'function') {
        try { v.pause(); entry.paused = true; } catch (e) { entry.paused = false; }
      }
      if (v && typeof v === 'object') {
        try { v.currentTime = timeMs / 1000; entry.sought = true; }
        catch (e) { entry.sought = false; }
        if (typeof v.readyState === 'number') { entry.readyState = v.readyState; }
      }
      touched.push(entry);
    }
    return touched;
  }

  // ---------- public ----------
  function freezeAt(doc, timeMs) {
    var t = (typeof timeMs === 'number' && isFinite(timeMs)) ? timeMs : 0;
    var animations = freezeAnimations(doc, t);
    var videos = freezeVideos(doc, t);
    return {
      timeMs: t,
      animationCount: animations.length,
      videoCount: videos.length,
      animations: animations,
      videos: videos
    };
  }

  root.TimeFreezer = { freezeAt: freezeAt };
})(typeof globalThis !== 'undefined' ? globalThis : this);
