/**
 * Webhook intermediário: Void Payments → Pushcut
 * Formata notificações de pagamento para enviar ao Pushcut
 */

// URLs do Pushcut
const PUSHCUT_URLS = {
    pendente: 'https://api.pushcut.io/vDugtAoggC9xef2AU2kQs/notifications/Aven',
    pago: 'https://api.pushcut.io/vDugtAoggC9xef2AU2kQs/notifications/AvenPay'
};

// Função para formatar valor em reais
function formatarValor(valor) {
    // Void Payments já envia em reais (não em centavos)
    if (typeof valor === 'number') {
        return valor.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
    }
    return valor;
}

// Função para formatar CPF (oculta dígitos do meio)
function formatarCPF(cpf) {
    if (!cpf) return 'N/A';
    const limpo = cpf.replace(/\D/g, '');
    if (limpo.length !== 11) return cpf;
    return `***.${limpo.substring(3, 6)}.${limpo.substring(6, 9)}-**`;
}

// Função para enviar notificação ao Pushcut
async function enviarPushcut(url, titulo, mensagem) {
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                title: titulo,
                text: mensagem,
                sound: 'default'
            })
        });
        
        if (!response.ok) {
            throw new Error(`Pushcut retornou status ${response.status}`);
        }
        
        console.log('Notificação enviada com sucesso ao Pushcut');
        return true;
    } catch (error) {
        console.error('Erro ao enviar notificação ao Pushcut:', error);
        return false;
    }
}

// Handler principal
export default async function handler(req, res) {
    // Aceita apenas POST
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método não permitido. Use POST.' });
    }
    
    console.log('=== Webhook recebido da Void Payments ===');
    console.log('Body:', JSON.stringify(req.body, null, 2));
    
    try {
        const dados = req.body;
        
        // Extrai informações do pagamento (formato Void Payments)
        const transactionId = dados.transactionId || 'N/A';
        const amount = dados.amount || 0;
        const status = dados.status || dados.transactionStatus || 'UNKNOWN';
        
        // Informações do pagador (pode estar em client ou customer)
        const clientData = dados.client || dados.customer || {};
        const payerName = clientData.name || 'Cliente';
        const payerTaxId = clientData.document || clientData.taxId || '';
        const payerEmail = clientData.email || '';
        
        // Formata o valor
        const valorFormatado = formatarValor(amount);
        const cpfFormatado = formatarCPF(payerTaxId);
        
        // Data/hora
        const agora = new Date().toLocaleString('pt-BR');
        
        console.log(`Status: ${status} | Valor: ${valorFormatado} | Cliente: ${payerName}`);
        
        // Determina qual notificação enviar baseado no status
        let titulo, mensagem, pushcutUrl;
        
        // Mapeia status da Void Payments
        switch (status) {
            case 'PENDING':
            case 'OK':
                // PIX gerado mas ainda não pago
                titulo = '🟡 Venda Pendente';
                mensagem = valorFormatado;
                pushcutUrl = PUSHCUT_URLS.pendente;
                break;
                
            case 'COMPLETED':
            case 'PAID':
            case 'APPROVED':
                // PIX foi pago - VENDA CONFIRMADA! 🎉
                titulo = '💰 Venda Aprovada';
                mensagem = valorFormatado;
                pushcutUrl = PUSHCUT_URLS.pago;
                break;
                
            case 'FAILED':
            case 'REFUSED':
            case 'REJECTED':
            case 'CANCELED':
            case 'CANCELLED':
                // Pagamento recusado/cancelado
                titulo = '❌ Cancelado';
                mensagem = valorFormatado;
                pushcutUrl = PUSHCUT_URLS.pendente; // Envia como pendente
                break;
                
            case 'REFUNDED':
            case 'CHARGED_BACK':
                // Pagamento estornado
                titulo = '↩️ Estornado';
                mensagem = valorFormatado;
                pushcutUrl = PUSHCUT_URLS.pendente;
                break;
                
            case 'EXPIRED':
                // QR Code expirado
                titulo = '⌛ Expirado';
                mensagem = valorFormatado;
                pushcutUrl = PUSHCUT_URLS.pendente;
                break;
                
            default:
                // Status desconhecido
                console.log(`Status desconhecido: ${status}`);
                titulo = `⚠️ ${status}`;
                mensagem = valorFormatado;
                pushcutUrl = PUSHCUT_URLS.pendente;
        }
        
        // Envia notificação ao Pushcut
        const sucesso = await enviarPushcut(pushcutUrl, titulo, mensagem);
        
        if (sucesso) {
            return res.status(200).json({
                success: true,
                message: 'Notificação enviada ao Pushcut com sucesso',
                status: status,
                valor: valorFormatado
            });
        } else {
            return res.status(500).json({
                success: false,
                message: 'Erro ao enviar notificação ao Pushcut'
            });
        }
        
    } catch (error) {
        console.error('Erro ao processar webhook:', error);
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
}
