// GENERATED LAYOUT START (do not edit, see design.py)
const L = {"sweep": [67, 68], "finalSweep": [49, 79], "sec": [95, 114, 200], "cols": [[55, 370, 90], [150, 370, 90], [245, 370, 90]], "final": [94, 105], "hour": [163, 28], "colon": [192, 28], "minute": [200, 28], "cardYear": [35, 158, 320], "wish": {"en": [18, 286], "pt": [31, 286], "es": [12, 286]}, "burst": [[11, 43], [215, 65], [105, 267], [207, 245], [1, 233], [111, 27]], "aodHour": [73, 181], "aodMinute": [209, 181]}
const F = {"sec": ["font/sec/0.png", "font/sec/1.png", "font/sec/2.png", "font/sec/3.png", "font/sec/4.png", "font/sec/5.png", "font/sec/6.png", "font/sec/7.png", "font/sec/8.png", "font/sec/9.png"], "val": ["font/val/0.png", "font/val/1.png", "font/val/2.png", "font/val/3.png", "font/val/4.png", "font/val/5.png", "font/val/6.png", "font/val/7.png", "font/val/8.png", "font/val/9.png"], "tag": ["font/tag/0.png", "font/tag/1.png", "font/tag/2.png", "font/tag/3.png", "font/tag/4.png", "font/tag/5.png", "font/tag/6.png", "font/tag/7.png", "font/tag/8.png", "font/tag/9.png"], "year": ["font/year/0.png", "font/year/1.png", "font/year/2.png", "font/year/3.png", "font/year/4.png", "font/year/5.png", "font/year/6.png", "font/year/7.png", "font/year/8.png", "font/year/9.png"], "aod": ["font/aod/0.png", "font/aod/1.png", "font/aod/2.png", "font/aod/3.png", "font/aod/4.png", "font/aod/5.png", "font/aod/6.png", "font/aod/7.png", "font/aod/8.png", "font/aod/9.png"], "sweep": ["sweep/main_0.png", "sweep/main_1.png", "sweep/main_2.png", "sweep/main_3.png", "sweep/main_4.png", "sweep/main_5.png", "sweep/main_6.png", "sweep/main_7.png", "sweep/main_8.png"], "finalSweep": ["sweep/final_0.png", "sweep/final_1.png", "sweep/final_2.png", "sweep/final_3.png", "sweep/final_4.png", "sweep/final_5.png", "sweep/final_6.png", "sweep/final_7.png", "sweep/final_8.png"], "bg": {"en": "bg/en.png", "pt": "bg/pt.png", "es": "bg/es.png"}, "finalBg": "bg/final.png", "cardBg": "bg/card.png", "aodBg": "bg/aod.png", "colon": "font/colon.png", "final": ["final/1.png", "final/2.png", "final/3.png", "final/4.png", "final/5.png", "final/6.png", "final/7.png", "final/8.png", "final/9.png", "final/10.png"], "burst": [["burst/0_0.png", "burst/0_1.png", "burst/0_2.png", "burst/0_3.png", "burst/0_4.png", "burst/0_5.png", "burst/0_6.png", "burst/0_7.png", "burst/0_8.png"], ["burst/1_0.png", "burst/1_1.png", "burst/1_2.png", "burst/1_3.png", "burst/1_4.png", "burst/1_5.png", "burst/1_6.png", "burst/1_7.png", "burst/1_8.png"], ["burst/2_0.png", "burst/2_1.png", "burst/2_2.png", "burst/2_3.png", "burst/2_4.png", "burst/2_5.png", "burst/2_6.png", "burst/2_7.png", "burst/2_8.png"]], "wish": {"en": "wish/en.png", "pt": "wish/pt.png", "es": "wish/es.png"}}
// GENERATED LAYOUT END

const NORMAL = hmUI.show_level.ONLY_NORMAL
const AOD = hmUI.show_level.ONLY_AOD
const TICK_MS = 100
const CARD_MINUTES = 10  // how long the midnight title card stays up
const AWAKE_FROM = 60    // seconds before midnight when the screen stops sleeping

function img(pos, src, show_level = NORMAL) {
  return hmUI.createWidget(hmUI.widget.IMG, { x: pos[0], y: pos[1], src, show_level })
}

function number(pos, font, h_space) {
  return hmUI.createWidget(hmUI.widget.TEXT_IMG, {
    x: pos[0],
    y: pos[1],
    w: pos[2],
    font_array: font,
    h_space,
    align_h: hmUI.align.CENTER_H,
    text: '0',
    show_level: NORMAL
  })
}

function time(digits, hourAt, minuteAt, space, show_level) {
  hmUI.createWidget(hmUI.widget.IMG_TIME, {
    hour_zero: 1,
    hour_startX: hourAt[0],
    hour_startY: hourAt[1],
    hour_array: digits,
    hour_space: space,
    hour_align: hmUI.align.LEFT,
    minute_zero: 1,
    minute_startX: minuteAt[0],
    minute_startY: minuteAt[1],
    minute_array: digits,
    minute_space: space,
    minute_align: hmUI.align.LEFT,
    minute_follow: 0,
    show_level
  })
}

const pad = n => (n < 10 ? '0' : '') + n

// Date.UTC on wall-clock fields: only the difference matters, so no time zone
function secondsLeft(c) {
  return (Date.UTC(c.year + 1, 0, 1)
    - Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second)) / 1000
}

// VIBRATE scenes. On a real Bip 6 both keep pulsing until stopped, unlike the
// docs: a tap is cut after its first pulse, the midnight pulses after 10 s.
const TAP = 25
const TAP_STEPS = 2  // ticks; 1 is barely noticeable, no stop gives a double tap
const PARTY = 9
const PARTY_SECONDS = 10

