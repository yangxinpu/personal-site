import { useEffect, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'
import { siteConfig, type PortfolioItem } from './config'
import 'lenis/dist/lenis.css'
import './App.css'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

function App() {
  const rootRef = useRef<HTMLDivElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const lenisRef = useRef<Lenis | null>(null)
  const [activeService, setActiveService] = useState(siteConfig.services[0].id)
  const [selectedItem, setSelectedItem] = useState<PortfolioItem | null>(null)

  useEffect(() => {
    document.title = `${siteConfig.name} — ${siteConfig.role}`
    document.querySelector('meta[name="description"]')?.setAttribute('content', siteConfig.description)
    const lenis = new Lenis({ autoRaf: true, anchors: true })
    lenisRef.current = lenis
    lenis.on('scroll', ScrollTrigger.update)

    return () => {
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    const previousOverflow = document.body.style.overflow

    if (selectedItem) {
      if (!dialog?.open) dialog?.showModal()
    } else if (dialog?.open) {
      dialog.close()
    }

    if (selectedItem) {
      lenisRef.current?.stop()
      document.body.style.overflow = 'hidden'
    } else {
      lenisRef.current?.start()
    }

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [selectedItem])

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const hero = rootRef.current?.querySelector<HTMLVideoElement>('.showreel-video')
    if (!hero) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !motion.matches) void hero.play().catch(() => {})
      else hero.pause()
    }, { threshold: 0.1 })
    const pauseMotion = () => {
      if (motion.matches) {
        rootRef.current?.querySelectorAll('video').forEach((video) => video.pause())
      } else {
        const box = hero.getBoundingClientRect()
        if (box.bottom > 0 && box.top < window.innerHeight) void hero.play().catch(() => {})
      }
    }
    observer.observe(hero)
    motion.addEventListener('change', pauseMotion)
    return () => {
      observer.disconnect()
      motion.removeEventListener('change', pauseMotion)
    }
  }, [])

  useGSAP(
    () => {
      const media = gsap.matchMedia()

      media.add('(prefers-reduced-motion: no-preference)', () => {
        // 首屏以同一时间线出现，避免内容各自播放导致节奏零散。
        gsap.from('.hero-title .title-line', {
          yPercent: 110,
          rotate: 2,
          duration: 1.25,
          stagger: 0.12,
          ease: 'power4.out',
        })
        gsap.from('.hero-description', {
          y: 18,
          opacity: 0,
          duration: 0.9,
          delay: 0.5,
          stagger: 0.1,
          ease: 'power3.out',
        })
        gsap.from('.showreel', {
          y: 60,
          opacity: 0,
          duration: 1.3,
          delay: 0.3,
          ease: 'power3.out',
        })

        // 中文按字拆分；进入视口时统一揭示，重新换行后自动清理旧动画。
        gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((heading) => {
          SplitText.create(heading, {
            type: 'chars',
            smartWrap: false,
            onSplit(split) {
              return gsap.from(split.chars, {
                yPercent: 60,
                opacity: 0,
                duration: 0.85,
                stagger: 0.025,
                ease: 'power3.out',
                scrollTrigger: {
                  trigger: heading,
                  start: 'top 88%',
                  once: true,
                },
              })
            },
          })
        })

        gsap.to('.showreel-art', {
          yPercent: 12,
          scale: 1.12,
          ease: 'none',
          scrollTrigger: {
            trigger: '.showreel',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1,
          },
        })

        gsap.utils.toArray<HTMLElement>('.project-column').forEach((column) => {
          gsap.from(column.querySelectorAll('.project-card'), {
            y: 70,
            opacity: 0,
            duration: 1,
            stagger: 0.16,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: column,
              start: 'top 90%',
              once: true,
            },
          })
        })
      })

      media.add('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
        const cursor = cursorRef.current
        const root = rootRef.current
        if (!cursor || !root) return

        const moveX = gsap.quickTo(cursor, 'x', { duration: 0.4, ease: 'power3.out' })
        const moveY = gsap.quickTo(cursor, 'y', { duration: 0.4, ease: 'power3.out' })
        const move = (event: PointerEvent) => {
          moveX(event.clientX)
          moveY(event.clientY)
          const target = event.target instanceof Element ? event.target : null
          const card = target?.closest<HTMLElement>('[data-cursor]')
          const interactive = target?.closest('a, button, summary')
          const dark = target?.closest('.dark-section, .showreel')
          cursor.classList.toggle('is-card', Boolean(card))
          cursor.classList.toggle('is-link', Boolean(interactive) && !card)
          cursor.classList.toggle('on-dark', Boolean(dark) && !card)
          cursor.classList.add('is-visible')
          cursor.dataset.label = card?.dataset.cursor || ''
        }
        const hide = () => cursor.classList.remove('is-visible')
        root.addEventListener('pointermove', move)
        document.addEventListener('pointerleave', hide)
        window.addEventListener('blur', hide)

        const magnets = gsap.utils.toArray<HTMLElement>('[data-magnetic]')
        const listeners = magnets.map((button) => {
          const enter = (event: PointerEvent) => {
            const box = button.getBoundingClientRect()
            gsap.to(button, {
              x: (event.clientX - box.left - box.width / 2) * 0.18,
              y: (event.clientY - box.top - box.height / 2) * 0.18,
              duration: 0.35,
              ease: 'power3.out',
              overwrite: true,
            })
          }
          const leave = () => gsap.to(button, {
            x: 0,
            y: 0,
            duration: 0.7,
            ease: 'elastic.out(1, 0.5)',
            overwrite: true,
          })
          button.addEventListener('pointermove', enter)
          button.addEventListener('pointerleave', leave)
          return { button, enter, leave }
        })

        return () => {
          root.removeEventListener('pointermove', move)
          document.removeEventListener('pointerleave', hide)
          window.removeEventListener('blur', hide)
          listeners.forEach(({ button, enter, leave }) => {
            button.removeEventListener('pointermove', enter)
            button.removeEventListener('pointerleave', leave)
          })
        }
      })

      return () => media.revert()
    },
    { scope: rootRef },
  )

  return (
    <div ref={rootRef} className="site-shell">
      <a className="skip-link" href="#main">跳到主要内容</a>
      <div ref={cursorRef} className="custom-cursor" aria-hidden="true">
        <span className="cursor-dot" />
        <span className="cursor-arrow">↗</span>
      </div>

      <main id="main">
        <section className="hero-section page-container" id="top">
          <h1 className="hero-title">
            {siteConfig.hero.title.map((line) => (
              <span className="title-mask" key={line}><span className="title-line">{line}</span></span>
            ))}
          </h1>
          <p className="hero-description">{siteConfig.hero.description}</p>
        </section>

        <section className="showreel-wrapper page-container" aria-label="创意开发展示">
          <a className="showreel" href="#works" data-cursor="探索">
            <div className="showreel-media">
              <img className="showreel-art" src={siteConfig.hero.image} alt={siteConfig.hero.imageAlt} fetchPriority="high" />
              <video
                className="showreel-video showreel-art"
                src={siteConfig.hero.video}
                poster={siteConfig.hero.image}
                muted
                loop
                playsInline
                preload="auto"
                aria-hidden="true"
                onLoadedData={(event) => { event.currentTarget.dataset.ready = 'true' }}
              />
              <div className="showreel-shade" />
            </div>
            <div className="showreel-content">
              <h2>{siteConfig.hero.mediaTitle.map((line) => <span key={line}>{line}</span>)}</h2>
              <p>{siteConfig.hero.mediaDescription}</p>
              <span className="showreel-link">探索我的作品<span className="round-arrow">↗</span></span>
            </div>
          </a>
        </section>

        <section id="services" className="services-section page-container">
          <div className="section-intro">
            <h2 className="section-title" data-reveal>我能做什么</h2>
            <p>{siteConfig.introduction}</p>
          </div>
          <div className="service-list">
            {siteConfig.services.map((service, index) => (
              <div
                key={service.id}
                id={`service-${service.id}`}
                className={`service-item${activeService === service.id ? ' is-active' : ''}`}
              >
                <button
                  className="service-trigger"
                  type="button"
                  aria-expanded={activeService === service.id}
                  aria-controls={`service-content-${service.id}`}
                  onClick={() => setActiveService(activeService === service.id ? '' : service.id)}
                >
                  <span className="service-number">0{index + 1}</span>
                  <h3>{service.title}</h3>
                  <span className="service-toggle" aria-hidden="true" />
                </button>
                <div id={`service-content-${service.id}`} className="service-collapse" inert={activeService !== service.id}>
                  <div className="service-collapse-inner">
                    <div className="service-content">
                      <p>{service.description}</p>
                      <div className="service-bottom">
                        <div className="service-tags">{service.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
                        <a href="#contact" className="text-action">聊聊你的项目<span className="round-arrow">↗</span></a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="technology-section">
            <p>把想法变成现实的工具</p>
            <div className="technology-grid">
              {siteConfig.technologies.map((technology) => <span key={technology}>{technology}</span>)}
            </div>
          </div>
        </section>

        <section id="works" className="works-section dark-section">
          <div className="work-container">
            <div className="works-heading">
              <h2 className="section-title" data-reveal>做过的<br />一些项目。</h2>
              <p>从想法到落地，<br />每一个作品都是一次认真探索。</p>
            </div>
            <div className="project-grid">
              {[0, 1].map((column) => (
                <div className="project-column" key={column}>
                  {siteConfig.projects.filter((_, index) => index % 2 === column).map((project) => (
                    <button
                      className="project-card"
                      key={project.title}
                      type="button"
                      data-cursor="查看"
                      onClick={() => setSelectedItem(project)}
                      onPointerEnter={(event) => {
                        if (window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
                          void event.currentTarget.querySelector('video')?.play().catch(() => {})
                        }
                      }}
                      onPointerLeave={(event) => event.currentTarget.querySelector('video')?.pause()}
                      onFocus={(event) => {
                        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                          void event.currentTarget.querySelector('video')?.play().catch(() => {})
                        }
                      }}
                      onBlur={(event) => event.currentTarget.querySelector('video')?.pause()}
                    >
                      <div className="project-image">
                        <img src={project.image} alt={project.imageAlt} loading="lazy" decoding="async" />
                        {project.video && (
                          <video
                            src={project.video}
                            muted
                            loop
                            playsInline
                            preload="none"
                            aria-hidden="true"
                            onLoadedData={(event) => { event.currentTarget.dataset.ready = 'true' }}
                          />
                        )}
                        <span className="project-hover-art" aria-hidden="true" />
                      </div>
                      <div className="project-caption">
                        <div className="project-title-row"><h3>{project.title}</h3><span>{project.category}</span></div>
                        <p>{project.summary}</p>
                      </div>
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <a className="pill-button outline-button works-contact" href="#contact" data-magnetic>下一个作品，与你一起<span>↗</span></a>
          </div>
        </section>

        <section id="about" className="about-section page-container">
          <div className="about-heading">
            <h2 className="section-title" data-reveal>{siteConfig.about.title[0]}<br />{siteConfig.about.title[1]}</h2>
            <div className="about-copy">
              <p>{siteConfig.about.description}</p>
              <a className="text-action" href={`mailto:${siteConfig.email}`}>认识一下<span className="round-arrow">↗</span></a>
            </div>
          </div>
          <div className="about-values">
            {siteConfig.about.values.map((value) => (
              <div key={value.label}><span>{value.value}</span><p>{value.label}</p></div>
            ))}
          </div>
        </section>

        <section id="notes" className="notes-section dark-section">
          <div className="page-container">
            <div className="notes-heading">
              <h2 className="section-title" data-reveal>想法与日常</h2>
              <p>一些关于开发、设计，<br />以及生活的记录。</p>
            </div>
            <div className="notes-grid">
              {siteConfig.articles.map((article) => (
                <button className="note-card" key={article.title} type="button" data-cursor="阅读" onClick={() => setSelectedItem(article)}>
                  <div className="note-image"><img src={article.image} alt={article.imageAlt} loading="lazy" decoding="async" /></div>
                  <span className="note-category">{article.category}</span>
                  <h3>{article.title}</h3>
                  <p>{article.summary}</p>
                  <time>{article.year}</time>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="contact-section page-container">
          <h2 data-reveal>{siteConfig.contact.title[0]}<br />{siteConfig.contact.title[1]}</h2>
          <p>{siteConfig.contact.description}</p>
          <a className="pill-button contact-button" href={`mailto:${siteConfig.email}`} data-magnetic>{siteConfig.contact.button}<span>↗</span></a>
        </section>
      </main>

      <footer className="site-footer page-container">
        <div className="footer-top">
          <a className="footer-email" href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>
          <div className="footer-location">
            <span>{siteConfig.role}</span><p>{siteConfig.location}</p>
            {siteConfig.available && <span className="availability"><span />{siteConfig.availability}</span>}
          </div>
          <div className="footer-socials">
            {siteConfig.socialLinks.map((social) => <a key={social.label} href={social.url} target="_blank" rel="noreferrer">{social.label}<span>↗</span></a>)}
          </div>
        </div>
        <div className="footer-bottom">
          <a className="wordmark" href="#top">{siteConfig.name}<span className="wordmark-dot" /></a>
          <span>© {new Date().getFullYear()} {siteConfig.name}</span>
          <a className="back-top" href="#top">回到顶部<span>↑</span></a>
        </div>
      </footer>

      <dialog
        ref={dialogRef}
        className="detail-dialog"
        aria-labelledby="detail-title"
        data-lenis-prevent
        onCancel={() => setSelectedItem(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setSelectedItem(null)
        }}
      >
        {selectedItem && (
          <article className="detail-content">
            <div className="detail-toolbar"><span>{selectedItem.category} / {selectedItem.year}</span><button className="detail-close" type="button" onClick={() => setSelectedItem(null)}>关闭<span>×</span></button></div>
            <h2 id="detail-title">{selectedItem.title}</h2>
            <p className="detail-summary">{selectedItem.summary}</p>
            <img className="detail-image" src={selectedItem.image} alt={selectedItem.imageAlt} />
            {selectedItem.stack && <div className="detail-stack">{selectedItem.stack.map((technology) => <span key={technology}>{technology}</span>)}</div>}
            {selectedItem.sections.map((section) => <section className="detail-section" key={section.heading}><h3>{section.heading}</h3><p>{section.text}</p></section>)}
            {selectedItem.link && <a className="pill-button" href={selectedItem.link} target="_blank" rel="noreferrer">前往 GitHub<span>↗</span></a>}
          </article>
        )}
      </dialog>
    </div>
  )
}

export default App
