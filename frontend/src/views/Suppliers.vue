<template>
  <div class="suppliers-page">
    <div class="page-header">
      <h2>{{ $t('suppliers.title') }}</h2>
      <button @click="showForm = true; editingSupplier = null" class="btn btn-primary">{{ $t('suppliers.newSupplier') }}</button>
    </div>

    <div class="filters">
      <input v-model="filters.search" type="text" :placeholder="$t('suppliers.searchPlaceholder')" class="input" />
      <select v-model="filters.active" class="select">
        <option value="">{{ $t('common.all') }}</option>
        <option value="true">{{ $t('common.active') }}</option>
        <option value="false">{{ $t('common.inactive') }}</option>
      </select>
    </div>

    <DataTable
      :data="filteredSuppliers"
      :columns="columns"
      :loading="loading"
      :pagination="true"
      :page-size="10"
    >
      <template #cell-actions="{ row }">
        <button @click="editSupplier(row)" class="btn btn-sm">{{ $t('common.edit') }}</button>
        <button @click="deleteSupplier(row.id)" class="btn btn-sm btn-danger">{{ $t('common.delete') }}</button>
      </template>
      <template #cell-is_active="{ row }">
        <span :class="['badge', row.is_active ? 'active' : 'inactive']">
          {{ row.is_active ? $t('common.active') : $t('common.inactive') }}
        </span>
      </template>
    </DataTable>

    <!-- Supplier Form Modal -->
    <Modal :show="showForm" :title="editingSupplier ? $t('suppliers.editSupplier') : $t('suppliers.newSupplier')" @close="showForm = false">
      <form @submit.prevent="saveSupplier" class="form">
        <div class="form-group">
          <label>{{ $t('suppliers.name') }} *</label>
          <input v-model="form.name" type="text" required class="input" />
        </div>
        <div class="form-group">
          <label>{{ $t('suppliers.vatNumber') }}</label>
          <input v-model="form.vat_number" type="text" class="input" />
        </div>
        <div class="form-group">
          <label>{{ $t('suppliers.phone') }}</label>
          <input v-model="form.phone" type="text" class="input" />
        </div>
        <div class="form-group">
          <label>{{ $t('suppliers.email') }}</label>
          <input v-model="form.email" type="email" class="input" />
        </div>
        <div class="form-group">
          <label>{{ $t('suppliers.address') }}</label>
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
        <button @click="saveSupplier" class="btn btn-primary">{{ $t('common.save') }}</button>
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

const suppliers = ref([])
const loading = ref(false)
const showForm = ref(false)
const editingSupplier = ref(null)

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
  { key: 'name', label: t('suppliers.name') },
  { key: 'vat_number', label: t('suppliers.vatNumber') },
  { key: 'phone', label: t('suppliers.phone') },
  { key: 'email', label: t('suppliers.email') },
  { key: 'is_active', label: t('common.status') },
  { key: 'actions', label: t('common.actions'), width: '150px' }
])

const filteredSuppliers = computed(() => {
  let result = suppliers.value
  if (filters.value.search) {
    const search = filters.value.search.toLowerCase()
    result = result.filter(s => 
      s.name.toLowerCase().includes(search) ||
      (s.email && s.email.toLowerCase().includes(search)) ||
      (s.phone && s.phone.includes(search))
    )
  }
  if (filters.value.active !== '') {
    const active = filters.value.active === 'true'
    result = result.filter(s => s.is_active === active)
  }
  return result
})

async function loadSuppliers() {
  loading.value = true
  try {
    const res = await api.get('/suppliers')
    suppliers.value = res.data
  } catch (error) {
    console.error('Error loading suppliers:', error)
    alert('Error loading suppliers: ' + (error.response?.data?.message || error.message))
  } finally {
    loading.value = false
  }
}

function editSupplier(supplier) {
  editingSupplier.value = supplier
  form.value = { ...supplier }
  showForm.value = true
}

async function saveSupplier() {
  try {
    if (editingSupplier.value) {
      await api.patch(`/suppliers/${editingSupplier.value.id}`, form.value)
    } else {
      await api.post('/suppliers', form.value)
    }
    showForm.value = false
    editingSupplier.value = null
    resetForm()
    await loadSuppliers()
  } catch (error) {
    alert('Error saving supplier: ' + (error.response?.data?.message || error.message))
  }
}

async function deleteSupplier(id) {
  if (!confirm(t('suppliers.deleteConfirm'))) return
  try {
    await api.delete(`/suppliers/${id}`)
    await loadSuppliers()
  } catch (error) {
    alert('Error deleting supplier: ' + (error.response?.data?.message || error.message))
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
  loadSuppliers()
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
