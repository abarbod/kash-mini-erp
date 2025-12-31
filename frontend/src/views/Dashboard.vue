<template>
  <div class="dashboard">
    <div class="stats-grid">
      <div class="stat-card">
        <h3>{{ $t('dashboard.totalSales') }}</h3>
        <p class="stat-value">{{ formatCurrency(stats.totalSales) }}</p>
        <p class="stat-period">{{ $t('dashboard.thisMonth') }}</p>
      </div>
      <div class="stat-card">
        <h3>{{ $t('dashboard.totalPurchases') }}</h3>
        <p class="stat-value">{{ formatCurrency(stats.totalPurchases) }}</p>
        <p class="stat-period">{{ $t('dashboard.thisMonth') }}</p>
      </div>
      <div class="stat-card">
        <h3>{{ $t('dashboard.inventoryValue') }}</h3>
        <p class="stat-value">{{ formatCurrency(stats.inventoryValue) }}</p>
        <p class="stat-period">{{ $t('dashboard.currentStock') }}</p>
      </div>
      <div class="stat-card">
        <h3>{{ $t('dashboard.pendingInvoices') }}</h3>
        <p class="stat-value">{{ stats.pendingInvoices }}</p>
        <p class="stat-period">{{ $t('dashboard.draftStatus') }}</p>
      </div>
      <div class="stat-card">
        <h3>{{ $t('dashboard.accountsReceivable') }}</h3>
        <p class="stat-value">{{ formatCurrency(stats.accountsReceivable) }}</p>
        <p class="stat-period">{{ $t('dashboard.outstanding') }}</p>
      </div>
      <div class="stat-card">
        <h3>{{ $t('dashboard.accountsPayable') }}</h3>
        <p class="stat-value">{{ formatCurrency(stats.accountsPayable) }}</p>
        <p class="stat-period">{{ $t('dashboard.outstanding') }}</p>
      </div>
    </div>

    <div class="dashboard-sections">
      <div class="section">
        <div class="section-header">
          <h3>{{ $t('dashboard.recentInvoices') }}</h3>
          <router-link to="/invoices" class="btn-link">{{ $t('dashboard.viewAll') }}</router-link>
        </div>
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>{{ $t('invoices.invoiceNumber') }}</th>
                <th>{{ $t('invoices.customer') }}</th>
                <th>{{ $t('common.date') }}</th>
                <th>{{ $t('common.total') }}</th>
                <th>{{ $t('common.status') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="loading">
                <td colspan="5" class="text-center">{{ $t('common.loading') }}</td>
              </tr>
              <tr v-else-if="recentInvoices.length === 0">
                <td colspan="5" class="text-center">{{ $t('dashboard.noInvoicesFound') }}</td>
              </tr>
              <tr v-else v-for="invoice in recentInvoices" :key="invoice.id">
                <td>{{ invoice.invoice_no }}</td>
                <td>{{ invoice.customer_name }}</td>
                <td>{{ formatDate(invoice.invoice_date) }}</td>
                <td>{{ formatCurrency(invoice.total) }}</td>
                <td><span :class="['badge', invoice.status]">{{ $t(`common.${invoice.status}`) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="section">
        <div class="section-header">
          <h3>{{ $t('dashboard.recentPurchases') }}</h3>
          <router-link to="/purchases" class="btn-link">{{ $t('dashboard.viewAll') }}</router-link>
        </div>
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>{{ $t('purchases.purchaseNumber') }}</th>
                <th>{{ $t('purchases.supplier') }}</th>
                <th>{{ $t('common.date') }}</th>
                <th>{{ $t('common.total') }}</th>
                <th>{{ $t('common.status') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="loading">
                <td colspan="5" class="text-center">{{ $t('common.loading') }}</td>
              </tr>
              <tr v-else-if="recentPurchases.length === 0">
                <td colspan="5" class="text-center">{{ $t('dashboard.noPurchasesFound') }}</td>
              </tr>
              <tr v-else v-for="purchase in recentPurchases" :key="purchase.id">
                <td>{{ purchase.purchase_no }}</td>
                <td>{{ purchase.supplier_name }}</td>
                <td>{{ formatDate(purchase.purchase_date) }}</td>
                <td>{{ formatCurrency(purchase.total) }}</td>
                <td><span :class="['badge', purchase.status]">{{ $t(`common.${purchase.status}`) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="section">
        <div class="section-header">
          <h3>{{ $t('dashboard.lowStockItems') }}</h3>
          <router-link to="/items" class="btn-link">{{ $t('dashboard.viewAll') }}</router-link>
        </div>
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>{{ $t('items.name') }}</th>
                <th>{{ $t('items.sku') }}</th>
                <th>{{ $t('items.stockOnHand') }}</th>
                <th>{{ $t('items.reorderLevel') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="loading">
                <td colspan="4" class="text-center">{{ $t('common.loading') }}</td>
              </tr>
              <tr v-else-if="lowStockItems.length === 0">
                <td colspan="4" class="text-center">{{ $t('dashboard.allItemsWellStocked') }}</td>
              </tr>
              <tr v-else v-for="item in lowStockItems" :key="item.id">
                <td>{{ item.name }}</td>
                <td>{{ item.sku || '-' }}</td>
                <td>{{ formatNumber(item.stock_on_hand || 0) }}</td>
                <td>{{ formatNumber(item.reorder_level || 0) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import api from '@/services/api'

const stats = ref({
  totalSales: 0,
  totalPurchases: 0,
  inventoryValue: 0,
  pendingInvoices: 0,
  accountsReceivable: 0,
  accountsPayable: 0
})

const recentInvoices = ref([])
const recentPurchases = ref([])
const lowStockItems = ref([])
const loading = ref(false)

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR' }).format(value || 0)
}

function formatNumber(value) {
  return new Intl.NumberFormat('en-US').format(value || 0)
}

function formatDate(date) {
  return new Date(date).toLocaleDateString()
}

async function loadDashboardData() {
  loading.value = true
  try {
    // Load recent invoices
    const invoicesRes = await api.get('/invoices?limit=5')
    recentInvoices.value = invoicesRes.data.slice(0, 5)
    
    // Calculate sales stats (posted invoices this month)
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
    const postedInvoices = recentInvoices.value.filter(inv => inv.status === 'posted')
    stats.value.totalSales = postedInvoices.reduce((sum, inv) => sum + parseFloat(inv.total || 0), 0)
    stats.value.pendingInvoices = recentInvoices.value.filter(inv => inv.status === 'draft').length

    // Load recent purchases
    const purchasesRes = await api.get('/purchases?limit=5')
    recentPurchases.value = purchasesRes.data.slice(0, 5)
    
    // Calculate purchase stats (posted purchases this month)
    const postedPurchases = recentPurchases.value.filter(p => p.status === 'posted')
    stats.value.totalPurchases = postedPurchases.reduce((sum, p) => sum + parseFloat(p.total || 0), 0)

    // Load inventory report
    try {
      const inventoryRes = await api.get('/reports/inventory')
      const inventoryData = inventoryRes.data
      stats.value.inventoryValue = inventoryData.reduce((sum, item) => sum + parseFloat(item.total_value || 0), 0)
      
      // Get low stock items
      lowStockItems.value = inventoryData.filter(item => 
        item.is_stocked && 
        item.reorder_level && 
        parseFloat(item.stock_on_hand || 0) <= parseFloat(item.reorder_level)
      ).slice(0, 10)
    } catch (error) {
      console.error('Error loading inventory:', error)
    }

    // Note: Accounts Receivable and Payable would need additional endpoints
    // For now, we'll set them to 0
    stats.value.accountsReceivable = 0
    stats.value.accountsPayable = 0
  } catch (error) {
    console.error('Error loading dashboard data:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadDashboardData()
})
</script>

<style scoped>
.dashboard {
  max-width: 1400px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.stat-card {
  background: white;
  padding: 1.5rem;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.stat-card h3 {
  font-size: 0.875rem;
  color: #666;
  margin-bottom: 0.5rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.stat-value {
  font-size: 2rem;
  font-weight: 600;
  color: #333;
  margin: 0.5rem 0;
}

.stat-period {
  font-size: 0.75rem;
  color: #999;
  margin: 0;
}

.dashboard-sections {
  display: grid;
  gap: 2rem;
}

.section {
  background: white;
  padding: 1.5rem;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.section-header h3 {
  margin: 0;
  color: #333;
}

.btn-link {
  color: #007bff;
  text-decoration: none;
  font-size: 0.875rem;
  font-weight: 500;
}

.btn-link:hover {
  text-decoration: underline;
}

.table-container {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th {
  text-align: left;
  padding: 0.75rem;
  border-bottom: 2px solid #e0e0e0;
  font-weight: 600;
  color: #666;
  font-size: 0.875rem;
}

td {
  padding: 0.75rem;
  border-bottom: 1px solid #e0e0e0;
  font-size: 0.875rem;
}

.text-center {
  text-align: center;
  color: #666;
  padding: 2rem;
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
