<template>
  <div class="journal-entries-page">
    <div class="page-header">
      <h2>Manual Journal Entries</h2>
      <button @click="showForm = true; editingEntry = null" class="btn btn-primary">New Entry</button>
    </div>

    <div class="filters">
      <select v-model="filters.status" class="select">
        <option value="">All Status</option>
        <option value="draft">Draft</option>
        <option value="posted">Posted</option>
      </select>
      <input v-model="filters.start_date" type="date" class="input" placeholder="Start Date" />
      <input v-model="filters.end_date" type="date" class="input" placeholder="End Date" />
    </div>

    <DataTable
      :data="filteredEntries"
      :columns="columns"
      :loading="loading"
      :pagination="true"
      :page-size="10"
    >
      <template #cell-entry_date="{ row }">
        {{ formatDate(row.entry_date) }}
      </template>
      <template #cell-status="{ row }">
        <span :class="['badge', row.status]">{{ row.status }}</span>
      </template>
      <template #cell-actions="{ row }">
        <button @click="viewEntry(row)" class="btn btn-sm">View</button>
        <button v-if="row.status === 'draft'" @click="editEntry(row)" class="btn btn-sm">Edit</button>
        <button v-if="row.status === 'draft'" @click="confirmPost(row)" class="btn btn-sm btn-success">Post</button>
        <button v-if="row.status === 'draft'" @click="deleteEntry(row.id)" class="btn btn-sm btn-danger">Delete</button>
      </template>
    </DataTable>

    <!-- Journal Entry Form Modal -->
    <Modal :show="showForm" :title="editingEntry ? 'Edit Journal Entry' : 'New Journal Entry'" @close="showForm = false" :close-on-overlay="false">
      <div class="journal-form">
        <div class="form-row">
          <div class="form-group">
            <label>Entry Date *</label>
            <input v-model="form.entry_date" type="date" required class="input" />
          </div>
        </div>
        <div class="form-group">
          <label>Description</label>
          <input v-model="form.description" type="text" class="input" />
        </div>

        <div class="journal-lines">
          <div class="lines-header">
            <h4>Journal Lines</h4>
            <button type="button" @click="addLine" class="btn btn-sm btn-primary">Add Line</button>
          </div>
          <table class="lines-table">
            <thead>
              <tr>
                <th>Account</th>
                <th>Debit</th>
                <th>Credit</th>
                <th>Memo</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(line, index) in form.lines" :key="index">
                <td>
                  <select v-model="line.account_id" class="select-sm" required>
                    <option value="">Select Account</option>
                    <option v-for="account in postingAccounts" :key="account.id" :value="account.id">
                      {{ account.code }} - {{ account.name }}
                    </option>
                  </select>
                </td>
                <td>
                  <input v-model.number="line.debit" type="number" step="0.01" min="0" @input="validateBalance" class="input-sm" />
                </td>
                <td>
                  <input v-model.number="line.credit" type="number" step="0.01" min="0" @input="validateBalance" class="input-sm" />
                </td>
                <td>
                  <input v-model="line.memo" type="text" class="input-sm" />
                </td>
                <td>
                  <button type="button" @click="removeLine(index)" class="btn btn-sm btn-danger">Remove</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="balance-summary">
          <div class="balance-row">
            <strong>Total Debit:</strong>
            <strong :class="{ 'error': !isBalanced }">{{ formatCurrency(calculateTotalDebit) }}</strong>
          </div>
          <div class="balance-row">
            <strong>Total Credit:</strong>
            <strong :class="{ 'error': !isBalanced }">{{ formatCurrency(calculateTotalCredit) }}</strong>
          </div>
          <div class="balance-row">
            <strong>Difference:</strong>
            <strong :class="{ 'error': !isBalanced, 'success': isBalanced }">
              {{ formatCurrency(Math.abs(calculateTotalDebit - calculateTotalCredit)) }}
            </strong>
          </div>
          <div v-if="!isBalanced" class="balance-warning">
            ⚠️ Journal entry must balance (debits = credits)
          </div>
        </div>
      </div>
      <template #footer>
        <button @click="showForm = false" class="btn btn-secondary">Cancel</button>
        <button @click="saveEntry" class="btn btn-primary" :disabled="!isBalanced || form.lines.length < 2">Save</button>
      </template>
    </Modal>

    <!-- Posting Confirmation Dialog -->
    <PostingDialog
      :show="showPostingDialog"
      title="Confirm Journal Entry Posting"
      message="Are you sure you want to post this journal entry? This action cannot be easily undone."
      @close="showPostingDialog = false"
      @confirm="postEntry"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '@/services/api'
import DataTable from '@/components/DataTable.vue'
import Modal from '@/components/Modal.vue'
import PostingDialog from '@/components/PostingDialog.vue'

const entries = ref([])
const accounts = ref([])
const loading = ref(false)
const showForm = ref(false)
const showPostingDialog = ref(false)
const editingEntry = ref(null)
const postingEntryId = ref(null)

const filters = ref({
  status: '',
  start_date: '',
  end_date: ''
})

