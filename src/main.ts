import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import { preloadCourtImages } from './composables/preloadCourtImages'

preloadCourtImages()
// The decor showcase (`?vitrine=`), in development only: the built site never contains it.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('vitrine')) {
  void import('./showcase/mount').then(({ mountShowcase }) => mountShowcase('#app'))
} else {
  createApp(App).use(createPinia()).mount('#app')
}
