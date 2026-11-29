import type { App, Component } from 'vue'

export interface Route {
  path: string
  name?: string
  component: Component
  meta?: Record<string, any>
  children?: Route[]
}

export interface RedirectsMap {
  [from: string]: string
}

export interface TinyRouterProps {
  routes: Route[]
  redirects?: RedirectsMap
  memoryMode?: boolean
  mode?: RouterMode
  scrollSmooth?: boolean
}

export type RouterMode = 'history' | 'hash' | 'memory'
export type QueryValue = string | number | boolean
export type RouteLocationRaw = string | {
  path?: string
  name?: string
  params?: Record<string, string | number>
  query?: Record<string, QueryValue>
  hash?: string
}

export interface RouterAPI {
  push(location: RouteLocationRaw): void | Promise<void>
  replace(location: RouteLocationRaw): void | Promise<void>
  back(): void
  forward(): void
  go(n: number): void
  beforeEach(guard: NavigationGuard): () => void
  afterEach(guard: AfterNavigationGuard): () => void
  readonly route: string | undefined
  readonly path: string | undefined
  readonly component: Component | undefined
  readonly params: Record<string, string>
  readonly query: Record<string, string>
  readonly hash: string
  readonly name: string | undefined
  readonly matched: boolean
  readonly meta: Record<string, any>
}

export interface RouteState {
  route: string
  path: string
  params: Record<string, string>
  query: Record<string, string>
  hash: string
  name?: string
  matched: boolean
  meta: Record<string, any>
}

export type NavigationGuard = (to: RouteState, from: RouteState) => void | false | RouteLocationRaw | Promise<void | false | RouteLocationRaw>
export type AfterNavigationGuard = (to: RouteState, from: RouteState) => void

export const defaultRoute: { value: string | null }
export const initialRoute: { value: string | undefined }
export const initialQuery: { value: string | undefined }
export const basePath: { value: string }
export const routeState: { value: RouteState }

export const TinyRouterInstall: {
  install(app: App): void
}

export function useRouter(): RouterAPI
export function useRoute(): RouteState

declare const TinyRouter: Component & { props: TinyRouterProps }
export default TinyRouter
export { TinyRouter }

// Augment 'vue', not '@vue/runtime-core': only 'vue' is sure to resolve from the app (pnpm, Yarn PnP)
declare module 'vue' {
  interface ComponentCustomProperties {
    $router: RouterAPI
  }
}
