// ffmpeg-args.js
// Plain ES2015. No dependencies. Browser script tag and Node.
// Builds argument ARRAYS, never shell strings. The caller passes the array to spawn/execFile.

(function (root) {
  'use strict';

  // ---- subtitle path escaping ----
  // FFmpeg's filtergraph parser unescapes once, then the subtitles filter's own
  // argument parser unescapes again. On Windows a drive-letter colon and backslashes
  // are eaten by the first pass and the colon is read as an option separator.
  // The tested working form is forward slashes with the colon escaped twice: C\\:/path.
  // On POSIX, backslashes are literal filename characters and must be escaped for both
  // parsers, so each backslash is doubled.
  function escapeSubtitlePath(p, isWindows) {
    if (typeof p !== 'string' || p.length === 0) return p;
    if (isWindows === undefined) {
      isWindows = /^[A-Za-z]:[\\/]/.test(p);
    }
    if (isWindows) {
      // Normalize separators to forward slashes, then escape the colon twice.
      var s = p.replace(/\\/g, '/');
      // Escape single quotes for the filtergraph, then the drive colon.
      s = s.replace(/'/g, "\\'");
      s = s.replace(/:/g, '\\\\:');
      return s;
    }
    // POSIX: double each backslash, escape single quotes, leave colon alone.
    var t = p.replace(/\\/g, '\\\\');
    t = t.replace(/'/g, "\\'");
    return t;
  }

  // ---- frame sequence pattern ----
  // FFmpeg's image2 demuxer accepts a printf-style pattern like frame_%05d.png.
  // The caller supplies prefix, padding, and extension; this function assembles
  // the pattern without %d if start and end are known, or with %0Nd otherwise.
  function framePattern(prefix, padding, ext) {
    prefix = prefix === undefined ? 'frame_' : prefix;
    padding = padding === undefined ? 5 : padding;
    ext = ext === undefined ? '.png' : ext;
    var padStr = String(padding);
    return prefix + '%0' + padStr + 'd' + ext;
  }

  // ---- argument builder ----
  // Order: input frames, input audio, video filter, video codec options, audio codec,
  // output options, output path. Each element is one argv entry.
  function buildArgs(opts) {
    opts = opts || {};
    if (!opts.framesDir || !opts.audioPath || !opts.outputPath) {
      return { args: [], ok: false, error: 'framesDir, audioPath, outputPath required' };
    }
    var args = [];

    // Input 0: frame sequence.
    var pattern = opts.framePattern || framePattern(opts.prefix, opts.padding, opts.ext);
    args.push('-framerate', String(opts.fps === undefined ? 30 : opts.fps));
    args.push('-i', opts.framesDir.replace(/[\\/]+$/, '') + '/' + pattern);

    // Input 1: WAV.
    args.push('-i', opts.audioPath);

    // Video filter: scale to 1080x1920, then burn subtitles if given.
    var vf = ['scale=1080:1920:force_original_aspect_ratio=decrease', 'pad=1080:1920:(ow-iw)/2:(oh-ih)/2'];
    if (opts.subtitlePath) {
      var esc = escapeSubtitlePath(opts.subtitlePath, opts.subtitleIsWindows);
      // Quote the path inside the filtergraph so spaces and commas do not split it.
      vf.push("subtitles='" + esc + "'");
    }
    args.push('-vf', vf.join(','));

    // Video codec: H.264, yuv420p for broad player compatibility.
    args.push('-c:v', 'libx264');
    args.push('-pix_fmt', 'yuv420p');
    if (opts.crf !== undefined) args.push('-crf', String(opts.crf));
    else if (opts.bitrate !== undefined) args.push('-b:v', String(opts.bitrate));
    if (opts.preset) args.push('-preset', String(opts.preset));

    // Duration: cap to the audio or the frames, whichever the caller wants.
    // Default: shortest, so a short WAV does not leave a frozen tail.
    if (opts.duration !== undefined) args.push('-t', String(opts.duration));
    else args.push('-shortest');

    // Audio codec.
    args.push('-c:a', 'aac');
    if (opts.audioBitrate) args.push('-b:a', String(opts.audioBitrate));

    // Fast start for web playback.
    args.push('-movflags', '+faststart');

    // Overwrite output.
    args.push('-y', opts.outputPath);

    return { args: args, ok: true, error: null };
  }

  var api = {
    buildArgs: buildArgs,
    escapeSubtitlePath: escapeSubtitlePath,
    framePattern: framePattern
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FfmpegArgs = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
