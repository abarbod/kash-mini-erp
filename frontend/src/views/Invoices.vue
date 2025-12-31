<template>
  <div class="invoices-page">
    <div class="page-header">
      <h2>Invoices</h2>
      <button @click="showForm = true; editingInvoice = null" class="btn btn-primary">New Invoice</button>
    </div>

    <div class="filters">
      <input v-model="filters.search" type="text" placeholder="Search invoices..." class="input" />
      <select v-model="filters.status" class="select">
        <option value="">All Status</option>
        <option value="draft">Draft</option>
        <option value="posted">Posted</option>
      </select>
      <select v-model="filters.customer_id" class="select">
        <option value="">All Customers</option>
        <option v-for="customer in customers" :key="customer.id" :value="customer.id">
          {{ customer.name }}
        </option>
      </select>
    </div>

    <DataTable
      :data="filteredInvoices"
      :columns="columns"
      :loading="loading"
      :pagination="true"
      :page-size="10"
    >
      <template #cell-total="{ row }">
        {{ formatCurrency(row.total) }}
      </template>
      <template #cell-invoice_date="{ row }">
        {{ formatDate(row.invoice_date) }}
      </template>
      <template #cell-status="{ row }">
        <span :class="['badge', row.status]">{{ row.status }}</span>
      </template>
      <template #cell-actions="{ row }">
        <button @click="viewInvoice(row)" class="btn btn-sm">View</button>
        <button v-if="row.status === 'draft'" @click="editInvoice(row)" class="btn btn-sm">Edit</button>
        <button v-if="row.status === 'draft'" @click="confirmPost(row)" class="btn btn-sm btn-success">Post</button>
        <button v-if="row.status === 'draft'" @click="deleteInvoice(row.id)" class="btn btn-sm btn-danger">Delete</button>
      </template>
    </DataTable>

    <!-- Invoice Form Modal -->
    <Modal :show="showForm" :title="editingInvoice ? 'Edit Invoice' : 'New Invoice'" @close="showForm = false" :close-on-overlay="false">
      <div class="invoice-form">
        <div class="form-row">
          <div class="form-group">
            <label>Customer *</label>
            <select v-model="form.customer_id" required class="select">
              <option value="">Select Customer</option>
              <option v-for="customer in customers" :key="customer.id" :value="customer.id">
                {{ customer.name }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label>Invoice Date *</label>
            <input v-model="form.invoice_date" type="date" required class="input" />
          </div>
        </div>

        <div class="invoice-lines">
          <div class="lines-header">
            <h4>Invoice Lines</h4>
            <button type="button" @click="addLine" class="btn btn-sm btn-primary">Add Line</button>
          </div>
          <table class="lines-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Description</th>
                <th>Qty</th>
                <th>Unit Price</th>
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
                  <input v-model.number="line.unit_price" type="number" step="0.01" min="0" @input="calculateLineTotal(line)" class="input-sm" />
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

        <div class="invoice-totals">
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
        <button @click="saveInvoice" class="btn btn-primary">Save</button>
      </template>
    </Modal>

    <!-- Posting Confirmation Dialog -->
    <PostingDialog
      :show="showPostingDialog"
      title="Confirm Invoice Posting"
      message="Are you sure you want to post this invoice? This will create journal entries and update inventory."
      @close="showPostingDialog = false"
      @confirm="postInvoice"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '@/services/api'
import DataTable from '@/components/DataTable.vue'
import Modal from '@/components/Modal.vue'
import PostingDialog from '@/components/PostingDialog.vue'

const invoices = ref([])
const customers = ref([])
const items = ref([])
const vatRates = ref([])
const loading = ref(false)
const showForm = ref(false)
const showPostingDialog = ref(false)
const editingInvoice = ref(null)
const postingInvoiceId = ref(null)

const filters = ref({
  search: '',
  status: '',
  customer_id: ''
})

const form = ref({
  customer_id: '',
  invoice_date: new Date().toISOString().split('T')[0],
  lines: [],
  notes: ''
})

const columns = [
  { key: 'invoice_no', label: 'Invoice #' },
  { key: 'customer_name', label: 'Customer' },
  { key: 'invoice_date', label: 'Date', format: 'date' },
  { key: 'total', label: 'Total', format: 'currency' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Actions', width: '250px' }
]

const filteredInvoices = computed(() => {
  let result = invoices.value
  if (filters.value.status) {
    result = result.filter(i => i.status === filters.value.status)
  }
  if (filters.value.customer_id) {
    result = result.filter(i => i.customer_id === filters.value.customer_id)
  }
  if (filters.value.search) {
    const search = filters.value.search.toLowerCase()
    result = result.filter(i => 
      i.invoice_no.toLowerCase().includes(search) ||
      i.customer_name.toLowerCase().includes(search)
    )
  }
  return result
})

const calculateSubtotal = computed(() => {
  return form.value.lines.reduce((sum, line) => {
    const lineTotal = (line.qty || 0) * (line.unit_price || 0)
    return sum + lineTotal
  }, 0)
})

const calculateVatTotal = computed(() => {
  return form.value.lines.reduce((sum, line) => {
    const lineTotal = (line.qty || 0) * (line.unit_price || 0)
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
  const lineTotal = (line.qty || 0) * (line.unit_price || 0)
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
    line.unit_price = item.sales_price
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
    unit_price: 0,
    vat_rate_id: ''
  })
}

function removeLine(index) {
  form.value.lines.splice(index, 1)
}

async function loadCustomers() {
  try {
    const res = await api.get('/customers')
    customers.value = res.data
  } catch (error) {
    console.error('Error loading customers:', error)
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

async function loadInvoices() {
  loading.value = true
  try {
    const params = {}
    if (filters.value.status) params.status = filters.value.status
    if (filters.value.customer_id) params.customer_id = filters.value.customer_id
    const res = await api.get('/invoices', { params })
    invoices.value = res.data
  } catch (error) {
    console.error('Error loading invoices:', error)
    alert('Error loading invoices: ' + (error.response?.data?.message || error.message))
  } finally {
    loading.value = false
  }
}

async function viewInvoice(invoice) {
  try {
    const res = await api.get(`/invoices/${invoice.id}`)
    editingInvoice.value = res.data
    form.value = {
      customer_id: res.data.customer_id,
      invoice_date: res.data.invoice_date.split('T')[0],
      lines: res.data.lines || [],
      notes: res.data.notes || ''
    }
    showForm.value = true
  } catch (error) {
    alert('Error loading invoice: ' + (error.response?.data?.message || error.message))
  }
}

async function editInvoice(invoice) {
  await viewInvoice(invoice)
}

async function saveInvoice() {
  if (form.value.lines.length === 0) {
    alert('Please add at least one invoice line')
    return
  }
  try {
    const payload = {
      customer_id: form.value.customer_id,
      invoice_date: form.value.invoice_date,
      lines: form.value.lines.map(l => ({
        item_id: l.item_id || null,
        description: l.description,
        qty: l.qty,
        unit_price: l.unit_price,
        vat_rate_id: l.vat_rate_id || null
      })),
      notes: form.value.notes || null
    }
    if (editingInvoice.value) {
      await api.patch(`/invoices/${editingInvoice.value.id}`, payload)
    } else {
      await api.post('/invoices', payload)
    }
    showForm.value = false
    editingInvoice.value = null
    resetForm()
    await loadInvoices()
  } catch (error) {
    alert('Error saving invoice: ' + (error.response?.data?.message || error.message))
  }
}

function confirmPost(invoice) {
  postingInvoiceId.value = invoice.id
  showPostingDialog.value = true
}

async function postInvoice() {
  try {
    await api.post(`/invoices/${postingInvoiceId.value}/post`)
    showPostingDialog.value = false
    postingInvoiceId.value = null
    await loadInvoices()
    alert('Invoice posted successfully')
  } catch (error) {
    alert('Error posting invoice: ' + (error.response?.data?.message || error.message))
  }
}

async function deleteInvoice(id) {
  if (!confirm('Are you sure you want to delete this invoice?')) return
  try {
    await api.delete(`/invoices/${id}`)
    await loadInvoices()
  } catch (error) {
    alert('Error deleting invoice: ' + (error.response?.data?.message || error.message))
  }
}

function resetForm() {
  form.value = {
    customer_id: '',
    invoice_date: new Date().toISOString().split('T')[0],
    lines: [],
    notes: ''
  }
  addLine()
}

onMounted(() => {
  loadCustomers()
  loadItems()
  loadVatRates()
  loadInvoices()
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

.invoice-form {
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

.invoice-lines {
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

.invoice-totals {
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
