<template>
  <div class="payments-page">
    <div class="page-header">
      <h2>Payments</h2>
      <button @click="showForm = true; editingPayment = null" class="btn btn-primary">New Payment</button>
    </div>

    <div class="filters">
      <select v-model="filters.direction" class="select">
        <option value="">All Directions</option>
        <option value="in">Incoming</option>
        <option value="out">Outgoing</option>
      </select>
      <select v-model="filters.party_type" class="select">
        <option value="">All Parties</option>
        <option value="customer">Customers</option>
        <option value="supplier">Suppliers</option>
      </select>
      <input v-model="filters.start_date" type="date" class="input" placeholder="Start Date" />
      <input v-model="filters.end_date" type="date" class="input" placeholder="End Date" />
    </div>

    <DataTable
      :data="filteredPayments"
      :columns="columns"
      :loading="loading"
      :pagination="true"
      :page-size="10"
    >
      <template #cell-amount="{ row }">
        {{ formatCurrency(row.amount) }}
      </template>
      <template #cell-payment_date="{ row }">
        {{ formatDate(row.payment_date) }}
      </template>
      <template #cell-direction="{ row }">
        <span :class="['badge', row.direction]">
          {{ row.direction === 'in' ? 'Incoming' : 'Outgoing' }}
        </span>
      </template>
      <template #cell-party_name="{ row }">
        {{ row.party_name }}
      </template>
      <template #cell-actions="{ row }">
        <button @click="viewPayment(row)" class="btn btn-sm">View</button>
        <button @click="deletePayment(row.id)" class="btn btn-sm btn-danger">Delete</button>
      </template>
    </DataTable>

    <!-- Payment Form Modal -->
    <Modal :show="showForm" :title="editingPayment ? 'Edit Payment' : 'New Payment'" @close="showForm = false">
      <form @submit.prevent="savePayment" class="form">
        <div class="form-row">
          <div class="form-group">
            <label>Payment Date *</label>
            <input v-model="form.payment_date" type="date" required class="input" />
          </div>
          <div class="form-group">
            <label>Direction *</label>
            <select v-model="form.direction" required class="select" @change="updatePartyOptions">
              <option value="">Select Direction</option>
              <option value="in">Incoming</option>
              <option value="out">Outgoing</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Party Type *</label>
            <select v-model="form.party_type" required class="select" @change="updatePartyOptions">
              <option value="">Select Type</option>
              <option value="customer">Customer</option>
              <option value="supplier">Supplier</option>
            </select>
          </div>
          <div class="form-group">
            <label>Party *</label>
            <select v-model="form.party_id" required class="select">
              <option value="">Select {{ form.party_type || 'Party' }}</option>
              <option v-for="party in partyOptions" :key="party.id" :value="party.id">
                {{ party.name }}
              </option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Amount *</label>
            <input v-model.number="form.amount" type="number" step="0.01" min="0.01" required class="input" />
          </div>
          <div class="form-group">
            <label>Payment Method *</label>
            <select v-model="form.method" required class="select">
              <option value="">Select Method</option>
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Reference</label>
          <input v-model="form.reference" type="text" class="input" />
        </div>
        <div v-if="form.party_type === 'customer'" class="form-group">
          <label>Related Invoice</label>
          <select v-model="form.invoice_id" class="select">
            <option value="">None</option>
            <option v-for="invoice in relatedInvoices" :key="invoice.id" :value="invoice.id">
              {{ invoice.invoice_no }} - {{ formatCurrency(invoice.total) }}
            </option>
          </select>
        </div>
        <div v-if="form.party_type === 'supplier'" class="form-group">
          <label>Related Purchase</label>
          <select v-model="form.purchase_id" class="select">
            <option value="">None</option>
            <option v-for="purchase in relatedPurchases" :key="purchase.id" :value="purchase.id">
              {{ purchase.purchase_no }} - {{ formatCurrency(purchase.total) }}
            </option>
          </select>
        </div>
        <div class="form-group">
          <label>Notes</label>
          <textarea v-model="form.notes" class="textarea" rows="3"></textarea>
        </div>
      </form>
      <template #footer>
        <button @click="showForm = false" class="btn btn-secondary">Cancel</button>
        <button @click="savePayment" class="btn btn-primary">Save</button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import api from '@/services/api'
import DataTable from '@/components/DataTable.vue'
import Modal from '@/components/Modal.vue'

const payments = ref([])
const customers = ref([])
const suppliers = ref([])
const invoices = ref([])
const purchases = ref([])
const loading = ref(false)
const showForm = ref(false)
const editingPayment = ref(null)

const filters = ref({
  direction: '',
  party_type: '',
  start_date: '',
  end_date: ''
})

const form = ref({
  payment_date: new Date().toISOString().split('T')[0],
  direction: '',
  party_type: '',
  party_id: '',
  amount: 0,
  method: '',
  reference: '',
  notes: '',
  invoice_id: '',
  purchase_id: ''
})

