import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import ThemeProvider from './theme/ThemeProvider'
import { initSmoothScroll } from './animation/smoothScroll'

createRoot(document.getElementById('root')!).render(<ThemeProvider><App /></ThemeProvider>)

initSmoothScroll()
