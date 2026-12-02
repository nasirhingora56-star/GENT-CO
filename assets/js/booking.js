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
      service_id,
      customer_name,
      customer_phone,
      appointment_date,
      start_time,
      payment_option
    } = req.body;

    if (!service_id || !customer_name || !customer_phone || !appointment_date || !start_time) {
      return res.status(400).json({ error: 'All booking fields are required.' });
    }

    const chosenOption = payment_option || 'pay_at_salon';

    // Atomically lock slot & create confirmed booking in Supabase
    const { data: booking, error: rpcError } = await supabase.rpc('create_atomic_booking', {
      p_service_id: service_id,
      p_customer_name: customer_name,
      p_customer_phone: customer_phone,
      p_appointment_date: appointment_date,
      p_start_time: start_time,
      p_payment_option: 'pay_at_salon'
    });

    if (rpcError) {
      return res.status(409).json({ error: rpcError.message });
    }

    // Record payment intent in ledger
    await supabase.from('payments').insert({
      appointment_id: booking.appointment_id,
      amount: Number(booking.service_price),
      currency: 'INR',
      payment_type: 'pay_at_salon',
      method: chosenOption,
      status: 'created'
    });

    return res.status(200).json({
      requires_razorpay: false,
      booking,
      payable_amount: Number(booking.service_price),
      payment_status: chosenOption === 'upi_at_salon' ? 'Pay via UPI at Studio' : 'Pay Cash at Studio'
    });
  } catch (err) {
    console.error('create-booking-order error:', err);
    return res.status(500).json({ error: err.message || 'Server error creating booking.' });
  }
};

