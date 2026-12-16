"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import {
  PanelLeftClose, PanelLeft, LogOut, ChevronDown,
  LayoutDashboard, TrendingDown, TrendingUp, Calendar, Handshake,
  PiggyBank, Settings, BookOpen, Users, ListTodo,
  Building2
} from "lucide-react"
import { useLanguage } from "@/i18n/useLanguage"
import { useAuth } from "@/components/auth/AuthProvider"
import { useTasks } from "@/components/tasks/TasksProvider"
import { WorkspaceSelector } from "@/components/layout/WorkspaceSelector"

const iconMap: Record<string, { icon: React.ElementType; color: string }> = {
  dashboard: { icon: LayoutDashboard, color: "text-indigo-400" },
  misTareas: { icon: ListTodo, color: "text-cyan-400" },
  presupuestos: { icon: Calendar, color: "text-violet-400" },
  ingresos: { icon: TrendingDown, color: "text-emerald-400" },
  gastos: { icon: TrendingUp, color: "text-rose-400" },
  ahorros: { icon: PiggyBank, color: "text-pink-400" },
  gastosFuturos: { icon: Calendar, color: "text-orange-400" },
  compromisos: { icon: Handshake, color: "text-blue-400" },
}

const links = [
  { href: "/", key: "dashboard" as const },
  { href: "/mis-tareas", key: "misTareas" as const },
  { href: "/presupuestos", key: "presupuestos" as const },
  { href: "/ingresos", key: "ingresos" as const },
  { href: "/gastos", key: "gastos" as const },
  { href: "/ahorros", key: "ahorros" as const },
  { href: "/gastos-futuros", key: "gastosFuturos" as const },
  { href: "/compromisos", key: "compromisos" as const },
]

