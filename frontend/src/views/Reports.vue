<template>
  <div class="reports-page">
    <h2>Reports</h2>
    
    <div class="reports-grid">
      <div class="report-card">
        <h3>Trial Balance</h3>
        <p>View trial balance report for a date range</p>
        <button @click="showTrialBalance = true" class="btn btn-primary">View Report</button>
      </div>
      
      <div class="report-card">
        <h3>General Ledger</h3>
        <p>View general ledger entries for accounts</p>
        <button @click="showGeneralLedger = true" class="btn btn-primary">View Report</button>
      </div>
      
      <div class="report-card">
        <h3>Inventory Report</h3>
        <p>View current stock on hand</p>
        <button @click="showInventoryReport = true" class="btn btn-primary">View Report</button>
      </div>
    </div>

    <!-- Trial Balance Modal -->
    <Modal :show="showTrialBalance" title="Trial Balance Report" @close="showTrialBalance = false">
      <div class="report-filters">
        <div class="form-row">
          <div class="form-group">
            <label>Start Date</label>
            <input v-model="trialBalanceFilters.start_date" type="date" class="input" />
          </div>
          <div class="form-group">
            <label>End Date</label>
            <input v-model="trialBalanceFilters.end_date" type="date" class="input" />
          </div>
        </div>
        <button @click="loadTrialBalance" class="btn btn-primary">Generate Report</button>
      </div>
      <div v-if="trialBalanceData.length > 0" class="report-content">
        <table class="report-table">
          <thead>
            <tr>
              <th>Account Code</th>
              <th>Account Name</th>
              <th>Debit</th>
              <th>Credit</th>
              <th>Balance</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in trialBalanceData" :key="row.account_id">
              <td>{{ row.account_code }}</td>
              <td>{{ row.account_name }}</td>
              <td class="text-right">{{ formatCurrency(row.total_debit || row.debit || 0) }}</td>
              <td class="text-right">{{ formatCurrency(row.total_credit || row.credit || 0) }}</td>
              <td class="text-right">{{ formatCurrency(row.net_balance || row.balance || 0) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="2"><strong>Total</strong></td>
              <td class="text-right"><strong>{{ formatCurrency(trialBalanceTotal.debit) }}</strong></td>
              <td class="text-right"><strong>{{ formatCurrency(trialBalanceTotal.credit) }}</strong></td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <template #footer>
        <button @click="showTrialBalance = false" class="btn btn-secondary">Close</button>
      </template>
    </Modal>

    <!-- General Ledger Modal -->
    <Modal :show="showGeneralLedger" title="General Ledger Report" @close="showGeneralLedger = false">
      <div class="report-filters">
        <div class="form-row">
          <div class="form-group">
            <label>Account</label>
            <select v-model="ledgerFilters.account_id" class="select">
              <option value="">All Accounts</option>
              <option v-for="account in accounts" :key="account.id" :value="account.id">
                {{ account.code }} - {{ account.name }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label>Start Date</label>
            <input v-model="ledgerFilters.start_date" type="date" class="input" />
          </div>
          <div class="form-group">
            <label>End Date</label>
            <input v-model="ledgerFilters.end_date" type="date" class="input" />
          </div>
        </div>
        <button @click="loadGeneralLedger" class="btn btn-primary">Generate Report</button>
      </div>
      <div v-if="generalLedgerData.length > 0" class="report-content">
        <table class="report-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Account</th>
              <th>Description</th>
              <th>Debit</th>
              <th>Credit</th>
              <th>Balance</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in generalLedgerData" :key="row.id">
              <td>{{ formatDate(row.entry_date) }}</td>
              <td>{{ row.account_code }} - {{ row.account_name }}</td>
              <td>{{ row.description }}</td>
              <td class="text-right">{{ formatCurrency(row.debit) }}</td>
              <td class="text-right">{{ formatCurrency(row.credit) }}</td>
              <td class="text-right">{{ formatCurrency(row.balance) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <template #footer>
        <button @click="showGeneralLedger = false" class="btn btn-secondary">Close</button>
      </template>
    </Modal>

    <!-- Inventory Report Modal -->
    <Modal :show="showInventoryReport" title="Inventory Report" @close="showInventoryReport = false">
      <div v-if="inventoryData.length > 0" class="report-content">
        <table class="report-table">
          <thead>
            <tr>
              <th>Item Name</th>
              <th>SKU</th>
              <th>Unit</th>
              <th>Stock on Hand</th>
              <th>Last Cost</th>
              <th>Total Value</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in inventoryData" :key="row.id">
              <td>{{ row.name }}</td>
              <td>{{ row.sku || '-' }}</td>
              <td>{{ row.unit || '-' }}</td>
              <td class="text-right">{{ formatNumber(row.stock_on_hand) }}</td>
              <td class="text-right">{{ formatCurrency(row.purchase_price) }}</td>
              <td class="text-right"><strong>{{ formatCurrency(row.inventory_value) }}</strong></td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="5"><strong>Total Inventory Value</strong></td>
              <td class="text-right"><strong>{{ formatCurrency(inventoryTotalValue) }}</strong></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div v-else class="loading-message">
        <button @click="loadInventoryReport" class="btn btn-primary">Generate Report</button>
      </div>
      <template #footer>
        <button @click="showInventoryReport = false" class="btn btn-secondary">Close</button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '@/services/api'
import Modal from '@/components/Modal.vue'

const accounts = ref([])
const showTrialBalance = ref(false)
const showGeneralLedger = ref(false)
const showInventoryReport = ref(false)

const trialBalanceFilters = ref({
  start_date: '',
  end_date: ''
})

const ledgerFilters = ref({
  account_id: '',
  start_date: '',
  end_date: ''
})

const trialBalanceData = ref([])
const generalLedgerData = ref([])
const inventoryData = ref([])

const trialBalanceTotal = computed(() => {
  return trialBalanceData.value.reduce((acc, row) => {
    acc.debit += parseFloat(row.total_debit || row.debit || 0)
    acc.credit += parseFloat(row.total_credit || row.credit || 0)
    return acc
  }, { debit: 0, credit: 0 })
})

const inventoryTotalValue = computed(() => {
  return inventoryData.value.reduce((sum, row) => sum + parseFloat(row.inventory_value || 0), 0)
})

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR' }).format(value || 0)
}

function formatNumber(value) {
  return new Intl.NumberFormat('en-US').format(value || 0)
}

function formatDate(date) {
  return new Date(date).toLocaleDateString()
}

async function loadAccounts() {
  try {
    const res = await api.get('/accounts')
    accounts.value = res.data.filter(a => a.is_active)
  } catch (error) {
    console.error('Error loading accounts:', error)
  }
}

async function loadTrialBalance() {
  try {
    const params = {}
    if (trialBalanceFilters.value.start_date) params.start_date = trialBalanceFilters.value.start_date
    if (trialBalanceFilters.value.end_date) params.end_date = trialBalanceFilters.value.end_date
    const res = await api.get('/reports/trial-balance', { params })
    trialBalanceData.value = res.data
  } catch (error) {
    alert('Error loading trial balance: ' + (error.response?.data?.message || error.message))
  }
}

async function loadGeneralLedger() {
  try {
    const params = {}
    if (ledgerFilters.value.account_id) params.account_id = ledgerFilters.value.account_id
    if (ledgerFilters.value.start_date) params.start_date = ledgerFilters.value.start_date
    if (ledgerFilters.value.end_date) params.end_date = ledgerFilters.value.end_date
    const res = await api.get('/reports/ledger', { params })
    generalLedgerData.value = res.data
  } catch (error) {
    alert('Error loading general ledger: ' + (error.response?.data?.message || error.message))
  }
}

async function loadInventoryReport() {
  try {
    const res = await api.get('/reports/inventory')
    inventoryData.value = res.data
  } catch (error) {
    alert('Error loading inventory report: ' + (error.response?.data?.message || error.message))
  }
}

onMounted(() => {
  loadAccounts()
})
</script>

<style scoped>
.reports-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.5rem;
  margin-top: 2rem;
}

.report-card {
  background: white;
  padding: 1.5rem;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.report-card h3 {
  margin-bottom: 0.5rem;
  color: #333;
}

.report-card p {
  color: #666;
  margin-bottom: 1rem;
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

.report-filters {
  margin-bottom: 1.5rem;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 1rem;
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

.input, .select {
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.875rem;
}

.report-content {
  max-height: 500px;
  overflow-y: auto;
}

.report-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.report-table th {
  background: #f8f9fa;
  padding: 0.75rem;
  text-align: left;
  border-bottom: 2px solid #e0e0e0;
  font-weight: 600;
  position: sticky;
  top: 0;
}

.report-table td {
  padding: 0.75rem;
  border-bottom: 1px solid #e0e0e0;
}

.report-table tfoot {
  background: #f8f9fa;
}

.text-right {
  text-align: right;
}

.loading-message {
  text-align: center;
  padding: 2rem;
}
</style>
