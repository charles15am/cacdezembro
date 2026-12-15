/**
 * API Proxy - Consultar Status de Pagamento na AvenPay
 */

const AVENPAY_API = {
    baseURL: 'https://api.avenpayments.com/v1',
    apiKey: 'd_5SKkAF0pnKaSJ0OLKrsPdbr9LRcw8Qyox6Kz1keXw'
};

export default async function handler(req, res) {
    // Permite CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    // Responde preflight
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }
    
    // Aceita apenas GET
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Método não permitido. Use GET.' });
    }
    
    const { paymentId } = req.query;
    
    if (!paymentId) {
        return res.status(400).json({ error: 'paymentId é obrigatório' });
    }
    
    console.log('=== Consultar Pagamento AvenPay ===');
    console.log('Payment ID:', paymentId);
    
    try {
        const response = await fetch(`${AVENPAY_API.baseURL}/payment/${paymentId}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${AVENPAY_API.apiKey}`,
                'Content-Type': 'application/json'
            }
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            console.error('Erro ao consultar pagamento:', data);
            return res.status(response.status).json(data);
        }
        
        console.log('Status do pagamento:', data.status);
        
        // Mapeia status para formato compatível
        const statusMap = {
            'PENDING': 'waiting_payment',
            'PROCESSING': 'processing',
            'PAID': 'paid',
            'REFUSED': 'failed',
            'REFUNDED': 'refunded',
            'MED': 'dispute',
            'CHARGEDBACK': 'chargedback'
        };
        
        const response Data = {
            id: data.id,
            status: statusMap[data.status] || data.status.toLowerCase(),
            originalStatus: data.status,
            amount: data.amount / 100, // Converte centavos para reais
            method: data.method,
            pixCode: data.data?.copypaste || '',
            expiresAt: null,
            paidAt: data.paidAt,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
            payer: data.payer,
            externalRef: data.externalRef
        };
        
        return res.status(200).json(responseData);
        
    } catch (error) {
        console.error('Erro ao consultar pagamento:', error);
        return res.status(500).json({
            error: 'Erro interno ao consultar pagamento',
            message: error.message
        });
    }
}
