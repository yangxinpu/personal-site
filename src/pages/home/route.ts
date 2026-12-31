import { siteConfig } from '../../config'
import logoUrl from '../../assets/images/logo.png'
import catUrl from '../../assets/images/cat.webp'
export { default as Component } from './index'

let pending: Promise<void[]> | undefined
export function loader() {
  pending ??= Promise.all(
    [logoUrl, catUrl, ...siteConfig.technologies.map((t) => t.logo)].map(
      (src) =>
        new Promise<void>((resolve) => {
          const image = new Image()
          image.onload = image.onerror = () => resolve()
          image.src = src
        }),
    ),
  )
  return pending
}
