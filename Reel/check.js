// Self-check for the countdown: runs watchface/index.js against a stub of the
// watch runtime and drives its timer. `node Reel/check.js` after a build.
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')

const src = fs.readFileSync(path.join(__dirname, 'watchface', 'index.js'), 'utf8')
const used = new Set()
const use = v => [].concat(v).forEach(s => /\.png$/.test(s) && used.add(s))

function run(at, screenType = 1, language = 20, noVibrate = false) {
  const clock = {}
  const set = (year, month, day, hour, minute, second) =>
    Object.assign(clock, { year, month, day, hour, minute, second, format_hour: hour % 12 })
  set(...at)
  const widgets = []
  const timers = {}
  const bright = []
  const buzzes = []
  const vib = { on: false, start() { this.on = true; buzzes.push(this.scene) }, stop() { this.on = false } }
  let delegate
  let nextId = 1
  const names = new Proxy({}, { get: (_, k) => k })
  vm.runInNewContext(src, {
    hmUI: {
      show_level: names, widget: names, align: names,
      prop: { VISIBLE: 'visible', SRC: 'src', TEXT: 'text', MORE: 'more' },
      createWidget(type, opts) {
        const w = { type, visible: true, ...opts, setProperty(p, v) {
          assert(p)
          if (p === 'more') { Object.assign(w, v); use(v.src) } else { w[p] = v; use(v) }
        } }
        Object.values(opts).forEach(use)
        if (type === 'WIDGET_DELEGATE') delegate = opts
        widgets.push(w)
        return w
      }
    },
    hmSensor: { id: names, createSensor(id) {
      if (id !== 'VIBRATE') return clock
      if (noVibrate) throw new Error('no vibrate')
      return vib
    } },
    hmSetting: {
      getLanguage: () => language, getScreenType: () => screenType,
      screen_type: { AOD: 2 }, setBrightScreen: s => bright.push(s)
    },
    timer: {
      createTimer(delay, period, cb) { timers[nextId] = cb; return nextId++ },
      stopTimer(id) { delete timers[id] }
    },
    console: { log() {} },
    WatchFace: def => def.build()
  })
  const tick = () => Object.values(timers).forEach(cb => cb())
  // visible numbers in creation order (sec, days, hours, min), then visible images
  const texts = () => widgets.filter(w => w.type === 'TEXT_IMG' && w.visible).map(w => w.text).join(' ')
  const imgs = () => widgets.filter(w => w.type === 'IMG' && w.visible && w.show_level === 'ONLY_NORMAL').map(w => w.src)
  return { set, tick, texts, imgs, timers, bright, buzzes, vib, delegate: () => delegate }
}

// right on the first frame, before any timer fires
let f = run([2026, 12, 31, 20, 42, 18])
assert.strictEqual(f.texts(), '42 0 03 17')
assert.strictEqual(run([2027, 1, 1, 0, 2, 0]).texts(), '00 364 23 58')
assert.strictEqual(run([2028, 1, 1, 12, 0, 0]).texts(), '00 365 12 00')  // leap year

// the sweep advances, holds on its last frame, and restarts with the second
f.tick()
assert(f.imgs().includes('sweep/main_1.png'))
for (let i = 0; i < 20; i++) f.tick()
assert(f.imgs().includes('sweep/main_8.png'))
f.set(2026, 12, 31, 20, 42, 19)
f.tick()
assert(f.imgs().includes('sweep/main_0.png'))
assert.deepStrictEqual(f.bright, [])

// the last minute: awake through midnight, then 10..1, then the title card
f = run([2026, 12, 31, 23, 58, 59])
assert.deepStrictEqual(f.bright, [])
f.set(2026, 12, 31, 23, 59, 0); f.tick()
f.set(2026, 12, 31, 23, 59, 49); f.tick()
assert.deepStrictEqual(f.bright, [90])
assert.strictEqual(f.texts(), '11 0 00 00')
assert.deepStrictEqual(f.buzzes, [])
for (let s = 50; s < 60; s++) {
  f.set(2026, 12, 31, 23, 59, s); f.tick()
  assert.deepStrictEqual(f.imgs(), ['bg/final.png', 'sweep/final_0.png', `final/${60 - s}.png`, 'font/colon.png'])
  assert(f.vib.on)
  f.tick(); assert(f.vib.on)
  f.tick(); assert(!f.vib.on)  // one short tap
}
f.set(2027, 1, 1, 0, 0, 0); f.tick()
assert.strictEqual(f.texts(), '2027')
assert.deepStrictEqual(f.imgs(), ['bg/card.png',
  'burst/0_0.png', 'burst/1_3.png', 'burst/2_6.png', 'wish/pt.png', 'font/colon.png'])
const seen = new Set()
for (let i = 0; i < 54; i++) { f.tick(); f.imgs().slice(1, 4).forEach(s => seen.add(s)) }
assert.deepStrictEqual(f.buzzes, [...Array(10).fill(25), 9])  // ten taps, one celebration
assert(f.vib.on)
f.set(2027, 1, 1, 0, 0, 9); f.tick(); assert(f.vib.on)
f.set(2027, 1, 1, 0, 0, 10); f.tick(); assert(!f.vib.on)
assert.strictEqual(seen.size, 27)  // every colour and frame plays, clock standing still
f.set(2027, 1, 1, 0, 1, 59); f.tick()
assert.strictEqual(f.imgs()[0], 'bg/card.png')
f.set(2027, 1, 1, 0, 2, 0); f.tick()
assert.strictEqual(f.texts(), '00 364 23 58')

// same seconds left in another year, clock stopped: the year must still update
f = run([2002, 1, 1, 0, 0, 1])
f.set(2025, 1, 1, 0, 0, 1); f.tick()
assert.strictEqual(f.texts(), '2025')

// opening the face on the card doesn't buzz; no vibration support still counts down
assert.deepStrictEqual(run([2027, 1, 1, 0, 1, 0]).buzzes, [])
assert(run([2026, 12, 31, 23, 59, 55], 1, 20, true).imgs().includes('final/5.png'))

// pause stops the timer, resume redraws at once; no timer in always-on
f.delegate().pause_call()
assert.strictEqual(Object.keys(f.timers).length, 0)
f.set(2027, 6, 1, 12, 0, 1)
f.delegate().resume_call()
assert.strictEqual(f.texts(), '59 213 11 59')
assert.strictEqual(Object.keys(f.timers).length, 1)
assert.strictEqual(Object.keys(run([2026, 12, 31, 23, 59, 55], 2).timers).length, 0)

run([2027, 1, 1, 0, 0, 0], 1, 3)
run([2027, 1, 1, 0, 0, 0], 1, 0)
for (const s of used) {
  assert(fs.existsSync(path.join(__dirname, 'assets', 'bip6', s)), `missing asset ${s}`)
}
console.log(`ok, ${used.size} assets referenced`)
