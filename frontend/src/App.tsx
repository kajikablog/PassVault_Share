import { useState, useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import client from './api/client'
import LoginPage from './pages/LoginPage'
import SetupPage from './pages/SetupPage'
import MainPage from './pages/MainPage'
import ResetPasswordPage from './pages/ResetPasswordPage'

type AuthState = 'loading' | 'setup' | 'unauthenticated' | 'authenticated'

export default function App() {
  const [authState, setAuthState] = useState<AuthState>('loading')

  useEffect(() => {
    async function check() {
      try {
        const statusRes = await client.get('/auth/setup-status')
        if (!statusRes.data.is_setup_done) {
          setAuthState('setup')
          return
        }
        await client.get('/auth/me')
        setAuthState('authenticated')
      } catch {
        setAuthState('unauthenticated')
      }
    }
    check()
  }, [])

  if (authState === 'loading') {
    return <div className="flex items-center justify-center h-screen text-xs text-slate-400">読み込み中...</div>
  }

  return (
    <Routes>
      <Route path="/setup" element={
        authState !== 'setup'
          ? <Navigate to="/login" replace />
          : <SetupPage onSetupDone={() => setAuthState('unauthenticated')} />
      } />
      <Route path="/login" element={
        authState === 'authenticated'
          ? <Navigate to="/" replace />
          : authState === 'setup'
            ? <Navigate to="/setup" replace />
            : <LoginPage onLogin={() => setAuthState('authenticated')} />
      } />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/*" element={
        authState === 'setup'
          ? <Navigate to="/setup" replace />
          : authState === 'unauthenticated'
            ? <Navigate to="/login" replace />
            : <MainPage onLogout={() => setAuthState('unauthenticated')} />
      } />
    </Routes>
  )
}
