/**
 * ENDPOINT DE TESTE - Simula webhook da Void Payments
 * Use: GET /api/test-webhook?transactionId=xxx
 */

export default async function handler(req, res) {
    const { transactionId } = req.query;

    if (!transactionId) {
        return res.status(400).json({ 
            error: 'Missing transactionId',
            usage: 'GET /api/test-webhook?transactionId=cac1234567890'
        });
    }

    // Simula payload do webhook TRANSACTION_PAID
    const mockWebhookPayload = {
        event: 'TRANSACTION_PAID',
        token: 'test_token_' + Date.now(),
        offerCode: 'CAC_TEST',
        checkoutUrl: '',
        client: {
            id: 'test_client_id',
            name: 'Cliente Teste',
            email: 'teste@cac.com.br',
            phone: '(11) 9 9999-9999',
            cpf: '123.456.789-10',
            cnpj: null,
            address: null
        },
        transaction: {
            id: transactionId,
            identifier: transactionId,
            status: 'COMPLETED',
            paymentMethod: 'PIX',
            originalCurrency: 'BRL',
            originalAmount: 67.40,
            amount: 67.40,
            currency: 'BRL',
            exchangeRate: 1,
            installments: 1,
            createdAt: new Date().toISOString(),
            payedAt: new Date().toISOString(),
            pixInformation: {
                id: 'pix_' + Date.now(),
                qrCode: '00020101021126...',
                endToEndId: 'E' + Date.now()
            }
        },
        subscription: null,
        orderItems: [{
            id: 'item_test',
            price: 67.40,
            product: {
                id: 'cac_registro_taxa',
                name: 'Taxa de Registro CAC',
                externalId: 'CAC_001'
            }
        }],
        trackProps: {
            ip: '127.0.0.1',
            user_agent: 'Test Agent'
        }
    };

    try {
        console.log('🧪 TEST: Simulando webhook para transactionId:', transactionId);

        // Chama o webhook real
        const webhookUrl = `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host}/api/webhook-void`;
        
        const webhookResponse = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(mockWebhookPayload)
        });

        const webhookResult = await webhookResponse.json();

        console.log('🧪 TEST: Webhook response:', webhookResult);

        return res.status(200).json({
            success: true,
            message: 'Webhook simulado com sucesso',
            transactionId,
            webhookResponse: webhookResult
        });

    } catch (error) {
        console.error('🧪 TEST ERROR:', error);
        return res.status(500).json({
            error: 'Erro ao simular webhook',
            message: error.message
        });
    }
}
