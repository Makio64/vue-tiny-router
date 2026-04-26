# Query Strings

vue-tiny-router preserves query strings and exposes a small parsed `query` object.

## Reading Query Parameters

Use `useRoute().query` in your components:

```vue
<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-tiny-router'

const route = useRoute()

// Access individual params
const page = computed(() => route.query.page || '1')
const sort = computed(() => route.query.sort || 'date')
</script>
```

## Navigating with Query Strings

Query strings can be passed as part of the path or as an object:

```js
import { useRouter } from 'vue-tiny-router'

const router = useRouter()

// Navigate with query params
router.push('/search?q=vue&page=2')

// Build query strings through object navigation
router.push({ path: '/search', query: { q: 'vue', page: 2 } })
```

## Initial Query

On page load, `initialQuery` captures the query string from the URL:

```js
import { initialQuery } from 'vue-tiny-router'

console.log(initialQuery.value) // "?ref=github&utm_source=blog"
```
