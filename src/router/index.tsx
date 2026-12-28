import { createBrowserRouter, Navigate } from 'react-router'
import Cyberpunk from '../pages/cyberpunk'
import Home from '../pages/home'

export const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <Navigate to="/home" replace />,
    },
    {
      path: '/home',
      element: <Home />,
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
