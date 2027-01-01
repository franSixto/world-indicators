import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geologica/wght.css'
import './styles.css'
import { MIRROR } from '@/components/liquid-glass/engine'
import { App } from './App'

// The rim takes each new reflection at once. Fading between two makes the kit read pixels back
// from the GPU for every glass, which stalls the frame it happens on.
MIRROR.fade = 0

createRoot(document.getElementById('root')!).render(<App />)
