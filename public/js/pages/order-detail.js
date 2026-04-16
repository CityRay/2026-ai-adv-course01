const { createApp, ref, onMounted } = Vue;

createApp({
  setup() {
    if (!Auth.requireAuth()) return {};

    const el = document.getElementById('app');
    const orderId = el.dataset.orderId;
    const paymentResult = ref(el.dataset.paymentResult || null);

    const order = ref(null);
    const loading = ref(true);
    const paying = ref(false);
    const verifying = ref(false);
    const polling = ref(false);
    const pollCount = ref(0);
    let pollTimer = null;

    const statusMap = {
      pending: { label: '待付款', cls: 'bg-apricot/20 text-apricot' },
      paid: { label: '已付款', cls: 'bg-sage/20 text-sage' },
      failed: { label: '付款失敗', cls: 'bg-red-100 text-red-600' },
    };

    const paymentMessages = {
      success: { text: '付款成功！感謝您的購買。', cls: 'bg-sage/10 text-sage border border-sage/20' },
      failed: { text: '付款失敗，請重試。', cls: 'bg-red-50 text-red-600 border border-red-100' },
      cancel: { text: '付款已取消。', cls: 'bg-apricot/10 text-apricot border border-apricot/20' },
      returned: { text: '已返回商店，正在確認付款狀態。', cls: 'bg-apricot/10 text-apricot border border-apricot/20' },
      checking: { text: '付款確認中，系統會自動重查。', cls: 'bg-apricot/10 text-apricot border border-apricot/20' },
      pending: { text: '尚未確認付款完成，可稍後再查詢。', cls: 'bg-apricot/10 text-apricot border border-apricot/20' },
    };

    function cleanupPolling() {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      polling.value = false;
    }

    function submitPaymentForm(action, fields) {
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = action;

      Object.keys(fields).forEach(function (key) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = fields[key];
        form.appendChild(input);
      });

      document.body.appendChild(form);
      form.submit();
    }

    async function initiateEcpayPayment() {
      if (!order.value || paying.value) return;
      paying.value = true;
      try {
        const res = await apiFetch('/api/orders/' + order.value.id + '/payment/ecpay/initiate', {
          method: 'POST',
        });
        submitPaymentForm(res.data.action, res.data.fields);
      } catch (e) {
        Notification.show(e?.data?.message || '建立付款失敗', 'error');
      } finally {
        paying.value = false;
      }
    }

    async function verifyPayment() {
      if (!order.value || verifying.value) return false;

      verifying.value = true;
      try {
        const res = await apiFetch('/api/orders/' + order.value.id + '/payment/ecpay/verify', {
          method: 'POST',
        });

        order.value = res.data;
        if (res.data.status === 'paid') {
          paymentResult.value = 'success';
          cleanupPolling();
          return true;
        }
        if (res.data.status === 'failed') {
          paymentResult.value = 'failed';
          cleanupPolling();
          return true;
        }
        paymentResult.value = polling.value ? 'checking' : 'pending';
        return false;
      } catch (e) {
        if (!polling.value) {
          Notification.show(e?.data?.message || '查詢付款狀態失敗', 'error');
        }
        return false;
      } finally {
        verifying.value = false;
      }
    }

    async function verifyNow() {
      paymentResult.value = 'checking';
      await verifyPayment();
    }

    async function startAutoPolling() {
      if (!order.value || order.value.status !== 'pending' || pollTimer) return;

      polling.value = true;
      pollCount.value = 0;
      paymentResult.value = 'checking';

      const finished = await verifyPayment();
      if (finished) return;

      pollTimer = setInterval(async function () {
        pollCount.value += 1;

        const done = await verifyPayment();
        if (done || pollCount.value >= 24) {
          cleanupPolling();
          if (!done && order.value && order.value.status === 'pending') {
            paymentResult.value = 'pending';
          }
        }
      }, 5000);
    }

    onMounted(async function () {
      try {
        const res = await apiFetch('/api/orders/' + orderId);
        order.value = res.data;
        if (paymentResult.value === 'returned' && order.value.status === 'pending') {
          await startAutoPolling();
        }
      } catch (e) {
        Notification.show('載入訂單失敗', 'error');
      } finally {
        loading.value = false;
      }
    });

    return {
      order,
      loading,
      paying,
      verifying,
      polling,
      paymentResult,
      statusMap,
      paymentMessages,
      initiateEcpayPayment,
      verifyNow,
    };
  }
}).mount('#app');
