<template>
  <div>
    <div class="manage-page-heading"><div><span class="manage-eyebrow">{{ $ui('内容审核') }}</span><h1>{{ $ui('自动审核') }}</h1><p>{{ $ui('项目信息、主题与插件由规则自动审核；这里查看自动决定、完成抽查并维护关键词规则。') }}</p></div><button class="secondary-button" :disabled="loading" @click="load">{{ $ui('刷新') }}</button></div>
    <p v-if="error" class="form-error" role="alert">{{ $ui(error) }}</p><p v-if="message" class="form-success" role="status">{{ $ui(message) }}</p>
    <nav class="actions" :aria-label="$ui('自动审核记录筛选')"><button v-for="option in filters" :key="option.value" :class="filter === option.value ? 'primary-button' : 'secondary-button'" :aria-pressed="filter === option.value" @click="choose(option.value)">{{ $ui(option.label) }}</button></nav>
    <p v-if="loading" role="status">{{ $ui('正在读取…') }}</p>
    <p v-else-if="!rows.length" class="manage-empty">{{ $ui('暂无记录。') }}</p>
    <article v-for="row in rows" :key="row.id" class="manage-panel">
      <div class="manage-section-heading"><div><h2>{{ row.name || row.item_id }}</h2><p>{{ row.publisher_name }} · {{ $ui(subjectLabel[row.subject_kind]) }} · {{ $ui(outcomeLabel[row.outcome]) }} · {{ new Date(row.created_at).toLocaleString($locale) }}</p></div><code>{{ row.subject_id }}</code></div>
      <ul v-if="row.reasons.length" class="auto-reasons"><li v-for="reason in row.reasons" :key="reason">{{ reason }}</li></ul>
      <p v-if="row.spot_reviewed_at" class="store-muted">{{ $ui('已抽查') }} · {{ row.spot_note }}</p>
      <form v-else-if="row.spot_check === 1" class="manage-form" @submit.prevent="spot(row)"><label>{{ $ui('抽查备注') }}<input v-model="notes[row.id]" maxlength="1000" /></label><div class="actions"><button class="primary-button" :disabled="Boolean(busy)">{{ $ui('标记已抽查') }}</button></div><p class="store-muted">{{ $ui('如发现问题，请通过制品安全审核或用户管理处理。') }}</p></form>
    </article>
    <div v-if="total > rows.length + offset || offset > 0" class="actions"><button class="secondary-button" :disabled="loading || offset === 0" @click="page(-1)">{{ $ui('上一页') }}</button><button class="secondary-button" :disabled="loading || offset + 20 >= total" @click="page(1)">{{ $ui('下一页') }}</button></div>
    <section class="manage-panel">
      <div class="manage-section-heading"><div><h2>{{ $ui('关键词规则') }}</h2><p>{{ $ui('禁用词直接驳回；保留名称仅管理员可用；人工关键词转人工审核。匹配时忽略大小写、空格和标点。') }}</p></div></div>
      <form class="manage-form" @submit.prevent="addTerm"><label>{{ $ui('规则类型') }}<select v-model="termKind"><option value="blocked">{{ $ui('禁用词') }}</option><option value="reserved">{{ $ui('保留名称') }}</option><option value="signal">{{ $ui('人工关键词') }}</option></select></label><label>{{ $ui('关键词') }}<input v-model.trim="termText" required maxlength="80" /></label><div class="actions"><button class="primary-button" :disabled="Boolean(busy) || !termText">{{ $ui('添加规则') }}</button></div></form>
      <div v-for="term in terms" :key="term.id" class="store-content-row"><div><strong>{{ term.term }}</strong><small>{{ $ui(termLabel[term.kind]) }} · {{ term.created_by }}</small></div><button class="secondary-button" :disabled="Boolean(busy)" @click="removeTerm(term)">{{ $ui('删除') }}</button></div>
    </section>
  </div>
</template>
<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { store, type AutoReviewCheck, type AutoReviewFilter, type ReviewTerm } from '@/api/store';
import '@/styles/store.css';
const filters: { value: AutoReviewFilter; label: string }[] = [{ value: 'spot', label: '待抽查' }, { value: 'manual', label: '已转人工' }, { value: 'rejected', label: '自动驳回' }, { value: 'all', label: '全部记录' }];
const subjectLabel = { info: '项目信息', release: '版本', artifact: '制品' } as const;
const outcomeLabel = { approved: '自动通过', rejected: '自动驳回', manual: '已转人工', waiting: '等待中' } as const;
const termLabel = { blocked: '禁用词', reserved: '保留名称', signal: '人工关键词' } as const;
const rows = ref<AutoReviewCheck[]>([]), terms = ref<ReviewTerm[]>([]), filter = ref<AutoReviewFilter>('spot'), offset = ref(0), total = ref(0);
const loading = ref(false), busy = ref(''), error = ref(''), message = ref(''), notes = reactive<Record<string, string>>({}), termKind = ref<ReviewTerm['kind']>('blocked'), termText = ref('');
let active = true, pending = false;
async function load() {
  // A filter or page change during a request reloads once with the latest selection.
  if (loading.value) { pending = true; return; }
  loading.value = true; error.value = '';
  try {
    do {
      pending = false;
      const [page, list] = await Promise.all([store.autoChecks(filter.value, offset.value), store.reviewTerms()]);
      if (active && !pending) { rows.value = page.data; total.value = page.pagination.total; terms.value = list.data; }
    } while (active && pending);
  }
  catch (e) { if (active) error.value = e instanceof Error ? e.message : '暂时无法读取自动审核记录'; }
  finally { if (active) loading.value = false; }
}
function choose(value: AutoReviewFilter) { filter.value = value; offset.value = 0; void load(); }
function page(step: number) { offset.value = Math.max(0, offset.value + step * 20); void load(); }
async function perform(key: string, run: () => Promise<unknown>, done: string) {
  if (busy.value) return; busy.value = key; error.value = ''; message.value = '';
  try { await run(); if (active) { message.value = done; busy.value = ''; await load(); } }
  catch (e) { if (active) error.value = e instanceof Error ? e.message : '操作失败，请刷新后重试'; }
  finally { if (active) busy.value = ''; }
}
const spot = (row: AutoReviewCheck) => perform(row.id, () => store.spotCheck(row.id, notes[row.id]?.trim() || '抽查无问题'), '已标记为抽查完成。');
const addTerm = () => perform('term', async () => { await store.addReviewTerm(termKind.value, termText.value); termText.value = ''; }, '规则已添加。');
const removeTerm = (term: ReviewTerm) => perform('term-' + term.id, () => store.removeReviewTerm(term.id), '规则已删除。');
onMounted(() => void load()); onBeforeUnmount(() => { active = false; });
</script>
<style scoped>.auto-reasons{margin:8px 0 16px;padding-left:20px;font-size:14px}.manage-panel code{overflow-wrap:anywhere;max-width:100%;font-size:11px}.manage-section-heading{flex-wrap:wrap}</style>
