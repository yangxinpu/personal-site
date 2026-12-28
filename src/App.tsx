import { useEffect, useState } from 'react'
import { RouterProvider } from 'react-router'
import { router } from './router'
import { siteConfig } from './config'
import logoUrl from './assets/images/logo.png'
import catUrl from './assets/images/cat.webp'

function preloadImages(urls: string[]) {
  return Promise.all(
    urls.map(
      (src) =>
        new Promise<void>((resolve) => {
          const image = new Image()
          image.onload = () => resolve()
          image.onerror = () => resolve()
          image.src = src
        }),
    ),
  )
}

function App() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    void preloadImages([logoUrl, catUrl, ...siteConfig.technologies.map((technology) => technology.logo)]).then(() => setReady(true))
  }, [])

  if (!ready) return null

  return <RouterProvider router={router} />
}

export default App
