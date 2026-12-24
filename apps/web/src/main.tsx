import '@fontsource-variable/sofia-sans-extra-condensed'
import '@fontsource/b612/400.css'
import '@fontsource/b612/700.css'
import '@fontsource/fira-mono/400.css'
import './styles/base.css'
import './styles/hub.css'
import './styles/museum.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from './components/Layout.tsx'
import { ExhibitPage } from './pages/Exhibit.tsx'
import { HubPage } from './pages/Hub.tsx'
import { MuseumPage } from './pages/Museum.tsx'
import { NotFoundPage } from './pages/NotFound.tsx'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')
createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HubPage />} />
          <Route path="museum" element={<MuseumPage />} />
          <Route path="museum/:id" element={<ExhibitPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
