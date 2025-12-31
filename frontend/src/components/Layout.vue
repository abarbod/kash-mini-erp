<template>
  <div class="layout">
    <aside class="sidebar">
      <div class="sidebar-header">
        <h1>{{ $t('app.title') }}</h1>
      </div>
      <nav class="sidebar-nav">
        <router-link to="/" class="nav-item">
          <span>{{ $t('nav.dashboard') }}</span>
        </router-link>
        <router-link to="/invoices" class="nav-item">
          <span>{{ $t('nav.invoices') }}</span>
        </router-link>
        <router-link to="/purchases" class="nav-item">
          <span>{{ $t('nav.purchases') }}</span>
        </router-link>
        <router-link to="/items" class="nav-item">
          <span>{{ $t('nav.items') }}</span>
        </router-link>
        <router-link to="/customers" class="nav-item">
          <span>{{ $t('nav.customers') }}</span>
        </router-link>
        <router-link to="/suppliers" class="nav-item">
          <span>{{ $t('nav.suppliers') }}</span>
        </router-link>
        <router-link to="/accounts" class="nav-item">
          <span>{{ $t('nav.accounts') }}</span>
        </router-link>
        <router-link to="/journal-entries" class="nav-item">
          <span>{{ $t('nav.journalEntries') }}</span>
        </router-link>
        <router-link to="/pos" class="nav-item">
          <span>{{ $t('nav.pos') }}</span>
        </router-link>
        <router-link to="/reports" class="nav-item">
          <span>{{ $t('nav.reports') }}</span>
        </router-link>
        <router-link to="/settings" class="nav-item">
          <span>{{ $t('nav.settings') }}</span>
        </router-link>
      </nav>
      <div class="sidebar-footer">
        <button @click="handleLogout" class="logout-btn">{{ $t('nav.logout') }}</button>
      </div>
    </aside>
    <main class="main-content">
      <header class="header">
        <h2>{{ pageTitle }}</h2>
        <div class="header-right">
          <LanguageSwitcher />
          <div class="user-info">
            <span>{{ authStore.user?.email }}</span>
          </div>
        </div>
      </header>
      <div class="content">
        <router-view />
      </div>
    </main>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useI18n } from 'vue-i18n'
import LanguageSwitcher from './LanguageSwitcher.vue'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const { t } = useI18n()

const pageTitle = computed(() => {
  const titles = {
    '/': t('nav.dashboard'),
    '/invoices': t('nav.invoices'),
    '/purchases': t('nav.purchases'),
    '/items': t('nav.items'),
    '/customers': t('nav.customers'),
    '/suppliers': t('nav.suppliers'),
    '/accounts': t('nav.accounts'),
    '/reports': t('nav.reports'),
    '/journal-entries': t('nav.journalEntries'),
    '/pos': t('nav.pos'),
    '/settings': t('nav.settings'),
  }
  return titles[route.path] || t('app.title')
})

async function handleLogout() {
  await authStore.logout()
  router.push('/login')
}
</script>

<style scoped>
.layout {
  display: flex;
  min-height: 100vh;
}

.sidebar {
  width: 250px;
  background: #2c3e50;
  color: white;
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  padding: 1.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.sidebar-header h1 {
  font-size: 1.5rem;
  font-weight: 600;
}

.sidebar-nav {
  flex: 1;
  padding: 1rem 0;
}

.nav-item {
  display: block;
  padding: 0.75rem 1.5rem;
  color: rgba(255, 255, 255, 0.8);
  text-decoration: none;
  transition: background 0.2s;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.1);
}

.nav-item.router-link-active {
  background: rgba(255, 255, 255, 0.2);
  color: white;
  font-weight: 500;
}

.sidebar-footer {
  padding: 1rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.logout-btn {
  width: 100%;
  padding: 0.75rem;
  background: rgba(255, 255, 255, 0.1);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.2s;
}

.logout-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.header {
  background: white;
  padding: 1.5rem 2rem;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.header h2 {
  font-size: 1.5rem;
  font-weight: 600;
  color: #333;
}

.user-info {
  color: #666;
}

.content {
  flex: 1;
  padding: 2rem;
  overflow-y: auto;
}
</style>

