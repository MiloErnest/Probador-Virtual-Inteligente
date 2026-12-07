import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { AuthProvider } from '@/auth/AuthContext'
import RequireAuth from '@/auth/RequireAuth'
import { Anunciador } from '@/components/Anunciador'
import MainLayout from '@/layouts/MainLayout'
import BocetosPage from '@/pages/BocetosPage'
import FabricsPage from '@/pages/FabricsPage'
import HomePage from '@/pages/HomePage'
import LoginPage from '@/pages/LoginPage'
import ProbadorPage from '@/pages/ProbadorPage'
import ProfilePage from '@/pages/ProfilePage'
import RegisterPage from '@/pages/RegisterPage'
import TallerPage from '@/pages/TallerPage'
import TrialPage from '@/pages/TrialPage'
import VerificarCorreoPage from '@/pages/VerificarCorreoPage'

const Visor3DPage = lazy(() => import('@/pages/Visor3DPage'))
const Comparar3DPage = lazy(() => import('@/pages/Comparar3DPage'))

export default function App() {
  return (
    <AuthProvider>
      <Anunciador>
        <Routes>
          <Route element={<MainLayout />}>
            {/* Públicas: el catálogo de telas es el escaparate de la tienda y se
              navega sin cuenta. */}
            <Route index element={<HomePage />} />
            <Route
              path="3d"
              element={
                <Suspense fallback={<p>Cargando el visor…</p>}>
                  <Visor3DPage />
                </Suspense>
              }
            />
            <Route
              path="3d/comparar"
              element={
                <Suspense fallback={<p>Cargando la comparación…</p>}>
                  <Comparar3DPage />
                </Suspense>
              }
            />
            <Route path="telas" element={<FabricsPage />} />
            <Route path="entrar" element={<LoginPage />} />
            <Route path="registro" element={<RegisterPage />} />
            {/* El enlace del correo: se abre a menudo en otro dispositivo, sin sesión. */}
            <Route path="verificar-correo" element={<VerificarCorreoPage />} />

            {/* Requieren sesión. El backend las protege igualmente; esto solo
              evita enseñar una pantalla que iba a fallar. */}
            <Route element={<RequireAuth />}>
              <Route path="taller" element={<TallerPage />} />
              <Route path="taller/:id" element={<TrialPage />} />
              <Route path="bocetos" element={<BocetosPage />} />
              <Route path="probador" element={<ProbadorPage />} />
              <Route path="perfil" element={<ProfilePage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Anunciador>
    </AuthProvider>
  )
}
