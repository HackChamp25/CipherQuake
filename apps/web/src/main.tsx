import '@fontsource-variable/sofia-sans-extra-condensed'
import '@fontsource/b612/400.css'
import '@fontsource/b612/700.css'
import '@fontsource/fira-mono/400.css'
import './styles/base.css'
import './styles/hub.css'
import './styles/museum.css'
import './styles/simulator.css'
import './styles/shaker.css'
import './styles/bunker.css'
import './styles/epicentre.css'
import './styles/learn.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from './components/Layout.tsx'
import { BunkerPage } from './pages/Bunker.tsx'
import { StartPage } from './pages/Start.tsx'
import { WordsPage } from './pages/Words.tsx'
import { EpicentrePage } from './pages/Epicentre.tsx'
import { ExhibitPage } from './pages/Exhibit.tsx'
import { HubPage } from './pages/Hub.tsx'
import { MuseumPage } from './pages/Museum.tsx'
import { NotFoundPage } from './pages/NotFound.tsx'
import { ShakerPage } from './pages/Shaker.tsx'
import { SimulatorPage } from './pages/Simulator.tsx'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')
createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HubPage />} />
          <Route path="start" element={<StartPage />} />
          <Route path="words" element={<WordsPage />} />
          <Route path="epicentre" element={<EpicentrePage />} />
          <Route path="bunker" element={<BunkerPage />} />
          <Route path="shaker" element={<ShakerPage />} />
          <Route path="simulator" element={<SimulatorPage />} />
          <Route path="museum" element={<MuseumPage />} />
          <Route path="museum/:id" element={<ExhibitPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
