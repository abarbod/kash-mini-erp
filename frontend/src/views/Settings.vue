<template>
  <div class="settings-page">
    <h2>Settings</h2>
    
    <div class="settings-sections">
      <div class="section">
        <h3>Accounting Settings</h3>
        <p>Configure default accounts for posting transactions</p>
        
        <form @submit.prevent="saveSettings" class="settings-form">
          <div class="form-group">
            <label>Accounts Receivable Account *</label>
            <select v-model="form.ar_account_id" required class="select">
              <option value="">Select Account</option>
              <option v-for="account in postingAccounts" :key="account.id" :value="account.id">
                {{ account.code }} - {{ account.name }}
              </option>
            </select>
          </div>
          
          <div class="form-group">
            <label>Accounts Payable Account *</label>
            <select v-model="form.ap_account_id" required class="select">
              <option value="">Select Account</option>
              <option v-for="account in postingAccounts" :key="account.id" :value="account.id">
                {{ account.code }} - {{ account.name }}
              </option>
            </select>
          </div>
          
          <div class="form-group">
            <label>Cash Account *</label>
            <select v-model="form.cash_account_id" required class="select">
              <option value="">Select Account</option>
              <option v-for="account in postingAccounts" :key="account.id" :value="account.id">
                {{ account.code }} - {{ account.name }}
              </option>
            </select>
          </div>
          
          <div class="form-group">
            <label>Sales Account *</label>
            <select v-model="form.sales_account_id" required class="select">
              <option value="">Select Account</option>
              <option v-for="account in postingAccounts" :key="account.id" :value="account.id">
                {{ account.code }} - {{ account.name }}
              </option>
            </select>
          </div>
          
          <div class="form-group">
            <label>Cost of Goods Sold (COGS) Account *</label>
            <select v-model="form.cogs_account_id" required class="select">
              <option value="">Select Account</option>
              <option v-for="account in postingAccounts" :key="account.id" :value="account.id">
                {{ account.code }} - {{ account.name }}
              </option>
            </select>
          </div>
          
          <div class="form-group">
            <label>Inventory Account *</label>
            <select v-model="form.inventory_account_id" required class="select">
              <option value="">Select Account</option>
              <option v-for="account in postingAccounts" :key="account.id" :value="account.id">
                {{ account.code }} - {{ account.name }}
              </option>
            </select>
          </div>
          
          <div class="form-group">
            <label>VAT Output Account *</label>
            <select v-model="form.vat_output_account_id" required class="select">
              <option value="">Select Account</option>
              <option v-for="account in postingAccounts" :key="account.id" :value="account.id">
                {{ account.code }} - {{ account.name }}
              </option>
            </select>
          </div>
          
          <div class="form-group">
            <label>VAT Input Account *</label>
            <select v-model="form.vat_input_account_id" required class="select">
              <option value="">Select Account</option>
              <option v-for="account in postingAccounts" :key="account.id" :value="account.id">
                {{ account.code }} - {{ account.name }}
              </option>
            </select>
          </div>
          
          <div class="form-actions">
            <button type="submit" class="btn btn-primary" :disabled="loading">
              {{ loading ? 'Saving...' : 'Save Settings' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '@/services/api'

const accounts = ref([])
const settings = ref(null)
const loading = ref(false)

const form = ref({
  ar_account_id: '',
  ap_account_id: '',
  cash_account_id: '',
  sales_account_id: '',
  cogs_account_id: '',
  inventory_account_id: '',
  vat_output_account_id: '',
  vat_input_account_id: ''
})

const postingAccounts = computed(() => {
  return accounts.value.filter(a => a.is_posting && a.is_active)
})

async function loadAccounts() {
  try {
    const res = await api.get('/accounts')
    accounts.value = res.data
  } catch (error) {
    console.error('Error loading accounts:', error)
    alert('Error loading accounts: ' + (error.response?.data?.message || error.message))
  }
}

async function loadSettings() {
  loading.value = true
  try {
    const res = await api.get('/company-accounting-settings')
    if (res.data) {
      settings.value = res.data
      form.value = {
        ar_account_id: res.data.ar_account_id || '',
        ap_account_id: res.data.ap_account_id || '',
        cash_account_id: res.data.cash_account_id || '',
        sales_account_id: res.data.sales_account_id || '',
        cogs_account_id: res.data.cogs_account_id || '',
        inventory_account_id: res.data.inventory_account_id || '',
        vat_output_account_id: res.data.vat_output_account_id || '',
        vat_input_account_id: res.data.vat_input_account_id || ''
      }
    }
  } catch (error) {
    console.error('Error loading settings:', error)
  } finally {
    loading.value = false
  }
}

async function saveSettings() {
  loading.value = true
  try {
    await api.put('/company-accounting-settings', form.value)
    await loadSettings()
    alert('Settings saved successfully')
  } catch (error) {
    alert('Error saving settings: ' + (error.response?.data?.message || error.message))
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadAccounts()
  loadSettings()
})
</script>

<style scoped>
.settings-sections {
  display: grid;
  gap: 1.5rem;
  margin-top: 2rem;
}

.section {
  background: white;
  padding: 1.5rem;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.section h3 {
  margin-bottom: 0.5rem;
  color: #333;
}

.section p {
  color: #666;
  margin-bottom: 1.5rem;
}

.settings-form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.form-group label {
  font-weight: 500;
  color: #333;
}

.select {
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.875rem;
}

.form-actions {
  margin-top: 1rem;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 500;
  font-size: 1rem;
}

.btn-primary {
  background: #007bff;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #0056b3;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
