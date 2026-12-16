/**
 * API Proxy - Criar Pagamento PIX na AvenPay
 * Integra com UTMify (pedido pendente - waiting_payment) e Meta CAPI (InitiateCheckout / AddPaymentInfo)
 */

import { sendUtmifyOrder } from './utmify.js';
import { sendMetaCapiEvent } from './meta-capi.js';

const AVENPAY_API = {
    baseURL: 'https://api.avenpayments.com/v1',
    apiKey: 'd_5SKkAF0pnKaSJ0OLKrsPdbr9LRcw8Qyox6Kz1keXw',
    tokenizationKey: 'XgyrLYl000r9gv4BDro6puMrTtLBS3mfmwG2HNH6NjY'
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
    
    console.log('=== API Proxy: Criar PIX (AvenPay) ===');
    console.log('Body recebido:', JSON.stringify(req.body, null, 2));
    
    // Extrai contexto de tracking do cliente
    const trackingContext = req.body.trackingContext || {};
    const clientInfo = req.body.client || req.body.payer || {};
    const amount = req.body.amount || 67.40;
    
    // Converte para centavos (AvenPay usa centavos)
    const amountInCents = Math.round(amount * 100);
    
    // Monta o payload da AvenPay
    const avenPayload = {
        amount: amountInCents,
        currency: 'BRL',
        method: 'PIX',
        description: req.body.description || 'Taxa de Registro CAC',
        externalRef: req.body.externalRef || req.body.identifier || `cac_${Date.now()}`,
        notificationUrl: req.body.notificationUrl || 'https://direitodocidadao.vercel.app/api/webhook-avenpay',
        ip: req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.headers['x-real-ip'] || req.socket.remoteAddress || '0.0.0.0',
        payer: {
            name: clientInfo.name || 'Cliente',
            taxId: (clientInfo.document || clientInfo.taxId || '').replace(/\D/g, ''),
            email: clientInfo.email || '',
            phone: clientInfo.phone || ''
        },
        items: [{
            quantity: 1,
            name: 'Taxa de Registro CAC',
            price: amountInCents,
            type: 'DIGITAL'
        }],
        metadata: {
            provider: 'cac-registro',
            orderId: req.body.externalRef || req.body.identifier || `cac_${Date.now()}`,
            sellerTaxId: '00000000000000',
            sellerEmail: 'contato@registrocac.com.br',
            checkoutUrl: null,
            returnUrl: null,
            shopUrl: null,
            referrerLink: null,
            extra: null
        },
        utms: {
            utmSource: trackingContext.utms?.utm_source || trackingContext.utms?.utmSource || null,
            utmMedium: trackingContext.utms?.utm_medium || trackingContext.utms?.utmMedium || null,
            utmCampaign: trackingContext.utms?.utm_campaign || trackingContext.utms?.utmCampaign || null,
            utmContent: trackingContext.utms?.utm_content || trackingContext.utms?.utmContent || null,
            utmTerm: trackingContext.utms?.utm_term || trackingContext.utms?.utmTerm || null,
            src: trackingContext.utms?.src || null,
            sck: trackingContext.utms?.sck || null
        }
    };

    console.log('Payload AvenPay:', JSON.stringify(avenPayload, null, 2));

    async function tentarRequisicao(tentativa = 1, maxTentativas = 2) {
        try {
            console.log(`Tentativa ${tentativa}/${maxTentativas}`);
            
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 25000);
            
            const response = await fetch(`${AVENPAY_API.baseURL}/payment`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${AVENPAY_API.apiKey}`
                },
                body: JSON.stringify(avenPayload),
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
            
            console.log('Response data:', JSON.stringify(data, null, 2));
            
            if (!response.ok) {
                console.error('Erro da API AvenPay:', data);
                if (response.status >= 500 && tentativa < maxTentativas) {
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    return tentarRequisicao(tentativa + 1, maxTentativas);
                }
                return { success: false, status: response.status, data };
            }
            
            console.log('✅ PIX criado com sucesso na AvenPay');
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
        const paymentId = resultado.data.id;
        const orderId = avenPayload.externalRef;
        const client_ip = avenPayload.ip;
        const user_agent = req.headers['user-agent'];
        const utms = trackingContext.utms || {};

        // 1. Envia pedido pendente (waiting_payment) ao UTMify
        try {
            await sendUtmifyOrder({
                order_id: orderId,
                payment_id: paymentId,
                payment_status: 'waiting_payment',
                payment_method: 'pix',
                amount: amount,
                customer: {
                    name: clientInfo.name,
                    email: clientInfo.email,
                    phone: clientInfo.phone,
                    document: clientInfo.document || clientInfo.taxId
                },
                utms: utms,
                created_at: new Date()
            });
            console.log('✅ [UTMIFY] Pedido PENDENTE enviado com sucesso');
        } catch (utmErr) {
            console.error('❌ [UTMIFY Error na criação do Pix]:', utmErr);
        }

        // 2. Envia evento AddPaymentInfo para Meta CAPI
        try {
            const eventId = `addpayment_${orderId}`;
            await sendMetaCapiEvent({
                event_name: 'AddPaymentInfo',
                event_id: eventId,
                event_source_url: trackingContext.page_url || 'https://cacdezembro.vercel.app/aprovado%20etapa%205/',
                user_data: {
                    email: clientInfo.email,
                    phone: clientInfo.phone,
                    cpf: clientInfo.document || clientInfo.taxId,
                    name: clientInfo.name,
                    fbp: trackingContext.fbp,
                    fbc: trackingContext.fbc,
                    country: 'br'
                },
                custom_data: {
                    value: amount,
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

        // Formata resposta para o frontend
        const response = {
            success: true,
            transactionId: paymentId,
            pixCode: resultado.data.data?.copypaste || '',
            qrCode: resultado.data.data?.copypaste || '',
            expiresAt: null,
            amount: amount,
            status: resultado.data.status,
            createdAt: resultado.data.createdAt,
            paymentData: resultado.data
        };

        return res.status(200).json(response);
    } else {
        return res.status(resultado.status).json(resultado.data);
    }
}
