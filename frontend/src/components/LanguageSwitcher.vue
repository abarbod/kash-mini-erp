<template>
  <div class="language-switcher">
    <select v-model="currentLocale" @change="changeLanguage" class="language-select">
      <option value="en">🇺🇸 English</option>
      <option value="ar">🇸🇦 العربية</option>
    </select>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'

const { locale } = useI18n()
const currentLocale = ref(locale.value)

function changeLanguage() {
  locale.value = currentLocale.value
  localStorage.setItem('locale', currentLocale.value)
  // Update HTML dir attribute for RTL support
  document.documentElement.dir = currentLocale.value === 'ar' ? 'rtl' : 'ltr'
  document.documentElement.lang = currentLocale.value
}

onMounted(() => {
  // Set initial dir and lang
  document.documentElement.dir = currentLocale.value === 'ar' ? 'rtl' : 'ltr'
  document.documentElement.lang = currentLocale.value
})
</script>

<style scoped>
.language-switcher {
  display: flex;
  align-items: center;
}

.language-select {
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: white;
  cursor: pointer;
  font-size: 0.875rem;
}

.language-select:hover {
  border-color: #007bff;
}
</style>

