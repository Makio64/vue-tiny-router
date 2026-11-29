# Router API

## TinyRouter Component

The main router component that renders the current route.

### Props

#### `routes`
- **Type:** `Array<RouteObject>`
- **Required:** `true`
- **Description:** Array of route objects defining the routing configuration

```javascript
const routes = [
  { path: '/', name: 'home', component: Home },
  { path: '/user/:id', name: 'user', component: UserProfile },
  { path: '/about', component: About }
]
```

#### `redirects`
- **Type:** `Object`
- **Default:** `{}`
- **Description:** Object mapping old paths to new paths for redirects

```javascript
const redirects = {
  '/old-path': '/new-path',
  '/home': '/',
  '/profile': '/user/123'
}
```

#### `memoryMode`
- **Type:** `Boolean`
- **Default:** `false`
- **Description:** Legacy shortcut for memory-only routing. Prefer `mode="memory"` for new code.

```vue
<TinyRouter :routes="routes" :memoryMode="true" />
```

#### `mode`
- **Type:** `'history' | 'hash' | 'memory'`
- **Default:** `'history'`
- **Description:** Choose browser history URLs, hash URLs, or memory-only routing.

```vue
<TinyRouter :routes="routes" mode="hash" />
```

### Base path (subpath deployments)

Auto-detected from Vite's `import.meta.env.BASE_URL`. Just set `base: '/jsmap/'` in `vite.config.js` and it works — routes stay app-relative, the router strips the prefix on match and re-adds it on history writes.

For non-Vite bundlers, override the exported `basePath` ref before mount:

```js
import { basePath } from 'vue-tiny-router'
basePath.value = '/jsmap/'
```

### Usage

```vue
<template>
  <TinyRouter 
    :routes="routes" 
    :redirects="redirects" 
    mode="history"
  />
</template>

<script>
import { TinyRouter } from 'vue-tiny-router'

export default {
  components: { TinyRouter },
  data() {
    return {
      routes: [
        { path: '/', component: Home },
        { path: '/about', component: About }
      ],
      redirects: {
        '/home': '/'
      }
    }
  }
}
</script>
```

## RouteObject

Definition of a route object.

### Properties

#### `path`
- **Type:** `String`
- **Required:** `true`
- **Description:** The route path pattern

```javascript
// Static path
{ path: '/', component: Home }

// Dynamic parameter
{ path: '/user/:id', component: UserProfile }

// Multiple parameters
{ path: '/user/:id/post/:postId', component: UserPost }
```

#### `name`
- **Type:** `String`
- **Required:** `false`
- **Description:** Optional route name for object navigation.

```javascript
{ path: '/user/:id', name: 'user', component: UserProfile }
router.push({ name: 'user', params: { id: 123 } })
```

#### `component`
- **Type:** `Component`
- **Required:** `true`
- **Description:** The Vue component to render for this route

```javascript
import Home from './views/Home.vue'
import { defineAsyncComponent } from 'vue'

const routes = [
  // Regular component
  { path: '/', component: Home },
  
  // Lazy loaded component
  { 
    path: '/about', 
    component: defineAsyncComponent(() => import('./views/About.vue'))
  }
]
```

#### `children`
- **Type:** `Array<RouteObject>`
- **Required:** `false`
- **Description:** Nested child routes. Parent components render children through the default slot.

```javascript
const routes = [
  {
    path: '/user/:id',
    component: UserLayout,
    children: [
      { path: 'settings', component: UserSettings }
    ]
  }
]
```

## Global Properties

When you install `TinyRouterInstall`, these properties are available on `this.$router`.

### `$router.push(location)`
- **Type:** `Function`
- **Parameters:** `location: String | RouteLocation`
- **Description:** Navigate to a new route

```javascript
// Navigate to a route
this.$router.push('/')
this.$router.push('/about')

// Navigate with parameters
this.$router.push('/user/123')

// Navigate with anchor
this.$router.push('/#section')

// Navigate with a route object
this.$router.push({ name: 'user', params: { id: 123 }, query: { tab: 'posts' } })
```

### `$router.replace(location)`
- **Type:** `Function`
- **Parameters:** `location: String | RouteLocation`
- **Description:** Navigate without adding a history entry

### `$router.route`
- **Type:** `String` (getter)
- **Description:** Get the current route path

```javascript
console.log(this.$router.route) // '/user/123'
```

### `$router.params`
- **Type:** `Object` (getter)
- **Description:** Get route parameters object

```javascript
// For route '/user/:id' with URL '/user/123'
console.log(this.$router.params) // { id: '123' }

// For route '/user/:id/post/:postId' with URL '/user/123/post/456'
console.log(this.$router.params) // { id: '123', postId: '456' }
```

### `$router.query`
- **Type:** `Object` (getter)
- **Description:** Parsed query string values.

```javascript
// For URL '/search?q=vue&page=2'
console.log(this.$router.query) // { q: 'vue', page: '2' }
```

### `$router.meta`
- **Type:** `Object` (getter)
- **Description:** Metadata from the matched route. Nested routes merge parent and child `meta`.

### `$router.matched`
- **Type:** `Boolean` (getter)
- **Description:** Whether the current URL matched a route, including explicit catch-all routes.

