const { createClient } = require('@supabase/supabase-js');
const Razorpay = require('razorpay');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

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

    if (!service_id || !customer_name || !customer_phone || !appointment_date || !start_time || !payment_option) {
      return res.status(400).json({ error: 'All booking fields are required.' });
    }

    const { data: booking, error: rpcError } = await supabase.rpc('create_atomic_booking', {
      p_service_id: service_id,
      p_customer_name: customer_name,
      p_customer_phone: customer_phone,
      p_appointment_date: appointment_date,
      p_start_time: start_time,
      p_payment_option: payment_option
    });

    if (rpcError) {
      return res.status(409).json({ error: rpcError.message });
    }

    const totalAmount = Number(booking.service_price);
    let payableAmount = totalAmount;

    if (payment_option === 'advance') {
      payableAmount = Math.round((totalAmount * Number(booking.advance_percentage)) / 100);
    }

    if (payment_option === 'pay_at_salon' || payableAmount <= 0) {
      await supabase.from('payments').insert({
        appointment_id: booking.appointment_id,
        amount: 0,
        currency: 'INR',
        payment_type: 'pay_at_salon',
        status: 'created'
      });

      return res.status(200).json({
        requires_razorpay: false,
        booking,
        payable_amount: 0,
        payment_status: 'unpaid'
      });
    }

    const order = await razorpay.orders.create({
      amount: Math.round(payableAmount * 100),
      currency: 'INR',
      receipt: booking.booking_code,
      notes: {
        appointment_id: booking.appointment_id,
        booking_code: booking.booking_code,
        customer_name,
        customer_phone,
        payment_option
      }
    });

    await supabase.from('payments').insert({
      appointment_id: booking.appointment_id,
      razorpay_order_id: order.id,
      amount: payableAmount,
      currency: 'INR',
      payment_type: payment_option,
      status: 'created'
    });

    return res.status(200).json({
      requires_razorpay: true,
      razorpay_key_id: process.env.RAZORPAY_KEY_ID,
      order_id: order.id,
      amount_paise: order.amount,
      payable_amount: payableAmount,
      booking
    });
  } catch (err) {
    console.error('create-booking-order error:', err);
    return res.status(500).json({ error: err.message || 'Server error creating booking.' });
  }
};

