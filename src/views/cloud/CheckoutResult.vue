<template>
  <section class="checkout-result pricing-page">
    <p class="eyebrow">{{ scope.mode === 'test' ? 'CLOUD+ · TEST' : 'CLOUD+' }}</p><h1>{{ copy.title }}</h1><p class="pricing-note">{{ copy.note }}</p>
    <div class="work-panel result-panel" aria-live="polite">
      <p v-if="state === 'invalid'" role="alert">{{ copy.invalid }}</p>
      <p v-else-if="state === 'login'">{{ copy.login }}</p>
      <p v-else-if="state === 'forbidden'" role="alert">{{ copy.forbidden }}</p>
      <p v-else-if="state === 'missing'" role="alert">{{ copy.missing }}</p>
      <p v-else-if="state === 'unavailable'">{{ copy.pending }}</p>
      <p v-else-if="state === 'loading' && !orders.length">{{ copy.loading }}</p>
      <p v-else-if="state === 'ready' && !orders.length">{{ copy.empty }}</p>
      <p v-if="state === 'unavailable'" class="pricing-note" role="alert">{{ copy.unavailable }}</p>
      <article v-for="order in orders" :key="order.intentId" class="result-order">
        <div><h2>{{ offerName(order.offerId) }}</h2><span class="status-pill" :class="{ confirmed: order.status === 'confirmed' }">{{ copy.status[order.status] }}</span></div>
        <p>{{ amount(order) }} · {{ copy.reference }}</p>
        <div v-for="payment in payments[order.intentId] || []" :key="payment.id" class="payment-receipt">
          <p>{{ uiLocale.startsWith('en') ? 'Actual payment' : '实际支付' }}：<strong>{{ payment.currency }} {{ payment.amount }}</strong> · {{ new Date(payment.paidAt).toLocaleDateString(uiLocale) }}</p>
        </div>
        <p v-if="paymentErrors[order.intentId]" class="pricing-note">{{ uiLocale.startsWith('en') ? 'Actual payment details are temporarily unavailable. Check the billing portal.' : '暂时无法读取实付金额，请到客户门户查看。' }}</p>
        <p v-if="commercialEntriesEnabled && order.canResume">{{ actions.unpaid }}</p>
        <p v-else-if="order.status === 'pending'">{{ copy.pending }}</p>
        <p v-else-if="order.status === 'confirmed'">{{ copy.confirmed }}</p>
        <p v-else>{{ copy.inactive }}</p>
        <div v-if="scope.mode === 'prod'" class="actions">
          <button v-if="commercialEntriesEnabled && order.canResume" class="primary-button" :disabled="busy || !!acting" @click="act(order.intentId, 'resume')">{{ actions.resume }}</button>
          <button v-if="order.canCancel" class="secondary-button" :disabled="busy || !!acting" @click="act(order.intentId, 'cancel')">{{ actions.cancel }}</button>
        </div>
      </article>
      <p v-if="actionMessage" role="status">{{ actionMessage }}</p>
      <button v-if="scope.mode === 'prod' && orders.length" class="secondary-button" :disabled="busy || !!acting" @click="act('', 'portal')">{{ actions.portal }}</button>
      <button v-if="state !== 'invalid'" class="secondary-button" type="button" :disabled="busy" @click="reload">{{ busy ? copy.loading : copy.refresh }}</button>
    </div>
    <div class="actions result-actions"><router-link v-if="commercialEntriesEnabled" class="primary-button" to="/pricing">{{ copy.plans }}</router-link><router-link class="secondary-button" to="/account?section=wallet">{{ copy.account }}</router-link></div>
  </section>
