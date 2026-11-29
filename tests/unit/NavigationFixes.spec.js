import { mount } from '@vue/test-utils'
import { defineComponent, markRaw, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const page = ( name, extra = {} ) => markRaw( defineComponent( { name, props: ['routeParams'], template: `<div>${name}</div>`, ...extra } ) )
const Home = page( 'Home' )
const About = page( 'About' )

describe( '1.10 navigation fixes', () => {
	const originalLocation = window.location
	const originalHistory = window.history
	let router, wrappers, listeners

	const load = async () => {
		vi.resetModules()
		router = await import( '../../src/components/TinyRouter.vue' )
		router.defaultRoute.value = null
		router.initialRoute.value = '/'
		router.initialQuery.value = ''
		router.basePath.value = '/'
	}
	const mountRouter = ( props, options ) => {
		const wrapper = mount( router.default, { props, ...options } )
		wrappers.push( wrapper )
		return wrapper
	}

	beforeEach( async () => {
		wrappers = []
		listeners = new Map()
		vi.stubGlobal( 'navigation', { addEventListener: vi.fn( ( type, listener ) => listeners.set( type, listener ) ) } )
		vi.stubGlobal( 'requestAnimationFrame', cb => cb() )
		delete window.location
		window.location = { pathname: '/', search: '', hash: '', origin: 'http://localhost' }
		window.history = { ...window.history, pushState: vi.fn(), replaceState: vi.fn() }
		window.scrollTo = vi.fn()
		Element.prototype.scrollIntoView = vi.fn()
		vi.spyOn( console, 'warn' ).mockImplementation( () => {} )
		await load()
	} )

	afterEach( () => {
		wrappers.forEach( wrapper => wrapper.unmount() )
		window.location = originalLocation
		window.history = originalHistory
		vi.unstubAllGlobals()
		vi.restoreAllMocks()
	} )

	describe( 'Navigation API', () => {
		// Shaped like a real NavigateEvent: a link click, unless init says otherwise
		const event = ( url, { destination, ...init } = {} ) => ( { destination: { url: 'http://localhost' + url, sameDocument: false, ...destination }, navigationType: 'push', hashChange: false, downloadRequest: null, formData: null, ...init, preventDefault: vi.fn() } )

		it( 'leaves reloads, back/forward, history.pushState/replaceState, downloads and form posts to the browser', async () => {
			const wrapper = mountRouter( { routes: [{ path: '/', component: Home }, { path: '/about', component: About }] } )
			await nextTick()
			const navigate = listeners.get( 'navigate' )

			const left = [
				event( '/about', { navigationType: 'reload' } ),
				event( '/about', { navigationType: 'traverse', destination: { sameDocument: true } } ),
				event( '/about', { destination: { sameDocument: true } } ),
				event( '/about', { navigationType: 'replace', destination: { sameDocument: true } } ),
				event( '/about', { downloadRequest: '' } ),
				event( '/about', { formData: {} } )
			]
			for ( const e of left ) navigate( e )
			await nextTick()

			left.forEach( e => expect( e.preventDefault ).not.toHaveBeenCalled() )
			expect( wrapper.vm.route ).toBe( '/' )
			expect( window.history.pushState ).not.toHaveBeenCalled()
		} )

		it( 'takes over fragment links, and location.replace() without adding a history entry', async () => {
			const wrapper = mountRouter( { routes: [{ path: '/', component: Home }, { path: '/about', component: About }] } )
			await nextTick()
			const navigate = listeners.get( 'navigate' )

			const fragment = event( '/#team', { hashChange: true, destination: { sameDocument: true } } )
			navigate( fragment )
			expect( fragment.preventDefault ).toHaveBeenCalled()
			expect( wrapper.vm.route ).toBe( '/#team' )

			const replace = event( '/about', { navigationType: 'replace' } )
			navigate( replace )
			await nextTick()
			expect( replace.preventDefault ).toHaveBeenCalled()
			expect( wrapper.findComponent( About ).exists() ).toBe( true )
			expect( window.history.replaceState ).toHaveBeenCalledWith( null, '', '/about' )
			expect( window.history.pushState ).toHaveBeenCalledTimes( 1 ) // the fragment link only
		} )
	} )

	it( 'stops answering popstate and the Navigation API once unmounted', async () => {
		const removed = vi.spyOn( window, 'removeEventListener' )
		const wrapper = mountRouter( { routes: [{ path: '/', component: Home }, { path: '/about', component: About }] } )
		await nextTick()
		wrapper.unmount()
		wrappers = []

		expect( removed ).toHaveBeenCalledWith( 'popstate', expect.any( Function ) )
		window.location.pathname = '/about'
		window.dispatchEvent( new Event( 'popstate' ) )
		const e = { destination: { url: 'http://localhost/about' }, preventDefault: vi.fn() }
		listeners.get( 'navigate' )( e )
		await nextTick()

		expect( router.routeState.value.path ).toBe( '/' )
		expect( e.preventDefault ).not.toHaveBeenCalled()
	} )

	it( 'hands $router back to the previous router when the last one unmounts', async () => {
		const outer = mountRouter( { routes: [{ path: '/', component: Home }, { path: '/about', component: About }] } )
		const inner = mountRouter( { routes: [{ path: '/', component: Home }], memoryMode: true } )
		await nextTick()
		inner.unmount()

		await router.useRouter().push( '/about' )
		await nextTick()
		expect( outer.vm.route ).toBe( '/about' )
	} )

	it( 'lets the latest navigation win while an async guard is still pending', async () => {
		const Slow = page( 'Slow' )
		const Fast = page( 'Fast' )
		const wrapper = mountRouter( { routes: [{ path: '/', component: Home }, { path: '/slow', component: Slow }, { path: '/fast', component: Fast }] } )
		await nextTick()
		router.useRouter().beforeEach( to => new Promise( resolve => setTimeout( resolve, to.path === '/slow' ? 20 : 1 ) ) )

		await Promise.all( [wrapper.vm.push( '/slow' ), wrapper.vm.push( '/fast' )] )
		await nextTick()

		expect( wrapper.vm.route ).toBe( '/fast' )
		expect( wrapper.findComponent( Fast ).exists() ).toBe( true )
	} )

	it( 'keeps param names in order when a route mixes params with a catch-all', async () => {
		const Files = page( 'Files' )
		const wrapper = mountRouter( { routes: [{ path: '/', component: Home }, { path: '/files/:id/:rest(.*)*', name: 'files', component: Files }] } )
		await nextTick()

		await wrapper.vm.push( '/files/42/a/b' )
		expect( wrapper.vm.routeParams ).toEqual( { id: '42', rest: 'a/b' } )

		await wrapper.vm.push( { name: 'files', params: { id: 7, rest: 'docs/read me' } } )
		expect( wrapper.vm.route ).toBe( '/files/7/docs/read%20me' )
	} )

	it( 'renders components from reactive route data without the reactive-component warning', async () => {
		const Plain = defineComponent( { name: 'Plain', template: '<div>Plain</div>' } )
		const App = defineComponent( {
			components: { TinyRouter: router.default },
			data: () => ( { routes: [{ path: '/', component: Plain }] } ),
			template: '<TinyRouter :routes="routes" />'
		} )
		wrappers.push( mount( App ) )
		await nextTick()

		expect( console.warn ).not.toHaveBeenCalledWith( expect.stringContaining( 'reactive object' ), expect.anything(), expect.anything() )
		expect( router.useRouter().component ).toBe( Plain )
	} )

	describe( 'nested layouts', () => {
		let layoutMounts, allowLeave, wrapper
		const Profile = page( 'Profile' )
		const Settings = page( 'Settings', { methods: { beforeRouteLeave( next ) { allowLeave && next() } } } )

		beforeEach( async () => {
			layoutMounts = 0
			allowLeave = true
			const Layout = page( 'Layout', { template: '<section><slot /></section>', mounted() { layoutMounts++ } } )
			wrapper = mountRouter( { routes: [
				{ path: '/', component: Home },
				{ path: '/user/:id', component: Layout, children: [{ path: 'profile', component: Profile }, { path: 'settings', component: Settings }] }
			] } )
			await nextTick()
			await wrapper.vm.push( '/user/1/settings' )
			await nextTick()
		} )

		it( 'keeps the layout mounted while its child routes change', async () => {
			await wrapper.vm.push( '/user/1/profile' )
			await nextTick()

			expect( wrapper.findComponent( Profile ).exists() ).toBe( true )
			expect( layoutMounts ).toBe( 1 )
		} )

		it( 'runs the leave guard of a nested child route', async () => {
			allowLeave = false
			await wrapper.vm.push( '/user/1/profile' )
			await nextTick()

			expect( wrapper.findComponent( Settings ).exists() ).toBe( true )
		} )
	} )

	it( 'scrolls to a fragment without re-creating the page', async () => {
		let mounts = 0
		const Page = page( 'Page', { mounted() { mounts++ } } )
		const wrapper = mountRouter( { routes: [{ path: '/', component: Page }] } )
		await nextTick()

		await wrapper.vm.push( '/#team' )
		await nextTick()

		expect( Element.prototype.scrollIntoView ).not.toHaveBeenCalled() // no #team element in this page
		expect( wrapper.vm.route ).toBe( '/#team' )
		expect( mounts ).toBe( 1 )
	} )
} )
