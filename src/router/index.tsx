import { createBrowserRouter, Navigate } from 'react-router'
import Cyberpunk from '../pages/cyberpunk/index.ts'

export const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <Navigate to="/home" replace />,
    },
    {
      path: '/home',
      lazy: () => import('../pages/home/route'),
      HydrateFallback: () => null,
    },
    {
      path: '/cyberpunk',
      element: <Cyberpunk />,
    },
  ],
  {
    basename: import.meta.env.BASE_URL.replace(/\/$/, ''),
  },
)
