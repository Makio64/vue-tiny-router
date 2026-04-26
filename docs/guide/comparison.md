# Comparison with Other Routers

## Quick Take

`vue-tiny-router` is built for Vue apps that want real routing features without adopting a large routing framework. It keeps the API close to familiar router patterns while staying tiny, dependency-free, and easy to reason about.

## vue-tiny-router vs vue-router


| Feature                              | vue-tiny-router    | vue-router                 |
| ------------------------------------ | ------------------ | -------------------------- |
| Bundle size (Brotli)                 | **~2.2 kB**        | ~34 kB                     |
| Route parameters                     | Yes                | Yes                        |
| Route guards                         | Component + global | Route + component + global |
| Route meta                           | Yes                | Yes                        |
| Lazy loading                         | Yes                | Yes                        |
| Redirects                            | Yes                | Yes                        |
| `replace()` / `back()` / `forward()` | Yes                | Yes                        |
| Memory mode                          | Yes                | Via `createMemoryHistory`  |
| Nested routes                        | Layout children    | Yes                        |
| Named routes                         | Yes                | Yes                        |
| Named views                          | No                 | Yes                        |
| Per-route guards                     | No                 | Yes                        |
| SSR-safe import                      | Yes                | Yes                        |
| Route transitions                    | No                 | Yes                        |
| Navigation failures                  | No                 | Yes                        |
| Scroll behavior config               | Basic              | Advanced                   |


## Why it compares well

- **Tiny but useful:** The core stays around `~2.2 kB` while covering the routing features most small and medium Vue SPAs need.
- **Vue-native:** Routes render Vue components directly and expose state through `useRoute()`, `useRouter()`, and `$router`.
- **No runtime dependencies:** Only Vue is required as a peer dependency.
- **Low API overhead:** String navigation still works, but object navigation, names, params, query, guards, and nested layouts are available when needed.
- **Easy migration path:** Apps using common `vue-router` patterns can often move over without introducing a new mental model.

## When to use vue-tiny-router

- **Small to medium projects** with straightforward routing needs
- **Performance-critical apps** where every kilobyte matters
- **Embedded Vue widgets** inside larger applications
- **Prototypes and MVPs** where simplicity is key
- Projects with **straightforward route trees**

## When to use vue-router

- **Large applications** with complex named views or route records
- Projects requiring deep SSR framework integration (Nuxt.js)
- Apps needing **named views**, **per-route enter guards**, or navigation failure objects
- Teams that rely on the full **Vue Router DevTools** integration

## Migration

Already using vue-router? See the [migration guide](/migration/from-vue-router) for a step-by-step transition.