</template>
<script setup lang="ts">
import { commercialEntriesEnabled } from '@/config/commercialAvailability';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { request, platform, ApiError, SESSION_EVENT } from '@/api/platform';
import { paymentPresentments, type PaymentPresentment } from '@/utils/paymentPresentment';
import { waffoRedirect } from '@/utils/waffoCheckout';
import { uiLocale } from '@/languages/localize';
import { parseBillingReturn, billingOrderResults, type BillingOrderResults } from '@/utils/checkoutResult';
const route = useRoute(), orders = ref<BillingOrderResults['orders']>([]), busy = ref(false);
const scope = computed(() => parseBillingReturn(new URL(route.fullPath, window.location.origin).search));
const state = ref<'loading' | 'ready' | 'invalid' | 'login' | 'forbidden' | 'missing' | 'unavailable'>('loading');
const testCopy = computed(() => uiLocale.value.startsWith('en') ? {
  title: 'Test checkout result', note: 'Only your own test orders appear here. This page does not confirm a live payment.',
  invalid: 'This return link does not identify a supported test checkout.', login: 'Sign in to your Nexa account to view your own test orders.',
  forbidden: 'Test checkout is currently available only to site administrators.', missing: 'This order does not exist or is not available to this account.',
  unavailable: 'Order confirmation is temporarily unavailable. This does not mean payment succeeded. Please try again later.', loading: 'Checking…',
  empty: 'No test orders are linked to this account.', refresh: 'Check again', plans: 'View plans', account: 'Account and subscriptions',
  reference: 'Order reference price', pending: 'Thank you for subscribing. We are verifying your bill. This may take a few minutes.',
  confirmed: 'Test access has been confirmed by the server. It grants no live service access.', inactive: 'This test order currently grants no active access.',
  status: { pending: 'Awaiting confirmation', confirmed: 'Test access confirmed', inactive: 'Inactive', review: 'Under review', revoked: 'Revoked' }
} : {
  title: '测试结账结果', note: '这里只显示本人的测试订单，不代表真实扣款。', invalid: '此返回链接未标明受支持的测试结账。',
  login: '请登录 Nexa 账户后查看本人的测试订单。', forbidden: '当前测试结账仅向网站管理员开放。', missing: '订单不存在或当前账户无权查看。',
  unavailable: '暂时无法确认订单，这不代表支付成功。请稍后重试。', loading: '正在核对…', empty: '当前账户没有已关联的测试订单。',
  refresh: '重新核对', plans: '查看套餐', account: '账户与订阅', reference: '订单参考标价',
  pending: '感谢您的订阅，我们正在核验您的账单，这可能需要几分钟。', confirmed: '服务端已确认测试权益，不会授予正式服务权益。',
  inactive: '此测试订单当前没有有效权益。', status: { pending: '等待确认', confirmed: '测试权益已确认', inactive: '已失效', review: '待复核', revoked: '已撤销' }
});
const copy = computed(() => scope.value.mode === 'test' ? testCopy.value : uiLocale.value.startsWith('en') ? {
  ...testCopy.value, title: 'Subscription result', note: 'Your bill and subscription are confirmed by the payment service and our server.', invalid: 'This checkout return link is invalid.', login: 'Sign in to view your own orders.', forbidden: 'This account cannot access this order.', empty: 'No orders are linked to this account.', confirmed: 'The server has confirmed access for this subscription.', inactive: 'This order currently grants no active access.', status: { ...testCopy.value.status, confirmed: 'Confirmed' }
} : {
  ...testCopy.value, title: '订阅结果', note: '账单和订阅权益以支付服务与服务端核验结果为准。', invalid: '此结账返回链接无效。', login: '请登录后查看本人的订单。', forbidden: '当前账户无权查看此订单。', empty: '当前账户没有已关联的订单。', confirmed: '服务端已确认本订单对应的订阅权益。', inactive: '此订单当前没有有效权益。', status: { ...testCopy.value.status, confirmed: '已确认' }
});
function offerName(id: string) {
  const parts = id.split(':');
  if (parts[0] !== 'cloud-plus') return uiLocale.value.startsWith('en') ? 'Software order' : '软件订单';
  const plan: Record<string, string> = { lite: 'Lite', standard: 'Standard', advanced: 'Advanced', ultimate: 'Ultimate' };
  const cycle = uiLocale.value.startsWith('en') ? (parts[2] === 'year' ? 'Annual' : 'Monthly') : (parts[2] === 'year' ? '年付' : '月付');
  return `Cloud+ ${plan[parts[1]] || ''} · ${cycle}`;
}
const amount = (order: BillingOrderResults['orders'][number]) => new Intl.NumberFormat(uiLocale.value, { style: 'currency', currency: order.currency }).format(Number(order.amountMinor) / (order.currency === 'JPY' ? 1 : 100));
const payments = ref<Record<string, PaymentPresentment[]>>({}), paymentErrors = ref<Record<string, boolean>>({});
const acting = ref(''), actionMessage = ref('');
const actions = computed(() => uiLocale.value.startsWith('en') ? {
  resume: 'Continue payment', cancel: 'Cancel order', portal: 'Open billing portal', unpaid: 'Payment has not been confirmed. You can continue the original checkout.',
  confirm: 'Cancel this order? If payment completes at the same time, renewal will be stopped instead; this does not issue a refund.',
  canceled: 'Order canceled.', canceling: 'Payment completed before cancellation. Renewal has been stopped; access lasts until the paid period ends.',
  failed: 'Unable to complete this action. Refresh the order and try again.', expired: 'This checkout link has expired. Use the billing portal to check the order.',
  portalRequired: 'This checkout has already been issued. Open the billing portal to manage it; it has not been canceled here.'
} : {
  resume: '继续支付', cancel: '取消订单', portal: '打开客户门户', unpaid: '尚未确认付款，可继续原订单的结账。',
  confirm: '确认取消此订单？如果付款同时完成，将停止后续续费，已支付款项不会自动退款。',
  canceled: '订单已取消。', canceling: '取消时付款已完成，已停止后续续费，权益保留至已付周期结束。',
  failed: '操作未完成，请刷新订单后重试。', expired: '此结账链接已过期，请到客户门户核对订单。',
  portalRequired: '结账链接已签发，请到客户门户处理；本站尚未取消该订单。'
});
async function act(intent: string, action: 'resume' | 'cancel' | 'portal') {
  if (acting.value || scope.value.mode !== 'prod') return;
  if (action === 'cancel' && !window.confirm(actions.value.confirm)) return;
  stop(); const step = ++generation; acting.value = action; actionMessage.value = '';
  try {
    const owner = await platform.session(); if (!owner) throw new Error('Login required');
    const value = await request<{ canceled?: boolean; canceling?: boolean; portalUrl?: string }>(action === 'portal' ? '/billing/waffo/portal' : `/billing/waffo/orders/${encodeURIComponent(intent)}/${action}`, { method: 'POST', body: '{}' });
    const current = await platform.refreshSession();
    if (step !== generation || current?.id !== owner.id) return;
    if (action === 'cancel') { actionMessage.value = value.canceled ? actions.value.canceled : value.canceling ? actions.value.canceling : actions.value.failed; await load(); }
    else window.location.assign(waffoRedirect(value, value.portalUrl ? 'portal' : 'checkout'));
  } catch (error) {
    if (step === generation) actionMessage.value = error instanceof ApiError && error.status === 410 ? actions.value.expired : error instanceof ApiError && error.message === 'waffo_live_cancel_requires_portal' ? actions.value.portalRequired : actions.value.failed;
  } finally { acting.value = ''; }
}
let generation = 0, attempts = 0, timer: ReturnType<typeof setTimeout> | undefined;
const stop = () => { if (timer) clearTimeout(timer); timer = undefined; };
async function load() {
  stop(); const current = ++generation, parsed = scope.value;
  if (!parsed.valid) { orders.value = []; state.value = 'invalid'; busy.value = false; return; }
  busy.value = true; state.value = 'loading';
  try {
    const suffix = parsed.intentId ? '/' + encodeURIComponent(parsed.intentId) : '';
    const result = billingOrderResults(await request<unknown>((parsed.mode === 'test' ? '/billing/test/orders' : '/billing/waffo/orders') + suffix), parsed.mode);
    if (generation !== current) return;
    orders.value = result.orders; state.value = 'ready';
    if (parsed.mode === 'prod') await Promise.all(result.orders.map(async order => {
      if (order.status === 'pending') return;
      try {
        const rows = paymentPresentments(await request(`/billing/waffo/orders/${encodeURIComponent(order.intentId)}/payments`));
        if (generation === current) { payments.value[order.intentId] = rows; paymentErrors.value[order.intentId] = false; }
      } catch { if (generation === current) paymentErrors.value[order.intentId] = true; }
    }));
    if (generation !== current) return;
    if (result.orders.some(order => order.status === 'pending') && ++attempts < 10) timer = setTimeout(load, 3000);
  } catch (error) {
    if (generation !== current) return;
    orders.value = [];
    state.value = error instanceof ApiError && error.status === 401 ? 'login' : error instanceof ApiError && error.status === 403 ? 'forbidden'
      : error instanceof ApiError && error.status === 404 && ['waffo_test_order_not_found', 'waffo_live_order_not_found'].includes(error.message) ? 'missing' : 'unavailable';
  } finally { if (generation === current) busy.value = false; }
}
function reload() { payments.value = {}; paymentErrors.value = {}; actionMessage.value = ''; attempts = 0; orders.value = []; void load(); }
onMounted(() => { window.addEventListener(SESSION_EVENT, reload); void load(); });
watch(() => route.fullPath, reload);
onBeforeUnmount(() => { generation++; stop(); window.removeEventListener(SESSION_EVENT, reload); });
</script>
<style scoped>
.checkout-result{max-width:900px;margin:auto}.result-panel{margin:24px 0}.result-order{padding:16px 0;border-bottom:1px solid var(--market-border);margin-bottom:18px}.result-order>div{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.result-order h2{margin:0;font-size:18px}.result-order p{color:var(--market-text-muted);line-height:1.7}.result-actions{flex-wrap:wrap}.confirmed{font-weight:600}
</style>
