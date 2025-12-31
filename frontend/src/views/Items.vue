<template>
  <div class="items-page">
    <div class="page-header">
      <h2>{{ $t('items.title') }}</h2>
      <button @click="showForm = true; editingItem = null" class="btn btn-primary">{{ $t('items.newItem') }}</button>
    </div>

    <div class="filters">
      <input v-model="filters.search" type="text" :placeholder="$t('items.searchPlaceholder')" class="input" />
      <select v-model="filters.stocked" class="select">
        <option value="">{{ $t('items.allItems') }}</option>
        <option value="true">{{ $t('items.stockedOnly') }}</option>
        <option value="false">{{ $t('items.nonStockedOnly') }}</option>
      </select>
      <select v-model="filters.active" class="select">
        <option value="">{{ $t('common.allStatus') }}</option>
        <option value="true">{{ $t('common.active') }}</option>
        <option value="false">{{ $t('common.inactive') }}</option>
      </select>
    </div>

    <DataTable
      :data="filteredItems"
      :columns="columns"
      :loading="loading"
      :pagination="true"
      :page-size="10"
    >
      <template #cell-sales_price="{ row }">
        {{ formatCurrency(row.sales_price) }}
      </template>
      <template #cell-purchase_price="{ row }">
        {{ formatCurrency(row.purchase_price) }}
      </template>
      <template #cell-stock_on_hand="{ row }">
        {{ row.is_stocked ? formatNumber(row.stock_on_hand || 0) : '-' }}
      </template>
      <template #cell-is_stocked="{ row }">
        <span :class="['badge', row.is_stocked ? 'stocked' : 'non-stocked']">
          {{ row.is_stocked ? $t('items.stocked') : $t('items.nonStocked') }}
        </span>
      </template>
      <template #cell-is_active="{ row }">
        <span :class="['badge', row.is_active ? 'active' : 'inactive']">
          {{ row.is_active ? $t('common.active') : $t('common.inactive') }}
        </span>
      </template>
      <template #cell-actions="{ row }">
        <button @click="editItem(row)" class="btn btn-sm">{{ $t('common.edit') }}</button>
        <button @click="deleteItem(row.id)" class="btn btn-sm btn-danger">{{ $t('common.delete') }}</button>
      </template>
    </DataTable>

    <!-- Item Form Modal -->
    <Modal :show="showForm" :title="editingItem ? $t('items.editItem') : $t('items.newItem')" @close="showForm = false">
      <form @submit.prevent="saveItem" class="form">
        <div class="form-row">
          <div class="form-group">
            <label>{{ $t('items.sku') }}</label>
            <input v-model="form.sku" type="text" class="input" />
          </div>
          <div class="form-group">
            <label>{{ $t('items.barcode') }}</label>
            <input v-model="form.barcode" type="text" class="input" />
          </div>
        </div>
        <div class="form-group">
          <label>{{ $t('items.name') }} *</label>
          <input v-model="form.name" type="text" required class="input" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>{{ $t('items.unit') }}</label>
            <input v-model="form.unit" type="text" :placeholder="$t('items.unitPlaceholder')" class="input" />
          </div>
          <div class="form-group">
            <label>{{ $t('items.defaultVatRate') }}</label>
            <select v-model="form.default_vat_rate_id" class="select">
              <option value="">{{ $t('common.none') }}</option>
              <option v-for="vat in vatRates" :key="vat.id" :value="vat.id">
                {{ vat.name }} ({{ vat.rate }}%)
              </option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>{{ $t('items.salesPrice') }} *</label>
            <input v-model.number="form.sales_price" type="number" step="0.01" min="0" required class="input" />
          </div>
          <div class="form-group">
            <label>{{ $t('items.purchasePrice') }} *</label>
            <input v-model.number="form.purchase_price" type="number" step="0.01" min="0" required class="input" />
          </div>
        </div>
        <div class="form-group">
          <label>
            <input v-model="form.is_stocked" type="checkbox" />
            {{ $t('items.trackInventory') }}
          </label>
        </div>
        <div v-if="form.is_stocked" class="form-group">
          <label>{{ $t('items.reorderLevel') }}</label>
          <input v-model.number="form.reorder_level" type="number" min="0" class="input" />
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
        <button @click="saveItem" class="btn btn-primary">{{ $t('common.save') }}</button>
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

