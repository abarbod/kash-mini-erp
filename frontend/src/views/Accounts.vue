<template>
  <div class="accounts-page">
    <div class="page-header">
      <h2>Chart of Accounts</h2>
      <button @click="showForm = true; editingAccount = null; form.parent_id = null" class="btn btn-primary">New Account</button>
    </div>

    <div class="filters">
      <select v-model="filters.category" class="select">
        <option value="">All Categories</option>
        <option value="asset">Assets</option>
        <option value="liability">Liabilities</option>
        <option value="equity">Equity</option>
        <option value="revenue">Revenue</option>
        <option value="expense">Expenses</option>
      </select>
      <select v-model="filters.active" class="select">
        <option value="">All Status</option>
        <option value="true">Active</option>
        <option value="false">Inactive</option>
      </select>
    </div>

    <DataTable
      :data="filteredAccounts"
      :columns="columns"
      :loading="loading"
      :pagination="true"
      :page-size="20"
    >
      <template #cell-code="{ row }">
        <span :style="{ paddingLeft: (getDepth(row) * 20) + 'px' }">
          {{ row.code }}
        </span>
      </template>
      <template #cell-name="{ row }">
        <strong v-if="!row.parent_id">{{ row.name }}</strong>
        <span v-else>{{ row.name }}</span>
      </template>
      <template #cell-is_posting="{ row }">
        <span :class="['badge', row.is_posting ? 'posting' : 'non-posting']">
          {{ row.is_posting ? 'Posting' : 'Summary' }}
        </span>
      </template>
      <template #cell-is_active="{ row }">
        <span :class="['badge', row.is_active ? 'active' : 'inactive']">
          {{ row.is_active ? 'Active' : 'Inactive' }}
        </span>
      </template>
      <template #cell-actions="{ row }">
        <button @click="editAccount(row)" class="btn btn-sm">Edit</button>
        <button @click="addChildAccount(row)" class="btn btn-sm btn-success">Add Child</button>
        <button @click="deleteAccount(row.id)" class="btn btn-sm btn-danger">Delete</button>
      </template>
    </DataTable>

    <!-- Account Form Modal -->
    <Modal :show="showForm" :title="editingAccount ? 'Edit Account' : 'New Account'" @close="showForm = false">
      <form @submit.prevent="saveAccount" class="form">
        <div class="form-row">
          <div class="form-group">
            <label>Account Code *</label>
            <input v-model="form.code" type="text" required class="input" />
          </div>
          <div class="form-group">
            <label>Category *</label>
            <select v-model="form.category" required class="select">
              <option value="">Select Category</option>
              <option value="asset">Asset</option>
              <option value="liability">Liability</option>
              <option value="equity">Equity</option>
              <option value="revenue">Revenue</option>
              <option value="expense">Expense</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Account Name *</label>
          <input v-model="form.name" type="text" required class="input" />
        </div>
        <div class="form-group">
          <label>Parent Account</label>
          <select v-model="form.parent_id" class="select">
            <option value="">None (Top Level)</option>
            <option v-for="acc in parentAccounts" :key="acc.id" :value="acc.id">
              {{ acc.code }} - {{ acc.name }}
            </option>
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Sort Order</label>
            <input v-model.number="form.sort_order" type="number" min="0" class="input" />
          </div>
          <div class="form-group">
            <label>
              <input v-model="form.is_posting" type="checkbox" />
              Posting Account (can receive transactions)
            </label>
          </div>
        </div>
        <div class="form-group">
          <label>
            <input v-model="form.is_active" type="checkbox" />
            Active
          </label>
        </div>
      </form>
      <template #footer>
        <button @click="showForm = false" class="btn btn-secondary">Cancel</button>
        <button @click="saveAccount" class="btn btn-primary">Save</button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '@/services/api'
import DataTable from '@/components/DataTable.vue'
import Modal from '@/components/Modal.vue'

const accounts = ref([])
const loading = ref(false)
const showForm = ref(false)
const editingAccount = ref(null)

