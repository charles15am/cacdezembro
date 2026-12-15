/**
 * API Proxy - Criar Pagamento PIX na Void Payments
 * Integra com UTMify (pedido pendente - waiting_payment) e Meta CAPI (InitiateCheckout / AddPaymentInfo)
 */

import { sendUtmifyOrder } from './utmify.js';
import { sendMetaCapiEvent } from './meta-capi.js';

const VOID_API = {
    baseURL: 'https://dash.voidpayments.com/api/v1',
    publicKey: 'chzwhtkkk_9j6erai61tob5uvo',
    secretKey: 'txdiplofbtvjf7j6lnkh9xms3kf1cnnrnbrrpxesj1o6bjc5x913aovhcejccppp'
};

export default async function handler(req, res) {
    // Permite CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    // Responde preflight
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }
    
    // Aceita apenas POST
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método não permitido. Use POST.' });
    }
    
    console.log('=== API Proxy: Criar PIX ===');
    console.log('Body recebido:', JSON.stringify(req.body, null, 2));
    
    // Extrai contexto de tracking do cliente se enviado
    const trackingContext = req.body.trackingContext || {};
    // Remove do body enviado à Void Payments para não causar erro de schema
    const voidPayload = { ...req.body };
    delete voidPayload.trackingContext;

    async function tentarRequisicao(tentativa = 1, maxTentativas = 2) {
        try {
            console.log(`Tentativa ${tentativa}/${maxTentativas}`);
            
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 25000);
            
            const response = await fetch(`${VOID_API.baseURL}/gateway/pix/receive`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-public-key': VOID_API.publicKey,
                    'x-secret-key': VOID_API.secretKey
                },
                body: JSON.stringify(voidPayload),
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);
            
            console.log('Response status:', response.status);
            const responseText = await response.text();
            
            let data;
            try {
                data = JSON.parse(responseText);
            } catch (e) {
                data = { message: responseText };
            }
            
            if (!response.ok) {
                console.error('Erro da API Void:', data);
                if (response.status >= 500 && tentativa < maxTentativas) {
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    return tentarRequisicao(tentativa + 1, maxTentativas);
                }
                return { success: false, status: response.status, data };
            }
            
            console.log('✅ PIX criado com sucesso');
            return { success: true, status: 200, data };
            
        } catch (error) {
            console.error(`Erro na tentativa ${tentativa}:`, error.message);
            if ((error.name === 'AbortError' || error.message.includes('fetch')) && tentativa < maxTentativas) {
                await new Promise(resolve => setTimeout(resolve, 3000));
                return tentarRequisicao(tentativa + 1, maxTentativas);
            }
            return {
                success: false,
                status: 504,
                data: {
                    error: error.name === 'AbortError' ? 'Gateway Timeout' : error.message,
                    message: 'A API de pagamentos demorou muito para responder. Tente novamente.'
                }
            };
        }
    }
    
    const resultado = await tentarRequisicao();
    
    if (resultado.success) {
        const orderId = resultado.data.transactionId || voidPayload.identifier || `cac_${Date.now()}`;
        const clientInfo = voidPayload.client || {};
        const client_ip = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || req.socket.remoteAddress;
        const user_agent = req.headers['user-agent'];
        const utms = trackingContext.utms || {};

        // 1. Envia pedido pendente (waiting_payment) ao UTMify
        try {
            await sendUtmifyOrder({
                order_id: orderId,
                payment_status: 'waiting_payment',
                payment_method: 'pix',
                amount: voidPayload.amount || 67.40,
                customer: {
                    name: clientInfo.name,
                    email: clientInfo.email,
                    phone: clientInfo.phone,
                    document: clientInfo.document
                },
                utms: utms,
                created_at: new Date()
            });
            console.log('✅ [UTMIFY] Pedido PENDENTE enviado com sucesso');
        } catch (utmErr) {
            console.error('❌ [UTMIFY Error na criação do Pix]:', utmErr);
        }

        // 2. Envia evento AddPaymentInfo / InitiateCheckout para Meta CAPI
        try {
            const eventId = `addpayment_${orderId}`;
            await sendMetaCapiEvent({
                event_name: 'AddPaymentInfo',
                event_id: eventId,
                event_source_url: trackingContext.page_url || 'https://cacvoid.vercel.app/aprovado%20etapa%205/',
                user_data: {
                    email: clientInfo.email,
                    phone: clientInfo.phone,
                    cpf: clientInfo.document,
                    name: clientInfo.name,
                    fbp: trackingContext.fbp,
                    fbc: trackingContext.fbc,
                    country: 'br'
                },
                custom_data: {
                    value: voidPayload.amount || 67.40,
                    currency: 'BRL',
                    content_name: 'Taxa de Registro CAC',
                    content_ids: ['cac_registro_taxa']
                },
                client_ip,
                user_agent
            });
            console.log('✅ [META CAPI] AddPaymentInfo enviado com sucesso');
        } catch (metaErr) {
            console.error('❌ [META CAPI Error na criação do Pix]:', metaErr);
        }

        return res.status(200).json(resultado.data);
    } else {
        return res.status(resultado.status).json(resultado.data);
    }
}
