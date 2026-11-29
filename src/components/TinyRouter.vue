<script>
import { getCurrentInstance, h, ref, toRaw } from 'vue'

const routers = []
const drop = ( list, item ) => list.splice( list.indexOf( item ), list.includes( item ) )
const win = globalThis
const loc = win.location || {}

// base path for subpath deployments: '' (root) or '/foo' (no trailing slash). Vite inlines BASE_URL in consumer builds; override via basePath.value before mount for other bundlers.
export const basePath = ref( import.meta.env?.BASE_URL || '/' )
let base = ''
const stripBase = p => p === base ? '/' : p.startsWith( base + '/' ) ? p.slice( base.length ) : p

export const defaultRoute = ref( null )
export const initialRoute = ref( loc.pathname || '/' )
export const initialQuery = ref( loc.search || '' )

const splitPath = path => {
	const [, p, search = '', hash = ''] = path.match( /^([^?#]*)(\?[^#]*)?(#[^]*)?/ )
	return { path: p || '/', search, hash }
}

// Another fragment of the same page neither re-creates the page nor leaves it
const page = path => path.split( '#' )[0]

const cleanPath = path => {
	const { path: p, search, hash } = splitPath( path )
	return stripBase( ( '/' + p ).replace( /\/{2,}/g, '/' ) ) + search + hash
}

// One pass, so param names stay in the order of their groups: a last param is optional, ':rest(.*)*' takes the rest, '*' anything.
// The matcher returns the params of a path it matches, or null.
const compile = path => {
	const keys = []
	const regex = new RegExp( '^' + path.replace( /(\/?):([^/(]+)(\(\.\*\)\*)?|\*+/g, ( all, slash, key, rest, at ) => {
		if ( !key ) return '.*'
		keys.push( key )
		return rest ? slash + '(.*)' : at + all.length < path.length ? slash + '([^/]*)' : '(?:' + slash + '([^/]*))?'
	} ) + '/?$' )
	return ( p, match = p.match( regex ) ) => match && Object.fromEntries( keys.map( ( key, i ) => [key, match[i + 1] || ''] ) )
}

const flatRoutes = ( routes, parent = '', chain = [], meta = {} ) => routes.flatMap( route => {
	const path = route.path === '*' ? '*' : route.path[0] === '/' ? route.path : ( parent + '/' + route.path ).replace( /\/{2,}/g, '/' )
	const record = { ...route, path, meta: { ...meta, ...route.meta }, chain: [...chain, route.component], match: compile( path ) }
	return [record, ...( route.children ? flatRoutes( route.children, path, record.chain, record.meta ) : [] )]
} )

// Exact paths win over params and wildcards, whatever their order
const findMatch = ( path, routes, redirects ) => {
	const p = splitPath( path ).path
	const resolved = redirects?.[p] || p
	let params = {}
	const route = routes.find( r => r.path === resolved || r.path === resolved + '/' || r.path + '/' === resolved ) || routes.find( r => ( params = r.match( resolved ) ) )
	return { route, params: params || {}, resolved }
}

const routePath = ( location, routes ) => {
	if ( typeof location === 'string' ) return cleanPath( location )
	const { name, params, query, hash } = location
	const route = name && routes.find( r => r.name === name )
	const path = ( location.path || route?.path || '/' ).replace( /:([^/(]+)(\(\.\*\)\*)?/g, ( param, key, rest ) => route ? ( rest ? encodeURI : encodeURIComponent )( params?.[key] ?? '' ) : param )
	const search = query && new URLSearchParams( query ) + ''
	return cleanPath( path + ( search ? '?' + search : '' ) + ( hash ? '#' + hash.replace( /^#/, '' ) : '' ) )
}

const routeInfo = ( path, { params, route } ) => {
	const { path: p, search, hash } = splitPath( path )
	return { route: path, path: p, params, query: Object.fromEntries( new URLSearchParams( search ) ), hash: hash.slice( 1 ), meta: route?.meta || {}, name: route?.name, matched: !!route }
}

export const routeState = ref( routeInfo( initialRoute.value + initialQuery.value, { params: {} } ) )
const state = routeState.value

const browserRoute = ( router, first ) => {
	const { pathname, search, hash = '' } = win.location || {}
	return router.rm === 'hash' ? hash.startsWith( '#/' ) ? hash.slice( 1 ) : '/' : ( first && initialRoute.value || pathname || '/' ) + ( first && initialQuery.value || search || '' ) + hash
}

const TinyRouter = {
	name: 'TinyRouter',
	props: {
		routes: Array,
		redirects: Object,
		memoryMode: Boolean,
		mode: String,
		scrollSmooth: Boolean
	},
	data: () => ( { route: '', routeParams: {}, s: {} } ),
	created() {
		// Not reactive: route components must stay raw (no Vue warning, no proxy as $router.component), and views only change with route
		Object.assign( this, { rs: flatRoutes( toRaw( this.routes ) ), views: [], bg: [], ag: [], n: 0, rm: this.memoryMode ? 'memory' : this.mode || 'history' } )
		base = basePath.value.replace( /\/$/, '' ) // '/' → '', '/jsmap/' or '/jsmap' → '/jsmap'
		this.push( defaultRoute.value ? defaultRoute.value + ( initialQuery.value || '' ) : browserRoute( this, true ), true )
	},
	// Server rendering skips it, and never unmounts the router
	beforeMount() {
		routers.push( this )
		this.l = [this.rm === 'hash' ? 'hashchange' : 'popstate', () => this.push( browserRoute( this ), true )]
		this.rm !== 'memory' && win.addEventListener?.( ...this.l )
	},
	unmounted() {
		drop( routers, this )
		win.removeEventListener?.( ...this.l )
	},
	render() {
		const { views, route } = this
		const last = views.length - 1
		// Layouts stay mounted while their children change; the page is re-created when its path or query changes
		return views.reduceRight( ( slot, component, i ) => () => h( component, { key: i < last ? i : page( route ), ref: i < last ? undefined : 'activeView', routeParams: this.s.params }, slot && { default: slot } ), null )?.() || null
	},
	methods: {
		proceed( path, pop, replace, match = findMatch( path, this.rs, this.redirects ) ) {
			if ( !pop && this.rm !== 'memory' ) history[replace ? 'replaceState' : 'pushState']( null, '', base + ( this.rm === 'hash' ? '#' : '' ) + path )
			if ( !match.route ) console.warn( `Route "${match.resolved}" not found` )
			this.views = match.route?.chain || [this.rs[0]?.component]
			this.routeParams = match.params
			Object.assign( state, this.s = routeInfo( path, match ) )
			this.route = path
			if ( pop ) return // the first route, or back/forward: the browser restores the scroll position
			const { hash } = this.s
			const behavior = this.scrollSmooth ? 'smooth' : 'auto'
			requestAnimationFrame( () => hash ? document.getElementById( decodeURIComponent( hash ) )?.scrollIntoView( { behavior } ) : win.scrollTo( { top: 0, left: 0, behavior } ) )
		},
		push( location, pop, replace ) {
			const path = routePath( location, this.rs )
			if ( path === this.route ) return
			const go = async () => {
				const match = findMatch( path, this.rs, this.redirects )
				const to = routeInfo( path, match )
				const from = { ...this.s }
				const id = ++this.n
				for ( const guard of this.bg ) {
					const next = await guard( to, from )
					if ( id !== this.n || next === false ) return // a newer navigation started while this guard ran, or the guard cancelled
					if ( next ) return this.push( next, false, replace )
				}
				this.proceed( path, pop, replace, match )
				this.ag.forEach( guard => guard( this.s, from ) )
			}
			const leave = page( path ) !== page( this.route ) && this.$refs.activeView?.beforeRouteLeave
			return leave ? leave( go ) : go()
		},
		replace( location ) { return this.push( location, false, true ) },
		beforeEach( guard ) {
			this.bg.push( guard )
			return () => drop( this.bg, guard )
		},
		afterEach( guard ) {
			this.ag.push( guard )
			return () => drop( this.ag, guard )
		}
	}
}

win.navigation?.addEventListener( 'navigate', event => {
	const router = routers.at( -1 )
	const { destination: to, navigationType: type } = event
	const { pathname, search, hash, origin } = new URL( to.url )
	// Take over link clicks and location changes that lead to a route. Reloads, back/forward (popstate), history.pushState/replaceState
	// (the router's own and the app's), downloads, form posts, other origins and navigations another listener cancelled stay the browser's.
	if ( !router || event.defaultPrevented || type === 'reload' || type === 'traverse' || to.sameDocument && !event.hashChange || event.downloadRequest != null || event.formData || origin !== win.location?.origin ) return

	const stripped = router.rm === 'hash' ? hash.startsWith( '#/' ) && hash.slice( 1 ) : stripBase( pathname )
	if ( !stripped || base && stripped === pathname || !findMatch( stripped, router.rs, router.redirects ).route ) return // outside the base, or no route

	event.preventDefault()
	router.push( router.rm === 'hash' ? stripped : stripped + search + hash, false, type === 'replace' )
} )

export default TinyRouter

export { TinyRouter }

const routerAPI = router => {
	const r = () => router || routers.at( -1 )
	const s = () => r()?.s || state
	return {
		push( location ) { return r()?.push( location ) },
		replace( location ) { return r()?.replace( location ) },
		back() { history.back() },
		forward() { history.forward() },
		go( n ) { history.go( n ) },
		beforeEach( guard ) { return r()?.beforeEach( guard ) },
		afterEach( guard ) { return r()?.afterEach( guard ) },
		get route() { return s().route },
		get path() { return s().path },
		get component() { return r()?.views.at( -1 ) },
		get params() { return s().params },
		get query() { return s().query },
		get hash() { return s().hash },
		get name() { return s().name },
		get matched() { return s().matched },
		get meta() { return s().meta }
	}
}

/**
 * Vue plugin installer — registers the <TinyRouter> component and the $router
 * global. $router reads through the last mounted router; before one mounts,
 * component is undefined and the route state comes from routeState.
 * @usage app.use(TinyRouterInstall)
 */
export const TinyRouterInstall = {
	install( app ) {
		app.component( 'TinyRouter', TinyRouter )
		app.config.globalProperties.$router = routerAPI()
	}
}

export const useRouter = () => routerAPI( !getCurrentInstance() && routers.at( -1 ) )
export const useRoute = () => routeState.value
</script>
