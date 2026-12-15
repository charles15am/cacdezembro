/**
 * API Handler - UTMify Order & Webhook Integration
 * Token: JmfkeHIJwvvLZTXCBmRdxHT8MUnFr46vC2LY
 */

const UTMIFY_CONFIG = {
    token: process.env.UTMIFY_TOKEN || 'JmfkeHIJwvvLZTXCBmRdxHT8MUnFr46vC2LY',
    endpoints: [
        'https://api.utmify.com.br/api-credentials/orders',
        'https://api.utmify.com.br/api/v1/orders'
    ]
};

function formatDate(date) {
    const d = date ? new Date(date) : new Date();
    const pad = (n) => n.toString().padStart(2, '0');
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

export async function sendUtmifyOrder(orderData) {
    const {
        order_id,
        orderId,
        payment_status = 'waiting_payment',
        status,
        payment_method = 'pix',
        paymentMethod,
        amount = 67.40,
        customer = {},
        utms = {},
        trackingParameters = {},
        created_at = null,
        createdAt = null,
        isTest = false
    } = orderData;

    const finalOrderId = (orderId || order_id || `cac_${Date.now()}`).toString();
    const finalStatus = status || payment_status;
    const finalPaymentMethod = paymentMethod || payment_method || 'pix';
    const priceInCents = Math.round((parseFloat(amount) || 67.40) * 100);

    const mergedUtms = { ...utms, ...trackingParameters };

    const approvedDateFormatted = finalStatus === 'paid' 
        ? formatDate(createdAt || created_at) 
        : null;

    const payload = {
        orderId: finalOrderId,
        platform: 'CAC Void',
        paymentMethod: finalPaymentMethod,
        status: finalStatus,
        createdAt: formatDate(createdAt || created_at),
        approvedDate: approvedDateFormatted,
        refundedAt: null,
        customer: {
            name: customer.name || customer.nome || 'Cliente CAC',
            email: customer.email || '',
            phone: (customer.phone || customer.telefone || '').toString().replace(/\D/g, '') || null,
            document: (customer.document || customer.cpf || '').toString().replace(/\D/g, '') || null,
            country: (customer.country || 'BR').toUpperCase(),
            ip: customer.ip || customer.client_ip || '127.0.0.1'
        },
        products: [
            {
                id: 'cac_registro_taxa',
                name: 'Taxa de Registro CAC - Exército Brasileiro',
                planId: null,
                planName: null,
                quantity: 1,
                priceInCents: priceInCents
            }
        ],
        trackingParameters: {
            src: mergedUtms.src || mergedUtms.utm_source || null,
            sck: mergedUtms.sck || mergedUtms.utm_term || null,
            utm_source: mergedUtms.utm_source || null,
            utm_medium: mergedUtms.utm_medium || null,
            utm_campaign: mergedUtms.utm_campaign || null,
            utm_content: mergedUtms.utm_content || null,
            utm_term: mergedUtms.utm_term || null
        },
        commission: {
            totalPriceInCents: priceInCents,
            gatewayFeeInCents: Math.round(priceInCents * 0.03),
            userCommissionInCents: Math.round(priceInCents * 0.97)
        },
        isTest: Boolean(isTest)
    };

    console.log('[UTMIFY API] Sending Payload:', JSON.stringify(payload, null, 2));

    let success = false;
    let lastResult = null;

    for (const url of UTMIFY_CONFIG.endpoints) {
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-token': UTMIFY_CONFIG.token,
                    'token': UTMIFY_CONFIG.token
                },
                body: JSON.stringify(payload)
            });

            const text = await res.text();
            let json;
            try { json = JSON.parse(text); } catch (e) { json = { message: text }; }

            console.log(`[UTMIFY API Response] (${url}): Status ${res.status}`, json);

            if (res.ok || res.status === 200 || res.status === 201) {
                success = true;
                lastResult = json;
                break;
            }
            lastResult = json;
        } catch (err) {
            console.error(`[UTMIFY API Error] (${url}):`, err.message);
        }
    }

    return { success, result: lastResult, payload };
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const result = await sendUtmifyOrder(req.body);
        return res.status(200).json(result);
    } catch (err) {
        console.error('[UTMIFY Handler Error]:', err);
        return res.status(500).json({ error: err.message });
    }
}
