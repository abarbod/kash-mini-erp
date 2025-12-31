<template>
  <div class="pos-container">
    <!-- Left Panel: Cart -->
    <div class="pos-cart-panel">
      <div class="cart-header">
        <h2>Cart</h2>
        <button @click="clearCart" class="btn-clear">Clear</button>
      </div>
      
      <div class="customer-select">
        <label>Customer</label>
        <select v-model="selectedCustomer" class="input-large">
          <option value="">Walk-in Customer</option>
          <option v-for="customer in customers" :key="customer.id" :value="customer.id">
            {{ customer.name }}
          </option>
        </select>
      </div>

      <div class="cart-items">
        <div v-if="cartItems.length === 0" class="empty-cart">
          Cart is empty
        </div>
        <div v-else>
          <div v-for="(item, index) in cartItems" :key="index" class="cart-item">
            <div class="cart-item-info">
              <div class="cart-item-name">{{ item.name }}</div>
              <div class="cart-item-details">
                {{ formatCurrency(item.price) }} × {{ item.qty }} = {{ formatCurrency(item.total) }}
              </div>
            </div>
            <div class="cart-item-actions">
              <button @click="decreaseQty(index)" class="btn-qty">-</button>
              <span class="qty-display">{{ item.qty }}</span>
              <button @click="increaseQty(index)" class="btn-qty">+</button>
              <button @click="removeItem(index)" class="btn-remove">×</button>
            </div>
          </div>
        </div>
      </div>

      <div class="cart-summary">
        <div class="summary-row">
          <span>Subtotal:</span>
          <span>{{ formatCurrency(cartSubtotal) }}</span>
        </div>
        <div class="summary-row">
          <span>VAT:</span>
          <span>{{ formatCurrency(cartVat) }}</span>
        </div>
        <div class="summary-row total-row">
          <span>Total:</span>
          <span>{{ formatCurrency(cartTotal) }}</span>
        </div>
      </div>

      <button @click="checkout" class="btn-checkout" :disabled="cartItems.length === 0">
        Checkout - {{ formatCurrency(cartTotal) }}
      </button>
    </div>

    <!-- Right Panel: Items Grid -->
    <div class="pos-items-panel">
      <div class="items-header">
        <input v-model="itemSearch" type="text" placeholder="Search items..." class="search-input" />
      </div>
      
      <div class="items-grid">
        <div
          v-for="item in filteredItems"
          :key="item.id"
          class="item-card"
          @click="addToCart(item)"
        >
          <div class="item-image">
            <span class="item-icon">📦</span>
          </div>
          <div class="item-name">{{ item.name }}</div>
          <div class="item-price">{{ formatCurrency(item.sales_price) }}</div>
          <div v-if="item.is_stocked" class="item-stock">
            Stock: {{ formatNumber(item.stock_on_hand || 0) }}
          </div>
        </div>
      </div>
    </div>

    <!-- Checkout Modal -->
    <Modal :show="showCheckoutModal" title="Complete Sale" @close="showCheckoutModal = false">
      <div class="checkout-form">
        <div class="checkout-summary">
          <div class="summary-row">
            <span>Subtotal:</span>
            <span>{{ formatCurrency(cartSubtotal) }}</span>
          </div>
          <div class="summary-row">
            <span>VAT:</span>
            <span>{{ formatCurrency(cartVat) }}</span>
          </div>
          <div class="summary-row total-row">
            <span>Total:</span>
            <span>{{ formatCurrency(cartTotal) }}</span>
          </div>
        </div>
        <div class="form-group">
          <label>Payment Method</label>
          <select v-model="paymentMethod" class="input-large">
            <option value="cash">Cash</option>
            <option value="bank">Bank/Card</option>
          </select>
        </div>
        <div class="form-group">
          <label>Notes (optional)</label>
          <textarea v-model="checkoutNotes" class="textarea" rows="3"></textarea>
        </div>
      </div>
      <template #footer>
        <button @click="showCheckoutModal = false" class="btn btn-secondary">Cancel</button>
        <button @click="processCheckout" class="btn btn-primary">Complete Sale</button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import Modal from '@/components/Modal.vue'

