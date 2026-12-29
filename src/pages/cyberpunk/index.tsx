import { useEffect, useRef, useState } from 'react'
import { initCity } from './scene'
import styles from './index.module.css'

function CyberpunkPage() {
  const container = useRef<HTMLDivElement>(null)
  const scene = useRef<ReturnType<typeof initCity> | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    if (!container.current) return
    let fallbackFrame = 0
    try {
      scene.current = initCity(container.current)
    } catch (error) {
      console.error('夜之城 3D 场景初始化失败', error)
      fallbackFrame = requestAnimationFrame(() => setUnavailable(true))
    }
    return () => {
      cancelAnimationFrame(fallbackFrame)
      scene.current?.dispose()
      scene.current = null
    }
  }, [])

  return (
    <main className={styles.page} aria-label="夜之城">
      <div className={styles.viewport} ref={container} />
      <div className={styles.shade} aria-hidden="true" />

      <header className={styles.title}>
        <div className={styles.edition}><span aria-hidden="true" /> 夜之城 / 2077</div>
        <h1>Night City</h1>
        <p>WATSON DISTRICT</p>
      </header>

      {unavailable ? (
        <p className={styles.fallback} role="status">当前浏览器无法启动 3D 场景。请启用 WebGL 2 后重新载入页面。</p>
      ) : (
        <footer className={styles.footer}>
          <div className={styles.location}>
            <p>夜间天际线</p>
            <h2>沃森区 · 望向公司广场</h2>
          </div>

          <div className={styles.controls}>
            <button type="button" className={styles.reset} onClick={() => scene.current?.reset()}>
              <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <path d="M4.2 8a6.2 6.2 0 1 1 .4 5.2M4.1 3.2V8H9" />
              </svg>
              复位视角
            </button>
            <p className={styles.desktopHint}>左键旋转 · 滚轮缩放 · 右键平移</p>
            <p className={styles.touchHint}>单指旋转 · 双指缩放和平移</p>
          </div>
        </footer>
      )}
    </main>
  )
}

export default CyberpunkPage
