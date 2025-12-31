<template>
  <div class="data-table-container">
    <div class="table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th v-for="column in columns" :key="column.key" :style="{ width: column.width }">
              {{ column.label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td :colspan="columns.length" class="loading-cell">
              {{ $t('common.loading') }}
            </td>
          </tr>
          <tr v-else-if="data.length === 0">
            <td :colspan="columns.length" class="empty-cell">
              {{ $t('common.noData') }}
            </td>
          </tr>
          <tr v-else v-for="(row, index) in paginatedData" :key="getRowKey(row, index)">
            <td v-for="column in columns" :key="column.key">
              <slot :name="`cell-${column.key}`" :row="row" :value="row[column.key]">
                {{ formatValue(row[column.key], column) }}
              </slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="pagination && data.length > pageSize" class="pagination">
      <div class="pagination-info">
        {{ showingInfo }}
      </div>
      <div class="pagination-controls">
        <button @click="currentPage = 1" :disabled="currentPage === 1" class="btn btn-sm">{{ $t('common.first') }}</button>
        <button @click="currentPage--" :disabled="currentPage === 1" class="btn btn-sm">{{ $t('common.previous') }}</button>
        <span class="page-info">{{ pageInfo }}</span>
        <button @click="currentPage++" :disabled="currentPage === totalPages" class="btn btn-sm">{{ $t('common.next') }}</button>
        <button @click="currentPage = totalPages" :disabled="currentPage === totalPages" class="btn btn-sm">{{ $t('common.last') }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const props = defineProps({
  data: { type: Array, default: () => [] },
  columns: { type: Array, required: true },
  loading: { type: Boolean, default: false },
  pagination: { type: Boolean, default: true },
  pageSize: { type: Number, default: 10 }
})

const currentPage = ref(1)

const totalPages = computed(() => Math.ceil(props.data.length / props.pageSize))

const paginatedData = computed(() => {
  if (!props.pagination) return props.data
  const start = (currentPage.value - 1) * props.pageSize
  const end = start + props.pageSize
  return props.data.slice(start, end)
})

const showingInfo = computed(() => {
  const from = (currentPage.value - 1) * props.pageSize + 1
  const to = Math.min(currentPage.value * props.pageSize, props.data.length)
  const total = props.data.length
  return t('common.showing', { from, to, total })
})

const pageInfo = computed(() => {
  return t('common.page', { current: currentPage.value, total: totalPages.value })
})

function getRowKey(row, index) {
  return row.id || row.uuid || index
}

function formatValue(value, column) {
  if (value === null || value === undefined) return '-'
  if (column.format === 'currency') {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR' }).format(value)
  }
  if (column.format === 'date') {
    return new Date(value).toLocaleDateString()
  }
  if (column.format === 'number') {
    return new Intl.NumberFormat('en-US').format(value)
  }
  return value
}
</script>

<style scoped>
.data-table-container {
  background: white;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.table-wrapper {
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
}

.data-table th {
  text-align: left;
  padding: 1rem;
  background: #f8f9fa;
  font-weight: 600;
  color: #333;
  border-bottom: 2px solid #e0e0e0;
}

.data-table td {
  padding: 1rem;
  border-top: 1px solid #e0e0e0;
}

.data-table tbody tr:hover {
  background: #f8f9fa;
}

.loading-cell,
.empty-cell {
  text-align: center;
  padding: 2rem;
  color: #666;
}

.pagination {
  padding: 1rem;
  border-top: 1px solid #e0e0e0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.pagination-info {
  color: #666;
  font-size: 0.875rem;
}

.pagination-controls {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.page-info {
  padding: 0 0.5rem;
  color: #666;
}

.btn {
  padding: 0.5rem 1rem;
  border: 1px solid #ddd;
  background: white;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 500;
}

.btn:hover:not(:disabled) {
  background: #f8f9fa;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-sm {
  padding: 0.25rem 0.75rem;
  font-size: 0.875rem;
}
</style>