### `$router.component`
- **Type:** `Component` (getter)
- **Description:** Get the current component instance

```javascript
console.log(this.$router.component) // Current component
```

## Route Guards

Components can implement leave guards, and the router can register global guards.

### `$router.beforeEach(guard)`

Registers a global guard. Return `false` to cancel or return a string/location to redirect.

```javascript
const remove = this.$router.beforeEach((to, from) => {
  if (to.meta.requiresAuth) return '/login'
})
```

### `$router.afterEach(guard)`

Registers a hook that runs after successful navigation.

### `beforeRouteLeave(next)`

Called before leaving the current route.

```javascript
export default {
  name: 'MyComponent',
  methods: {
    beforeRouteLeave(next) {
      // Allow navigation
      next()
      
      // Or block navigation
      // Don't call next() to prevent navigation
      
      // Async operations
      this.saveData().then(() => {
        next()
      })
    }
  }
}
```

#### Parameters

- **`next`** `Function` - Call this function to allow navigation

#### Example Use Cases

```javascript
// Confirm before leaving
beforeRouteLeave(next) {
  if (confirm('Are you sure you want to leave?')) {
    next()
  }
}

// Check for unsaved changes
beforeRouteLeave(next) {
  if (this.hasUnsavedChanges) {
    if (confirm('You have unsaved changes. Leave anyway?')) {
      next()
    }
  } else {
    next()
  }
}

// Async validation
beforeRouteLeave(next) {
  this.validateForm().then(isValid => {
    if (isValid) {
      next()
    } else {
      alert('Please fix form errors before leaving')
    }
  })
}
```

## Exports

### Named Exports

```javascript
import { 
  TinyRouter,          // Main router component
  TinyRouterInstall,   // Vue plugin installer
  defaultRoute,        // Reactive ref for default route
  initialRoute,        // Reactive ref for initial route
  initialQuery,        // Reactive ref for initial query
  basePath,            // Reactive ref for subpath deployments
  routeState,          // Reactive current route state
  useRouter,           // Composition API: programmatic navigation + state
  useRoute             // Composition API: reactive route state
} from 'vue-tiny-router'
```

### Default Export

```javascript
import TinyRouter from 'vue-tiny-router'
// Same as importing { TinyRouter }
```

## Composables (Composition API)

Use these helpers inside `setup()` or `<script setup>` to access router state and navigate programmatically with a tiny API.

### `useRouter()`
- Returns an object with:
  - `push(location)` / `replace(location)` → navigate to a new route
  - `beforeEach(fn)` / `afterEach(fn)` → global navigation hooks
  - `route: string` → reactive current path
  - `params: Record<string,string>` → reactive params
  - `query: Record<string,string>` → parsed query
  - `meta: Record<string,any>` → route meta
  - `component` → current matched component (non-reactive reference)

Example:

```vue
<script setup>
import { useRouter } from 'vue-tiny-router'
const router = useRouter()
router.push('/about')
</script>
```

### `useRoute()`
- Returns an object with:
  - `route: string` → reactive current path
  - `params: Record<string,string>` → reactive params
  - `query: Record<string,string>` → parsed query
  - `meta: Record<string,any>` → route meta
  - `matched: boolean` → whether a route matched

Example:

```vue
<script setup>
import { useRoute } from 'vue-tiny-router'
const route = useRoute()
</script>

<template>
  <div>Now at: {{ route.route }}</div>
  <div>User id: {{ route.params.id }}</div>
  <TinyRouter :routes="routes" />
</template>
```

## Reactive Configuration

### `defaultRoute`
- **Type:** `Ref<String>`
- **Description:** Set a default route to redirect to on app start

```javascript
import { defaultRoute } from 'vue-tiny-router'

// Redirect to dashboard on app start
defaultRoute.value = '/dashboard'
```

### `initialRoute`
- **Type:** `Ref<String>`
- **Description:** The initial route when the app started
- **Default:** `window.location.pathname`

### `initialQuery`
- **Type:** `Ref<String>`
- **Description:** The initial query parameters when the app started
- **Default:** `window.location.search`

### `basePath`
- **Type:** `Ref<String>`
- **Description:** Base path used for subpath deployments

### `routeState`
- **Type:** `Ref<RouteState>`
- **Description:** Reactive current route, params, query, hash, meta, and matched state

## Browser Navigation

Vue Tiny Router automatically handles:

- **Link interception**: Clicks on `<a>` tags are intercepted if they match a route
- **Back/Forward buttons**: Browser navigation is handled automatically, and the browser restores the scroll position
- **History API**: Uses `pushState` for navigation in history and hash modes
- **Left to the browser**: reloads, downloads, form posts, links outside the base path, and your own `history.pushState()` / `replaceState()` calls, which only change the URL

## Memory Mode

When `memoryMode` is enabled:

- Router maintains internal state without affecting browser history
- `history.pushState()` is not called
- Perfect for embedded applications or testing
- Multiple router instances can coexist

```vue
<TinyRouter :routes="routes" :memoryMode="true" />
```

## Hash Mode

Hash mode stores the app route after `#`, which is useful for static hosting:

```vue
<TinyRouter :routes="routes" mode="hash" />
```