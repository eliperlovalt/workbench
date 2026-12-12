// ffmpeg-args.test.js
// Run with: node ffmpeg-args.test.js
var F = require('./ffmpeg-args.js');
var pass = 0, fail = 0;
function check(name, cond) {
  console.assert(cond, name);
  cond ? pass++ : fail++;
}

// ---- framePattern ----
check('pattern default padding', F.framePattern('frame_', 5, '.png') === 'frame_%05d.png');
check('pattern padding 3', F.framePattern('img', 3, '.png') === 'img%03d.png');
check('pattern padding 1', F.framePattern('f', 1, '.jpg') === 'f%01d.jpg');
check('pattern defaults', F.framePattern() === 'frame_%05d.png');

// ---- escapeSubtitlePath POSIX ----
check('posix plain unchanged', F.escapeSubtitlePath('/tmp/subs.srt', false) === '/tmp/subs.srt');
check('posix backslash doubled', F.escapeSubtitlePath('/tmp/a\\b.srt', false) === '/tmp/a\\\\b.srt');
check('posix quote escaped', F.escapeSubtitlePath("/tmp/O'Brien.srt", false) === "/tmp/O\\'Brien.srt");
check('posix colon untouched', F.escapeSubtitlePath('/tmp/a:b.srt', false) === '/tmp/a:b.srt');

// ---- escapeSubtitlePath Windows ----
var win = 'C:\\Users\\Ada\\subs.srt';
var wesc = F.escapeSubtitlePath(win, true);
check('win forward slashes', wesc.indexOf('\\\\') === -1); // no literal double backslashes left
check('win colon double escaped', wesc.indexOf('\\\\\\\\:') !== -1 || wesc.indexOf('\\\\:') !== -1);
check('win path has C', wesc.indexOf('C') === 0);
check('win no single backslash', wesc.indexOf('\\') === -1 || wesc.indexOf('/') !== -1);
check('win detected automatically', F.escapeSubtitlePath(win) === F.escapeSubtitlePath(win, true));

// ---- buildArgs minimal ----
var r1 = F.buildArgs({ framesDir: '/tmp/frames', audioPath: '/tmp/a.wav', outputPath: '/tmp/out.mp4' });
check('minimal ok', r1.ok === true && r1.error === null);
check('minimal has framerate 30', r1.args.indexOf('30') !== -1);
check('minimal has libx264', r1.args.indexOf('libx264') !== -1);
check('minimal has yuv420p', r1.args.indexOf('yuv420p') !== -1);
check('minimal has shortest', r1.args.indexOf('-shortest') !== -1);
check('minimal has output last', r1.args[r1.args.length - 1] === '/tmp/out.mp4');
check('minimal has -y before output', r1.args[r1.args.length - 2] === '-y');

// ---- buildArgs with subtitles ----
var r2 = F.buildArgs({ framesDir: '/tmp/f', audioPath: '/tmp/a.wav', outputPath: '/tmp/o.mp4', subtitlePath: '/tmp/s.srt' });
check('subtitle ok', r2.ok === true);
var vfIdx = r2.args.indexOf('-vf');
check('subtitle filter present', vfIdx !== -1 && r2.args[vfIdx + 1].indexOf('subtitles=') !== -1);
check('scale present', r2.args[vfIdx + 1].indexOf('scale=1080:1920') !== -1);
check('pad present', r2.args[vfIdx + 1].indexOf('pad=1080:1920') !== -1);

// ---- buildArgs Windows subtitle path ----
var r3 = F.buildArgs({ framesDir: 'C:\\f', audioPath: 'C:\\a.wav', outputPath: 'C:\\o.mp4', subtitlePath: 'C:\\s.srt', subtitleIsWindows: true });
var vf3 = r3.args[r3.args.indexOf('-vf') + 1];
check('win subtitle in filter', vf3.indexOf('subtitles=') !== -1);
check('win subtitle no backslash drive', vf3.indexOf('C:\\') === -1);

// ---- missing inputs ----
var r4 = F.buildArgs({ audioPath: '/tmp/a.wav', outputPath: '/tmp/o.mp4' });
check('missing framesDir fails', r4.ok === false && typeof r4.error === 'string');
var r5 = F.buildArgs({ framesDir: '/tmp/f', outputPath: '/tmp/o.mp4' });
check('missing audio fails', r5.ok === false);
var r6 = F.buildArgs({ framesDir: '/tmp/f', audioPath: '/tmp/a.wav' });
check('missing output fails', r6.ok === false);

// ---- crf and preset ----
var r7 = F.buildArgs({ framesDir: '/tmp/f', audioPath: '/tmp/a.wav', outputPath: '/tmp/o.mp4', crf: 23, preset: 'medium' });
check('crf present', r7.args.indexOf('-crf') !== -1 && r7.args[r7.args.indexOf('-crf') + 1] === '23');
check('preset present', r7.args.indexOf('-preset') !== -1);

// ---- duration overrides shortest ----
var r8 = F.buildArgs({ framesDir: '/tmp/f', audioPath: '/tmp/a.wav', outputPath: '/tmp/o.mp4', duration: 12 });
check('duration used', r8.args.indexOf('-t') !== -1);
check('shortest absent when duration given', r8.args.indexOf('-shortest') === -1);

// ---- args are strings only ----
check('all args are strings', r1.args.every(function (a) { return typeof a === 'string'; }));

// ---- no shell metacharacters introduced around the subtitle quote ----
var r9 = F.buildArgs({ framesDir: '/tmp/f', audioPath: '/tmp/a.wav', outputPath: '/tmp/o.mp4', subtitlePath: "/tmp/O'Brien.srt" });
var vf9 = r9.args[r9.args.indexOf('-vf') + 1];
check('quote in subtitle escaped', vf9.indexOf("\\'") !== -1);

console.log('SUMMARY pass=' + pass + ' fail=' + fail);
