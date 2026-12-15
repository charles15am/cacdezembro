/**
 * API Proxy - Verificar Status do Pagamento PIX
 * Endpoint para consultar se o PIX foi pago
 * 
 * NOTA: Se a Void Payments não tiver endpoint de consulta,
 * este proxy retorna sempre PENDING para não quebrar o fluxo
 */

const VOID_API = {
    baseURL: 'https://dash.voidpayments.com/api/v1',
    publicKey: 'chzwhtkkk_9j6erai61tob5uvo',
    secretKey: 'txdiplofbtvjf7j6lnkh9xms3kf1cnnrnbrrpxesj1o6bjc5x913aovhcejccppp'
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
    
    const { transactionId } = req.query;
    
    if (!transactionId) {
        return res.status(400).json({ error: 'transactionId é obrigatório' });
    }
    
    console.log('=== API Proxy: Verificar Status ===');
    console.log('Transaction ID:', transactionId);
    
    try {
        // Tenta consultar status na Void Payments
        // Endpoint pode ser: /transactions/{id} ou /gateway/pix/{id} ou outro
        
        // Tentativa 1: /transactions/{transactionId}
        let response = await fetch(`${VOID_API.baseURL}/transactions/${transactionId}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'x-public-key': VOID_API.publicKey,
                'x-secret-key': VOID_API.secretKey
            }
        });
        
        // Se não funcionar, tenta outro endpoint
        if (!response.ok && response.status === 404) {
            console.log('Tentando endpoint alternativo...');
            response = await fetch(`${VOID_API.baseURL}/gateway/pix/${transactionId}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    'x-public-key': VOID_API.publicKey,
                    'x-secret-key': VOID_API.secretKey
                }
            });
        }
        
        console.log('Response status:', response.status);
        
        const responseText = await response.text();
        
        let data;
        try {
            data = JSON.parse(responseText);
        } catch (e) {
            data = { message: responseText };
        }
        
        if (!response.ok) {
            console.error('Erro ao verificar status:', data);
            
            // Se for 404, pode ser que a API não tenha endpoint de consulta
            // Retorna PENDING para não quebrar
            if (response.status === 404) {
                return res.status(200).json({
                    transactionId: transactionId,
                    status: 'PENDING',
                    message: 'Endpoint de consulta não disponível'
                });
            }
            
            return res.status(response.status).json(data);
        }
        
        console.log('✅ Status consultado:', data.status || data.transactionStatus);
        return res.status(200).json(data);
        
    } catch (error) {
        console.error('Erro ao verificar status:', error);
        
        // Em caso de erro, retorna PENDING para não quebrar
        return res.status(200).json({
            transactionId: transactionId,
            status: 'PENDING',
            message: 'Erro ao consultar status, aguardando...'
        });
    }
}