const columns = [
  { key: 'payment_no', label: 'Payment #' },
  { key: 'payment_date', label: 'Date', format: 'date' },
  { key: 'direction', label: 'Direction' },
  { key: 'party_name', label: 'Party' },
  { key: 'amount', label: 'Amount', format: 'currency' },
  { key: 'method', label: 'Method' },
  { key: 'actions', label: 'Actions', width: '150px' }
]

const partyOptions = computed(() => {
  if (form.value.party_type === 'customer') {
    return customers.value.filter(c => c.is_active)
  } else if (form.value.party_type === 'supplier') {
    return suppliers.value.filter(s => s.is_active)
  }
  return []
})

const relatedInvoices = computed(() => {
  if (form.value.party_type === 'customer' && form.value.party_id) {
    return invoices.value.filter(i => i.customer_id === form.value.party_id && i.status === 'posted')
  }
  return []
})

const relatedPurchases = computed(() => {
  if (form.value.party_type === 'supplier' && form.value.party_id) {
    return purchases.value.filter(p => p.supplier_id === form.value.party_id && p.status === 'posted')
  }
  return []
})

const filteredPayments = computed(() => {
  return payments.value // Filtering is done on the backend
})

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR' }).format(value || 0)
}

function formatDate(date) {
  return new Date(date).toLocaleDateString()
}

function updatePartyOptions() {
  form.value.party_id = ''
  form.value.invoice_id = ''
  form.value.purchase_id = ''
}

async function loadCustomers() {
  try {
    const res = await api.get('/customers')
    customers.value = res.data
  } catch (error) {
    console.error('Error loading customers:', error)
  }
}

async function loadSuppliers() {
  try {
    const res = await api.get('/suppliers')
    suppliers.value = res.data
  } catch (error) {
    console.error('Error loading suppliers:', error)
  }
}

async function loadInvoices() {
  try {
    const res = await api.get('/invoices?status=posted')
    invoices.value = res.data
  } catch (error) {
    console.error('Error loading invoices:', error)
  }
}

async function loadPurchases() {
  try {
    const res = await api.get('/purchases?status=posted')
    purchases.value = res.data
  } catch (error) {
    console.error('Error loading purchases:', error)
  }
}

async function loadPayments() {
  loading.value = true
  try {
    const params = {}
    if (filters.value.direction) params.direction = filters.value.direction
    if (filters.value.party_type) params.party_type = filters.value.party_type
    if (filters.value.start_date) params.start_date = filters.value.start_date
    if (filters.value.end_date) params.end_date = filters.value.end_date
    const res = await api.get('/payments', { params })
    payments.value = res.data
  } catch (error) {
    console.error('Error loading payments:', error)
    alert('Error loading payments: ' + (error.response?.data?.message || error.message))
  } finally {
    loading.value = false
  }
}

function viewPayment(payment) {
  editingPayment.value = payment
  form.value = {
    payment_date: payment.payment_date.split('T')[0],
    direction: payment.direction,
    party_type: payment.party_type,
    party_id: payment.party_id,
    amount: payment.amount,
    method: payment.method,
    reference: payment.reference || '',
    notes: payment.notes || '',
    invoice_id: payment.invoice_id || '',
    purchase_id: payment.purchase_id || ''
  }
  showForm.value = true
}

async function savePayment() {
  try {
    const payload = {
      payment_date: form.value.payment_date,
      direction: form.value.direction,
      party_type: form.value.party_type,
      party_id: form.value.party_id,
      amount: form.value.amount,
      method: form.value.method,
      reference: form.value.reference || null,
      notes: form.value.notes || null,
      invoice_id: form.value.invoice_id || null,
      purchase_id: form.value.purchase_id || null
    }
    if (editingPayment.value) {
      await api.patch(`/payments/${editingPayment.value.id}`, payload)
    } else {
      await api.post('/payments', payload)
    }
    showForm.value = false
    editingPayment.value = null
    resetForm()
    await loadPayments()
  } catch (error) {
    alert('Error saving payment: ' + (error.response?.data?.message || error.message))
  }
}

async function deletePayment(id) {
  if (!confirm('Are you sure you want to delete this payment?')) return
  try {
    await api.delete(`/payments/${id}`)
    await loadPayments()
  } catch (error) {
    alert('Error deleting payment: ' + (error.response?.data?.message || error.message))
  }
}

function resetForm() {
  form.value = {
    payment_date: new Date().toISOString().split('T')[0],
    direction: '',
    party_type: '',
    party_id: '',
    amount: 0,
    method: '',
    reference: '',
    notes: '',
    invoice_id: '',
    purchase_id: ''
  }
}

watch(filters, () => {
  loadPayments()
}, { deep: true })

onMounted(() => {
  loadCustomers()
  loadSuppliers()
  loadInvoices()
  loadPurchases()
  loadPayments()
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
  flex-wrap: wrap;
}

.input, .select {
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.875rem;
}

.input {
  width: 150px;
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

.badge.in {
  background: #d4edda;
  color: #155724;
}

.badge.out {
  background: #f8d7da;
  color: #721c24;
}
</style>

