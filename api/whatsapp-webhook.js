module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

  if (!phoneNumberId || !accessToken) {
    return res.status(200).json({ skipped: true, reason: 'WhatsApp Cloud API credentials not configured.' });
  }

  try {
    const {
      customer_phone,
      customer_name,
      booking_code,
      service_name,
      appointment_date,
      start_time,
      amount
    } = req.body;

    const cleanPhone = customer_phone.replace(/\D/g, '');
    const formattedPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    const response = await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: formattedPhone,
        type: 'template',
        template: {
          name: 'gent_co_booking_confirmation',
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: customer_name },
                { type: 'text', text: booking_code },
                { type: 'text', text: service_name },
                { type: 'text', text: `${appointment_date} at ${start_time}` },
                { type: 'text', text: `₹${amount}` }
              ]
            }
          ]
        }
      })
    });

    const result = await response.json();
    return res.status(200).json({ sent: true, result });
  } catch (err) {
    console.error('WhatsApp Cloud API error:', err);
    return res.status(500).json({ error: err.message });
  }
};
