import { useCallback, useEffect, useRef, useState } from "react"
import { useAuth } from "@/providers/AuthProvider"
import {
  buildCacheKey,
  cacheScope,
  fetchIntoCache,
  peekCache,
  readCache,
  type CacheTag,
} from "@/lib/queryCache"

type UseCachedQueryOptions<T> = {
  screen: string
  params?: Record<string, unknown>
  tags: CacheTag[]
  loader: () => Promise<T>
  enabled?: boolean
  errorMessage?: string
}

type QueryState<T> = {
  key: string | null
  data: T | null
  loading: boolean
  refreshing: boolean
  error: string | null
}

export function useCachedQuery<T>({
  screen,
  params,
  tags,
  loader,
  enabled = true,
  errorMessage,
}: UseCachedQueryOptions<T>) {
  const { user, activeWorkspaceId, contextReady } = useAuth()
  const scope = user?.id ? cacheScope(user.id, activeWorkspaceId) : null
  const key = scope ? buildCacheKey(scope, screen, params) : null
  const ready = Boolean(contextReady && user?.id)

  const readyRef = useRef(ready)
  readyRef.current = ready
  const scopeRef = useRef(scope)
  scopeRef.current = scope
  const keyRef = useRef(key)
  keyRef.current = key
  const loaderRef = useRef(loader)
  loaderRef.current = loader
  const tagsRef = useRef(tags)
  tagsRef.current = tags
  const errorMessageRef = useRef(errorMessage)
  errorMessageRef.current = errorMessage
  const mountedRef = useRef(true)
  const generationRef = useRef(0)
  const requestRef = useRef(0)

  const [state, setState] = useState<QueryState<T>>(() => {
    const initial = key ? peekCache<T>(key) : null
    return { key, data: initial?.data ?? null, loading: !initial, refreshing: false, error: null }
  })

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const runFetch = useCallback(
    async (targetKey: string, targetScope: string, targetGeneration: number, showRefreshing: boolean) => {
      const requestId = ++requestRef.current
      if (showRefreshing) {
        setState((prev) => (prev.key === targetKey ? { ...prev, refreshing: true } : prev))
      }
      try {
        const result = await fetchIntoCache<T>(targetKey, targetScope, tagsRef.current, () => loaderRef.current())
        if (!mountedRef.current || generationRef.current !== targetGeneration || requestRef.current !== requestId) return
        setState({ key: targetKey, data: result, loading: false, refreshing: false, error: null })
      } catch (error) {
        console.error(`[KellyCash][Cache] query failed`, { screen, error })
        if (!mountedRef.current || generationRef.current !== targetGeneration || requestRef.current !== requestId) return
        setState((prev) =>
          prev.key === targetKey
            ? {
                ...prev,
                loading: false,
                refreshing: false,
                error: errorMessageRef.current ?? "No se pudieron cargar los datos.",
              }
            : prev
        )
      }
    },
    [screen]
  )

  useEffect(() => {
    generationRef.current += 1
    const currentGeneration = generationRef.current
    requestRef.current += 1
    if (!enabled || !ready || !key || !scope) {
      setState({ key: null, data: null, loading: false, refreshing: false, error: null })
      return
    }

    let cancelled = false
    const cached = peekCache<T>(key)
    setState({ key, data: cached?.data ?? null, loading: !cached, refreshing: false, error: null })

    const startFetch = () => {
      if (cancelled || generationRef.current !== currentGeneration) return
      void runFetch(key, scope, currentGeneration, false)
    }

    if (cached) {
      startFetch()
    } else {
      void (async () => {
        const persisted = await readCache<T>(key)
        if (cancelled || generationRef.current !== currentGeneration) return
        if (persisted) {
          setState((prev) =>
            prev.key === key
              ? { key, data: persisted.data, loading: false, refreshing: false, error: null }
              : prev
          )
        }
        startFetch()
      })()
    }

    return () => {
      cancelled = true
    }
  }, [key, scope, enabled, ready, runFetch])

  const sameKey = key !== null && state.key === key
  const fallback = !sameKey && key ? peekCache<T>(key) : null
  const data = sameKey ? state.data : (fallback?.data ?? null)
  const isInitialLoading = Boolean(enabled) && data === null && (!sameKey || state.loading)
  const isRefreshing = sameKey ? state.refreshing : false
  const error = sameKey ? state.error : null

  const refresh = useCallback(
    async (force = true): Promise<void> => {
      const targetKey = keyRef.current
      const targetScope = scopeRef.current
      if (!readyRef.current || !targetKey || !targetScope) return
      await runFetch(targetKey, targetScope, generationRef.current, force)
    },
    [runFetch]
  )

  return { data, isInitialLoading, isRefreshing, error, refresh, key }
}
