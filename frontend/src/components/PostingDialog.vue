<template>
  <Modal :show="show" :title="title" @close="$emit('close')" :show-footer="true">
    <div class="posting-dialog">
      <p class="warning-text">
        {{ message }}
      </p>
      <div v-if="preview" class="preview-section">
        <h4>Journal Entries Preview:</h4>
        <table class="preview-table">
          <thead>
            <tr>
              <th>Account</th>
              <th>Debit</th>
              <th>Credit</th>
              <th>Memo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(entry, idx) in preview.lines" :key="idx">
              <td>{{ entry.account_name }}</td>
              <td>{{ formatCurrency(entry.debit) }}</td>
              <td>{{ formatCurrency(entry.credit) }}</td>
              <td>{{ entry.memo }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <template #footer>
      <button @click="$emit('close')" class="btn btn-secondary">Cancel</button>
      <button @click="$emit('confirm')" class="btn btn-primary">Confirm & Post</button>
    </template>
  </Modal>
</template>

<script setup>
import Modal from './Modal.vue'

defineProps({
  show: Boolean,
  title: { type: String, default: 'Confirm Posting' },
  message: { type: String, default: 'Are you sure you want to post this document? This action will create journal entries and cannot be easily undone.' },
  preview: Object
})

defineEmits(['close', 'confirm'])

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR' }).format(value || 0)
}
</script>

<style scoped>
.posting-dialog {
  min-height: 200px;
}

.warning-text {
  color: #856404;
  background: #fff3cd;
  padding: 1rem;
  border-radius: 4px;
  margin-bottom: 1.5rem;
}

.preview-section {
  margin-top: 1.5rem;
}

.preview-section h4 {
  margin-bottom: 1rem;
  color: #333;
}

.preview-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.preview-table th {
  background: #f8f9fa;
  padding: 0.75rem;
  text-align: left;
  border-bottom: 2px solid #e0e0e0;
  font-weight: 600;
}

.preview-table td {
  padding: 0.75rem;
  border-bottom: 1px solid #e0e0e0;
}

.btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 500;
}

.btn-secondary {
  background: #6c757d;
  color: white;
}

.btn-primary {
  background: #007bff;
  color: white;
}

.btn:hover {
  opacity: 0.9;
}
</style>