const items = ref([])
const vatRates = ref([])
const loading = ref(false)
const showForm = ref(false)
const editingItem = ref(null)

const filters = ref({
  search: '',
  stocked: '',
  active: ''
})

const form = ref({
  sku: '',
  barcode: '',
  name: '',
  unit: '',
  is_stocked: false,
  sales_price: 0,
  purchase_price: 0,
  default_vat_rate_id: '',
  reorder_level: 0,
  is_active: true
})

const columns = computed(() => [
  { key: 'sku', label: t('items.sku') },
  { key: 'name', label: t('items.name') },
  { key: 'unit', label: t('items.unit') },
  { key: 'sales_price', label: t('items.salesPrice'), format: 'currency' },
  { key: 'purchase_price', label: t('items.purchasePrice'), format: 'currency' },
  { key: 'is_stocked', label: t('items.type') },
  { key: 'stock_on_hand', label: t('items.stockOnHand') },
  { key: 'is_active', label: t('common.status') },
  { key: 'actions', label: t('common.actions'), width: '150px' }
])

const filteredItems = computed(() => {
  let result = items.value
  if (filters.value.search) {
    const search = filters.value.search.toLowerCase()
    result = result.filter(i => 
      i.name.toLowerCase().includes(search) ||
      (i.sku && i.sku.toLowerCase().includes(search)) ||
      (i.barcode && i.barcode.includes(search))
    )
  }
  if (filters.value.stocked !== '') {
    const stocked = filters.value.stocked === 'true'
    result = result.filter(i => i.is_stocked === stocked)
  }
  if (filters.value.active !== '') {
    const active = filters.value.active === 'true'
    result = result.filter(i => i.is_active === active)
  }
  return result
})

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR' }).format(value || 0)
}

function formatNumber(value) {
  return new Intl.NumberFormat('en-US').format(value || 0)
}

async function loadVatRates() {
  try {
    const res = await api.get('/vat-rates')
    vatRates.value = res.data
  } catch (error) {
    console.error('Error loading VAT rates:', error)
  }
}

async function loadItems() {
  loading.value = true
  try {
    const res = await api.get('/items')
    items.value = res.data
  } catch (error) {
    console.error('Error loading items:', error)
    alert('Error loading items: ' + (error.response?.data?.message || error.message))
  } finally {
    loading.value = false
  }
}

function editItem(item) {
  editingItem.value = item
  form.value = {
    sku: item.sku || '',
    barcode: item.barcode || '',
    name: item.name || '',
    unit: item.unit || '',
    is_stocked: item.is_stocked || false,
    sales_price: item.sales_price || 0,
    purchase_price: item.purchase_price || 0,
    default_vat_rate_id: item.default_vat_rate_id || '',
    reorder_level: item.reorder_level || 0,
    is_active: item.is_active !== false
  }
  showForm.value = true
}

async function saveItem() {
  try {
    if (editingItem.value) {
      await api.patch(`/items/${editingItem.value.id}`, form.value)
    } else {
      await api.post('/items', form.value)
    }
    showForm.value = false
    editingItem.value = null
    resetForm()
    await loadItems()
  } catch (error) {
    alert('Error saving item: ' + (error.response?.data?.message || error.message))
  }
}

async function deleteItem(id) {
  if (!confirm(t('items.deleteConfirm'))) return
  try {
    await api.delete(`/items/${id}`)
    await loadItems()
  } catch (error) {
    alert('Error deleting item: ' + (error.response?.data?.message || error.message))
  }
}

function resetForm() {
  form.value = {
    sku: '',
    barcode: '',
    name: '',
    unit: '',
    is_stocked: false,
    sales_price: 0,
    purchase_price: 0,
    default_vat_rate_id: '',
    reorder_level: 0,
    is_active: true
  }
}

onMounted(() => {
  loadVatRates()
  loadItems()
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

.badge.stocked {
  background: #cce5ff;
  color: #004085;
}

.badge.non-stocked {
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
