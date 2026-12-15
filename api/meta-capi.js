/**
 * API Handler - Meta Conversions API (CAPI)
 * Pixel ID: 1655032602295592
 */

import crypto from 'crypto';

const META_CONFIG = {
    pixelId: '1655032602295592',
    accessToken: process.env.META_CAPI_TOKEN || 'EAAbp373pmZBUBTEVBqZAvb3P3udofYQmCO0ZAjindzQehCJokCgzgIwPTOzrnz0V5ZCA6bAMhTNk5pHzV5bOCl08j5Xm0f8XQBZBpXxzZBOzyndmPoFpBZCgbyxcuw30b4exveVzeNo2ZAj2YJCbURzQM7FJ2Hpwi2JnDGXIiVdGW3UtcCIbGZBxvrijBrdlbR7ZBSyAZDZD'
};

function hashSHA256(value, type = 'string') {
    if (!value) return null;
    let str = value.toString().trim().toLowerCase();

    if (type === 'phone' || type === 'zip') {
        str = str.replace(/\D/g, '');
        if (type === 'phone' && str.length >= 10 && !str.startsWith('55')) {
            str = '55' + str;
        }
    } else if (type === 'state') {
        str = str.substring(0, 2);
    } else if (type === 'country') {
        str = str.substring(0, 2);
    }

    if (!str) return null;
    return crypto.createHash('sha256').update(str).digest('hex');
}

export async function sendMetaCapiEvent(eventData) {
    const {
        event_name = 'PageView',
        event_id = null,
        event_source_url = '',
        user_data = {},
        custom_data = {},
        client_ip = null,
        user_agent = null
    } = eventData;

    const emailHash = hashSHA256(user_data.email, 'string');
    const phoneHash = hashSHA256(user_data.phone, 'phone');
    const fnHash = hashSHA256(user_data.firstName || user_data.name?.split(' ')[0], 'string');
    const lnHash = hashSHA256(user_data.lastName || user_data.name?.split(' ').slice(1).join(' '), 'string');
    const cityHash = hashSHA256(user_data.city, 'string');
    const stateHash = hashSHA256(user_data.state, 'state');
    const zipHash = hashSHA256(user_data.zip, 'zip');
    const countryHash = hashSHA256(user_data.country || 'br', 'country');
    const externalIdHash = hashSHA256(user_data.cpf || user_data.external_id, 'string');

    const payload = {
        data: [{
            event_name: event_name,
            event_id: event_id || `capi_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            event_time: Math.floor(Date.now() / 1000),
            action_source: 'website',
            event_source_url: event_source_url || 'https://cacvoid.vercel.app/',
            user_data: {
                em: emailHash ? [emailHash] : undefined,
                ph: phoneHash ? [phoneHash] : undefined,
                fn: fnHash ? [fnHash] : undefined,
                ln: lnHash ? [lnHash] : undefined,
                ct: cityHash ? [cityHash] : undefined,
                st: stateHash ? [stateHash] : undefined,
                zp: zipHash ? [zipHash] : undefined,
                country: countryHash ? [countryHash] : undefined,
                external_id: externalIdHash ? [externalIdHash] : undefined,
                client_ip_address: client_ip || undefined,
                client_user_agent: user_agent || undefined,
                fbp: user_data.fbp || undefined,
                fbc: user_data.fbc || undefined
            },
            custom_data: {
                currency: custom_data.currency || 'BRL',
                value: custom_data.value !== undefined ? parseFloat(custom_data.value) : undefined,
                content_name: custom_data.content_name || 'Taxa de Registro CAC',
                content_category: custom_data.content_category || 'Registro',
                content_ids: custom_data.content_ids || ['cac_registro_taxa'],
                content_type: 'product',
                num_items: custom_data.num_items || 1
            }
        }]
    };

    const url = `https://graph.facebook.com/v18.0/${META_CONFIG.pixelId}/events?access_token=${META_CONFIG.accessToken}`;

    console.log(`[Meta CAPI] Sending ${event_name} event... EventID: ${payload.data[0].event_id}`);

    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    const result = await res.json();
    console.log('[Meta CAPI Response]:', JSON.stringify(result, null, 2));

    return { ok: res.ok, status: res.status, result };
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
        const client_ip = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || req.socket.remoteAddress;
        const user_agent = req.headers['user-agent'];

        const response = await sendMetaCapiEvent({
            ...req.body,
            client_ip,
            user_agent
        });

        return res.status(200).json(response);
    } catch (err) {
        console.error('[Meta CAPI Error]:', err);
        return res.status(500).json({ error: err.message });
    }
}