export function Sidebar() {
  const pathname = usePathname()
  const { t } = useLanguage()
  const { signOut, user, isRoot, workspaces } = useAuth()
  const { pendingCount } = useTasks()
  const nav = t.nav
  const [collapsed, setCollapsed] = useState(false)
  const [expanded, setExpanded] = useState(false)

  if (pathname === "/login") return null

  if (collapsed) {
    return (
      <aside className="w-16 bg-[#0f172a] flex flex-col shrink-0 items-center pt-4 border-r border-slate-800">
        <button onClick={() => setCollapsed(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
          <PanelLeft className="size-5" />
        </button>
        <nav className="flex flex-col items-center gap-3 mt-8">
          {links.map((link) => {
            const Icon = iconMap[link.key]?.icon
            const isActive =
              pathname === link.href ||
              (link.href === "/gastos-futuros" && pathname.startsWith("/gastos-futuros/"))
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "relative p-2 rounded-lg transition-colors",
                  isActive ? "bg-indigo-500/10 text-white" : "text-slate-400 hover:text-white hover:bg-slate-800"
                )}
                title={nav[link.key]}
              >
                {Icon && <Icon className="size-5" />}
                {link.key === "misTareas" && pendingCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-indigo-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {pendingCount > 99 ? "99+" : pendingCount}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>
        <div className="mt-auto mb-4 flex flex-col items-center gap-2">
          {workspaces.length > 0 && (
            <button
              onClick={() => setCollapsed(false)}
              title="Espacio de trabajo"
              className="p-2 rounded-lg text-indigo-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <Building2 className="size-5" />
            </button>
          )}
          <button onClick={signOut} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors" title="Cerrar sesión">
            <LogOut className="size-5" />
          </button>
        </div>
      </aside>
    )
  }

  const userName = user?.email?.split("@")[0] ?? "Usuario"
  const userInitials = userName.substring(0, 2).toUpperCase()

  return (
    <aside className="w-48 bg-[#0f172a] text-slate-300 flex flex-col shrink-0 h-screen overflow-hidden transition-all duration-300">
      {/* Logo */}
      <div className="h-12 flex items-center px-3 border-b border-slate-800 shrink-0">
        <div className="flex items-center justify-center size-7 rounded-lg overflow-hidden">
          <Image
            src="/logo.png"
            alt="KellyCash"
            width={28}
            height={28}
            className="size-full object-cover"
          />
        </div>
        <span className="text-white font-bold text-base tracking-wide ml-2.5">{t.app.name}</span>
        <button onClick={() => setCollapsed(true)} className="ml-auto p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
          <PanelLeftClose className="size-4" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 px-1.5 space-y-0.5 overflow-y-auto custom-scrollbar">
        {links.map((link) => {
          const isActive =
            pathname === link.href ||
            (link.href === "/gastos-futuros" && pathname.startsWith("/gastos-futuros/"))
          const iconData = iconMap[link.key]
          const Icon = iconData?.icon
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex items-center px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200",
                isActive
                  ? "bg-indigo-500/10 text-white border-r-2 border-indigo-500"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              )}
            >
              {Icon && <Icon className={cn("size-4 shrink-0 mr-2.5", iconData?.color)} />}
              <span>{nav[link.key]}</span>
              {link.key === "misTareas" && pendingCount > 0 && (
                <span className="ml-auto min-w-4 h-4 px-1 rounded-full bg-indigo-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {pendingCount > 99 ? "99+" : pendingCount}
                </span>
              )}
            </Link>
          )
        })}

        {/* Personalización submenu */}
        <div>
          <button
            onClick={() => setExpanded(!expanded)}
            className={cn(
              "flex w-full items-center px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200",
              expanded || pathname === "/personalizacion" || pathname === "/personas" || pathname === "/familias"
                ? "bg-indigo-500/10 text-white"
                : "text-slate-400 hover:bg-slate-800 hover:text-white"
            )}
          >
            <Settings className="size-4 shrink-0 mr-2.5 text-slate-400" />
            <span className="flex-1 text-left">{nav.personalizacion}</span>
            <ChevronDown className={cn("size-3 text-slate-500 transition-transform", expanded && "rotate-180")} />
          </button>
          {expanded && (
            <div className="ml-3 mt-0.5 space-y-0.5 border-l-2 border-slate-700 pl-2">
              <Link
                href="/personalizacion"
                className={cn(
                  "flex items-center px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200",
                  pathname === "/personalizacion"
                    ? "bg-indigo-500/10 text-white"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                )}
              >
                <Settings className="size-3.5 shrink-0 mr-2 text-slate-400" />
                <span>Personalización</span>
              </Link>
              <Link
                href="/personas"
                className={cn(
                  "flex items-center px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200",
                  pathname === "/personas"
                    ? "bg-indigo-500/10 text-white"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                )}
              >
                <Users className="size-3.5 shrink-0 mr-2 text-slate-400" />
                <span>{nav.personas}</span>
              </Link>
              {isRoot && (
                <Link
                  href="/familias"
                  className={cn(
                    "flex items-center px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200",
                    pathname === "/familias"
                      ? "bg-indigo-500/10 text-white"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  )}
                >
                  <Building2 className="size-3.5 shrink-0 mr-2 text-slate-400" />
                  <span>Familias</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Bottom section */}
      <div className="shrink-0 p-2.5 border-t border-slate-800 space-y-0.5">
        <Link
          href="/guia"
          className={cn(
            "flex items-center px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200",
            pathname === "/guia"
              ? "bg-indigo-500/10 text-white"
              : "text-slate-400 hover:bg-slate-800 hover:text-white"
          )}
        >
          <BookOpen className="size-3.5 shrink-0 mr-2.5 text-slate-400" />
          <span>{nav.guia}</span>
        </Link>
        <button
          onClick={signOut}
          className="flex w-full items-center px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <LogOut className="size-3.5 shrink-0 mr-2.5" />
          <span>Cerrar sesión</span>
        </button>
        <p className="px-2.5 pt-1 text-[9px] text-slate-500">{t.app.version}</p>

        {/* User profile */}
        <div className="mt-2 flex items-center px-2.5 pt-1.5 border-t border-slate-800">
          <div className="h-6 w-6 rounded-full bg-indigo-500 flex items-center justify-center text-white text-[9px] font-bold shrink-0">
            {userInitials}
          </div>
          <div className="ml-1.5 min-w-0">
            <p className="text-[11px] font-medium text-white truncate">{userName}</p>
            <p className="text-[9px] text-slate-400 truncate">{user?.email ?? ""}</p>
          </div>
        </div>

        <div className="pt-1.5">
          <WorkspaceSelector />
        </div>
      </div>
    </aside>
  )
}
