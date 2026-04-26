<script>
import { getCurrentInstance, h, ref } from 'vue'

let TinyRouterInstance
let isNavigatingProgrammatically = false
const regexCache = {}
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
export const routeState = ref( { route: initialRoute.value + initialQuery.value, path: initialRoute.value, params: {}, query: {}, meta: {}, matched: false } )
const state = routeState.value

const splitPath = path => {
	const hashAt = path.indexOf( '#' )
	const hash = hashAt > -1 ? path.slice( hashAt ) : ''
	const noHash = hashAt > -1 ? path.slice( 0, hashAt ) : path
	const queryAt = noHash.indexOf( '?' )
	return {
		path: noHash.slice( 0, queryAt > -1 ? queryAt : noHash.length ) || '/',
		search: queryAt > -1 ? noHash.slice( queryAt ) : '',
		hash
	}
}

const readQuery = search => Object.fromEntries( new URLSearchParams( search ) )

const writeQuery = query => ( query = query && new URLSearchParams( query ).toString() ) ? '?' + query : ''

const cleanPath = path => {
	const parts = splitPath( path )
	const pathname = stripBase( ( parts.path[0] === '/' ? parts.path : '/' + parts.path ).replace( /\/{2,}/g, '/' ) )
	return pathname + parts.search + parts.hash
}

const flatRoutes = ( routes, parent = '', chain = [], meta = {} ) => routes.flatMap( route => {
	const path = route.path === '*' ? '*' : route.path[0] === '/' ? route.path : ( parent.replace( /\/$/, '' ) + '/' + route.path ).replace( /\/{2,}/g, '/' )
	const record = { ...route, path, meta: { ...meta, ...route.meta }, chain: [...chain, route.component] }
	return [record, ...( route.children ? flatRoutes( route.children, path, record.chain, record.meta ) : [] )]
} )

const routePath = ( location, routes ) => {
	if ( typeof location === 'string' ) return cleanPath( location )
	const route = location.name && routes.find( r => r.name === location.name )
	let path = location.path || route?.path || '/'
	route && ( path = path.replace( /:([^/(]+)(?:\([^)]*\)\*)?/g, ( _, key ) => encodeURIComponent( location.params?.[key] ?? '' ) ) )
	return cleanPath( path + writeQuery( location.query ) + ( location.hash ? location.hash[0] === '#' ? location.hash : '#' + location.hash : '' ) )
}

