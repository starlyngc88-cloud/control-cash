"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, Lock, LogOut } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/auth/AuthProvider"
import { friendlyError } from "@/lib/errors"

export function PasswordChangeGate({ children }: { children: React.ReactNode }) {
  const { mustChangePassword, markPasswordChanged, signOut, user } = useAuth()
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  if (!mustChangePassword) return <>{children}</>

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (!password.trim() || !confirmPassword.trim()) {
      setError("⚠️ Completa todos los campos.")
      return
    }
    if (password !== confirmPassword) {
      setError("⚠️ Las contraseñas no coinciden.")
      return
    }
    if (password.length < 6) {
      setError("⚠️ La contraseña debe tener al menos 6 caracteres.")
      return
    }

    setBusy(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) {
        setBusy(false)
        setError(friendlyError(updateError.message))
        return
      }
      await markPasswordChanged()
      window.location.href = "/"
    } catch (err) {
      setBusy(false)
      setError(friendlyError(err))
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#f8fafc] p-6">
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-100 shadow-sm p-8">
        <div className="text-center space-y-1 mb-8">
          <h2 className="text-xl font-semibold text-slate-800">Cambia tu contraseña</h2>
          <p className="text-sm text-slate-500">
            Por seguridad, define una contraseña nueva antes de continuar
            {user?.email ? ` (${user.email})` : ""}.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="newPassword" className="text-sm font-medium text-slate-700">
              Nueva contraseña
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400 pointer-events-none" />
              <Input
                id="newPassword"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                className="pl-10 h-10 bg-slate-50 border-slate-200 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirmNewPassword" className="text-sm font-medium text-slate-700">
              Confirmar contraseña
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400 pointer-events-none" />
              <Input
                id="confirmNewPassword"
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoComplete="new-password"
                className="pl-10 h-10 bg-slate-50 border-slate-200 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all rounded-lg"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <Button
            type="submit"
            className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-200"
            disabled={busy}
          >
            {busy && <Loader2 className="size-4 mr-2 animate-spin" />}
            Guardar contraseña
          </Button>
        </form>

        <button
          type="button"
          onClick={signOut}
          className="mt-6 w-full flex items-center justify-center gap-2 text-sm text-slate-500 hover:text-indigo-600 font-medium transition-colors"
        >
          <LogOut className="size-4" />
          Cerrar sesión
        </button>
      </div>
    </div>
  )
}
