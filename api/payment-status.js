/**
 * API para verificar status de pagamento
 * Retorna o status atual baseado em memória temporária ou banco de dados
 * 
 * Por enquanto, usa localStorage do lado do cliente
 * Em produção, deveria usar Redis ou banco de dados
 */

// Armazenamento temporário em memória (resetado a cada deploy)
const paymentStatuses = new Map();

export default async function handler(req, res) {
    const { transactionId } = req.query;

    if (!transactionId) {
        return res.status(400).json({ 
            error: 'Missing transactionId parameter' 
        });
    }

    if (req.method === 'GET') {
        // Retorna status atual
        const status = paymentStatuses.get(transactionId);
        
        console.log(`[GET payment-status] TransactionId: ${transactionId}, Found: ${!!status}`);
        console.log(`[GET payment-status] Stored statuses:`, Array.from(paymentStatuses.keys()));
        
        if (!status) {
            // Retorna 200 com status PENDING ao invés de 404
            return res.status(200).json({ 
                transactionId,
                status: 'PENDING',
                message: 'Aguardando webhook de confirmação'
            });
        }

        return res.status(200).json({
            transactionId,
            status: status.status,
            updatedAt: status.updatedAt
        });
    }

    if (req.method === 'POST') {
        // Atualiza status (chamado pelo webhook)
        const { status, identifier } = req.body;

        if (!status) {
            return res.status(400).json({ error: 'Missing status in body' });
        }

        paymentStatuses.set(transactionId, {
            status,
            identifier,
            updatedAt: new Date().toISOString()
        });

        console.log(`Status atualizado: ${transactionId} -> ${status}`);

        return res.status(200).json({
            success: true,
            transactionId,
            status
        });
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