const findMatch = ( path, routes, redirects = {} ) => {
	const pathOnly = splitPath( path ).path
	const resolved = redirects[pathOnly] || pathOnly
	if ( !resolved ) return { route: null, params: {}, resolved: pathOnly }

	// Check exact matches first
	const exactMatch = routes.find( r =>  r.path === resolved || r.path === resolved + '/' || r.path + '/' === resolved )
	if ( exactMatch ) return { route: exactMatch, params: {}, resolved }

	// Check parameterized and wildcard routes
	for ( const route of routes ) {
		if ( !regexCache[route.path] ) {
			const paramNames = []
			let pattern = route.path
			const pathMatch = pattern.includes( '(.*)*' )
			pattern = pattern.replace( /:([^/(]+)\(\.\*\)\*/g, ( _, name ) => {
				paramNames.push( name )
				return '(.*)'
			} )
			// Support wildcard catch-all (e.g., /* or /user/*)
			if ( !pathMatch && pattern.includes( '*' ) ) pattern = pattern.replace( /\*+/g, '.*' )
			pattern = pattern.replace( /:([^/]+)/g, ( _, name ) => {
				paramNames.push( name )
				return '([^/]*)'
			} )

			// Make last segment optional if it has a param
			if ( /:[^/]+$/.test( route.path ) ) {
				const i = pattern.lastIndexOf( '/([^/]*)' )
				if ( i > 0 ) pattern = pattern.slice( 0, i ) + '(?:' + pattern.slice( i ) + ')?'
			}
			regexCache[route.path] = { regex: new RegExp( '^' + pattern + '/?$' ), paramNames }
		}

		const { regex, paramNames } = regexCache[route.path]
		const match = resolved.match( regex )
		if ( match ) {
			const params = paramNames.reduce( ( acc, name, i ) => {
				acc[name] = match[i + 1] || ''
				return acc
			}, {} )
			return { route, params, resolved }
		}
	}

	return { route: null, params: {}, resolved }
}

const routeInfo = ( path, { params, route } ) => {
	const parts = splitPath( path )
	return { route: path, path: parts.path, params, query: readQuery( parts.search ), hash: parts.hash.slice( 1 ), meta: route?.meta || {}, name: route?.name, matched: !!route }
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
	data: () => ( { route: '', routeParams: {}, views: [], rs: [], rm: '', bg: [], ag: [], s: {} } ),
	created() {
		TinyRouterInstance = this
		this.rs = flatRoutes( this.routes )
		this.rm = this.memoryMode ? 'memory' : this.mode || 'history'
		base = basePath.value.replace( /\/$/, '' ) // '/' → '', '/jsmap/' or '/jsmap' → '/jsmap'
		if ( this.rm !== 'memory' ) {
			win.addEventListener?.( this.rm === 'hash' ? 'hashchange' : 'popstate', () => this.push( this.browserRoute(), true ) )
		}
		this.push( defaultRoute.value ? defaultRoute.value + ( initialQuery.value || '' ) : this.browserRoute( true ), true )
	},
	render() {
		const child = this.views.reduceRight( ( slot, component, i ) => () => h( component, { key: this.route + i, ref: i === this.views.length - 1 ? 'activeView' : undefined, routeParams: this.s.params }, slot && { default: slot } ), null )
		return child?.() || null
	},
	methods: {
		browserRoute( first = false ) {
			const location = win.location || {}
			const path = first ? initialRoute.value || location.pathname : location.pathname
			const search = first ? initialQuery.value || location.search : location.search
			return this.rm === 'hash' ? ( location.hash?.startsWith( '#/' ) ? location.hash.slice( 1 ) : '/' ) : ( path || '/' ) + ( search || '' ) + ( location.hash || '' )
		},
		apply( path, match = findMatch( path, this.rs, this.redirects ) ) {
			const route = match.route
			this.routeParams = match.params
			this.views = route ? route.chain : [this.routes[0]?.component]
			if ( !route ) console.warn( `Route "${match.resolved}" not found` )
			this.s = routeInfo( path, match )
			Object.assign( state, this.s )
			return this.s
		},
		async navigate( path, _isPop = true, _isReplace = false ) {
			const match = findMatch( path, this.rs, this.redirects )
			const to = routeInfo( path, match )
			const from = { ...this.s }
			for ( const guard of this.bg ) {
				const next = await guard( to, from )
				if ( next === false ) return
				if ( next ) return this.push( next, false, _isReplace )
			}
			this.proceed( path, _isPop, _isReplace, match )
			this.ag.forEach( guard => guard( this.s, from ) )
		},
		proceed( path, _isPop = true, _isReplace = false, match ) {
			if ( !_isPop ) {
				isNavigatingProgrammatically = true
				setTimeout( () => { isNavigatingProgrammatically = false }, 0 )
				if ( this.rm !== 'memory' ) {
					history[_isReplace ? 'replaceState' : 'pushState']( null, '', base + ( this.rm === 'hash' ? '#' : '' ) + path )
				}
			}
			this.route = path
			this.apply( path, match )

			const first = !this._f
			this._f = true
			if ( first ) return

			const [, hash = ''] = path.split( '#' )
			const behavior = this.scrollSmooth ? 'smooth' : 'auto'
			requestAnimationFrame( () => {
				if ( hash ) {
					document.getElementById( decodeURIComponent( hash ) )?.scrollIntoView( { behavior } )
				} else {
					window.scrollTo( { top: 0, left: 0, behavior } )
				}
			} )
		}
		,
		push( location, _isPop = false, _isReplace = false ) {
			const path = routePath( location, this.rs )
			if ( path === this.route ) return
			const leaveGuard = this.$refs.activeView?.beforeRouteLeave
			const go = () => this.navigate( path, _isPop, _isReplace )
			return leaveGuard ? leaveGuard( go ) : go()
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

win.navigation?.addEventListener( "navigate", event => {
	const { pathname, search, hash, origin } = new URL( event.destination.url )
	if ( isNavigatingProgrammatically || origin !== win.location?.origin || !TinyRouterInstance ) return

	const stripped = TinyRouterInstance.rm === 'hash' ? hash.startsWith( '#/' ) && hash.slice( 1 ) : stripBase( pathname )
	if ( !stripped || base && stripped === pathname ) return // link outside base → let the browser handle it

	const { route } = findMatch( stripped, TinyRouterInstance.rs, TinyRouterInstance.redirects )
	if ( !route ) return

	event.preventDefault()
	TinyRouterInstance.push( TinyRouterInstance.rm === 'hash' ? stripped : stripped + search + hash )
} )

export default TinyRouter

export { TinyRouter }

const routerAPI = router => {
	const r = () => router || TinyRouterInstance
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
 * global. $router reads through TinyRouterInstance to preserve the original
 * pre-mount semantics (route/params/component are undefined until mounted).
 * @usage app.use(TinyRouterInstall)
 */
export const TinyRouterInstall = {
	install( app ) {
		app.component( 'TinyRouter', TinyRouter )
		app.config.globalProperties.$router = routerAPI()
	}
}

export const useRouter = () => routerAPI( !getCurrentInstance() && TinyRouterInstance )
export const useRoute = () => routeState.value
</script>
