/**
 * Webhook da AvenPay - Recebe notificações de pagamento
 * Integra com UTMify e Meta CAPI
 */

import crypto from 'crypto';
import { sendUtmifyOrder } from './utmify.js';
import { sendMetaCapiEvent } from './meta-capi.js';

const WEBHOOK_SECRET = process.env.AVENPAY_WEBHOOK_SECRET || '';

function validateSignature(body, signature) {
    if (!WEBHOOK_SECRET || !signature) {
        console.warn('[WEBHOOK] Validação de assinatura ignorada (secret ou signature ausente)');
        return true;
    }
    
    try {
        const bodyString = typeof body === 'string' ? body : JSON.stringify(body);
        const expectedSignature = crypto
            .createHmac('sha256', WEBHOOK_SECRET)
            .update(bodyString)
            .digest('base64');
        
        return signature === expectedSignature;
    } catch (error) {
        console.error('[WEBHOOK] Erro ao validar assinatura:', error);
        return false;
    }
}

export default async function handler(req, res) {
    // Permite CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Signature, X-Webhook-Event');
    
    // Responde preflight
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }
    
    // Aceita apenas POST
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método não permitido' });
    }
    
    console.log('=== WEBHOOK AVENPAY RECEBIDO ===');
    
    const signature = req.headers['x-signature'];
    const webhookEvent = req.headers['x-webhook-event'];
    const payment = req.body;
    
    console.log('Event:', webhookEvent);
    console.log('Payment ID:', payment.id);
    console.log('Status:', payment.status);
    console.log('Amount:', payment.amount / 100);
    
    // Valida assinatura
    if (!validateSignature(payment, signature)) {
        console.error('[WEBHOOK] ❌ Assinatura inválida');
        return res.status(401).json({ error: 'Invalid signature' });
    }
    
    console.log('[WEBHOOK] ✅ Assinatura válida');
    
    // Mapeia status da AvenPay
    const statusMap = {
        'PENDING': 'waiting_payment',
        'PROCESSING': 'processing',
        'PAID': 'paid',
        'REFUSED': 'failed',
        'REFUNDED': 'refunded',
        'MED': 'dispute',
        'CHARGEDBACK': 'chargedback'
    };
    
    const paymentStatus = statusMap[payment.status] || payment.status.toLowerCase();
    const amount = payment.amount / 100; // Converte centavos para reais
    const orderId = payment.externalRef || payment.id;
    
    // Envia para UTMify
    try {
        await sendUtmifyOrder({
            order_id: orderId,
            payment_id: payment.id,
            payment_status: paymentStatus,
            payment_method: payment.method?.toLowerCase() || 'pix',
            amount: amount,
            customer: {
                name: payment.payer?.name,
                email: payment.payer?.email,
                phone: payment.payer?.phone,
                document: payment.payer?.taxId
            },
            utms: payment.utms || {},
            created_at: payment.createdAt,
            paid_at: payment.paidAt,
            updated_at: payment.updatedAt
        });
        console.log('✅ [UTMIFY] Pedido enviado com sucesso');
    } catch (utmErr) {
        console.error('❌ [UTMIFY Error no webhook]:', utmErr);
    }
    
    // Envia para Meta CAPI quando pagamento confirmado
    if (payment.status === 'PAID' && webhookEvent === 'payment.paid') {
        try {
            const eventId = `purchase_${orderId}`;
            await sendMetaCapiEvent({
                event_name: 'Purchase',
                event_id: eventId,
                event_source_url: 'https://cacdezembro.vercel.app/aprovado%20etapa%205/',
                user_data: {
                    email: payment.payer?.email,
                    phone: payment.payer?.phone,
                    cpf: payment.payer?.taxId,
                    name: payment.payer?.name,
                    country: 'br'
                },
                custom_data: {
                    value: amount,
                    currency: 'BRL',
                    content_name: 'Taxa de Registro CAC',
                    content_ids: ['cac_registro_taxa'],
                    num_items: 1
                }
            });
            console.log('✅ [META CAPI] Purchase enviado com sucesso');
        } catch (metaErr) {
            console.error('❌ [META CAPI Error no webhook]:', metaErr);
        }
    }
    
    console.log('=== WEBHOOK PROCESSADO ===');
    
    return res.status(200).json({ received: true, status: paymentStatus });
}