const router = useRouter()
const items = ref([])
const customers = ref([])
const itemSearch = ref('')
const selectedCustomer = ref('')
const showCheckoutModal = ref(false)
const paymentMethod = ref('cash')
const checkoutNotes = ref('')

const cartItems = ref([])

const filteredItems = computed(() => {
  let result = items.value.filter(i => i.is_active)
  if (itemSearch.value) {
    const search = itemSearch.value.toLowerCase()
    result = result.filter(i => 
      i.name.toLowerCase().includes(search) ||
      (i.sku && i.sku.toLowerCase().includes(search)) ||
      (i.barcode && i.barcode.includes(search))
    )
  }
  return result
})

const cartSubtotal = computed(() => {
  return cartItems.value.reduce((sum, item) => sum + item.total, 0)
})

const cartVat = computed(() => {
  // Simplified: assuming 15% VAT on all items
  return cartSubtotal.value * 0.15
})

const cartTotal = computed(() => {
  return cartSubtotal.value + cartVat.value
})

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR' }).format(value || 0)
}

function formatNumber(value) {
  return new Intl.NumberFormat('en-US').format(value || 0)
}

function addToCart(item) {
  const existingIndex = cartItems.value.findIndex(ci => ci.id === item.id)
  if (existingIndex >= 0) {
    increaseQty(existingIndex)
  } else {
    cartItems.value.push({
      id: item.id,
      item_id: item.id,
      name: item.name,
      price: item.sales_price,
      qty: 1,
      total: item.sales_price
    })
  }
}

function increaseQty(index) {
  cartItems.value[index].qty++
  cartItems.value[index].total = cartItems.value[index].price * cartItems.value[index].qty
}

function decreaseQty(index) {
  if (cartItems.value[index].qty > 1) {
    cartItems.value[index].qty--
    cartItems.value[index].total = cartItems.value[index].price * cartItems.value[index].qty
  } else {
    removeItem(index)
  }
}

function removeItem(index) {
  cartItems.value.splice(index, 1)
}

function clearCart() {
  if (confirm('Clear all items from cart?')) {
    cartItems.value = []
  }
}

function checkout() {
  if (cartItems.value.length === 0) return
  showCheckoutModal.value = true
}

async function processCheckout() {
  if (!selectedCustomer.value) {
    alert('Please select a customer before checkout')
    showCheckoutModal.value = false
    return
  }

  try {
    // Create invoice
    const invoiceData = {
      customer_id: selectedCustomer.value,
      invoice_date: new Date().toISOString().split('T')[0],
      lines: cartItems.value.map(item => ({
        item_id: item.item_id,
        description: item.name,
        qty: item.qty,
        unit_price: item.price,
        vat_rate_id: null // Simplified - would use item's default VAT rate
      })),
      notes: checkoutNotes.value || null
    }

    const invoiceRes = await api.post('/invoices', invoiceData)
    
    // Post the invoice immediately
    await api.post(`/invoices/${invoiceRes.data.id}/post`)

    alert('Sale completed successfully!')
    
    // Clear cart and close modal
    cartItems.value = []
    selectedCustomer.value = ''
    checkoutNotes.value = ''
    showCheckoutModal.value = false
    
    // Optionally navigate to invoices
    // router.push('/invoices')
  } catch (error) {
    alert('Error processing sale: ' + (error.response?.data?.message || error.message))
  }
}

async function loadItems() {
  try {
    const res = await api.get('/items')
    items.value = res.data
  } catch (error) {
    console.error('Error loading items:', error)
    alert('Error loading items: ' + (error.response?.data?.message || error.message))
  }
}

async function loadCustomers() {
  try {
    const res = await api.get('/customers')
      customers.value = res.data.filter((c) => c.is_active)
  } catch (error) {
    console.error('Error loading customers:', error)
  }
}

onMounted(() => {
  loadItems()
  loadCustomers()
})
</script>

