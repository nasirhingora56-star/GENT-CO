const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const {
      appointment_id,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;

    if (!appointment_id || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing payment verification parameters.' });
    }

    const generatedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (generatedSignature !== razorpay_signature) {
      await supabase
        .from('payments')
        .update({ status: 'failed' })
        .eq('razorpay_order_id', razorpay_order_id);

      return res.status(400).json({ error: 'Invalid payment signature. Verification failed.' });
    }

    const { data: paymentRecord, error: payFetchErr } = await supabase
      .from('payments')
      .select('*')
      .eq('razorpay_order_id', razorpay_order_id)
      .single();

    if (payFetchErr || !paymentRecord) {
      return res.status(404).json({ error: 'Payment record not found.' });
    }

    await supabase
      .from('payments')
      .update({
        razorpay_payment_id,
        razorpay_signature,
        status: 'captured',
        verified_at: new Date().toISOString()
      })
      .eq('id', paymentRecord.id);

    const newPaymentStatus = paymentRecord.payment_type === 'advance' ? 'partial' : 'paid';

    const { data: updatedAppt, error: apptErr } = await supabase
      .from('appointments')
      .update({
        status: 'confirmed',
        payment_status: newPaymentStatus,
        amount_paid: paymentRecord.amount
      })
      .eq('id', appointment_id)
      .select()
      .single();

    if (apptErr) throw apptErr;

    return res.status(200).json({
      verified: true,
      payment_status: newPaymentStatus,
      appointment: updatedAppt
    });
  } catch (err) {
    console.error('verify-razorpay-payment error:', err);
    return res.status(500).json({ error: 'Payment verification error.' });
  }
};