// A watch that refuses to vibrate must not stop the countdown
function vibrator() {
  let sensor = null
  const attempt = fn => { try { fn() } catch (e) { console.log('vibrate', e) } }
  attempt(() => { sensor = hmSensor.createSensor(hmSensor.id.VIBRATE) })
  const stop = () => attempt(() => sensor && sensor.stop())
  return {
    stop,
    buzz(scene) {
      stop()  // start() is ignored until the previous one is stopped
      attempt(() => { if (sensor) { sensor.scene = scene; sensor.start() } })
    }
  }
}

function countdown(lang) {
  const bg = img([0, 0], F.bg[lang])
  const bursts = [0, 1, 2].map(i => img(L.burst[i], F.burst[i][0]))
  const sweep = img(L.sweep, F.sweep[0])
  const sec = number(L.sec, F.sec, 4)
  const cols = L.cols.map(pos => number(pos, F.val, 2))
  const finalSweep = img(L.finalSweep, F.finalSweep[0])
  const digit = img(L.final, F.final[9])
  const cardYear = number(L.cardYear, F.year, 4)
  const wish = img(L.wish[lang], F.wish[lang])

  const scenes = {
    main: { bg: F.bg[lang], show: [sweep, sec, ...cols] },
    final: { bg: F.finalBg, show: [finalSweep, digit] },
    card: { bg: F.cardBg, show: [...bursts, cardYear, wish] }
  }
  const all = [...bursts, sweep, sec, ...cols, finalSweep, digit, cardYear, wish]

  const vibrate = vibrator()
  const clock = hmSensor.createSensor(hmSensor.id.TIME)
  let id = null
  let scene = ''
  let last = ''
  let step = 0
  let awake = false
  let party = false
  let spark = 0

  function setScene(name) {
    if (name === scene) return
    scene = name
    bg.setProperty(hmUI.prop.SRC, scenes[name].bg)
    all.forEach(w => w.setProperty(hmUI.prop.VISIBLE, scenes[name].show.indexOf(w) >= 0))
  }

  // Staggered bursts, each hopping to its other spot and next colour as it restarts
  function fireworks() {
    const frames = F.burst[0].length
    bursts.forEach((w, i) => {
      const t = spark + i * 3
      const round = Math.floor(t / frames)
      const [x, y] = L.burst[i + 3 * (round % 2)]
      w.setProperty(hmUI.prop.MORE, { x, y, src: F.burst[(round + i) % F.burst.length][t % frames] })
    })
    spark++
  }

  function tick() {
    const left = secondsLeft(clock)
    const now = `${clock.year} ${left}`  // left alone repeats from year to year
    const fresh = now !== last
    step = fresh ? 0 : Math.min(step + 1, F.sweep.length - 1)
    last = now

    if (clock.month === 1 && clock.day === 1 && clock.hour === 0 && clock.minute < CARD_MINUTES) {
      if (fresh) cardYear.setProperty(hmUI.prop.TEXT, `${clock.year}`)
      if (scene === 'final') {  // only when crossing midnight
        party = true
        vibrate.buzz(PARTY)
      } else if (party && clock.minute * 60 + clock.second >= PARTY_SECONDS) {
        party = false
        vibrate.stop()
      }
      fireworks()
      setScene('card')
      return
    }

    // ask once: keep the screen on through midnight and into the title card
    if (left <= AWAKE_FROM && !awake && hmSetting.setBrightScreen) {
      awake = true
      hmSetting.setBrightScreen(left + 30)
    }

    const final = left <= 10
    if (fresh) {
      if (final) {
        vibrate.buzz(TAP)
        digit.setProperty(hmUI.prop.SRC, F.final[left - 1])
      } else {
        sec.setProperty(hmUI.prop.TEXT, pad(left % 60))
        cols[0].setProperty(hmUI.prop.TEXT, `${Math.floor(left / 86400)}`)
        cols[1].setProperty(hmUI.prop.TEXT, pad(Math.floor(left / 3600) % 24))
        cols[2].setProperty(hmUI.prop.TEXT, pad(Math.floor(left / 60) % 60))
      }
    }
    if (final && step === TAP_STEPS) vibrate.stop()
    if (final) finalSweep.setProperty(hmUI.prop.SRC, F.finalSweep[step])
    else sweep.setProperty(hmUI.prop.SRC, F.sweep[step])
    setScene(final ? 'final' : 'main')
  }

  function start() {
    if (id !== null || hmSetting.getScreenType() === hmSetting.screen_type.AOD) return
    awake = false
    tick()
    id = timer.createTimer(TICK_MS, TICK_MS, tick)
  }

  function stop() {
    if (id === null) return
    timer.stopTimer(id)
    vibrate.stop()
    id = null
  }

  start()
  hmUI.createWidget(hmUI.widget.WIDGET_DELEGATE, { resume_call: start, pause_call: stop })
}

WatchFace({
  build() {
    // hmSetting.getLanguage() index: 3 es-ES, 15 pt-PT, 20 pt-BR; the rest get English
    const lang = { 3: 'es', 15: 'pt', 20: 'pt' }[hmSetting.getLanguage()] || 'en'

    countdown(lang)
    time(F.tag, L.hour, L.minute, 2, NORMAL)
    img(L.colon, F.colon)

    // always-on display: no timer runs there, so it shows the time
    img([0, 0], F.aodBg, AOD)
    time(F.aod, L.aodHour, L.aodMinute, 4, AOD)
  }
})
