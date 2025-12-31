<template>
  <div class="purchases-page">
    <div class="page-header">
      <h2>Purchases</h2>
      <button @click="showForm = true; editingPurchase = null" class="btn btn-primary">New Purchase</button>
    </div>

    <div class="filters">
      <input v-model="filters.search" type="text" placeholder="Search purchases..." class="input" />
      <select v-model="filters.status" class="select">
        <option value="">All Status</option>
        <option value="draft">Draft</option>
        <option value="posted">Posted</option>
      </select>
      <select v-model="filters.supplier_id" class="select">
        <option value="">All Suppliers</option>
        <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">
          {{ supplier.name }}
        </option>
      </select>
    </div>

    <DataTable
      :data="filteredPurchases"
      :columns="columns"
      :loading="loading"
      :pagination="true"
      :page-size="10"
    >
      <template #cell-total="{ row }">
        {{ formatCurrency(row.total) }}
      </template>
      <template #cell-purchase_date="{ row }">
        {{ formatDate(row.purchase_date) }}
      </template>
      <template #cell-status="{ row }">
        <span :class="['badge', row.status]">{{ row.status }}</span>
      </template>
      <template #cell-actions="{ row }">
        <button @click="viewPurchase(row)" class="btn btn-sm">View</button>
        <button v-if="row.status === 'draft'" @click="editPurchase(row)" class="btn btn-sm">Edit</button>
        <button v-if="row.status === 'draft'" @click="confirmPost(row)" class="btn btn-sm btn-success">Post</button>
        <button v-if="row.status === 'draft'" @click="deletePurchase(row.id)" class="btn btn-sm btn-danger">Delete</button>
      </template>
    </DataTable>

    <!-- Purchase Form Modal -->
    <Modal :show="showForm" :title="editingPurchase ? 'Edit Purchase' : 'New Purchase'" @close="showForm = false" :close-on-overlay="false">
      <div class="purchase-form">
        <div class="form-row">
          <div class="form-group">
            <label>Supplier *</label>
            <select v-model="form.supplier_id" required class="select">
              <option value="">Select Supplier</option>
              <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">
                {{ supplier.name }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label>Purchase Date *</label>
            <input v-model="form.purchase_date" type="date" required class="input" />
          </div>
        </div>

        <div class="purchase-lines">
          <div class="lines-header">
            <h4>Purchase Lines</h4>
            <button type="button" @click="addLine" class="btn btn-sm btn-primary">Add Line</button>
          </div>
          <table class="lines-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Description</th>
                <th>Qty</th>
                <th>Unit Cost</th>
                <th>VAT</th>
                <th>Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(line, index) in form.lines" :key="index">
                <td>
                  <select v-model="line.item_id" @change="onItemChange(line, index)" class="select-sm">
                    <option value="">Select Item</option>
                    <option v-for="item in items" :key="item.id" :value="item.id">
                      {{ item.name }}
                    </option>
                  </select>
                </td>
                <td>
                  <input v-model="line.description" type="text" required class="input-sm" />
                </td>
                <td>
                  <input v-model.number="line.qty" type="number" step="0.01" min="0" @input="calculateLineTotal(line)" class="input-sm" />
                </td>
                <td>
                  <input v-model.number="line.unit_cost" type="number" step="0.01" min="0" @input="calculateLineTotal(line)" class="input-sm" />
                </td>
                <td>
                  <select v-model="line.vat_rate_id" @change="calculateLineTotal(line)" class="select-sm">
                    <option value="">No VAT</option>
                    <option v-for="vat in vatRates" :key="vat.id" :value="vat.id">
                      {{ vat.rate }}%
                    </option>
                  </select>
                </td>
                <td>{{ formatCurrency(calculateLineTotal(line)) }}</td>
                <td>
                  <button type="button" @click="removeLine(index)" class="btn btn-sm btn-danger">Remove</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="purchase-totals">
          <div class="total-row">
            <strong>Subtotal:</strong>
            <strong>{{ formatCurrency(calculateSubtotal) }}</strong>
          </div>
          <div class="total-row">
            <strong>VAT Total:</strong>
            <strong>{{ formatCurrency(calculateVatTotal) }}</strong>
          </div>
          <div class="total-row total-row-final">
            <strong>Total:</strong>
            <strong>{{ formatCurrency(calculateTotal) }}</strong>
          </div>
        </div>

        <div class="form-group">
          <label>Notes</label>
          <textarea v-model="form.notes" class="textarea" rows="3"></textarea>
        </div>
      </div>
      <template #footer>
        <button @click="showForm = false" class="btn btn-secondary">Cancel</button>
        <button @click="savePurchase" class="btn btn-primary">Save</button>
      </template>
    </Modal>

    <!-- Posting Confirmation Dialog -->
    <PostingDialog
      :show="showPostingDialog"
      title="Confirm Purchase Posting"
      message="Are you sure you want to post this purchase? This will create journal entries and update inventory."
      @close="showPostingDialog = false"
      @confirm="postPurchase"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '@/services/api'
import DataTable from '@/components/DataTable.vue'
import Modal from '@/components/Modal.vue'
import PostingDialog from '@/components/PostingDialog.vue'

const purchases = ref([])
const suppliers = ref([])
const items = ref([])
const vatRates = ref([])
const loading = ref(false)
const showForm = ref(false)
const showPostingDialog = ref(false)
const editingPurchase = ref(null)
const postingPurchaseId = ref(null)

const filters = ref({
  search: '',
  status: '',
  supplier_id: ''
})

const form = ref({
  supplier_id: '',
  purchase_date: new Date().toISOString().split('T')[0],
  lines: [],
  notes: ''
})

const columns = [
  { key: 'purchase_no', label: 'Purchase #' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'purchase_date', label: 'Date', format: 'date' },
  { key: 'total', label: 'Total', format: 'currency' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Actions', width: '250px' }
]

const filteredPurchases = computed(() => {
  let result = purchases.value
  if (filters.value.status) {
    result = result.filter(p => p.status === filters.value.status)
  }
  if (filters.value.supplier_id) {
    result = result.filter(p => p.supplier_id === filters.value.supplier_id)
  }
  if (filters.value.search) {
    const search = filters.value.search.toLowerCase()
    result = result.filter(p => 
      p.purchase_no.toLowerCase().includes(search) ||
      p.supplier_name.toLowerCase().includes(search)
    )
  }
  return result
})

const calculateSubtotal = computed(() => {
  return form.value.lines.reduce((sum, line) => {
    const lineTotal = (line.qty || 0) * (line.unit_cost || 0)
    return sum + lineTotal
  }, 0)
})

const calculateVatTotal = computed(() => {
  return form.value.lines.reduce((sum, line) => {
    const lineTotal = (line.qty || 0) * (line.unit_cost || 0)
    const vatRate = vatRates.value.find(v => v.id === line.vat_rate_id)
    if (vatRate) {
      return sum + (lineTotal * vatRate.rate / 100)
    }
    return sum
  }, 0)
})

const calculateTotal = computed(() => {
  return calculateSubtotal.value + calculateVatTotal.value
})

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR' }).format(value || 0)
}

function formatDate(date) {
  return new Date(date).toLocaleDateString()
}

function calculateLineTotal(line) {
  const lineTotal = (line.qty || 0) * (line.unit_cost || 0)
  const vatRate = vatRates.value.find(v => v.id === line.vat_rate_id)
  if (vatRate) {
    return lineTotal * (1 + vatRate.rate / 100)
  }
  return lineTotal
}

function onItemChange(line, index) {
  const item = items.value.find(i => i.id === line.item_id)
  if (item) {
    line.description = item.name
    line.unit_cost = item.purchase_price
    if (item.default_vat_rate_id) {
      line.vat_rate_id = item.default_vat_rate_id
    }
    calculateLineTotal(line)
  }
}

function addLine() {
  form.value.lines.push({
    item_id: '',
    description: '',
    qty: 1,
    unit_cost: 0,
    vat_rate_id: ''
  })
}

function removeLine(index) {
  form.value.lines.splice(index, 1)
}

async function loadSuppliers() {
  try {
    const res = await api.get('/suppliers')
    suppliers.value = res.data
  } catch (error) {
    console.error('Error loading suppliers:', error)
  }
}

async function loadItems() {
  try {
    const res = await api.get('/items')
    items.value = res.data.filter(i => i.is_active)
  } catch (error) {
    console.error('Error loading items:', error)
  }
}

async function loadVatRates() {
  try {
    const res = await api.get('/vat-rates')
    vatRates.value = res.data
  } catch (error) {
    console.error('Error loading VAT rates:', error)
  }
}

async function loadPurchases() {
  loading.value = true
  try {
    const params = {}
    if (filters.value.status) params.status = filters.value.status
    if (filters.value.supplier_id) params.supplier_id = filters.value.supplier_id
    const res = await api.get('/purchases', { params })
    purchases.value = res.data
  } catch (error) {
    console.error('Error loading purchases:', error)
    alert('Error loading purchases: ' + (error.response?.data?.message || error.message))
  } finally {
    loading.value = false
  }
}

async function viewPurchase(purchase) {
  try {
    const res = await api.get(`/purchases/${purchase.id}`)
    editingPurchase.value = res.data
    form.value = {
      supplier_id: res.data.supplier_id,
      purchase_date: res.data.purchase_date.split('T')[0],
      lines: res.data.lines || [],
      notes: res.data.notes || ''
    }
    showForm.value = true
  } catch (error) {
    alert('Error loading purchase: ' + (error.response?.data?.message || error.message))
  }
}

async function editPurchase(purchase) {
  await viewPurchase(purchase)
}

async function savePurchase() {
  if (form.value.lines.length === 0) {
    alert('Please add at least one purchase line')
    return
  }
  try {
    const payload = {
      supplier_id: form.value.supplier_id,
      purchase_date: form.value.purchase_date,
      lines: form.value.lines.map(l => ({
        item_id: l.item_id || null,
        description: l.description,
        qty: l.qty,
        unit_cost: l.unit_cost,
        vat_rate_id: l.vat_rate_id || null
      })),
      notes: form.value.notes || null
    }
    if (editingPurchase.value) {
      await api.patch(`/purchases/${editingPurchase.value.id}`, payload)
    } else {
      await api.post('/purchases', payload)
    }
    showForm.value = false
    editingPurchase.value = null
    resetForm()
    await loadPurchases()
  } catch (error) {
    alert('Error saving purchase: ' + (error.response?.data?.message || error.message))
  }
}

function confirmPost(purchase) {
  postingPurchaseId.value = purchase.id
  showPostingDialog.value = true
}

async function postPurchase() {
  try {
    await api.post(`/purchases/${postingPurchaseId.value}/post`)
    showPostingDialog.value = false
    postingPurchaseId.value = null
    await loadPurchases()
    alert('Purchase posted successfully')
  } catch (error) {
    alert('Error posting purchase: ' + (error.response?.data?.message || error.message))
  }
}

async function deletePurchase(id) {
  if (!confirm('Are you sure you want to delete this purchase?')) return
  try {
    await api.delete(`/purchases/${id}`)
    await loadPurchases()
  } catch (error) {
    alert('Error deleting purchase: ' + (error.response?.data?.message || error.message))
  }
}

function resetForm() {
  form.value = {
    supplier_id: '',
    purchase_date: new Date().toISOString().split('T')[0],
    lines: [],
    notes: ''
  }
  addLine()
}

onMounted(() => {
  loadSuppliers()
  loadItems()
  loadVatRates()
  loadPurchases()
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

.input {
  flex: 1;
  max-width: 300px;
}

.purchase-form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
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

.purchase-lines {
  margin-top: 1rem;
}

.lines-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.lines-header h4 {
  margin: 0;
}

.lines-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.lines-table th {
  background: #f8f9fa;
  padding: 0.75rem;
  text-align: left;
  border-bottom: 2px solid #e0e0e0;
  font-weight: 600;
}

.lines-table td {
  padding: 0.5rem;
  border-bottom: 1px solid #e0e0e0;
}

.input-sm, .select-sm {
  padding: 0.375rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.875rem;
  width: 100%;
}

.purchase-totals {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 2px solid #e0e0e0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
}

.total-row {
  display: flex;
  justify-content: space-between;
  width: 200px;
}

.total-row-final {
  font-size: 1.125rem;
  padding-top: 0.5rem;
  border-top: 1px solid #e0e0e0;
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

.badge.draft {
  background: #fff3cd;
  color: #856404;
}

.badge.posted {
  background: #d4edda;
  color: #155724;
}
</style>
