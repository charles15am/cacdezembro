/**
 * Webhook Void Payments - TRANSACTION_PAID & TRANSACTION_CREATED
 * Processa liquidação do PIX e notifica UTMify (pedido pago) e Meta CAPI (Purchase)
 */

import { sendUtmifyOrder } from './utmify.js';
import { sendMetaCapiEvent } from './meta-capi.js';

// Cache em memória para deduplicação (expira após 5 minutos)
const processedWebhooks = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutos

// Limpa cache antigo periodicamente
setInterval(() => {
    const now = Date.now();
    for (const [key, timestamp] of processedWebhooks.entries()) {
        if (now - timestamp > CACHE_TTL) {
            processedWebhooks.delete(key);
        }
    }
}, 60 * 1000); // Limpa a cada 1 minuto

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    try {
        console.log('=== WEBHOOK VOID PAYMENTS RECEBIDO ===');
        console.log('Body:', JSON.stringify(req.body, null, 2));

        const payload = req.body || {};
        const validEvents = ['TRANSACTION_PAID', 'TRANSACTION_CREATED'];

        if (!validEvents.includes(payload.event)) {
            console.warn('❌ Evento ignorado ou inválido:', payload.event);
            return res.status(400).json({ error: 'Invalid event', received: payload.event });
        }

        const { transaction = {}, client = {} } = payload;
        const trackProps = transaction.trackProps || payload.trackProps || {};
        const orderId = transaction.id || transaction.identifier || `cac_${Date.now()}`;
        
        // DEDUPLICAÇÃO: Cria chave única baseada em transactionId + event
        const dedupeKey = `${orderId}_${payload.event}`;
        
        if (processedWebhooks.has(dedupeKey)) {
            const lastProcessed = processedWebhooks.get(dedupeKey);
            const timeSince = Date.now() - lastProcessed;
            console.warn(`⚠️ WEBHOOK DUPLICADO DETECTADO!`);
            console.warn(`   Transaction: ${orderId}`);
            console.warn(`   Event: ${payload.event}`);
            console.warn(`   Último processamento: ${timeSince}ms atrás`);
            console.warn(`   ➡️ IGNORANDO para evitar duplicação no UTMify`);
            
            return res.status(200).json({ 
                received: true, 
                duplicate: true,
                message: 'Webhook already processed',
                orderId,
                event: payload.event,
                timeSinceLastProcess: timeSince
            });
        }
        
        // Marca como processado IMEDIATAMENTE
        processedWebhooks.set(dedupeKey, Date.now());
        console.log(`✅ Webhook marcado como processado: ${dedupeKey}`);
        
        const client_ip = trackProps.ip || req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || req.socket.remoteAddress;
        const user_agent = trackProps.user_agent || req.headers['user-agent'];

        const isPaid = payload.event === 'TRANSACTION_PAID' || transaction.status === 'COMPLETED';

        console.log(`📨 Processando webhook ${payload.event} (status: ${transaction.status || 'N/A'}) para transação ${orderId}`);

        if (isPaid) {
            console.log('🎉 PAGAMENTO CONFIRMADO - DISPARANDO CONVERSÕES!');

            // 1. Atualizar status no servidor de status interno
            try {
                const statusUpdateUrl = `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host}/api/payment-status`;
                await fetch(statusUpdateUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        transactionId: transaction.id,
                        identifier: transaction.identifier,
                        status: 'COMPLETED'
                    })
                });
            } catch (statusError) {
                console.error('❌ Erro ao atualizar payment-status interno:', statusError);
            }

            // 2. Enviar pedido PAGO para UTMify
            try {
                await sendUtmifyOrder({
                    orderId: orderId,
                    status: 'paid',
                    paymentMethod: (transaction.paymentMethod || 'pix').toLowerCase(),
                    amount: transaction.amount || transaction.originalAmount || 56.30,
                    customer: {
                        name: client.name,
                        email: client.email,
                        phone: client.phone,
                        document: client.cpf || client.document,
                        country: client.address?.country || trackProps.country || 'BR',
                        ip: client_ip
                    },
                    utms: {
                        utm_source: trackProps.utm_source,
                        utm_medium: trackProps.utm_medium,
                        utm_campaign: trackProps.utm_campaign,
                        utm_content: trackProps.utm_content,
                        utm_term: trackProps.utm_term
                    },
                    createdAt: transaction.createdAt || new Date(),
                    approvedDate: transaction.payedAt || new Date()
                });
                console.log('✅ [UTMIFY] Pedido PAGO enviado com sucesso!');
            } catch (utmErr) {
                console.error('❌ [UTMIFY Error no Webhook]:', utmErr);
            }

            // 3. Enviar evento Purchase para Meta Conversions API (CAPI)
            try {
                const eventId = `purchase_${orderId}`;
                await sendMetaCapiEvent({
                    event_name: 'Purchase',
                    event_id: eventId,
                    event_source_url: payload.checkoutUrl || `https://${req.headers.host}/aprovado%20etapa%205/`,
                    user_data: {
                        email: client.email,
                        phone: client.phone,
                        cpf: client.cpf || client.document,
                        name: client.name,
                        city: client.address?.city || trackProps.city,
                        state: client.address?.state || trackProps.state,
                        zip: client.address?.zipCode || trackProps.zip_code,
                        country: client.address?.country || trackProps.country || 'BR',
                        fbp: trackProps.fbp,
                        fbc: trackProps.fbc
                    },
                    custom_data: {
                        value: transaction.amount || 56.30,
                        currency: transaction.currency || 'BRL',
                        content_name: 'Taxa de Registro CAC',
                        content_ids: ['cac_registro_taxa'],
                        content_category: 'Registro',
                        num_items: 1
                    },
                    client_ip: client_ip,
                    user_agent: user_agent
                });
                console.log('✅ [META CAPI] Evento Purchase enviado com sucesso!');
            } catch (metaErr) {
                console.error('❌ [META CAPI Error no Webhook]:', metaErr);
            }

            return res.status(200).json({
                received: true,
                event: payload.event,
                orderId: orderId,
                status: 'COMPLETED',
                processedAt: new Date().toISOString()
            });
        } else {
            // PENDING / TRANSACTION_CREATED
            console.log('⏳ TRANSAÇÃO CRIADA / PENDENTE - DISPARANDO PENDENTES!');

            try {
                await sendUtmifyOrder({
                    orderId: orderId,
                    status: 'waiting_payment',
                    paymentMethod: (transaction.paymentMethod || 'pix').toLowerCase(),
                    amount: transaction.amount || 56.30,
                    customer: {
                        name: client.name,
                        email: client.email,
                        phone: client.phone,
                        document: client.cpf || client.document,
                        country: client.address?.country || trackProps.country || 'BR',
                        ip: client_ip
                    },
                    utms: {
                        utm_source: trackProps.utm_source,
                        utm_medium: trackProps.utm_medium,
                        utm_campaign: trackProps.utm_campaign,
                        utm_content: trackProps.utm_content,
                        utm_term: trackProps.utm_term
                    },
                    createdAt: transaction.createdAt || new Date()
                });
                console.log('✅ [UTMIFY] Pedido PENDENTE enviado com sucesso via Webhook!');
            } catch (err) {
                console.error('❌ Erro no envio de pedido pendente UTMify via Webhook:', err);
            }

            try {
                const eventId = `addpayment_${orderId}`;
                await sendMetaCapiEvent({
                    event_name: 'AddPaymentInfo',
                    event_id: eventId,
                    event_source_url: payload.checkoutUrl || `https://${req.headers.host}/aprovado%20etapa%205/`,
                    user_data: {
                        email: client.email,
                        phone: client.phone,
                        cpf: client.cpf || client.document,
                        name: client.name,
                        city: client.address?.city || trackProps.city,
                        state: client.address?.state || trackProps.state,
                        zip: client.address?.zipCode || trackProps.zip_code,
                        country: client.address?.country || trackProps.country || 'BR',
                        fbp: trackProps.fbp,
                        fbc: trackProps.fbc
                    },
                    custom_data: {
                        value: transaction.amount || 56.30,
                        currency: transaction.currency || 'BRL',
                        content_name: 'Taxa de Registro CAC',
                        content_ids: ['cac_registro_taxa'],
                        content_category: 'Registro',
                        num_items: 1
                    },
                    client_ip: client_ip,
                    user_agent: user_agent
                });
                console.log('✅ [META CAPI] Evento AddPaymentInfo enviado com sucesso!');
            } catch (metaErr) {
                console.error('❌ [META CAPI Error no Webhook]:', metaErr);
            }

            return res.status(200).json({ received: true, event: payload.event, orderId, status: transaction.status || 'PENDING' });
        }

        return res.status(200).json({ received: true, message: 'Event ignored' });

    } catch (error) {
        console.error('❌ Erro no processamento do webhook:', error);
        return res.status(500).json({ error: 'Internal server error', message: error.message });
    }
}
