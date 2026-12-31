import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { gsap } from 'gsap'
import { districtAt, districts, landmarks, spawn, type Position, type Settings, type Site } from './layout'
import { boundaryNotice } from './airspace'
import type { Flight } from './flight'
import './nightport.css'

const CityScene = lazy(() => import('./CityScene'))
type Phase = 'INITIAL' | 'LOADING' | 'INTRO' | 'READY' | 'ERROR'
class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
export default function Nightport() {
  const control = useRef<Flight | null>(null),
    card = useRef<HTMLElement>(null)
  const [phase, setPhase] = useState<Phase>('INITIAL'),
    [progress, setProgress] = useState(0),
    [attempt, retry] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [inside, setInside] = useState<Site | null>(null)
  const [position, setPosition] = useState<Position>(spawn),
    [locked, setLocked] = useState(false)
  const [settings, setSettings] = useState<Settings>(() => ({
    low: matchMedia('(pointer:coarse)').matches,
    rain: true,
    sensitivity: 1,
  }))
  const [time, setTime] = useState('22:48')
  const ready = phase === 'READY',
    active = ready && !settingsOpen
  const district = districts[inside?.district ?? districtAt(position.x, position.z)]
  const boundary = active && !inside ? boundaryNotice(position) : null
  const dock =
    active && !inside
      ? landmarks.find((s) => Math.hypot(position.x - s.x, position.z - s.z) < 35 && position.y < s.h + 8)
      : undefined
  const onControl = useCallback((w: Flight | null) => {
    control.current = w
  }, [])
  const onProgress = useCallback((value: number) => {
    setPhase('LOADING')
    setProgress(value)
  }, [])
  const onReady = useCallback(() => setPhase('INTRO'), []),
    onError = useCallback(() => setPhase('ERROR'), [])
  useEffect(() => {
    if (phase !== 'INTRO') return
    const timer = setTimeout(
      () => setPhase('READY'),
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1450,
    )
    return () => clearTimeout(timer)
  }, [phase])
  useEffect(() => {
    const start = Date.now()
    const timer = setInterval(() => {
      const mins = (22 * 60 + 48 + Math.floor((Date.now() - start) / 8000)) % 1440
      setTime(String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0'))
    }, 1000)
    const lock = () => setLocked(!!document.pointerLockElement)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false)
    }
    document.addEventListener('pointerlockchange', lock)
    window.addEventListener('keydown', escape)
    return () => {
      clearInterval(timer)
      document.removeEventListener('pointerlockchange', lock)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  useEffect(() => {
    if (!settingsOpen || !card.current) return
    const animation = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? null
      : gsap.fromTo(card.current, { opacity: 0, x: 10 }, { opacity: 1, x: 0, duration: 0.2 })
    return () => {
      animation?.kill()
    }
  }, [settingsOpen])
  function go(s: Site, enter = false) {
    setInside(enter ? s : null)
    setSettingsOpen(false)
    control.current?.go(s, enter)
  }
  function explore() {
    setSettingsOpen(false)
    control.current?.enable(true)
    control.current?.lock()
  }
  return (
    <main
      className="neon-city"
      data-state={phase === 'READY' ? (settingsOpen ? 'SETTINGS' : 'EXPLORING') : phase}
    >
      <div className="nc-world">
        <SceneBoundary key={attempt} onError={onError}>
          <Suspense fallback={null}>
            <CityScene
              active={active}
              settings={settings}
              inside={inside}
              onControl={onControl}
              onMove={setPosition}
              onProgress={onProgress}
              onReady={onReady}
              onError={onError}
            />
          </Suspense>
        </SceneBoundary>
      </div>
      <header className="nc-header">
        <Link to="/home" className="nc-brand" aria-label="NEON CITY · 返回主页">
          <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
            <path fill="currentColor" d="M2 27V12l6-7v15l10-16h6L10 27H2Zm15 0L30 6v14l-5 7h-8Z" />
          </svg>
          <strong>NEON CITY</strong>
        </Link>
        <nav aria-label="城市导航">
          <button disabled={!ready} aria-pressed={!settingsOpen} onClick={explore}>
            EXPLORE
          </button>
          <button disabled={!ready} aria-pressed={settingsOpen} onClick={() => setSettingsOpen((v) => !v)}>
            SETTINGS
          </button>
        </nav>
      </header>
      {phase !== 'READY' && (
        <section className={'nc-arrival ' + (phase === 'INTRO' ? 'nc-intro' : '')} role="status">
          {phase === 'ERROR' ? (
            <>
              <h1>城市连接中断</h1>
              <p>请确认浏览器已启用 WebGL 2，再重新连接。</p>
              <button
                onClick={() => {
                  setProgress(0)
                  setPhase('INITIAL')
                  retry((a) => a + 1)
                }}
              >
                重新连接
              </button>
            </>
          ) : (
            <>
              <small>{phase === 'INTRO' ? 'TIDAL DOCK / 起飞空域' : 'CITY LINK'}</small>
              <h1>{phase === 'INTRO' ? '欢迎来到霓虹城' : '接入霓虹城'}</h1>
              {phase !== 'INTRO' && (
                <>
                  <progress max={100} value={progress} />
                  <span>{progress}%</span>
                </>
              )}
            </>
          )}
        </section>
      )}
      {ready && (
        <>
          <aside className="nc-status">
            <small>
              <i /> {inside ? 'HANGAR' : district.en}
            </small>
            <h1>{inside?.name ?? district.name}</h1>
            <dl>
              <dt>坐标</dt>
              <dd>
                {position.x.toFixed(0)} / {position.y.toFixed(1)} / {position.z.toFixed(0)}
              </dd>
              <dt>天气</dt>
              <dd>{inside ? '室内' : settings.rain ? '夜雨' : '薄雾'}</dd>
              <dt>当地时间</dt>
              <dd>{time}</dd>
              <dt>状态</dt>
              <dd>{settingsOpen ? '悬停' : locked ? '飞船驾驶' : '自由飞行'}</dd>
            </dl>
            {boundary && (
              <p className="nc-boundary-notice">
                {boundary.distance === 0
                  ? '已到达' + boundary.label
                  : '距' + boundary.label + ' ' + Math.ceil(boundary.distance) + ' m'}
              </p>
            )}
            {inside && <button onClick={() => go(inside)}>驶离机库 ↗</button>}
            {dock && <button onClick={() => go(dock, true)}>驶入{dock.name}机库 ↗</button>}
          </aside>
          {active && (
            <div className="nc-aim" aria-hidden="true">
              ＋
            </div>
          )}
          {settingsOpen && (
            <aside ref={card} role="dialog" aria-label="SETTINGS" className="nc-panel">
              <div className="nc-panel-head">
                <h2>探索设置</h2>
                <button aria-label="关闭面板" onClick={() => setSettingsOpen(false)}>
                  ×
                </button>
              </div>
              <div className="nc-choices">
                <label>
                  低画质
                  <input
                    type="checkbox"
                    checked={settings.low}
                    onChange={(e) => setSettings({ ...settings, low: e.target.checked })}
                  />
                </label>
                <label>
                  城市降雨
                  <input
                    type="checkbox"
                    checked={settings.rain}
                    onChange={(e) => setSettings({ ...settings, rain: e.target.checked })}
                  />
                </label>
                <label>
                  视角灵敏度{' '}
                  <input
                    type="range"
                    min=".4"
                    max="2"
                    step=".1"
                    value={settings.sensitivity}
                    onChange={(e) => setSettings({ ...settings, sensitivity: +e.target.value })}
                  />
                </label>
              </div>
            </aside>
          )}
          <footer className="nc-footer">
            <div>
              <b>WASD</b> 移动 <b>鼠标</b> 环视 <b>Shift</b> 加速 <b>Space / C</b> 升降 <b>Esc</b> 释放
            </div>
            <span>拖动转向 · 点击锁定鼠标</span>
          </footer>
          {active && (
            <div className="nc-touch" aria-label="飞船驾驶控制">
              {[
                ['KeyA', '←'],
                ['KeyW', '↑'],
                ['KeyS', '↓'],
                ['KeyD', '→'],
                ['Space', '上升'],
                ['KeyC', '下降'],
                ['ShiftLeft', '加速'],
              ].map(([code, label]) => (
                <button
                  key={code}
                  aria-label={'驾驶 ' + label}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId)
                    control.current?.press(code, true)
                  }}
                  onLostPointerCapture={() => control.current?.press(code, false)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  )
}
