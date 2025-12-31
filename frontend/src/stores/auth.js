import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/services/api'

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem('token') || null)
  const user = ref(null)
  const company = ref(null)

  const isAuthenticated = computed(() => !!token.value)

  async function login(email, password) {
    try {
      const response = await api.post('/auth/login', { email, password })
      token.value = response.data.token
      user.value = response.data.user
      company.value = response.data.company
      localStorage.setItem('token', token.value)
      return response.data
    } catch (error) {
      throw error
    }
  }

  async function register(data) {
    try {
      const response = await api.post('/auth/register', data)
      token.value = response.data.token
      user.value = response.data.user
      company.value = response.data.company
      localStorage.setItem('token', token.value)
      return response.data
    } catch (error) {
      throw error
    }
  }

  async function logout() {
    token.value = null
    user.value = null
    company.value = null
    localStorage.removeItem('token')
  }

  async function fetchCurrentUser() {
    try {
      const response = await api.get('/auth/me')
      user.value = response.data.user
      company.value = response.data.company
      return response.data
    } catch (error) {
      throw error
    }
  }

  return {
    token,
    user,
    company,
    isAuthenticated,
    login,
    register,
    logout,
    fetchCurrentUser,
  }
})

