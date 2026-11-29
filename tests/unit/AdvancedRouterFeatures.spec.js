import { mount } from '@vue/test-utils'
import { defineComponent, markRaw, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TinyRouter, { basePath, defaultRoute, initialQuery, initialRoute, routeState, useRouter } from '../../src/components/TinyRouter.vue'

const Home = markRaw(defineComponent({ name: 'Home', template: '<div>Home</div>' }))
const About = markRaw(defineComponent({ name: 'About', template: '<div>About</div>' }))
const Login = markRaw(defineComponent({ name: 'Login', template: '<div>Login</div>' }))
const User = markRaw(defineComponent({ name: 'User', props: ['routeParams'], template: '<div>User {{ routeParams.id }}</div>' }))
const NotFound = markRaw(defineComponent({ name: 'NotFound', props: ['routeParams'], template: '<div>Missing {{ routeParams.pathMatch }}</div>' }))

describe('Advanced router features', () => {
  const originalLocation = window.location
  const originalHistory = window.history
  let warnSpy

  beforeEach(() => {
    defaultRoute.value = null
    initialRoute.value = '/'
    initialQuery.value = ''
    basePath.value = '/'
    Object.assign(routeState.value, { route: '/', path: '/', params: {}, query: {}, hash: '', meta: {}, name: undefined, matched: false })

    delete window.location
    window.location = { pathname: '/', search: '', hash: '', origin: 'http://localhost' }
    window.history = { ...window.history, pushState: vi.fn(), replaceState: vi.fn(), back: vi.fn(), forward: vi.fn(), go: vi.fn() }
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    window.location = originalLocation
    window.history = originalHistory
    warnSpy?.mockRestore()
    vi.restoreAllMocks()
  })

  it('exports basePath and routeState from the package entry', async () => {
    const entry = await import('../../src/index.js')

    expect(entry.basePath).toBe(basePath)
    expect(entry.routeState).toBe(routeState)
  })

  it('imports safely when window is unavailable', async () => {
    vi.resetModules()
    vi.stubGlobal('window', undefined)

    const entry = await import('../../src/components/TinyRouter.vue')

    expect(entry.default.name).toBe('TinyRouter')
    vi.unstubAllGlobals()
  })

  it('supports object navigation with route names, params, query, and hash', async () => {
    const routes = [
      { path: '/', component: Home },
      { path: '/user/:id', name: 'user', component: User }
    ]

    const wrapper = mount(TinyRouter, { props: { routes } })
    await nextTick()
    window.history.pushState.mockClear()

    await wrapper.vm.push({ name: 'user', params: { id: 42 }, query: { tab: 'posts', draft: false }, hash: 'bio' })
    await nextTick()

    expect(wrapper.findComponent(User).exists()).toBe(true)
    expect(wrapper.vm.route).toBe('/user/42?tab=posts&draft=false#bio')
    expect(routeState.value.query).toEqual({ tab: 'posts', draft: 'false' })
    expect(routeState.value.hash).toBe('bio')
    expect(routeState.value.name).toBe('user')
    expect(window.history.pushState).toHaveBeenCalledWith(null, '', '/user/42?tab=posts&draft=false#bio')
  })

  it('matches explicit catch-all routes and exposes matched state', async () => {
    const routes = [
      { path: '/', component: Home },
      { path: '/:pathMatch(.*)*', component: NotFound }
    ]

    const wrapper = mount(TinyRouter, { props: { routes } })
    await nextTick()

    await wrapper.vm.push('/missing/page')
    await nextTick()

    expect(wrapper.findComponent(NotFound).exists()).toBe(true)
    expect(wrapper.vm.routeParams).toEqual({ pathMatch: 'missing/page' })
    expect(routeState.value.matched).toBe(true)
    expect(warnSpy).not.toHaveBeenCalledWith('Route "/missing/page" not found')
  })

  it('reads and writes routes in hash mode', async () => {
    window.location.hash = '#/about?tab=hash'

    const routes = [
      { path: '/', component: Home },
      { path: '/about', component: About }
    ]

    const wrapper = mount(TinyRouter, { props: { routes, mode: 'hash' } })
    await nextTick()

    expect(wrapper.findComponent(About).exists()).toBe(true)
    expect(wrapper.vm.route).toBe('/about?tab=hash')
    expect(routeState.value.query).toEqual({ tab: 'hash' })

    window.history.pushState.mockClear()
    await wrapper.vm.push('/')
    await nextTick()

    expect(wrapper.findComponent(Home).exists()).toBe(true)
    expect(window.history.pushState).toHaveBeenCalledWith(null, '', '#/')
  })

  it('runs global beforeEach and afterEach guards', async () => {
    const routes = [
      { path: '/', component: Home },
      { path: '/blocked', component: About },
      { path: '/admin', component: About },
      { path: '/login', component: Login }
    ]

    const wrapper = mount(TinyRouter, { props: { routes } })
    const router = useRouter()
    const afterEach = vi.fn()
    const removeBlocker = router.beforeEach(to => to.path === '/blocked' ? false : undefined)
    const removeRedirect = router.beforeEach(to => to.path === '/admin' ? '/login' : undefined)
    const removeAfter = router.afterEach(afterEach)

    await nextTick()
    await wrapper.vm.push('/blocked')
    await nextTick()

    expect(wrapper.findComponent(Home).exists()).toBe(true)
    expect(wrapper.vm.route).toBe('/')

    await wrapper.vm.push('/admin')
    await nextTick()

    expect(wrapper.findComponent(Login).exists()).toBe(true)
    expect(wrapper.vm.route).toBe('/login')
    expect(afterEach).toHaveBeenCalledWith(expect.objectContaining({ path: '/login' }), expect.objectContaining({ path: '/' }))

    removeBlocker()
    removeRedirect()
    removeAfter()
  })

  it('keeps guard removal callbacks idempotent', async () => {
    const routes = [
      { path: '/', component: Home },
      { path: '/about', component: About },
      { path: '/admin', component: About },
      { path: '/login', component: Login }
    ]

    const wrapper = mount(TinyRouter, { props: { routes } })
    const router = useRouter()
    const afterOne = vi.fn()
    const afterTwo = vi.fn()
    const removeCancel = router.beforeEach(to => to.path === '/blocked' ? false : undefined)
    const removeRedirect = router.beforeEach(to => to.path === '/admin' ? '/login' : undefined)
    const removeAfterOne = router.afterEach(afterOne)
    const removeAfterTwo = router.afterEach(afterTwo)

    await nextTick()
    removeCancel()
    removeCancel()
    removeAfterOne()
    removeAfterOne()

    await wrapper.vm.push('/admin')
    await nextTick()

    expect(wrapper.findComponent(Login).exists()).toBe(true)
    expect(afterOne).not.toHaveBeenCalled()
    expect(afterTwo).toHaveBeenCalledWith(expect.objectContaining({ path: '/login' }), expect.objectContaining({ path: '/' }))

    removeRedirect()
    removeAfterTwo()
  })

  it('keeps guards and captured router APIs isolated between mounted routers', async () => {
    const firstRoutes = [
      { path: '/', component: Home },
      { path: '/first', component: User },
      { path: '/blocked', component: About }
    ]
    const secondRoutes = [
      { path: '/', component: Home },
      { path: '/blocked', component: About }
    ]

    const first = mount(TinyRouter, { props: { routes: firstRoutes, memoryMode: true } })
    await nextTick()
    const firstRouter = useRouter()
    const removeGuard = firstRouter.beforeEach(to => to.path === '/blocked' ? false : undefined)

    await firstRouter.push('/blocked')
    await nextTick()
    expect(first.vm.route).toBe('/')

    const second = mount(TinyRouter, { props: { routes: secondRoutes, memoryMode: true } })
    await nextTick()

    await second.vm.push('/blocked')
    await nextTick()
    expect(second.vm.route).toBe('/blocked')

    await firstRouter.push('/first')
    await nextTick()
    expect(first.vm.route).toBe('/first')
    expect(second.vm.route).toBe('/blocked')

    removeGuard()
  })

  it('renders nested route components through slots', async () => {
    const Layout = markRaw(defineComponent({ name: 'Layout', template: '<section>Layout <slot /></section>' }))
    const Settings = markRaw(defineComponent({ name: 'Settings', props: ['routeParams'], template: '<p>Settings {{ routeParams.id }}</p>' }))
    const routes = [
      {
        path: '/user/:id',
        component: Layout,
        meta: { area: 'user' },
        children: [
          { path: 'settings', component: Settings, meta: { title: 'Settings' } }
        ]
      }
    ]

    const wrapper = mount(TinyRouter, { props: { routes } })
    await nextTick()

    await wrapper.vm.push('/user/42/settings')
    await nextTick()

    expect(wrapper.findComponent(Layout).exists()).toBe(true)
    expect(wrapper.findComponent(Settings).exists()).toBe(true)
    expect(wrapper.text()).toContain('Layout Settings 42')
    expect(routeState.value.meta).toEqual({ area: 'user', title: 'Settings' })
  })
})