const filters = ref({
  category: '',
  active: ''
})

const form = ref({
  code: '',
  name: '',
  category: '',
  parent_id: '',
  is_posting: true,
  sort_order: 0,
  is_active: true
})

const columns = [
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Name' },
  { key: 'category', label: 'Category' },
  { key: 'is_posting', label: 'Type' },
  { key: 'is_active', label: 'Status' },
  { key: 'actions', label: 'Actions', width: '250px' }
]

const parentAccounts = computed(() => {
  return accounts.value.filter(a => a.is_active && a.id !== editingAccount.value?.id)
})

const filteredAccounts = computed(() => {
  let result = accounts.value
  if (filters.value.category) {
    result = result.filter(a => a.category === filters.value.category)
  }
  if (filters.value.active !== '') {
    const active = filters.value.active === 'true'
    result = result.filter(a => a.is_active === active)
  }
  // Sort by code for hierarchical display
  return result.sort((a, b) => a.code.localeCompare(b.code))
})

function getDepth(account) {
  // Simple depth calculation - can be enhanced with proper tree traversal
  if (!account.parent_id) return 0
  const parent = accounts.value.find(a => a.id === account.parent_id)
  if (!parent) return 0
  return 1 + getDepth(parent)
}

async function loadAccounts() {
  loading.value = true
  try {
    const res = await api.get('/accounts')
    accounts.value = res.data
  } catch (error) {
    console.error('Error loading accounts:', error)
    alert('Error loading accounts: ' + (error.response?.data?.message || error.message))
  } finally {
    loading.value = false
  }
}

function editAccount(account) {
  editingAccount.value = account
  form.value = {
    code: account.code || '',
    name: account.name || '',
    category: account.category || '',
    parent_id: account.parent_id || '',
    is_posting: account.is_posting !== false,
    sort_order: account.sort_order || 0,
    is_active: account.is_active !== false
  }
  showForm.value = true
}

function addChildAccount(account) {
  editingAccount.value = null
  form.value = {
    code: '',
    name: '',
    category: account.category || '',
    parent_id: account.id,
    is_posting: true,
    sort_order: 0,
    is_active: true
  }
  showForm.value = true
}

async function saveAccount() {
  try {
    const payload = { ...form.value }
    if (!payload.parent_id) delete payload.parent_id
    
    if (editingAccount.value) {
      await api.patch(`/accounts/${editingAccount.value.id}`, payload)
    } else {
      await api.post('/accounts', payload)
    }
    showForm.value = false
    editingAccount.value = null
    resetForm()
    await loadAccounts()
  } catch (error) {
    alert('Error saving account: ' + (error.response?.data?.message || error.message))
  }
}

async function deleteAccount(id) {
  if (!confirm('Are you sure you want to delete this account?')) return
  try {
    await api.delete(`/accounts/${id}`)
    await loadAccounts()
  } catch (error) {
    alert('Error deleting account: ' + (error.response?.data?.message || error.message))
  }
}

function resetForm() {
  form.value = {
    code: '',
    name: '',
    category: '',
    parent_id: '',
    is_posting: true,
    sort_order: 0,
    is_active: true
  }
}

onMounted(() => {
  loadAccounts()
})
</script>

<style scoped>
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
}

.btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 500;
}

.btn-primary {
  background: #007bff;
  color: white;
}

.btn-secondary {
  background: #6c757d;
  color: white;
}

.btn-success {
  background: #28a745;
  color: white;
}

.btn-danger {
  background: #dc3545;
  color: white;
}

.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.875rem;
  margin-right: 0.5rem;
}

.filters {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.input, .select {
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.875rem;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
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

.badge {
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-size: 0.875rem;
  font-weight: 500;
}

.badge.posting {
  background: #d4edda;
  color: #155724;
}

.badge.non-posting {
  background: #e2e3e5;
  color: #383d41;
}

.badge.active {
  background: #d4edda;
  color: #155724;
}

.badge.inactive {
  background: #f8d7da;
  color: #721c24;
}
</style>
