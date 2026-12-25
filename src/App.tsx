import { useEffect, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'
import { siteConfig, type PortfolioItem } from './config'
import 'lenis/dist/lenis.css'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

function App() {
  const rootRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const lenisRef = useRef<Lenis | null>(null)
  const [expandedServices, setExpandedServices] = useState<string[]>([siteConfig.services[0].id])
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

      media.add({
        desktop: '(min-width: 768px)',
        reducedMotion: '(prefers-reduced-motion: reduce)',
      }, (context) => {
        if (!context.conditions?.desktop) return
        const main = rootRef.current!.querySelector<HTMLElement>('.service-main')!
        const list = main.querySelector<HTMLElement>('.service-list')!
        const items = gsap.utils.toArray<HTMLElement>('.service-item')
        const triggers = items.map((item) => item.querySelector<HTMLButtonElement>('.service-trigger')!)
        const panels = items.map((item) => item.querySelector<HTMLElement>('.service-collapse')!)
        triggers.forEach((trigger) => { trigger.disabled = true })

        let refresh: (() => void) | undefined
        if (context.conditions.reducedMotion) {
          // 减少动态效果时直接呈现完整内容，桌面仍不需要点击标题。
          items.forEach((item, index) => {
            gsap.set(item, { color: '#fff' })
            gsap.set(item.querySelector('.service-fill'), { backgroundColor: '#000' })
            gsap.set(item.querySelectorAll('.service-art, .service-content'), { opacity: 1 })
            gsap.set(item.querySelector('.service-number'), { opacity: 0.5 })
            triggers[index].setAttribute('aria-expanded', 'true')
            panels[index].inert = false
          })
        } else {
          const timelines: gsap.core.Timeline[] = []
          let bounds: { top: number; bottom: number }[] = []
          const measure = () => {
            // 按全部展开时的位置计算触发区间，固定外层高度避免展开时推动后续区块。
            const top = list.getBoundingClientRect().top
            bounds = items.map((item) => {
              const box = item.getBoundingClientRect()
              return { top: box.top - top, bottom: box.bottom - top }
            })
            main.style.height = `${list.offsetHeight}px`
          }
          measure()
          triggers[0].setAttribute('aria-expanded', 'true')
          panels[0].inert = false

          items.forEach((item, index) => {
            // 第一张默认展开，其余卡片随滚动展开或收起。
            if (index === 0) return
            const timeline = gsap.timeline({
              scrollTrigger: {
                trigger: main,
                start: () => `top+=${bounds[index].top} center+=20%`,
                end: () => `top+=${bounds[index].bottom} center+=30%`,
                scrub: 1,
              },
              onUpdate() {
                const expanded = this.progress() > 0.4
                triggers[index].setAttribute('aria-expanded', String(expanded))
                panels[index].inert = !expanded
              },
            })
              .fromTo(item, { color: '#000' }, { color: '#fff', duration: 1 }, 0)
              .fromTo(item.querySelector('.service-fill'), { backgroundColor: '#eee' }, { backgroundColor: '#000', duration: 1 }, 0)
              .fromTo(item.querySelector('.service-art'), { opacity: 0 }, { opacity: 1, duration: 1, ease: 'none' }, 0)
              .fromTo(panels[index], { gridTemplateRows: '0fr' }, { gridTemplateRows: '1fr', duration: 1, ease: 'none' }, 0)
              .fromTo(item.querySelector('.service-content'), { opacity: 0, y: 32 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 0.4)
              .fromTo(item.querySelector('.service-number'), { opacity: 1 }, { opacity: 0.5, duration: 1 }, 0)
            timelines.push(timeline)
          })

          refresh = () => {
            // 刷新前恢复自然高度，测量后还原进度；向上滚动使用同一时间线反向收起。
            const progress = timelines.map((timeline) => timeline.progress())
            timelines.forEach((timeline) => timeline.revert({ kill: false }))
            measure()
            timelines.forEach((timeline, index) => timeline.render(timeline.duration() * progress[index], true, true))
          }
          ScrollTrigger.addEventListener('refreshInit', refresh)
        }

        return () => {
          if (refresh) ScrollTrigger.removeEventListener('refreshInit', refresh)
          main.style.removeProperty('height')
          items.forEach((item, index) => {
            const expanded = item.classList.contains('is-active')
            triggers[index].disabled = false
            triggers[index].setAttribute('aria-expanded', String(expanded))
            panels[index].inert = !expanded
          })
        }
      })

      media.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
        const positions = [
          { xPercent: 28, y: 10, rotation: -9 },
          { xPercent: 0, y: -2, rotation: 0 },
          { xPercent: -24, y: 10, rotation: 9 },
          { xPercent: 16, y: -14, rotation: -20 },
          { xPercent: 3, y: -17, rotation: 20 },
        ]
        // 使用不随卡片变形的容器作为触发点，滚动时从叠放状态展开。
        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: '.client-testimonials',
            start: 'top 90%',
            end: 'top 25%',
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        })
        gsap.utils.toArray<HTMLElement>('.client-testimonial').forEach((card, index) => {
          const position = positions[index] ?? { xPercent: 0, y: 0, rotation: 0 }
          timeline.fromTo(card, {
            xPercent: position.xPercent,
            y: () => position.y * Math.min(window.innerWidth * 0.00625, 10),
            rotation: position.rotation,
          }, {
            xPercent: 0,
            y: 0,
            rotation: 0,
            duration: 1,
            ease: 'none',
          }, index * 0.08)
        })
      })

      media.add('(max-width: 767px) and (prefers-reduced-motion: no-preference)', () => {
        // 手机按卡片各自的滚动进度显示，正文不再单独分行或隐藏。
        gsap.utils.toArray<HTMLElement>('.client-testimonial').forEach((card) => {
          gsap.fromTo(card, { y: 48, opacity: 0 }, {
            y: 0,
            opacity: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: card,
              start: 'top 92%',
              end: 'top 65%',
              scrub: 0.6,
              invalidateOnRefresh: true,
            },
          })
        })
      })

      media.add('(prefers-reduced-motion: no-preference)', (motionContext) => {
        let active = true
        // 逐字弹性入场；媒体入场放在外层，避免和图片磁吸争用 transform。
        const heroText = SplitText.create('.hero-title', { type: 'chars', smartWrap: false })
        gsap.timeline()
          .from(heroText.chars, {
            yPercent: 135,
            rotation: 8,
            opacity: 0,
            duration: 1.1,
            stagger: 0.035,
            ease: 'back.out(1.35)',
          })
          .from('.hero-description', {
            y: 42,
            rotation: 1.5,
            opacity: 0,
            duration: 1.1,
            ease: 'back.out(1.35)',
            clearProps: 'transform,opacity',
          }, 0.42)
          .from('.showreel-wrapper', {
            x: 28,
            y: 125,
            scale: 0.88,
            rotation: -4,
            opacity: 0,
            duration: 1.6,
            ease: 'back.out(1.15)',
            clearProps: 'transform,opacity',
          }, 0.24)
          .from('.showreel-media', {
            scale: 1.34,
            rotation: 3,
            yPercent: 8,
            duration: 1.9,
            ease: 'power4.out',
            clearProps: 'transform',
          }, 0.35)
          .from('.showreel-content h2, .showreel-content p', {
            y: 48,
            rotation: 2,
            opacity: 0,
            duration: 1.05,
            stagger: 0.12,
            ease: 'back.out(1.35)',
            clearProps: 'transform,opacity',
          }, 0.75)

        // 标题按字错开揭示，轻微旋转与回弹让中文入场更自然。
        gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((heading) => {
          SplitText.create(heading, {
            type: 'chars',
            smartWrap: false,
            onSplit(split) {
              return gsap.from(split.chars, {
                yPercent: 135,
                rotation: 8,
                opacity: 0,
                duration: 1.05,
                stagger: 0.03,
                ease: 'back.out(1.5)',
                scrollTrigger: {
                  trigger: heading,
                  start: 'top 88%',
                  once: true,
                },
              })
            },
          })
        })

        // 长文本按实际换行入场；短标签保留原表现，字体和宽度变化时重新分行。
        const textTargets = gsap.utils.toArray<HTMLElement>([
          '[data-reveal-lines]',
          '.service-item:first-child .service-content > p',
          '.technology-section > p',
          '.works-heading > p',
          '.project-caption p',
          '.about-copy > p',
          '.notes-heading > p',
          '.note-card > h3',
          '.note-card > p',
          '.contact-section > p',
        ].join(', '))
        gsap.set(textTargets, { opacity: 0 })
        void document.fonts.ready.then(() => {
          if (!active) return
          motionContext.add(() => {
            textTargets.forEach((text) => {
              gsap.set(text, { clearProps: 'opacity' })
              SplitText.create(text, {
                type: 'lines',
                wordDelimiter: /(?<=[\u4e00-\u9fff，。])(?=[\u4e00-\u9fff])/,
                mask: 'lines',
                autoSplit: true,
                onSplit(split) {
                  return gsap.from(split.lines, {
                    yPercent: 125,
                    rotation: 2,
                    scale: 0.98,
                    opacity: 0,
                    transformOrigin: '0% 100%',
                    duration: 1.1,
                    stagger: 0.11,
                    ease: 'back.out(1.4)',
                    clearProps: 'transform,opacity,transformOrigin',
                    scrollTrigger: {
                      trigger: text,
                      start: 'top 90%',
                      once: true,
                    },
                  })
                },
              })
            })
            gsap.from('.footer-location', {
              y: 36,
              opacity: 0,
              duration: 1,
              ease: 'back.out(1.3)',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: '.footer-location', start: 'top 94%', once: true },
            })
            ScrollTrigger.refresh()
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

        // 每张图片独立进入视口后揭示；外层位移、裁切和内层缩放分别处理。
        gsap.utils.toArray<HTMLElement>('.project-card, .note-card').forEach((card) => {
          const image = card.querySelector<HTMLElement>('[data-magnetic-image]')
          if (!image) return
          gsap.timeline({
            scrollTrigger: {
              trigger: card,
              start: 'top 90%',
              once: true,
            },
          })
            .from(card, {
              y: 65,
              opacity: 0,
              duration: 1.15,
              ease: 'power4.out',
              clearProps: 'transform,opacity',
            }, 0)
            .fromTo(image, {
              clipPath: 'inset(20% 0% 12% 0%)',
            }, {
              clipPath: 'inset(0% 0% 0% 0%)',
              duration: 1.2,
              ease: 'power4.out',
              clearProps: 'clipPath',
            }, 0)
            .from(image.querySelector('[data-image-reveal]'), {
              scale: 1.18,
              duration: 1.5,
              ease: 'power3.out',
            }, 0)
            .from(card.querySelectorAll('.project-title-row, .note-category, :scope > time'), {
              y: 16,
              opacity: 0,
              stagger: 0.04,
              duration: 0.7,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            }, 0.3)
        })
        return () => { active = false }
      })

      media.add('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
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

        // 跟随和回位共用逐帧阻尼，避免切换 tween 时速度突变；每帧只写一次 transform。
        const imageListeners = gsap.utils.toArray<HTMLElement>('[data-magnetic-image]').map((image) => {
          const frame = image.parentElement!
          const position = { x: 0, y: 0, rotationX: 0, rotationY: 0 }
          let pointer: { x: number; y: number } | null = null
          let running = false
          const render = (_time: number, delta: number) => {
            // 读取稳定的父容器，鼠标事件只记录坐标，减少重复布局读取。
            const box = frame.getBoundingClientRect()
            const width = image.offsetWidth || 1
            const height = image.offsetHeight || 1
            const x = pointer ? (pointer.x - box.left) / width : -1
            const y = pointer ? (pointer.y - box.top) / height : -1
            const inside = !dialogRef.current?.open && x >= 0 && x <= 1 && y >= 0 && y <= 1
            const horizontal = inside ? (x - 0.5) * 2 : 0
            const vertical = inside ? (y - 0.5) * 2 : 0
            const blend = 1 - Math.exp(-Math.min(delta, 48) * 0.014)
            position.x += (horizontal * Math.min(width * 0.04, 18) - position.x) * blend
            position.y += (vertical * Math.min(height * 0.03, 14) - position.y) * blend
            position.rotationX += (-vertical * 1.2 - position.rotationX) * blend
            position.rotationY += (horizontal * 1.8 - position.rotationY) * blend

            if (!inside && Object.values(position).every((value) => Math.abs(value) < 0.01)) {
              position.x = position.y = position.rotationX = position.rotationY = 0
              image.style.removeProperty('transform')
              image.style.removeProperty('will-change')
              gsap.ticker.remove(render)
              running = false
              return
            }
            image.style.transform = `translate3d(${position.x}px, ${position.y}px, 0) rotateX(${position.rotationX}deg) rotateY(${position.rotationY}deg)`
          }
          const moveImage = (event: PointerEvent) => {
            pointer = { x: event.clientX, y: event.clientY }
            if (!running) {
              running = true
              image.style.willChange = 'transform'
              gsap.ticker.add(render)
            }
          }
          const leave = () => { pointer = null }
          frame.addEventListener('pointermove', moveImage)
          frame.addEventListener('pointerleave', leave)
          return { image, frame, render, moveImage, leave }
        })
        const resetImages = () => imageListeners.forEach(({ leave }) => leave())
        window.addEventListener('blur', resetImages)

        return () => {
          window.removeEventListener('blur', resetImages)
          listeners.forEach(({ button, enter, leave }) => {
            button.removeEventListener('pointermove', enter)
            button.removeEventListener('pointerleave', leave)
          })
          imageListeners.forEach(({ image, frame, render, moveImage, leave }) => {
            frame.removeEventListener('pointermove', moveImage)
            frame.removeEventListener('pointerleave', leave)
            gsap.ticker.remove(render)
            image.style.removeProperty('transform')
            image.style.removeProperty('will-change')
          })
        }
      })

      // 字体加载会改变中文换行和卡片高度，需要同步刷新滚动区间。
      const refreshLayout = () => ScrollTrigger.refresh()
      document.fonts.addEventListener('loadingdone', refreshLayout)

      return () => {
        document.fonts.removeEventListener('loadingdone', refreshLayout)
        media.revert()
      }
    },
    { scope: rootRef },
  )

  useGSAP(() => {
    if (!selectedItem) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      // 详情正文随弹窗打开入场，每次重新打开都会播放。
      gsap.from('.detail-summary, .detail-section h3, .detail-section p', {
        y: 36,
        rotation: 1.5,
        opacity: 0,
        duration: 0.9,
        stagger: 0.075,
        delay: 0.15,
        ease: 'back.out(1.3)',
        clearProps: 'transform,opacity',
      })
    })
    return () => media.revert()
  }, { scope: dialogRef, dependencies: [selectedItem], revertOnUpdate: true })

  // 语义类名保留给动画选择器，页面样式使用规范的 Tailwind 工具类。
  return (
    <div ref={rootRef} className="site-shell overflow-clip **:data-magnetic-image:origin-center **:data-magnetic-image:backface-hidden">
      <a className="skip-link fixed top-3 left-3 z-100 p-[12px_20px] rounded-lg [background:var(--dark)] text-[white] transform-[translateY(-160%)] focus:transform-none" href="#main">跳到主要内容</a>

      <main id="main">
        <section className="hero-section page-container w-[min(1370px,calc(100%-120px))] mx-auto text-center pt-30 pb-21.5 [@media_(max-width:_1100px)]:w-[calc(100%-80px)] [@media_(max-width:_1100px)]:pt-25 [@media_(max-width:_1100px)]:pb-16.5 [@media_(max-width:_760px)]:w-[calc(100%-44px)] [@media_(max-width:_760px)]:pt-21.25 [@media_(max-width:_760px)]:pb-13.75" id="top">
          <h1 className="hero-title text-[clamp(62px,5.3vw,90px)] font-semibold leading-[1.2] tracking-[-4.5px] [@media_(max-width:_1100px)]:tracking-[-3px] [@media_(max-width:_760px)]:text-[clamp(42px,8.6vw,62px)] [@media_(max-width:_760px)]:tracking-[-2px] [@media_(max-width:_760px)]:leading-[1.35]">
            {siteConfig.hero.title.map((line) => (
              <span className="title-mask block overflow-hidden pb-1.75 [@media_(max-width:_760px)]:pb-0.75" key={line}><span className="title-line block origin-[left_bottom]">{line}</span></span>
            ))}
          </h1>
          <p className="hero-description text-[18px] leading-[1.8] mt-6.25 whitespace-pre-line [@media_(max-width:_760px)]:text-[14px] [@media_(max-width:_760px)]:leading-[1.95] [@media_(max-width:_760px)]:mt-5.5">{siteConfig.hero.description}</p>
        </section>

        <section className="showreel-wrapper page-container w-[min(1370px,calc(100%-120px))] mx-auto perspective-[1100px] [@media_(max-width:_1100px)]:w-[calc(100%-80px)] [@media_(max-width:_760px)]:w-[calc(100%-44px)]" aria-label="创意开发展示">
          <a className="showreel block relative aspect-[1.85] rounded-[28px] overflow-hidden [background:#000] isolate text-[white] [&:hover_.round-arrow]:transform-[rotate(45deg)] [&:hover_.round-arrow]:[background:white] [&:hover_.round-arrow]:text-(--dark) [&:hover_.round-arrow]:border-[white] [@media_(min-width:_1800px)]:aspect-[1.8] [@media_(max-width:_760px)]:aspect-[1.04] [@media_(max-width:_760px)]:rounded-[20px]" href="#works" data-magnetic-image>
            <div className="showreel-media absolute inset-0" data-image-reveal>
              <img className="showreel-art h-[115%] object-cover object-center origin-center [@media_(max-width:_760px)]:object-[63%_center]" src={siteConfig.hero.image} alt={siteConfig.hero.imageAlt} fetchPriority="high" draggable={false} />
              <video
                className="showreel-video showreel-art h-[115%] object-cover object-center origin-center absolute inset-0 w-full opacity-[0] [transition:opacity_0.5s] data-[ready='true']:opacity-[1] [@media_(max-width:_760px)]:object-[63%_center]"
                src={siteConfig.hero.video}
                poster={siteConfig.hero.image}
                muted
                loop
                playsInline
                preload="auto"
                aria-hidden="true"
                onLoadedData={(event) => { event.currentTarget.dataset.ready = 'true' }}
              />
              <div className="showreel-shade absolute inset-0 [background:linear-gradient(90deg,#000c_0%,#0004_51%,#0000_85%)] [@media_(max-width:_760px)]:[background:linear-gradient(90deg,#000b,#0002)]" />
            </div>
            <div className="showreel-content relative z-1 p-[8%_8%] w-[62%] [&_h2]:text-[clamp(36px,4.1vw,66px)] [&_h2]:font-medium [&_h2]:tracking-[-2px] [&_h2]:leading-[1.3] [&_h2_span]:block [&_p]:text-[18px] [&_p]:leading-[1.8] [&_p]:mt-6 [&_p]:text-[#ffffffce] [&_p]:whitespace-pre-line [@media_(max-width:_1100px)]:w-[70%] [@media_(max-width:_1100px)]:p-[8%] [@media_(max-width:_1100px)]:[&_p]:text-[15px] [@media_(max-width:_1100px)]:[&_h2]:text-[44px] [@media_(max-width:_760px)]:w-full [@media_(max-width:_760px)]:p-[12%_9%] [@media_(max-width:_760px)]:[&_h2]:text-[clamp(31px,7.7vw,45px)] [@media_(max-width:_760px)]:[&_h2]:tracking-[-1px] [@media_(max-width:_760px)]:[&_p]:text-[13px] [@media_(max-width:_760px)]:[&_p]:mt-4.25">
              <h2>{siteConfig.hero.mediaTitle.map((line) => <span key={line}>{line}</span>)}</h2>
              <p>{siteConfig.hero.mediaDescription}</p>
              <span className="showreel-link flex items-center gap-4 mt-7.5 text-[14px] [@media_(max-width:_1100px)]:mt-5 [@media_(max-width:_760px)]:text-[12px] [@media_(max-width:_760px)]:mt-6">探索我的作品<span className="round-arrow inline-flex flex-[0_0_37px] items-center justify-center w-9.25 h-9.25 rounded-[50%] [border:1px_solid_currentColor] font-[sans-serif] text-[21px] [transition:transform_0.45s_cubic-bezier(0.34,1.56,0.64,1),background_0.3s,color_0.3s] [@media_(max-width:_760px)]:w-8 [@media_(max-width:_760px)]:h-8 [@media_(max-width:_760px)]:basis-8 [@media_(max-width:_760px)]:text-[18px]">↗</span></span>
            </div>
          </a>
        </section>

        <section id="services" className="services-section page-container w-[min(1370px,calc(100%-120px))] mx-auto pt-33.75 pb-31.25 [@media_(max-width:_1100px)]:w-[calc(100%-80px)] [@media_(max-width:_1100px)]:py-25 [@media_(max-width:_760px)]:w-[calc(100%-44px)] [@media_(max-width:_760px)]:pt-20 [@media_(max-width:_760px)]:pb-20">
          <div className="section-intro grid grid-cols-[1fr_1fr] gap-[12%] [align-items:start] mb-20.75 [&_p]:text-[21px] [&_p]:leading-[1.85] [&_p]:mt-1 [@media_(max-width:_1100px)]:gap-[8%] [@media_(max-width:_1100px)]:mb-15 [@media_(max-width:_1100px)]:[&_p]:text-[18px] [@media_(max-width:_760px)]:grid-cols-[1fr] [@media_(max-width:_760px)]:gap-6.25 [@media_(max-width:_760px)]:mb-9.5 [@media_(max-width:_760px)]:[&_p]:text-[16px] [@media_(max-width:_760px)]:[&_p]:leading-[1.95] [@media_(max-width:_760px)]:[&_p]:max-w-137.5">
            <h2 className="section-title text-[clamp(40px,4.2vw,66px)] font-medium tracking-[-2.3px] leading-[1.3] [@media_(max-width:_760px)]:text-[36px] [@media_(max-width:_760px)]:tracking-[-1px]" data-reveal>我能做什么</h2>
            <p data-reveal-lines>{siteConfig.introduction}</p>
          </div>
          <div className="service-main w-[min(1130px,100%)] mx-auto">
            <div className="service-list flex flex-col gap-2.5">
              {siteConfig.services.map((service, index) => (
                <div
                  key={service.id}
                  id={`service-${service.id}`}
                  className={`service-item relative isolate overflow-hidden p-15 rounded-[20px] text-black [&_.text-action:hover_.round-arrow]:[background:white] [&_.text-action:hover_.round-arrow]:text-black [&_.text-action:hover_.round-arrow]:border-[white] [@media_(min-width:_768px)]:first:text-[white] [@media_(min-width:_768px)]:[&:first-child_.service-fill]:[background:#000] [@media_(min-width:_768px)]:[&:first-child_.service-art]:opacity-[1] [@media_(min-width:_768px)]:[&:first-child_.service-content]:opacity-[1] [@media_(min-width:_768px)]:[&:first-child_.service-number]:opacity-[0.5] [@media_(max-width:_767px)]:p-[clamp(24px,8vw,42px)] [@media_(max-width:_767px)]:[transition:color_0.6s] [@media_(max-width:_767px)]:[&.is-active]:text-[white] [@media_(max-width:_767px)]:[&.is-active_.service-fill]:[background:#000] [@media_(max-width:_767px)]:[&.is-active_.service-art]:opacity-[1] [@media_(max-width:_767px)]:[&.is-active_.service-number]:opacity-[0.5] [@media_(max-width:_767px)]:[&.is-active_.service-collapse]:grid-rows-[1fr] [@media_(max-width:_767px)]:[&.is-active_.service-content]:opacity-[1] [@media_(max-width:_767px)]:[&.is-active_.service-content]:delay-200 ${expandedServices.includes(service.id) ? ' is-active' : ''}`}
                >
                  <div className="service-fill absolute inset-0 z-[-1] pointer-events-none [background:#eee] [@media_(max-width:_767px)]:[transition:background_0.6s]" aria-hidden="true" />
                  <div className="service-art absolute inset-0 z-[-1] pointer-events-none left-[48%] opacity-[0] [background:repeating-linear-gradient(90deg,#0000_0_18px,#0009_19px_29px),radial-gradient(ellipse_at_90%_80%,#b5ecda_0,#00846d_40%,#000_80%)] mask-[linear-gradient(90deg,transparent,#000_45%)] [@media_(max-width:_767px)]:left-[35%] [@media_(max-width:_767px)]:[transition:opacity_0.6s]" aria-hidden="true" />
                  <button
                    className="service-trigger w-full flex items-center justify-between gap-7.5 text-left p-0 disabled:cursor-default [&_h3]:text-[42px] [&_h3]:leading-[1.1] [&_h3]:font-[450] [&_h3]:tracking-[-1.1px] [@media_(max-width:_767px)]:gap-4 [@media_(max-width:_767px)]:[&_h3]:text-[clamp(24px,6.4vw,38px)] [@media_(max-width:_767px)]:[&_h3]:tracking-[-0.5px] [@media_(max-width:_767px)]:[&_h3]:leading-tight"
                    type="button"
                    aria-expanded={expandedServices.includes(service.id)}
                    aria-controls={`service-content-${service.id}`}
                    onClick={() => setExpandedServices((expanded) => expanded.includes(service.id)
                      ? expanded.filter((id) => id !== service.id)
                      : [...expanded, service.id])}
                  >
                    <h3>{service.title}</h3>
                    <span className="service-number text-[26px] font-normal shrink-0 [@media_(max-width:_767px)]:text-[clamp(18px,4vw,24px)] [@media_(max-width:_767px)]:[transition:opacity_0.6s]">0{index + 1}</span>
                  </button>
                  <div id={`service-content-${service.id}`} className="service-collapse grid grid-rows-[1fr] [@media_(max-width:_767px)]:grid-rows-[0fr] [@media_(max-width:_767px)]:[transition:grid-template-rows_0.6s_cubic-bezier(0.22,1,0.36,1)]" inert={!expandedServices.includes(service.id)}>
                    <div className="service-collapse-inner min-h-0 overflow-hidden">
                      <div className="service-content pt-10 opacity-[0] [&_>_p]:max-w-140 [&_>_p]:text-[20px] [&_>_p]:leading-[1.4] [@media_(max-width:_767px)]:pt-7.5 [@media_(max-width:_767px)]:[transition:opacity_0.35s,transform_0.65s_cubic-bezier(0.22,1,0.36,1)] [@media_(max-width:_767px)]:transform-[translateY(28px)] [@media_(max-width:_767px)]:in-[.is-active]:transform-[translateY(0)] [@media_(max-width:_767px)]:[&_>_p]:text-[16px] [@media_(max-width:_767px)]:[&_>_p]:leading-[1.65]">
                        <p>{service.description}</p>
                        <div className="service-bottom flex flex-col items-start gap-6 mt-6">
                          <div className="service-tags flex flex-wrap gap-2.5 [&_span]:p-[7px_14px] [&_span]:rounded-[100px] [&_span]:[border:1px_solid_#ffffff66] [&_span]:text-[12px] [@media_(max-width:_767px)]:gap-1.75 [@media_(max-width:_767px)]:[&_span]:text-[10px] [@media_(max-width:_767px)]:[&_span]:p-[6px_10px]">{service.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
                          <a href="#contact" className="text-action inline-flex items-center gap-4 text-[14px] [&:hover_.round-arrow]:[background:var(--dark)] [&:hover_.round-arrow]:text-[white] [&:hover_.round-arrow]:border-(--dark) [&:hover_.round-arrow]:transform-[rotate(45deg)] [@media_(max-width:_760px)]:text-[12px] [@media_(max-width:_760px)]:gap-3">聊聊你的项目<span className="round-arrow inline-flex flex-[0_0_37px] items-center justify-center w-9.25 h-9.25 rounded-[50%] [border:1px_solid_currentColor] font-[sans-serif] text-[21px] [transition:transform_0.45s_cubic-bezier(0.34,1.56,0.64,1),background_0.3s,color_0.3s] [@media_(max-width:_760px)]:w-8 [@media_(max-width:_760px)]:h-8 [@media_(max-width:_760px)]:basis-8 [@media_(max-width:_760px)]:text-[18px]">↗</span></a>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="technology-section pt-30 text-center [&_>_p]:text-[16px] [&_>_p]:mb-11.5 [&_>_p]:text-(--muted) [@media_(max-width:_760px)]:pt-16.25 [@media_(max-width:_760px)]:[&_>_p]:text-[13px] [@media_(max-width:_760px)]:[&_>_p]:mb-8.25">
            <p>把想法变成现实的工具</p>
            <div className="technology-grid grid grid-cols-[repeat(6,1fr)] gap-7.5 items-center [&_span]:font-['Arial','Noto_Sans_SC',sans-serif] [&_span]:text-[clamp(20px,2.1vw,30px)] [&_span]:font-[650] [&_span]:tracking-[-1px] [@media_(max-width:_1100px)]:gap-4.5 [@media_(max-width:_760px)]:grid-cols-[repeat(3,1fr)] [@media_(max-width:_760px)]:gap-[30px_15px] [@media_(max-width:_760px)]:[&_span]:text-[22px]">
              {siteConfig.technologies.map((technology) => <span key={technology}>{technology}</span>)}
            </div>
          </div>
        </section>

        <section id="works" className="works-section dark-section [background:var(--dark)] text-(--paper) rounded-[70px_70px_0_0] p-[116px_0_110px] [@media_(max-width:_1100px)]:py-23.75 [@media_(max-width:_1100px)]:rounded-[55px_55px_0_0] [@media_(max-width:_760px)]:rounded-[35px_35px_0_0] [@media_(max-width:_760px)]:py-16.25">
          <div className="work-container w-[min(1130px,calc(100%-180px))] mx-auto [@media_(max-width:_1100px)]:w-[calc(100%-110px)] [@media_(max-width:_760px)]:w-[calc(100%-44px)]">
            <div className="works-heading flex items-end justify-between gap-12.5 mb-20.5 [&_.section-title]:text-[clamp(48px,5.2vw,82px)] [&_.section-title]:tracking-[-3px] [&_>_p]:text-[16px] [&_>_p]:leading-[1.8] [&_>_p]:text-[#f3fffbb0] [&_>_p]:pb-2.75 [@media_(max-width:_1100px)]:mb-16.25 [@media_(max-width:_760px)]:items-start [@media_(max-width:_760px)]:flex-col [@media_(max-width:_760px)]:gap-5.5 [@media_(max-width:_760px)]:mb-9 [@media_(max-width:_760px)]:[&_.section-title]:text-[49px] [@media_(max-width:_760px)]:[&_.section-title]:tracking-[-2px] [@media_(max-width:_760px)]:[&_>_p]:text-[13px] [@media_(max-width:_760px)]:[&_>_p]:p-0">
              <h2 className="section-title text-[clamp(40px,4.2vw,66px)] font-medium tracking-[-2.3px] leading-[1.3] [@media_(max-width:_760px)]:text-[36px] [@media_(max-width:_760px)]:tracking-[-1px]" data-reveal>做过的<br />一些项目。</h2>
              <p>从想法到落地，<br />每一个作品都是一次认真探索。</p>
            </div>
            <div className="project-grid grid grid-cols-[1fr_1fr] gap-22.5 [@media_(max-width:_1100px)]:gap-13.75 [@media_(max-width:_760px)]:gap-5">
              {[0, 1].map((column) => (
                <div className="project-column flex flex-col gap-25 nth-2:pt-38.75 [@media_(max-width:_1100px)]:gap-18.75 [@media_(max-width:_1100px)]:nth-2:pt-27.5 [@media_(max-width:_760px)]:gap-10 [@media_(max-width:_760px)]:nth-2:pt-17.5" key={column}>
                  {siteConfig.projects.filter((_, index) => index % 2 === column).map((project) => (
                    <button
                      className="project-card block text-left p-0 w-full perspective-[1000px] [&:hover_video[data-ready='true']]:opacity-[1] [&:focus-visible_video[data-ready='true']]:opacity-[1] [&:hover_.image-media]:transform-[scale(1.035)] [&:focus-visible_.image-media]:transform-[scale(1.035)]"
                      key={project.title}
                      type="button"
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
                      <div className="project-image aspect-[0.81] relative overflow-hidden rounded-[25px] [background:#d4e8dd] isolate [&_img]:h-full [&_img]:object-cover [&_video]:absolute [&_video]:inset-0 [&_video]:w-full [&_video]:h-full [&_video]:object-cover [&_video]:opacity-[0] [&_video]:[transition:opacity_0.4s] [@media_(max-width:_760px)]:rounded-[13px] [@media_(max-width:_760px)]:aspect-[0.73]" data-magnetic-image>
                        <div className="image-reveal absolute inset-0 origin-center" data-image-reveal>
                          <div className="image-media absolute inset-0 [transition:transform_0.6s_cubic-bezier(0.22,1,0.36,1)]">
                            <img src={project.image} alt={project.imageAlt} loading="lazy" decoding="async" draggable={false} />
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
                          </div>
                        </div>
                      </div>
                      <div className="project-caption pt-6.25 [&_p]:mt-2.5 [&_p]:text-[16px] [&_p]:leading-[1.7] [&_p]:text-[#ebf8f0d1] [@media_(max-width:_760px)]:pt-4 [@media_(max-width:_760px)]:[&_p]:text-[12px] [@media_(max-width:_760px)]:[&_p]:leading-[1.9] [@media_(max-width:_760px)]:[&_p]:mt-1.5">
                        <div className="project-title-row flex justify-between items-center gap-4.5 [&_h3]:text-[24px] [&_h3]:font-medium [&_h3]:tracking-[-0.5px] [&_>_span]:text-[11px] [&_>_span]:text-[#d2eee1a8] [@media_(max-width:_760px)]:[&_h3]:text-[18px] [@media_(max-width:_760px)]:[&_>_span]:hidden"><h3>{project.title}</h3><span>{project.category}</span></div>
                        <p>{project.summary}</p>
                      </div>
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <a className="pill-button outline-button works-contact inline-flex items-center justify-center gap-7.5 p-[21px_34px] [background:transparent] text-(--paper) rounded-[100px] text-[17px] leading-[1.2] min-h-16.25 [transition:background_0.3s,color_0.3s] [&:hover]:[background:var(--paper)] [&_>_span]:font-[sans-serif] [&_>_span]:text-[24px] [&_>_span]:[transition:transform_0.35s_cubic-bezier(0.34,1.56,0.64,1)] [&:hover_>_span]:transform-[translate(3px,-3px)] [border:1px_solid_#f0fff766] [&:hover]:text-(--dark) mt-23.75 [@media_(max-width:_760px)]:mt-13.25 [@media_(max-width:_760px)]:text-[13px] [@media_(max-width:_760px)]:p-[19px_25px] [@media_(max-width:_760px)]:min-h-15 [@media_(max-width:_760px)]:gap-5.75" href="#contact" data-magnetic>下一个作品，与你一起<span>↗</span></a>
          </div>
        </section>

        <section id="clients" className="clients-section [--clients-unit:2.66667vw] relative pt-[calc(var(--clients-unit)*8)] mb-[calc(var(--clients-unit)*8)] [background:#fff] text-black [@media_(min-width:_768px)]:[--clients-unit:min(0.625vw,10px)] [@media_(min-width:_768px)]:pt-[calc(var(--clients-unit)*15)] [@media_(min-width:_768px)]:mb-[calc(var(--clients-unit)*15)] [@media_(min-width:_768px)]:rounded-[calc(var(--clients-unit)*8)]" aria-labelledby="clients-title">
          <div className="clients-container px-[calc(var(--clients-unit)*1.5)] [@media_(min-width:_768px)]:max-w-[1600px] [@media_(min-width:_768px)]:mx-auto [@media_(min-width:_768px)]:px-[calc(var(--clients-unit)*24)]">
            <h2 id="clients-title" className="clients-title m-[0_0_calc(var(--clients-unit)*4)] font-[Arial,'Noto_Sans_SC',sans-serif] text-[calc(var(--clients-unit)*4.5)] font-medium leading-none tracking-[-0.02em] text-center [@media_(min-width:_768px)]:mb-[calc(var(--clients-unit)*12)] [@media_(min-width:_768px)]:text-[calc(var(--clients-unit)*8)]">{siteConfig.testimonials.title}</h2>
            <div className="client-testimonials grid gap-[calc(var(--clients-unit)*0.8)] relative [@media_(min-width:_768px)]:flex [@media_(min-width:_768px)]:flex-wrap [@media_(min-width:_768px)]:justify-center [@media_(min-width:_768px)]:items-start [@media_(min-width:_768px)]:mx-[calc(var(--clients-unit)*-10)]">
              {siteConfig.testimonials.items.map((testimonial) => (
                <figure className="client-testimonial m-0 p-[calc(var(--clients-unit)*3)] [background:#f1f3fa] rounded-[calc(var(--clients-unit)*0.8)] overflow-hidden even:[background:#e3f5f3] [@media_(min-width:_768px)]:relative [@media_(min-width:_768px)]:z-1 [@media_(min-width:_768px)]:shrink-0 [@media_(min-width:_768px)]:w-[calc(var(--clients-unit)*40)] [@media_(min-width:_768px)]:p-[calc(var(--clients-unit)*5)] [@media_(min-width:_768px)]:[border:4px_solid_white] [@media_(min-width:_768px)]:nth-2:z-0 [@media_(min-width:_768px)]:nth-5:[background:#e3f5f3]" key={testimonial.client}>
                  <svg className="client-quotes block w-[calc(var(--clients-unit)*4)] h-[calc(var(--clients-unit)*2.4)] mb-[calc(var(--clients-unit)*1.6)] [@media_(min-width:_768px)]:mb-[calc(var(--clients-unit)*3.2)]" viewBox="0 0 40 24" fill="none" aria-hidden="true">
                    <g fill="currentColor" opacity="0.1">
                      <path d="M31.25 0a8.7 8.7 0 0 1 6.18 2.6A9 9 0 0 1 40 8.87l-.01.43c-.23 8.6-5.37 13.4-15.7 14.7h-.08a.65.65 0 0 1-.61-.45.7.7 0 0 1 .22-.74c2.8-2.1 4.21-3.91 4.38-5.63a8.8 8.8 0 0 1-5.35-5.8 9 9 0 0 1 1.39-7.82 8.7 8.7 0 0 1 7-3.56M3.75 1.6A8.66 8.66 0 0 1 15.3 2.97a9 9 0 0 1 2.22 5.89l-.02.43c-.22 8.6-5.36 13.4-15.7 14.7h-.08a.65.65 0 0 1-.6-.45.7.7 0 0 1 .22-.73c2.8-2.11 4.2-3.92 4.38-5.64a8.8 8.8 0 0 1-4.68-4.14A9 9 0 0 1 3.75 1.59" />
                    </g>
                  </svg>
                  <blockquote className="client-quote m-0 text-[calc(var(--clients-unit)*2)] leading-[1.4] tracking-[-0.01em] [&::before]:[content:'“'] [&::after]:[content:'”'] [@media_(min-width:_768px)]:text-[calc(var(--clients-unit)*1.8)]">{testimonial.quote}</blockquote>
                  <div className="client-divider w-[calc(var(--clients-unit)*6)] h-px my-[calc(var(--clients-unit)*2.4)] [background:currentColor] opacity-[0.2]" aria-hidden="true" />
                  <figcaption className="client-name flex items-center min-h-[calc(var(--clients-unit)*4)] text-[calc(var(--clients-unit)*2.8)] font-[650] tracking-[-0.04em]">{testimonial.client}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section id="about" className="about-section page-container w-[min(1370px,calc(100%-120px))] mx-auto py-[145px_130px] [@media_(max-width:_1100px)]:w-[calc(100%-80px)] [@media_(max-width:_760px)]:w-[calc(100%-44px)] [@media_(max-width:_760px)]:py-20">
          <div className="about-heading grid grid-cols-[1fr_0.9fr] gap-[12%] [align-items:start] [&_.section-title]:text-[clamp(35px,3.5vw,54px)] [@media_(max-width:_1100px)]:gap-[7%] [@media_(max-width:_760px)]:grid-cols-[1fr] [@media_(max-width:_760px)]:gap-7.5 [@media_(max-width:_760px)]:[&_.section-title]:text-[36px]">
            <h2 className="section-title text-[clamp(40px,4.2vw,66px)] font-medium tracking-[-2.3px] leading-[1.3] [@media_(max-width:_760px)]:text-[36px] [@media_(max-width:_760px)]:tracking-[-1px]" data-reveal>{siteConfig.about.title[0]}<br />{siteConfig.about.title[1]}</h2>
            <div className="about-copy [&_p]:text-[19px] [&_p]:leading-[1.95] [&_p]:whitespace-pre-line [&_.text-action]:mt-8 [@media_(max-width:_1100px)]:[&_p]:text-[17px] [@media_(max-width:_760px)]:[&_p]:text-[15px] [@media_(max-width:_760px)]:[&_.text-action]:mt-5.5">
              <p>{siteConfig.about.description}</p>
              <a className="text-action inline-flex items-center gap-4 text-[14px] [&:hover_.round-arrow]:[background:var(--dark)] [&:hover_.round-arrow]:text-[white] [&:hover_.round-arrow]:border-(--dark) [&:hover_.round-arrow]:transform-[rotate(45deg)] [@media_(max-width:_760px)]:text-[12px] [@media_(max-width:_760px)]:gap-3" href={`mailto:${siteConfig.email}`}>认识一下<span className="round-arrow inline-flex flex-[0_0_37px] items-center justify-center w-9.25 h-9.25 rounded-[50%] [border:1px_solid_currentColor] font-[sans-serif] text-[21px] [transition:transform_0.45s_cubic-bezier(0.34,1.56,0.64,1),background_0.3s,color_0.3s] [@media_(max-width:_760px)]:w-8 [@media_(max-width:_760px)]:h-8 [@media_(max-width:_760px)]:basis-8 [@media_(max-width:_760px)]:text-[18px]">↗</span></a>
            </div>
          </div>
          <div className="about-values mt-22.5 grid grid-cols-[repeat(4,1fr)] gap-11.25 pt-11 [border-top:1px_solid_var(--line)] [&_>_div_>_span]:text-[clamp(42px,4.8vw,72px)] [&_>_div_>_span]:font-[450] [&_>_div_>_span]:tracking-[-2px] [&_>_div_>_span]:leading-[1.2] [&_p]:text-[14px] [&_p]:mt-4.5 [&_p]:text-(--muted) [@media_(max-width:_760px)]:mt-11.25 [@media_(max-width:_760px)]:pt-7.5 [@media_(max-width:_760px)]:grid-cols-[1fr_1fr] [@media_(max-width:_760px)]:gap-[38px_20px] [@media_(max-width:_760px)]:[&_>_div_>_span]:text-[46px] [@media_(max-width:_760px)]:[&_p]:text-[12px] [@media_(max-width:_760px)]:[&_p]:mt-3">
            {siteConfig.about.values.map((value) => (
              <div key={value.label}><span>{value.value}</span><p>{value.label}</p></div>
            ))}
          </div>
        </section>

        <section id="notes" className="notes-section dark-section [background:var(--dark)] text-(--paper) rounded-[60px_60px_0_0] py-[95px_104px] [@media_(max-width:_760px)]:py-16.25 [@media_(max-width:_760px)]:rounded-[35px_35px_0_0]">
          <div className="page-container w-[min(1370px,calc(100%-120px))] mx-auto [@media_(max-width:_1100px)]:w-[calc(100%-80px)] [@media_(max-width:_760px)]:w-[calc(100%-44px)]">
            <div className="notes-heading flex items-end justify-between gap-7.5 mb-13.25 [&_p]:text-[15px] [&_p]:leading-[1.85] [&_p]:text-[#e8fff1a8] [@media_(max-width:_760px)]:flex-col [@media_(max-width:_760px)]:items-start [@media_(max-width:_760px)]:gap-5 [@media_(max-width:_760px)]:mb-7.5 [@media_(max-width:_760px)]:[&_p]:text-[13px]">
              <h2 className="section-title text-[clamp(40px,4.2vw,66px)] font-medium tracking-[-2.3px] leading-[1.3] [@media_(max-width:_760px)]:text-[36px] [@media_(max-width:_760px)]:tracking-[-1px]" data-reveal>想法与日常</h2>
              <p>一些关于开发、设计，<br />以及生活的记录。</p>
            </div>
            <div className="notes-grid grid grid-cols-[repeat(3,1fr)] gap-9 [@media_(max-width:_1100px)]:gap-6 [@media_(max-width:_760px)]:grid-cols-[1fr] [@media_(max-width:_760px)]:gap-9.5">
              {siteConfig.articles.map((article) => (
                <button className="note-card p-0 text-left min-w-0 perspective-[1000px] [&_h3]:mt-2.5 [&_h3]:font-medium [&_h3]:text-[23px] [&_h3]:tracking-[-0.5px] [&_p]:mt-3 [&_p]:text-[13px] [&_p]:leading-[1.85] [&_p]:text-[#e0f3e8b3] [&_time]:block [&_time]:mt-5 [&_time]:text-[11px] [&_time]:text-[#e0f3e880] [&:hover_.image-media]:transform-[scale(1.035)] [&:focus-visible_.image-media]:transform-[scale(1.035)] [@media_(max-width:_1100px)]:[&_h3]:text-[20px] [@media_(max-width:_760px)]:[&_h3]:text-[23px] [@media_(max-width:_760px)]:[&_time]:mt-3.75" key={article.title} type="button" onClick={() => setSelectedItem(article)}>
                  <div className="note-image aspect-[1.48] relative rounded-[18px] overflow-hidden [background:#aac5ba] [&_img]:h-full [&_img]:object-cover [@media_(max-width:_760px)]:aspect-[1.65] [@media_(max-width:_760px)]:rounded-[15px]" data-magnetic-image>
                    <div className="image-reveal absolute inset-0 origin-center" data-image-reveal>
                      <div className="image-media absolute inset-0 [transition:transform_0.6s_cubic-bezier(0.22,1,0.36,1)]">
                        <img src={article.image} alt={article.imageAlt} loading="lazy" decoding="async" draggable={false} />
                      </div>
                    </div>
                  </div>
                  <span className="note-category inline-block mt-5.75 text-[11px] text-[#e0f3e8a6] [@media_(max-width:_760px)]:mt-4.25">{article.category}</span>
                  <h3>{article.title}</h3>
                  <p>{article.summary}</p>
                  <time>{article.year}</time>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="contact-section page-container w-[min(1370px,calc(100%-120px))] mx-auto pt-33.75 pb-31.25 text-center [&_h2]:text-[clamp(60px,6.7vw,104px)] [&_h2]:tracking-[-4.5px] [&_h2]:font-medium [&_h2]:leading-[1.28] [&_>_p]:mt-7.5 [&_>_p]:whitespace-pre-line [&_>_p]:text-[17px] [&_>_p]:leading-[1.9] [&_>_p]:text-(--muted) [@media_(max-width:_1100px)]:w-[calc(100%-80px)] [@media_(max-width:_760px)]:w-[calc(100%-44px)] [@media_(max-width:_760px)]:pt-18.75 [@media_(max-width:_760px)]:pb-18.75 [@media_(max-width:_760px)]:[&_h2]:text-[62px] [@media_(max-width:_760px)]:[&_h2]:tracking-[-2px] [@media_(max-width:_760px)]:[&_>_p]:text-[14px] [@media_(max-width:_760px)]:[&_>_p]:mt-6">
          <h2 data-reveal>{siteConfig.contact.title[0]}<br />{siteConfig.contact.title[1]}</h2>
          <p>{siteConfig.contact.description}</p>
          <a className="pill-button contact-button inline-flex items-center justify-center gap-7.5 p-[21px_34px] [background:var(--teal)] text-[white] rounded-[100px] text-[17px] leading-[1.2] min-h-18 [transition:background_0.3s,color_0.3s] [&:hover]:[background:#0b6150] [&_>_span]:font-[sans-serif] [&_>_span]:text-[24px] [&_>_span]:[transition:transform_0.35s_cubic-bezier(0.34,1.56,0.64,1)] [&:hover_>_span]:transform-[translate(3px,-3px)] mt-8.25 px-8.75 [@media_(max-width:_760px)]:mt-7 [@media_(max-width:_760px)]:text-[15px] [@media_(max-width:_760px)]:min-h-16" href={`mailto:${siteConfig.email}`} data-magnetic>{siteConfig.contact.button}<span>↗</span></a>
        </section>
      </main>

      <footer className="site-footer page-container w-[min(1370px,calc(100%-120px))] mx-auto pb-8 [@media_(max-width:_1100px)]:w-[calc(100%-80px)] [@media_(max-width:_760px)]:w-[calc(100%-44px)]">
        <div className="footer-top grid grid-cols-[1.8fr_1fr_0.7fr] gap-12.5 [border-top:1px_solid_var(--line)] py-[49px_65px] [@media_(max-width:_1100px)]:gap-7.5 [@media_(max-width:_1100px)]:grid-cols-[1.5fr_1fr_0.7fr] [@media_(max-width:_760px)]:grid-cols-[1fr_1fr] [@media_(max-width:_760px)]:py-[33px_40px] [@media_(max-width:_760px)]:gap-[34px_25px]">
          <a className="footer-email font-['Arial',sans-serif] text-[clamp(25px,2.6vw,40px)] tracking-[-1.4px] [justify-self:start] [align-self:start] [border-bottom:1px_solid_var(--ink)] pb-1 [transition:color_0.3s] [&:hover]:text-(--teal) [@media_(max-width:_760px)]:col-span-full [@media_(max-width:_760px)]:text-[31px]" href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>
          <div className="footer-location pt-1.25 [&_>_span]:text-[11px] [&_>_span]:text-(--muted) [&_p]:text-[15px] [&_p]:mt-3.75 [&_.availability]:mt-4.5 [@media_(max-width:_760px)]:[&_p]:text-[13px] [@media_(max-width:_760px)]:[&_p]:mt-3">
            <span>{siteConfig.role}</span><p>{siteConfig.location}</p>
            {siteConfig.available && <span className="availability inline-flex gap-2 items-center [&_>_span]:w-1.5 [&_>_span]:h-1.5 [&_>_span]:[background:var(--teal)] [&_>_span]:rounded-[50%] [&_>_span]:[box-shadow:0_0_0_4px_#00846d0c]"><span />{siteConfig.availability}</span>}
          </div>
          <div className="footer-socials flex flex-col gap-3.75 text-[13px] [&_a]:flex [&_a]:items-center [&_a]:justify-between [&_a]:gap-6.25 [&_a_>_span]:text-[18px] [&_a_>_span]:[transition:transform_0.3s] [&_a:hover_>_span]:transform-[translate(2px,-2px)] [@media_(max-width:_760px)]:text-[12px] [@media_(max-width:_760px)]:gap-3.5">
            {siteConfig.socialLinks.map((social) => <a key={social.label} href={social.url} target="_blank" rel="noreferrer">{social.label}<span>↗</span></a>)}
          </div>
        </div>
        <div className="footer-bottom flex items-center justify-between gap-6.25 pt-6 [border-top:1px_solid_var(--line)] [&_.wordmark]:text-[24px] [&_>_span]:text-[11px] [&_>_span]:text-(--muted) [@media_(max-width:_760px)]:gap-2.5 [@media_(max-width:_760px)]:pt-5.5 [@media_(max-width:_760px)]:[&_.wordmark]:text-[22px] [@media_(max-width:_760px)]:[&_>_span]:text-[9px]">
          <a className="wordmark inline-flex items-baseline gap-1.25 text-[31px] font-extrabold tracking-[-2px] [@media_(max-width:_760px)]:text-[27px]" href="#top">{siteConfig.name}<span className="wordmark-dot w-2 h-2 rounded-[50%] [background:var(--teal)]" /></a>
          <span>© {new Date().getFullYear()} {siteConfig.name}</span>
          <a className="back-top text-[11px] text-(--muted) inline-flex items-center gap-5 [&_>_span]:text-[19px] [@media_(max-width:_760px)]:text-[9px] [@media_(max-width:_760px)]:gap-2.25" href="#top">回到顶部<span>↑</span></a>
        </div>
      </footer>

      <dialog
        ref={dialogRef}
        className="detail-dialog [border:0] p-0 [background:var(--paper)] text-(--ink) w-[min(940px,calc(100%-40px))] max-h-[calc(100dvh-60px)] rounded-3xl scrollbar-none [&::-webkit-scrollbar]:hidden backdrop:[background:#000c] backdrop:[backdrop-filter:blur(10px)] [[open]]:animate-[detail-enter_0.4s_cubic-bezier(0.22,1,0.36,1)] [@media_(max-width:_760px)]:w-[calc(100%-24px)] [@media_(max-width:_760px)]:max-h-[calc(100dvh-30px)] [@media_(max-width:_760px)]:rounded-[18px]"
        aria-labelledby="detail-title"
        data-lenis-prevent
        onCancel={() => setSelectedItem(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setSelectedItem(null)
        }}
      >
        {selectedItem && (
          <article className="detail-content p-[40px_70px_65px] [&_h2]:font-medium [&_h2]:text-[62px] [&_h2]:tracking-[-2px] [&_h2]:leading-[1.3] [&_>_.pill-button]:mt-10.5 [@media_(max-width:_760px)]:p-[23px_25px_40px] [@media_(max-width:_760px)]:[&_h2]:text-[42px]">
            <div className="detail-toolbar flex justify-between items-center gap-5 mb-12.5 text-[12px] text-(--muted) [@media_(max-width:_760px)]:mb-7.5 [@media_(max-width:_760px)]:text-[10px]"><span>{selectedItem.category} / {selectedItem.year}</span><button className="detail-close inline-flex items-center gap-4.5 p-[9px_0_9px_12px] [&_span]:font-[sans-serif] [&_span]:text-[25px]" type="button" onClick={() => setSelectedItem(null)}>关闭<span>×</span></button></div>
            <h2 id="detail-title">{selectedItem.title}</h2>
            <p className="detail-summary my-[20px_35px] text-[20px] leading-[1.7] [@media_(max-width:_760px)]:text-[16px] [@media_(max-width:_760px)]:my-[15px_25px]">{selectedItem.summary}</p>
            <img className="detail-image aspect-[1.35] object-cover rounded-[17px] [@media_(max-width:_760px)]:rounded-xl" src={selectedItem.image} alt={selectedItem.imageAlt} />
            {selectedItem.stack && <div className="detail-stack flex flex-wrap gap-2.5 mt-6.25 [&_span]:[border:1px_solid_var(--line)] [&_span]:rounded-[50px] [&_span]:p-[8px_14px] [&_span]:text-[12px]">{selectedItem.stack.map((technology) => <span key={technology}>{technology}</span>)}</div>}
            {selectedItem.sections.map((section) => <section className="detail-section mt-10 [&_h3]:text-[24px] [&_h3]:font-medium [&_p]:text-[16px] [&_p]:leading-loose [&_p]:text-(--muted) [&_p]:mt-4 [@media_(max-width:_760px)]:[&_h3]:text-[21px] [@media_(max-width:_760px)]:[&_p]:text-[14px]" key={section.heading}><h3>{section.heading}</h3><p>{section.text}</p></section>)}
            {selectedItem.link && <a className="pill-button inline-flex items-center justify-center gap-7.5 p-[21px_34px] [background:var(--teal)] text-[white] rounded-[100px] text-[17px] leading-[1.2] min-h-16.25 [transition:background_0.3s,color_0.3s] [&:hover]:[background:#0b6150] [&_>_span]:font-[sans-serif] [&_>_span]:text-[24px] [&_>_span]:[transition:transform_0.35s_cubic-bezier(0.34,1.56,0.64,1)] [&:hover_>_span]:transform-[translate(3px,-3px)]" href={selectedItem.link} target="_blank" rel="noreferrer">前往 GitHub<span>↗</span></a>}
          </article>
        )}
      </dialog>
    </div>
  )
}

export default App
