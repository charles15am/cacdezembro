/**
 * Script de inicialização PIX
 * Este arquivo é carregado primeiro para garantir que a função gerarQrCodeOnLoad existe
 */

// console.log('=== INIT PIX CARREGADO ===');

// MUTEX PATTERN - Lock global mais forte
if (typeof window.pixMutex === 'undefined') {
    window.pixMutex = {
        locked: false,
        transactionId: null
    };
    // console.log('✅ Mutex pixMutex inicializado:', window.pixMutex);
}

// Contador de chamadas para debug
if (typeof window.pixCallCount === 'undefined') {
    window.pixCallCount = 0;
}

// Define função gerarQrCodeOnLoad para compatibilidade com body onload
window.gerarQrCodeOnLoad = function() {
    window.pixCallCount++;
    const timestamp = Date.now();
    // console.log(`⚡ [${timestamp}] gerarQrCodeOnLoad chamada (chamada #${window.pixCallCount})`);
    console.trace('⚡ Stack trace da chamada:');
    // console.log(`[${timestamp}] Mutex atual:`, window.pixMutex);
    
    // SE JÁ FOI CHAMADA ANTES, BLOQUEIA IMEDIATAMENTE
    if (window.pixCallCount > 1) {
        // console.error(`🚫 [${timestamp}] gerarQrCodeOnLoad JÁ FOI CHAMADA! Bloqueando execução #${window.pixCallCount}`);
        return;
    }
    
    // Verifica se mutex já está travado
    if (window.pixMutex.locked) {
        // console.error(`🚫 [${timestamp}] MUTEX JÁ TRAVADO! Transaction:`, window.pixMutex.transactionId);
        return;
    }
    
    // console.log(`[${timestamp}] aguardando pix-payment.js carregar...`);
    
    // Aguarda o pix-payment-v2.js carregar e então chama gerarPix
    var checkInterval = setInterval(function() {
        if (typeof AVENPAY_CONFIG !== 'undefined' && typeof gerarPix === 'function') {
            // console.log('AVENPAY_CONFIG e gerarPix disponíveis');
            clearInterval(checkInterval);
            
            // Verifica se já existe um pagamento pendente
            var savedPaymentData = localStorage.getItem('pixPaymentData');
            var savedPaymentStatus = localStorage.getItem('pixPaymentStatus');
            
            if (savedPaymentData && savedPaymentStatus !== 'PAID' && savedPaymentStatus !== 'COMPLETED') {
                try {
                    // console.log('Pagamento pendente encontrado, restaurando...');
                    var paymentData = JSON.parse(savedPaymentData);
                    // Exibe o PIX salvo
                    if (typeof showPixPayment === 'function') {
                        showPixPayment(paymentData);
                    } else {
                        // console.warn('showPixPayment não encontrado, gerando novo PIX');
                        gerarPix();
                    }
                } catch (error) {
                    // console.error('Erro ao carregar pagamento salvo:', error);
                    gerarPix();
                }
            } else if (savedPaymentStatus === 'PAID' || savedPaymentStatus === 'COMPLETED') {
                // console.log('Pagamento já confirmado, mostrando tela de sucesso');
                var transactionId = localStorage.getItem('pixTransactionId');
                if (typeof onPaymentSuccess === 'function') {
                    onPaymentSuccess({ transactionId: transactionId });
                }
            } else {
                // console.log('Nenhum pagamento pendente, gerando novo PIX...');
                gerarPix();
            }
        }
    }, 100); // Verifica a cada 100ms
    
    // Timeout de segurança (10 segundos)
    setTimeout(function() {
        clearInterval(checkInterval);
        if (typeof AVENPAY_CONFIG === 'undefined') {
            // console.error('TIMEOUT: pix-payment-v2.js não carregou em 10 segundos');
            alert('Erro ao carregar sistema de pagamento. Por favor, recarregue a página.');
        }
    }, 10000);
};

// Define funções globais vazias temporárias para evitar erros
window.copyPixCode = window.copyPixCode || function() {
    // console.warn('copyPixCode ainda não foi carregado');
};

window.testarPagamentoAprovado = window.testarPagamentoAprovado || function() {
    // console.warn('testarPagamentoAprovado ainda não foi carregado');
};

// console.log('gerarQrCodeOnLoad definida e pronta para ser chamada');
