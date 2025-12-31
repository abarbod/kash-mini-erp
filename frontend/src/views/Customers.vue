<template>
  <div class="customers-page">
    <div class="page-header">
      <h2>{{ $t('customers.title') }}</h2>
      <button @click="showForm = true; editingCustomer = null" class="btn btn-primary">{{ $t('customers.newCustomer') }}</button>
    </div>

    <div class="filters">
      <input v-model="filters.search" type="text" :placeholder="$t('customers.searchPlaceholder')" class="input" />
      <select v-model="filters.active" class="select">
        <option value="">{{ $t('common.all') }}</option>
        <option value="true">{{ $t('common.active') }}</option>
        <option value="false">{{ $t('common.inactive') }}</option>
      </select>
    </div>

    <DataTable
      :data="filteredCustomers"
      :columns="columns"
      :loading="loading"
      :pagination="true"
      :page-size="10"
    >
      <template #cell-actions="{ row }">
        <button @click="editCustomer(row)" class="btn btn-sm">{{ $t('common.edit') }}</button>
        <button @click="deleteCustomer(row.id)" class="btn btn-sm btn-danger">{{ $t('common.delete') }}</button>
      </template>
      <template #cell-is_active="{ row }">
        <span :class="['badge', row.is_active ? 'active' : 'inactive']">
          {{ row.is_active ? $t('common.active') : $t('common.inactive') }}
        </span>
      </template>
    </DataTable>

    <!-- Customer Form Modal -->
    <Modal :show="showForm" :title="editingCustomer ? $t('customers.editCustomer') : $t('customers.newCustomer')" @close="showForm = false">
      <form @submit.prevent="saveCustomer" class="form">
        <div class="form-group">
          <label>{{ $t('customers.name') }} *</label>
          <input v-model="form.name" type="text" required class="input" />
        </div>
        <div class="form-group">
          <label>{{ $t('customers.vatNumber') }}</label>
          <input v-model="form.vat_number" type="text" class="input" />
        </div>
        <div class="form-group">
          <label>{{ $t('customers.phone') }}</label>
          <input v-model="form.phone" type="text" class="input" />
        </div>
        <div class="form-group">
          <label>{{ $t('customers.email') }}</label>
          <input v-model="form.email" type="email" class="input" />
        </div>
        <div class="form-group">
          <label>{{ $t('customers.address') }}</label>
          <textarea v-model="form.address" class="textarea" rows="3"></textarea>
        </div>
        <div class="form-group">
          <label>
            <input v-model="form.is_active" type="checkbox" />
            {{ $t('common.active') }}
          </label>
        </div>
      </form>
      <template #footer>
        <button @click="showForm = false" class="btn btn-secondary">{{ $t('common.cancel') }}</button>
        <button @click="saveCustomer" class="btn btn-primary">{{ $t('common.save') }}</button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import api from '@/services/api'
import DataTable from '@/components/DataTable.vue'
import Modal from '@/components/Modal.vue'

const { t } = useI18n()

const customers = ref([])
const loading = ref(false)
const showForm = ref(false)
const editingCustomer = ref(null)

const filters = ref({
  search: '',
  active: ''
})

const form = ref({
  name: '',
  vat_number: '',
  phone: '',
  email: '',
  address: '',
  is_active: true
})

const columns = computed(() => [
  { key: 'name', label: t('customers.name') },
  { key: 'vat_number', label: t('customers.vatNumber') },
  { key: 'phone', label: t('customers.phone') },
  { key: 'email', label: t('customers.email') },
  { key: 'is_active', label: t('common.status') },
  { key: 'actions', label: t('common.actions'), width: '150px' }
])

const filteredCustomers = computed(() => {
  let result = customers.value
  if (filters.value.search) {
    const search = filters.value.search.toLowerCase()
    result = result.filter(c => 
      c.name.toLowerCase().includes(search) ||
      (c.email && c.email.toLowerCase().includes(search)) ||
      (c.phone && c.phone.includes(search))
    )
  }
  if (filters.value.active !== '') {
    const active = filters.value.active === 'true'
    result = result.filter(c => c.is_active === active)
  }
  return result
})

async function loadCustomers() {
  loading.value = true
  try {
    const res = await api.get('/customers')
    customers.value = res.data
  } catch (error) {
    console.error('Error loading customers:', error)
    alert('Error loading customers: ' + (error.response?.data?.message || error.message))
  } finally {
    loading.value = false
  }
}

function editCustomer(customer) {
  editingCustomer.value = customer
  form.value = { ...customer }
  showForm.value = true
}

async function saveCustomer() {
  try {
    if (editingCustomer.value) {
      await api.patch(`/customers/${editingCustomer.value.id}`, form.value)
    } else {
      await api.post('/customers', form.value)
    }
    showForm.value = false
    editingCustomer.value = null
    resetForm()
    await loadCustomers()
  } catch (error) {
    alert('Error saving customer: ' + (error.response?.data?.message || error.message))
  }
}

async function deleteCustomer(id) {
  if (!confirm(t('customers.deleteConfirm'))) return
  try {
    await api.delete(`/customers/${id}`)
    await loadCustomers()
  } catch (error) {
    alert('Error deleting customer: ' + (error.response?.data?.message || error.message))
  }
}

function resetForm() {
  form.value = {
    name: '',
    vat_number: '',
    phone: '',
    email: '',
    address: '',
    is_active: true
  }
}

onMounted(() => {
  loadCustomers()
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

.input {
  flex: 1;
  max-width: 300px;
}

.form {
  display: flex;
  flex-direction: column;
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

.textarea {
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-family: inherit;
  resize: vertical;
}

.badge {
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-size: 0.875rem;
  font-weight: 500;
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