const form = ref({
  entry_date: new Date().toISOString().split('T')[0],
  description: '',
  lines: []
})

const columns = [
  { key: 'entry_no', label: 'Entry #' },
  { key: 'entry_date', label: 'Date', format: 'date' },
  { key: 'description', label: 'Description' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Actions', width: '250px' }
]

const postingAccounts = computed(() => {
  return accounts.value.filter(a => a.is_posting && a.is_active)
})

const filteredEntries = computed(() => {
  return entries.value // Filtering is done on the backend
})

const calculateTotalDebit = computed(() => {
  return form.value.lines.reduce((sum, line) => sum + (line.debit || 0), 0)
})

const calculateTotalCredit = computed(() => {
  return form.value.lines.reduce((sum, line) => sum + (line.credit || 0), 0)
})

const isBalanced = computed(() => {
  return Math.abs(calculateTotalDebit.value - calculateTotalCredit.value) < 0.01
})

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR' }).format(value || 0)
}

function formatDate(date) {
  return new Date(date).toLocaleDateString()
}

function validateBalance() {
  // This is just for UI feedback, validation happens on save
}

function addLine() {
  form.value.lines.push({
    account_id: '',
    debit: 0,
    credit: 0,
    memo: ''
  })
}

function removeLine(index) {
  form.value.lines.splice(index, 1)
}

async function loadAccounts() {
  try {
    const res = await api.get('/accounts')
    accounts.value = res.data
  } catch (error) {
    console.error('Error loading accounts:', error)
  }
}

async function loadEntries() {
  loading.value = true
  try {
    const params = {}
    if (filters.value.status) params.status = filters.value.status
    if (filters.value.start_date) params.start_date = filters.value.start_date
    if (filters.value.end_date) params.end_date = filters.value.end_date
    const res = await api.get('/journal-entries', { params })
    entries.value = res.data
  } catch (error) {
    console.error('Error loading journal entries:', error)
    alert('Error loading journal entries: ' + (error.response?.data?.message || error.message))
  } finally {
    loading.value = false
  }
}

async function viewEntry(entry) {
  try {
    const res = await api.get(`/journal-entries/${entry.id}`)
    editingEntry.value = res.data
    form.value = {
      entry_date: res.data.entry_date.split('T')[0],
      description: res.data.description || '',
        lines: res.data.lines.map((l) => ({
        account_id: l.account_id,
        debit: parseFloat(l.debit || 0),
        credit: parseFloat(l.credit || 0),
        memo: l.memo || ''
      }))
    }
    showForm.value = true
  } catch (error) {
    alert('Error loading journal entry: ' + (error.response?.data?.message || error.message))
  }
}

async function editEntry(entry) {
  await viewEntry(entry)
}

async function saveEntry() {
  if (!isBalanced.value) {
    alert('Journal entry must be balanced (debits must equal credits)')
    return
  }
  if (form.value.lines.length < 2) {
    alert('Please add at least 2 journal lines')
    return
  }

  try {
    const payload = {
      entry_date: form.value.entry_date,
      description: form.value.description || null,
      lines: form.value.lines.map(l => ({
        account_id: l.account_id,
        debit: l.debit || 0,
        credit: l.credit || 0,
        memo: l.memo || null
      }))
    }
    if (editingEntry.value) {
      await api.patch(`/journal-entries/${editingEntry.value.id}`, payload)
    } else {
      await api.post('/journal-entries', payload)
    }
    showForm.value = false
    editingEntry.value = null
    resetForm()
    await loadEntries()
  } catch (error) {
    alert('Error saving journal entry: ' + (error.response?.data?.message || error.message))
  }
}

function confirmPost(entry) {
  postingEntryId.value = entry.id
  showPostingDialog.value = true
}

async function postEntry() {
  try {
    await api.post(`/journal-entries/${postingEntryId.value}/post`)
    showPostingDialog.value = false
    postingEntryId.value = null
    await loadEntries()
    alert('Journal entry posted successfully')
  } catch (error) {
    alert('Error posting journal entry: ' + (error.response?.data?.message || error.message))
  }
}

async function deleteEntry(id) {
  if (!confirm('Are you sure you want to delete this journal entry?')) return
  try {
    await api.delete(`/journal-entries/${id}`)
    await loadEntries()
  } catch (error) {
    alert('Error deleting journal entry: ' + (error.response?.data?.message || error.message))
  }
}

function resetForm() {
  form.value = {
    entry_date: new Date().toISOString().split('T')[0],
    description: '',
    lines: []
  }
  addLine()
  addLine()
}

onMounted(() => {
  loadAccounts()
  loadEntries()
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

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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

.journal-form {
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

.journal-lines {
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

.balance-summary {
  margin-top: 1rem;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.balance-row {
  display: flex;
  justify-content: space-between;
  width: 300px;
  align-self: flex-end;
}

.balance-warning {
  color: #dc3545;
  font-size: 0.875rem;
  margin-top: 0.5rem;
}

.error {
  color: #dc3545;
}

.success {
  color: #28a745;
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