<style scoped>
.pos-container {
  display: flex;
  height: calc(100vh - 120px);
  gap: 1rem;
  padding: 0;
}

/* Cart Panel */
.pos-cart-panel {
  width: 400px;
  background: white;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.cart-header {
  padding: 1.5rem;
  border-bottom: 2px solid #e0e0e0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.cart-header h2 {
  margin: 0;
  font-size: 1.5rem;
}

.btn-clear {
  padding: 0.5rem 1rem;
  background: #dc3545;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 500;
}

.customer-select {
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #e0e0e0;
}

.customer-select label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #333;
}

.input-large {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
}

.cart-items {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
}

.empty-cart {
  text-align: center;
  color: #999;
  padding: 3rem 1rem;
}

.cart-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border-bottom: 1px solid #f0f0f0;
}

.cart-item-info {
  flex: 1;
}

.cart-item-name {
  font-weight: 500;
  margin-bottom: 0.25rem;
}

.cart-item-details {
  font-size: 0.875rem;
  color: #666;
}

.cart-item-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.btn-qty {
  width: 32px;
  height: 32px;
  border: 1px solid #ddd;
  background: white;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1.125rem;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-qty:hover {
  background: #f8f9fa;
}

.qty-display {
  min-width: 30px;
  text-align: center;
  font-weight: 500;
}

.btn-remove {
  width: 32px;
  height: 32px;
  border: none;
  background: #dc3545;
  color: white;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1.25rem;
  font-weight: bold;
}

.cart-summary {
  padding: 1.5rem;
  border-top: 2px solid #e0e0e0;
  background: #f8f9fa;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.5rem;
  font-size: 1rem;
}

.total-row {
  font-size: 1.25rem;
  font-weight: 600;
  margin-top: 0.5rem;
  padding-top: 0.5rem;
  border-top: 1px solid #ddd;
}

.btn-checkout {
  margin: 0 1.5rem 1.5rem;
  padding: 1rem;
  background: #28a745;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 1.25rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-checkout:hover:not(:disabled) {
  background: #218838;
}

.btn-checkout:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Items Panel */
.pos-items-panel {
  flex: 1;
  background: white;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.items-header {
  padding: 1.5rem;
  border-bottom: 2px solid #e0e0e0;
}

.search-input {
  width: 100%;
  padding: 0.75rem;
  border: 2px solid #ddd;
  border-radius: 8px;
  font-size: 1.125rem;
}

.items-grid {
  flex: 1;
  overflow-y: auto;
  padding: 1.5rem;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 1rem;
}

.item-card {
  background: #f8f9fa;
  border: 2px solid #e0e0e0;
  border-radius: 12px;
  padding: 1rem;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.item-card:hover {
  border-color: #007bff;
  background: #e7f3ff;
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
}

.item-card:active {
  transform: scale(0.98);
}

.item-image {
  width: 100px;
  height: 100px;
  background: white;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.75rem;
}

.item-icon {
  font-size: 3rem;
}

.item-name {
  font-weight: 500;
  margin-bottom: 0.5rem;
  font-size: 0.95rem;
}

.item-price {
  font-size: 1.25rem;
  font-weight: 600;
  color: #007bff;
  margin-bottom: 0.25rem;
}

.item-stock {
  font-size: 0.75rem;
  color: #666;
}

/* Checkout Modal */
.checkout-form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.checkout-summary {
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 4px;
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

.btn {
  padding: 0.75rem 1.5rem;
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

/* Tablet optimizations */
@media (max-width: 1024px) {
  .pos-container {
    flex-direction: column;
    height: auto;
  }

  .pos-cart-panel {
    width: 100%;
    max-height: 50vh;
  }

  .items-grid {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  }
}

@media (max-width: 768px) {
  .items-grid {
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    gap: 0.75rem;
  }

  .item-card {
    padding: 0.75rem;
  }

  .item-image {
    width: 80px;
    height: 80px;
  }

  .item-icon {
    font-size: 2rem;
  }
}
</style>

