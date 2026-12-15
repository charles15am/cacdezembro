/**
 * Integração com API VoidPayments - PIX
 * Public Key: chzwhtkkk_9j6erai61tob5uvo
 * Secret Key: txdiplofbtvjf7j6lnkh9xms3kf1cnnrnbrrpxesj1o6bjc5x913aovhcejccppp
 */

console.log('=== PIX PAYMENT SCRIPT CARREGADO (VOID PAYMENTS) ===');
console.log('Timestamp:', new Date().toISOString());
console.log('URL atual:', window.location.href);

const VOID_API = {
    baseURL: 'https://dash.voidpayments.com/api/v1',
    publicKey: 'chzwhtkkk_9j6erai61tob5uvo',
    secretKey: 'txdiplofbtvjf7j6lnkh9xms3kf1cnnrnbrrpxesj1o6bjc5x913aovhcejccppp',
    
    // Valor da taxa CAC em reais (R$ 56,30)
    amount: 56.30,
    
    // Gera um ID único para a transação
    generateIdentifier() {
        // Formato: cac + timestamp + random (apenas letras e números)
        const timestamp = Date.now();
        const random = Math.random().toString(36).substr(2, 9);
        return `cac${timestamp}${random}`;
    },
    
    // Busca dados do usuário do localStorage
    getUserData() {
        try {
            const cpf = localStorage.getItem('cpf') || '12345678900';
            // Tenta pegar de diferentes chaves
            const nomeCompleto = localStorage.getItem('nome') || 
                                localStorage.getItem('nomeCompleto') || 
                                'Usuário Teste CAC';
            const telefone = localStorage.getItem('telefone') || '11999999999';
            const email = localStorage.getItem('email') || 'teste@cac.com.br';
            
            console.log('=== Dados do localStorage ===');
            console.log('CPF:', cpf);
            console.log('Nome:', nomeCompleto);
            console.log('Telefone:', telefone);
            console.log('Email:', email);
            
            // Busca endereço da etapa 2
            const cep = localStorage.getItem('cep') || '01310100';
            const logradouro = localStorage.getItem('logradouro') || 'Avenida Paulista';
            const numero = localStorage.getItem('numero') || '1000';
            const complemento = localStorage.getItem('complemento') || '';
            const bairro = localStorage.getItem('bairro') || 'Bela Vista';
            const cidade = localStorage.getItem('cidade') || 'São Paulo';
            const estado = localStorage.getItem('estado') || 'SP';
            
            return {
                cpf: cpf.replace(/\D/g, ''),
                nome: nomeCompleto,
                telefone: telefone.replace(/\D/g, ''),
                email: email,
                endereco: {
                    cep: cep.replace(/\D/g, ''),
                    logradouro,
                    numero,
                    complemento,
                    bairro,
                    cidade,
                    estado
                }
            };
        } catch (error) {
            console.error('Erro ao buscar dados do usuário:', error);
            // Retorna dados padrão em caso de erro
            return {
                cpf: '12345678900',
                nome: 'Usuário Teste CAC',
                telefone: '11999999999',
                email: 'teste@cac.com.br',
                endereco: {
                    cep: '01310100',
                    logradouro: 'Avenida Paulista',
                    numero: '1000',
                    complemento: '',
                    bairro: 'Bela Vista',
                    cidade: 'São Paulo',
                    estado: 'SP'
                }
            };
        }
    },
    
    // Cria pagamento PIX na Void Payments
    async createPixPayment() {
        const userData = this.getUserData();
        
        console.log('Dados do usuário para pagamento:', userData);
        
        const identifier = this.generateIdentifier();
        
        // Formata telefone no formato brasileiro (com ou sem formatação)
        const telefoneFormatado = `(${userData.telefone.substr(0, 2)}) ${userData.telefone.substr(2, 5)}-${userData.telefone.substr(7)}`;
        
        // Data de vencimento: hoje + 1 dia
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const dueDate = tomorrow.toISOString().split('T')[0]; // Formato YYYY-MM-DD
        
        const trackingContext = window.CacTracker ? window.CacTracker.getTrackingData() : {};
        
        const payload = {
            identifier: identifier,
            amount: this.amount,
            client: {
                name: userData.nome,
                email: userData.email,
                phone: telefoneFormatado,
                document: userData.cpf,
                endereco: userData.endereco
            },
            trackingContext: trackingContext,
            products: [
                {
                    id: 'cac_registro_taxa',
                    name: 'Taxa de Registro CAC - Certificado de Registro',
                    quantity: 1,
                    price: this.amount,
                    physical: true
                }
            ],
            dueDate: dueDate,
            metadata: {
                provider: 'Checkout',
                orderId: identifier
            },
            callbackUrl: window.location.origin + '/api/webhook-void'
        };
        
        try {
            console.log('=== Enviando payload para API Void Payments ===');
            
            // Usa o proxy API para evitar CORS
            const apiUrl = window.location.origin + '/api/create-pix';
            console.log('URL do proxy:', apiUrl);
            console.log('Payload:', JSON.stringify(payload, null, 2));
            
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });
            
            console.log('=== Resposta da API ===');
            console.log('Status:', response.status);
            console.log('Status Text:', response.statusText);
            
            const responseText = await response.text();
            console.log('Response Body (raw):', responseText);
            
            let data;
            try {
                data = JSON.parse(responseText);
            } catch (e) {
                console.error('Erro ao fazer parse do JSON:', e);
                data = { message: responseText };
            }
            
            if (!response.ok) {
                console.error('=== Erro da API ===');
                console.error('Error Data:', data);
                
                // Formata mensagem de erro amigável
                let errorMessage = 'Erro ao criar pagamento PIX';
                if (data.details && Array.isArray(data.details)) {
                    errorMessage = data.details.map(d => `${d.path}: ${d.error.message}`).join(', ');
                } else if (data.message) {
                    errorMessage = data.message;
                } else if (data.errorCode) {
                    errorMessage = `Erro ${data.errorCode}: ${data.message || 'Erro desconhecido'}`;
                }
                
                throw new Error(errorMessage);
            }
            
            console.log('=== Pagamento criado com sucesso ===');
            console.log('Payment Data:', data);
            console.log('Estrutura completa:', JSON.stringify(data, null, 2));
            
            // Salva informações do pagamento no localStorage
            localStorage.setItem('pixTransactionId', data.transactionId);
            localStorage.setItem('pixPaymentData', JSON.stringify(data));
            localStorage.setItem('pixWebhookToken', data.webhookToken || '');
            
            return data;
            
        } catch (error) {
            console.error('Erro na API:', error);
            throw error;
        }
    },
    
    // Verifica status do pagamento (não implementado pela Void - usar webhook)
    async checkPaymentStatus(transactionId) {
        console.log('Verificação de status não disponível na Void Payments. Use webhook.');
        return null;
    }
};

// Função para exibir o PIX na tela
function showPixPayment(paymentData, userData = null) {
    console.log('=== showPixPayment chamada ===');
    console.log('Payment Data recebido:', paymentData);
    
    // Se não passou userData, tenta buscar do localStorage
    if (!userData) {
        userData = VOID_API.getUserData();
    }
    
    // Remove loading se existir
    const loadingElement = document.getElementById('pix-loading');
    if (loadingElement) {
        loadingElement.style.display = 'none';
    }
    
    // Cria container para o PIX
    const pixContainer = document.getElementById('pix-container');
    if (!pixContainer) {
        console.error('Container pix-container não encontrado');
        return;
    }
    
    // Extrai código PIX da resposta da Void Payments
    let pixCode = null;
    if (paymentData.pix && paymentData.pix.code) {
        pixCode = paymentData.pix.code;
    }
    
    console.log('Código PIX encontrado:', pixCode);
    console.log('paymentData.pix:', paymentData.pix);
    
    if (!pixCode) {
        console.error('Código PIX não encontrado na resposta:', paymentData);
        
        // Tenta alternativas
        if (paymentData.qrCode) {
            console.log('Tentando usar paymentData.qrCode');
            pixCode = paymentData.qrCode;
        } else if (paymentData.data && paymentData.data.pix && paymentData.data.pix.code) {
            console.log('Tentando usar paymentData.data.pix.code');
            pixCode = paymentData.data.pix.code;
        }
        
        if (!pixCode) {
            pixContainer.innerHTML = `
                <div class="bg-yellow-50 border-l-4 border-yellow-500 p-4 mb-4">
                    <div class="flex items-start">
                        <i class="fas fa-exclamation-triangle text-yellow-500 mt-1 mr-3"></i>
                        <div>
                            <p class="font-semibold text-yellow-800 mb-1">Pagamento criado mas código PIX não encontrado</p>
                            <p class="text-sm text-yellow-700 mb-2">A API retornou sucesso mas não enviou o código PIX.</p>
                            <p class="text-xs text-yellow-600 mb-2"><strong>Transaction ID:</strong> ${paymentData.transactionId || 'N/A'}</p>
                            <p class="text-xs text-yellow-600 mb-2"><strong>Status:</strong> ${paymentData.status || 'N/A'}</p>
                            ${paymentData.order && paymentData.order.url ? `
                                <a href="${paymentData.order.url}" target="_blank" class="inline-block bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded text-sm mt-2">
                                    Ver Pedido no Checkout
                                </a>
                            ` : ''}
                            <details class="mt-2">
                                <summary class="cursor-pointer text-xs text-yellow-600">Ver resposta completa</summary>
                                <pre class="text-xs mt-2 overflow-auto bg-white p-2 rounded">${JSON.stringify(paymentData, null, 2)}</pre>
                            </details>
                        </div>
                    </div>
                </div>
            `;
            return;
        } else {
            console.log('✅ Código PIX encontrado em local alternativo:', pixCode);
        }
    }
    
    // Formata o valor
    const valorFormatado = VOID_API.amount.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
    
    // Data de expiração do QR Code
    let expiresAtFormatted = 'em breve';
    if (paymentData.pix && paymentData.pix.expiresAt) {
        const expiresDate = new Date(paymentData.pix.expiresAt);
        expiresAtFormatted = expiresDate.toLocaleString('pt-BR', { 
            dateStyle: 'short', 
            timeStyle: 'short' 
        });
    }
    
    // HTML do PIX
    pixContainer.innerHTML = `
        <div class="bg-white rounded-lg shadow-lg p-6 max-w-md mx-auto">
            <div class="text-center mb-6">
                <div class="bg-green-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                    <i class="fas fa-qrcode text-green-700 text-3xl"></i>
                </div>
                <h2 class="text-2xl font-bold text-green-800 mb-2">Pagamento via PIX</h2>
                <p class="text-gray-600 text-lg font-semibold">${valorFormatado}</p>
            </div>
            
            <div class="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <h3 class="text-red-700 font-bold mb-2">⚠️ Observações Importantes:</h3>
                <div class="text-red-700 text-sm space-y-2">
                    <p>Informamos que, caso o pagamento não seja realizado dentro do prazo estabelecido, o <strong>CPF do responsável (${userData.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')})</strong> será bloqueado no sistema CAC pelo período de <strong>18 (dezoito) meses</strong>.</p>
                    <p>Além disso, o valor da taxa, acrescido de multas, será registrado no <strong>CPF</strong> junto aos órgãos de proteção ao crédito (<strong>SPC e SERASA</strong>), bem como inscrito em <strong>Dívida Ativa da União</strong>, nos termos da Lei nº 6.830/1980 (Lei de Execuções Fiscais).</p>
                    <p class="text-xs mt-2 text-red-600">Emitido em ${new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p>
                </div>
            </div>
            
            <div class="mb-6">
                <div id="qrcode" class="flex justify-center mb-4 p-4 bg-gray-50 rounded"></div>
                <p class="text-sm text-gray-600 text-center mb-4">Escaneie o QR Code com o app do seu banco</p>
                
                <!-- Aviso sobre o nome do recebedor -->
                <div class="bg-yellow-50 border-l-4 border-yellow-400 p-3 mb-4">
                    <div class="flex items-start">
                        <i class="fas fa-info-circle text-yellow-600 mt-0.5 mr-2"></i>
                        <div class="text-sm">
                            <p class="font-semibold text-yellow-800 mb-1">⚠️ Nome do Recebedor:</p>
                            <p class="text-yellow-700 mb-2">O PIX será processado em nome da empresa responsável pelo processamento de pagamentos:</p>
                            <ul class="text-yellow-700 text-xs list-disc list-inside space-y-1">
                                <li><strong>PAGAR.ME</strong></li>
                            </ul>
                        </div>
                    </div>
                </div>
                
                ${paymentData.pix && paymentData.pix.expiresAt ? `
                <div class="bg-orange-50 border-l-4 border-orange-400 p-3 mb-4">
                    <div class="flex items-start">
                        <i class="fas fa-clock text-orange-600 mt-0.5 mr-2"></i>
                        <div class="text-sm">
                            <p class="font-semibold text-orange-800 mb-1">⏰ Validade do QR Code:</p>
                            <p class="text-orange-700">Este código expira em: <strong>${expiresAtFormatted}</strong></p>
                        </div>
                    </div>
                </div>
                ` : ''}
            </div>
            
            <div class="mb-6">
                <div id="qrcode" class="flex justify-center mb-4 p-4 bg-gray-50 rounded">
                    <img src="https://api.qrserver.com/v1/create-qr-code/?size=256x256&data=${encodeURIComponent(pixCode)}" alt="QR Code PIX" class="rounded">
                </div>
                <p class="text-sm text-gray-600 text-center mb-4">Escaneie o QR Code com o app do seu banco</p>
                
                <label class="block text-sm font-medium text-gray-700 mb-2">Ou copie o código PIX:</label>
                <div class="flex gap-2">
                    <input 
                        type="text" 
                        id="pix-code" 
                        value="${pixCode}" 
                        readonly 
                        class="flex-1 px-3 py-2 border border-gray-300 rounded text-sm font-mono"
                    >
                    <button 
                        onclick="copyPixCode()" 
                        class="bg-green-700 hover:bg-green-800 text-white px-4 py-2 rounded font-semibold text-sm flex items-center gap-2"
                    >
                        <i class="fas fa-copy"></i>
                        Copiar
                    </button>
                </div>
                <p id="copy-feedback" class="text-green-600 text-sm mt-2 hidden">✓ Código copiado!</p>
            </div>
            
            <div class="bg-blue-50 border-l-4 border-blue-500 p-4 mb-4">
                <div class="flex items-center">
                    <i class="fas fa-info-circle text-blue-500 mr-3"></i>
                    <div class="text-sm text-blue-800">
                        <p class="font-semibold mb-1">Aguardando confirmação do pagamento...</p>
                        <p>Após realizar o pagamento, aguarde alguns instantes. A confirmação será processada automaticamente.</p>
                    </div>
                </div>
            </div>
            
            <div class="text-center">
                <div class="spinner mb-2" role="status"></div>
                <p class="text-sm text-gray-500">Verificando status automaticamente...</p>
            </div>
            
            <div class="mt-4 text-center">
                <p class="text-xs text-gray-500">ID da Transação: ${paymentData.transactionId}</p>
            </div>
        </div>
    `;
    
    // QR Code já está embutido no HTML via API externa (não precisa gerar)
    console.log('✅ PIX exibido com QR Code via API');
    
    // Void Payments usa webhook - não precisa de polling
    // Mas vamos verificar o localStorage periodicamente para atualizar a tela
    startLocalStorageCheck();
}

// Função para copiar código PIX
function copyPixCode() {
    const pixCodeInput = document.getElementById('pix-code');
    pixCodeInput.select();
    pixCodeInput.setSelectionRange(0, 99999); // Para mobile
    
    try {
        document.execCommand('copy');
        
        // Feedback visual
        const feedback = document.getElementById('copy-feedback');
        feedback.classList.remove('hidden');
        setTimeout(() => {
            feedback.classList.add('hidden');
        }, 3000);
    } catch (error) {
        console.error('Erro ao copiar:', error);
        alert('Erro ao copiar código. Por favor, copie manualmente.');
    }
}

// Verifica localStorage periodicamente (webhook pode atualizar)
let localStorageCheckInterval = null;

function startLocalStorageCheck() {
    console.log('=== Iniciando monitoramento de pagamento ===');
    
    const transactionId = localStorage.getItem('pixTransactionId');
    if (!transactionId) {
        console.warn('Transaction ID não encontrado, não será possível verificar');
        return;
    }
    
    let checkCount = 0;
    const maxChecks = 360; // 360 * 5s = 30 minutos
    
    // Verifica a cada 5 segundos
    localStorageCheckInterval = setInterval(async () => {
        checkCount++;
        
        // Para após 30 minutos
        if (checkCount > maxChecks) {
            console.log('Tempo limite de verificação atingido (30 minutos)');
            clearInterval(localStorageCheckInterval);
            return;
        }
        
        // Verifica localStorage primeiro (se webhook atualizar)
        const status = localStorage.getItem('pixPaymentStatus');
        if (status === 'PAID' || status === 'COMPLETED') {
            console.log('✅ Pagamento confirmado via localStorage!');
            clearInterval(localStorageCheckInterval);
            onPaymentSuccess({ transactionId: transactionId });
            return;
        }
        
        // Consulta API a cada 3 verificações (15 segundos)
        if (checkCount % 3 === 0) {
            try {
                console.log(`[${checkCount}] Verificando status na API...`);
                const apiUrl = window.location.origin + '/api/payment-status?transactionId=' + transactionId;
                
                const response = await fetch(apiUrl);
                
                if (response.ok) {
                    const data = await response.json();
                    console.log('Status da API:', data.status);
                    
                    // Verifica se foi pago
                    if (data.status === 'COMPLETED') {
                        console.log('✅ Pagamento confirmado pela API!');
                        clearInterval(localStorageCheckInterval);
                        localStorage.setItem('pixPaymentStatus', 'PAID');
                        onPaymentSuccess({ transactionId: transactionId });
                    } else if (data.status === 'PENDING') {
                        console.log('⏳ Pagamento ainda pendente, continuando verificação...');
                    }
                } else {
                    console.warn(`⚠️ Resposta não-OK: ${response.status}`);
                }
            } catch (error) {
                // Ignora erros silenciosamente (CORS, rede, etc)
                if (checkCount % 12 === 0) { // Log a cada 1 minuto
                    console.warn('Erro ao verificar status:', error.message);
                }
            }
        }
    }, 5000);
}

// 🔥 FUNÇÃO DE EMERGÊNCIA: Força disparo do Purchase pelo frontend
// Usa quando o webhook demora ou falha
function forceFirePurchaseFromFrontend() {
    console.log('🚨 FORÇANDO Purchase pelo frontend...');
    
    const transactionId = localStorage.getItem('pixTransactionId');
    const userData = VOID_API.getUserData();
    
    if (typeof fbq !== 'undefined') {
        fbq('track', 'Purchase', {
            value: VOID_API.amount,
            currency: 'BRL',
            content_name: 'Taxa de Registro CAC',
            content_category: 'Registro',
            content_type: 'product',
            content_ids: ['cac_registro_taxa'],
            num_items: 1,
            transaction_id: transactionId || `cac_forced_${Date.now()}`,
            external_id: userData.cpf.replace(/\D/g, ''),
            email: userData.email,
            phone: userData.telefone.replace(/\D/g, '')
        }, { eventID: `purchase_${transactionId || Date.now()}` });
        
        console.log('✅ Purchase FORÇADO disparado pelo frontend!');
        
        // Marca como pago e exibe tela de sucesso
        localStorage.setItem('pixPaymentStatus', 'PAID');
        onPaymentSuccess({ transactionId: transactionId });
    } else {
        console.error('❌ fbq não disponível para forçar Purchase!');
    }
}

// Callback de sucesso
function onPaymentSuccess(paymentData) {
    console.log('🎉 onPaymentSuccess chamado! Disparando Purchase...');
    
    // Evento Facebook Pixel: Purchase (SÓ dispara quando PAGO)
    const transactionId = paymentData.transactionId || `cac_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const userData = VOID_API.getUserData();
    
    if (typeof fbq !== 'undefined') {
        fbq('track', 'Purchase', {
            value: VOID_API.amount,
            currency: 'BRL',
            content_name: 'Taxa de Registro CAC',
            content_category: 'Registro',
            content_type: 'product',
            content_ids: ['cac_registro_taxa'],
            num_items: 1,
            transaction_id: transactionId,
            predicted_ltv: VOID_API.amount,
            external_id: userData.cpf.replace(/\D/g, ''),
            email: userData.email,
            phone: userData.telefone.replace(/\D/g, ''),
            fn: userData.nome.split(' ')[0],
            ln: userData.nome.split(' ').slice(-1)[0],
            ct: userData.endereco.cidade,
            st: userData.endereco.estado,
            zp: userData.endereco.cep.replace(/\D/g, '')
        }, { eventID: `purchase_${transactionId}` });
        
        console.log(`🔥 [Facebook Pixel] Purchase DISPARADO (PAGAMENTO CONFIRMADO) - Transaction ID: ${transactionId}`);
    } else {
        console.error('❌ fbq não disponível no momento do pagamento confirmado!');
    }
    
    // Envia conversão pro Utmify
    if (typeof utmify !== 'undefined' && utmify.sendConversion) {
        utmify.sendConversion({
            event: 'purchase',
            value: VOID_API.amount,
            currency: 'BRL',
            transaction_id: transactionId
        });
        console.log('🔥 [Utmify] Conversão enviada!');
    } else {
        console.warn('⚠️ [Utmify] sendConversion não disponível - conversão pode não ser atribuída');
    }
    
    console.log(`✅ Purchase confirmado - Transaction ID: ${transactionId}`);
    
    const pixContainer = document.getElementById('pix-container');
    if (pixContainer) {
        pixContainer.innerHTML = `
            <div class="bg-white rounded-lg shadow-lg p-6 max-w-2xl mx-auto">
                <!-- Confirmação de Pagamento -->
                <div class="text-center mb-6">
                    <div class="bg-green-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4">
                        <i class="fas fa-check text-green-700 text-4xl"></i>
                    </div>
                    <h2 class="text-2xl font-bold text-green-800 mb-2">Pagamento Confirmado!</h2>
                    <p class="text-gray-600">
                        Seu Certificado de Registro CAC será processado e enviado para o endereço cadastrado em até 30 dias.
                    </p>
                </div>
                
                <div class="bg-green-50 border border-green-200 rounded p-4 mb-6 text-center">
                    <p class="text-sm text-green-800">
                        <strong>ID da Transação:</strong><br>
                        <span class="font-mono text-xs">${paymentData.transactionId}</span>
                    </p>
                </div>
                
                <!-- Card de Upsell -->
                <div class="border-2 border-blue-300 rounded-lg p-6 mb-6 bg-blue-50">
                    <div class="flex items-start gap-4">
                        <div class="bg-blue-600 rounded-full w-12 h-12 flex items-center justify-center flex-shrink-0">
                            <i class="fas fa-headset text-white text-xl"></i>
                        </div>
                        <div class="flex-1">
                            <h3 class="text-xl font-bold text-gray-800 mb-2">Quer Suporte Prioritário via WhatsApp?</h3>
                            <p class="text-gray-700 text-sm mb-4">
                                Tenha ajuda especializada durante todo o processo do seu registro CAC
                            </p>
                            
                            <ul class="space-y-2 text-sm text-gray-700 mb-4">
                                <li class="flex items-start">
                                    <i class="fas fa-check-circle text-green-600 mt-0.5 mr-2 flex-shrink-0"></i>
                                    <span>Suporte via WhatsApp prioritário</span>
                                </li>
                                <li class="flex items-start">
                                    <i class="fas fa-check-circle text-green-600 mt-0.5 mr-2 flex-shrink-0"></i>
                                    <span>Acompanhamento completo do processo</span>
                                </li>
                                <li class="flex items-start">
                                    <i class="fas fa-check-circle text-green-600 mt-0.5 mr-2 flex-shrink-0"></i>
                                    <span>Ajuda com toda documentação necessária</span>
                                </li>
                                <li class="flex items-start">
                                    <i class="fas fa-check-circle text-green-600 mt-0.5 mr-2 flex-shrink-0"></i>
                                    <span>Resolução rápida de problemas</span>
                                </li>
                            </ul>
                            
                            <div class="bg-white border border-blue-200 rounded-lg p-4 mb-4 text-center">
                                <p class="text-3xl font-bold text-blue-700">R$ 20,00</p>
                                <p class="text-sm text-gray-600">Pagamento único</p>
                            </div>
                            
                            <div class="flex gap-3">
                                <button 
                                    onclick="contratarSuporteWhatsApp('${paymentData.transactionId}')" 
                                    class="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg transition-colors"
                                >
                                    <i class="fas fa-whatsapp mr-2"></i>
                                    Sim, Quero Suporte (R$ 20)
                                </button>
                                <button 
                                    onclick="recusarSuporteWhatsApp()" 
                                    class="bg-gray-300 hover:bg-gray-400 text-gray-700 font-semibold py-3 px-6 rounded-lg transition-colors"
                                >
                                    Não, Obrigado
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="text-center">
                    <button 
                        onclick="window.location.href='/'" 
                        class="bg-green-700 hover:bg-green-800 text-white px-6 py-3 rounded font-semibold"
                    >
                        Voltar ao Início
                    </button>
                </div>
            </div>
        `;
    }
    
    // Salva status no localStorage
    localStorage.setItem('pixPaymentConfirmedAt', new Date().toISOString());
}

// Função para contratar suporte WhatsApp
window.contratarSuporteWhatsApp = function(originalTransactionId) {
    console.log('✅ Usuário quer suporte WhatsApp');
    
    // Dispara evento AddToCart
    if (typeof fbq !== 'undefined') {
        fbq('track', 'AddToCart', {
            value: 20.00,
            currency: 'BRL',
            content_name: 'Suporte Prioritário WhatsApp CAC',
            content_type: 'product'
        });
        console.log('[Facebook Pixel] AddToCart (suporte) enviado');
    }
    
    alert('Funcionalidade de suporte será implementada em breve!\n\nPor enquanto, entre em contato pelo WhatsApp: (11) 99999-9999');
    
    // Aqui você pode adicionar a lógica para gerar um novo PIX de R$ 20
    // ou redirecionar para WhatsApp, etc.
};

// Função para recusar suporte
window.recusarSuporteWhatsApp = function() {
    console.log('❌ Usuário recusou suporte WhatsApp');
    
    const pixContainer = document.getElementById('pix-container');
    if (pixContainer) {
        pixContainer.innerHTML = `
            <div class="bg-white rounded-lg shadow-lg p-6 max-w-md mx-auto text-center">
                <div class="bg-green-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4">
                    <i class="fas fa-check text-green-700 text-4xl"></i>
                </div>
                <h2 class="text-2xl font-bold text-green-800 mb-4">Tudo Certo!</h2>
                <p class="text-gray-600 mb-6">
                    Seu Certificado de Registro CAC será processado e enviado em até 30 dias.
                </p>
                <button 
                    onclick="window.location.href='/'" 
                    class="bg-green-700 hover:bg-green-800 text-white px-6 py-3 rounded font-semibold"
                >
                    Voltar ao Início
                </button>
            </div>
        `;
    }
};

// Callback de erro
function onPaymentError(message) {
    const pixContainer = document.getElementById('pix-container');
    if (pixContainer) {
        pixContainer.innerHTML = `
            <div class="bg-white rounded-lg shadow-lg p-6 max-w-md mx-auto text-center">
                <div class="bg-red-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4">
                    <i class="fas fa-times text-red-700 text-4xl"></i>
                </div>
                <h2 class="text-2xl font-bold text-red-800 mb-4">Erro no Pagamento</h2>
                <p class="text-gray-600 mb-6">${message}</p>
                <button 
                    onclick="window.location.reload()" 
                    class="bg-green-700 hover:bg-green-800 text-white px-6 py-3 rounded font-semibold"
                >
                    Tentar Novamente
                </button>
            </div>
        `;
    }
}

// Inicialização ao carregar a página
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== PIX: DOMContentLoaded disparado ===');
    console.log('Aguardando body onload chamar gerarQrCodeOnLoad()...');
    
    // ✅ VERIFICA SE PIXEL ESTÁ CARREGADO
    console.log('[DEBUG] fbq está definido?', typeof fbq !== 'undefined');
    if (typeof fbq === 'undefined') {
        console.error('❌ FACEBOOK PIXEL NÃO CARREGADO! Conversões não serão rastreadas!');
    } else {
        console.log('✅ Facebook Pixel carregado com sucesso');
    }
    
    // 🚨 FUNÇÃO DE EMERGÊNCIA disponível no console
    console.log('💡 Para forçar confirmação manual, digite no console: forceFirePurchaseFromFrontend()');
    window.forceFirePurchaseFromFrontend = forceFirePurchaseFromFrontend;
    
    // Evento Facebook Pixel: InitiateCheckout
    if (typeof fbq !== 'undefined') {
        fbq('track', 'InitiateCheckout', {
            value: VOID_API.amount,
            currency: 'BRL',
            content_name: 'Registro CAC',
            content_type: 'product'
        });
        console.log('[Facebook Pixel] InitiateCheckout enviado');
    } else {
        console.warn('[Facebook Pixel] fbq não está definido');
    }
    
    // NÃO chama gerarPix() aqui - deixa o body onload chamar via init-pix.js
    // Isso evita duplicação de PIX
});

// Função de teste para simular pagamento aprovado
function testarPagamentoAprovado() {
    const mockTransactionId = 'test_transaction_' + Date.now();
    
    // Simula atualização do localStorage (como o webhook faria)
    localStorage.setItem('pixPaymentStatus', 'PAID');
    localStorage.setItem('pixTransactionId', mockTransactionId);
    
    // Simula callback de sucesso
    onPaymentSuccess({ transactionId: mockTransactionId });
}

// MUTEX PATTERN - Lock mais forte que previne race condition
if (typeof window.pixMutex === 'undefined') {
    window.pixMutex = {
        locked: false,
        transactionId: null
    };
}

// Função principal para gerar PIX (chamada pelo botão ou automaticamente)
async function gerarPix() {
    const timestamp = Date.now();
    console.log(`=== [${timestamp}] gerarPix() CHAMADA ===`);
    console.log(`[${timestamp}] Mutex locked:`, window.pixMutex.locked);
    console.log(`[${timestamp}] Transaction ID existente:`, window.pixMutex.transactionId);
    
    // MUTEX LOCK - Verifica E trava em uma operação atômica
    if (window.pixMutex.locked) {
        console.error(`🚫 [${timestamp}] BLOQUEADO! Mutex já travado por outra execução!`);
        console.error('Transaction ID em andamento:', window.pixMutex.transactionId);
        return;
    }
    
    // TRAVA O MUTEX IMEDIATAMENTE
    window.pixMutex.locked = true;
    window.pixMutex.transactionId = `temp_${timestamp}`;
    console.log(`🔒 [${timestamp}] MUTEX TRAVADO! ID temporário:`, window.pixMutex.transactionId);
    
    // Mostra loading
    const loadingElement = document.getElementById('pix-loading');
    if (loadingElement) {
        loadingElement.classList.remove('hidden');
        loadingElement.style.display = 'block';
    }
    
    try {
        const paymentData = await VOID_API.createPixPayment();
        console.log('Pagamento PIX criado com sucesso:', paymentData);
        
        // Armazena o transaction ID real
        window.pixMutex.transactionId = paymentData.transactionId;
        
        // Libera mutex após sucesso
        window.pixMutex.locked = false;
        console.log('🔓 MUTEX LIBERADO (sucesso). Transaction ID:', paymentData.transactionId);
        
        // Evento Facebook Pixel: AddPaymentInfo
        if (typeof fbq !== 'undefined') {
            const eventId = `addpayment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            fbq('track', 'AddPaymentInfo', {
                value: VOID_API.amount,
                currency: 'BRL',
                content_name: 'Registro CAC'
            }, { eventID: eventId });
            console.log(`✅ AddPaymentInfo disparado com event_id: ${eventId}`);
        }
        
        // REMOVIDO: Purchase aqui (só dispara quando pagar via webhook)
        
        // UTMIFY: Envia evento InitiateCheckout
        console.log('[Utmify] Enviando evento InitiateCheckout...');
        
        setTimeout(() => {
            try {
                // 1. Facebook Pixel (já configurado)
                if (typeof fbq !== 'undefined') {
                    const eventId = `initiatecheckout_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
                    fbq('track', 'InitiateCheckout', {
                        value: VOID_API.amount,
                        currency: 'BRL',
                        content_name: 'Registro CAC',
                        content_type: 'product'
                    }, { eventID: eventId });
                    console.log(`✅ InitiateCheckout disparado com event_id: ${eventId}`);
                }
                
                // 2. DataLayer (Google Tag Manager / Utmify)
                window.dataLayer = window.dataLayer || [];
                window.dataLayer.push({
                    'event': 'InitiateCheckout',
                    'ecommerce': {
                        'checkout': {
                            'actionField': {'step': 1},
                            'products': [{
                                'name': 'Taxa de Registro CAC',
                                'id': paymentData.transactionId,
                                'price': VOID_API.amount.toFixed(2),
                                'brand': 'Exército Brasileiro',
                                'category': 'Registro/CAC',
                                'quantity': 1
                            }]
                        }
                    },
                    'value': VOID_API.amount,
                    'currency': 'BRL',
                    'transaction_id': paymentData.transactionId
                });
                console.log('[Utmify] DataLayer InitiateCheckout pushed');
                
                // 3. Tenta chamar função global do Utmify (se existir)
                if (typeof window.utmify !== 'undefined' && typeof window.utmify.track === 'function') {
                    window.utmify.track('InitiateCheckout', {
                        value: VOID_API.amount,
                        currency: 'BRL',
                        orderId: paymentData.transactionId
                    });
                    console.log('[Utmify] Utmify.track InitiateCheckout chamado');
                } else {
                    console.warn('[Utmify] window.utmify não encontrado');
                }
                
                console.log('[Utmify] ✅ Todos os eventos InitiateCheckout enviados');
                
            } catch (error) {
                console.error('[Utmify] ❌ Erro ao enviar eventos:', error);
            }
        }, 2000);
        
        // Busca userData para passar para a tela
        const userData = VOID_API.getUserData();
        showPixPayment(paymentData, userData);
    } catch (error) {
        console.error('Erro ao gerar PIX:', error);
        
        // Libera mutex em caso de erro
        window.pixMutex.locked = false;
        window.pixMutex.transactionId = null;
        console.log('🔓 MUTEX LIBERADO (erro)');
        
        // REMOVIDO: Purchase no catch (só dispara quando pagar via webhook)
        
        // Esconde loading
        if (loadingElement) {
            loadingElement.style.display = 'none';
        }
        
        // Mostra erro
        onPaymentError(error.message || 'Erro ao gerar código PIX. Tente novamente.');
    }
}

// Função global para ser chamada pelo botão (se houver)
window.gerarPix = gerarPix;
window.copyPixCode = copyPixCode;
window.testarPagamentoAprovado = testarPagamentoAprovado;

// Função para confirmar pagamento manualmente
window.confirmarPagamentoManual = async function() {
    console.log('=== Confirmação manual solicitada ===');
    
    const transactionId = localStorage.getItem('pixTransactionId');
    if (!transactionId) {
        alert('Erro: ID da transação não encontrado');
        return;
    }
    
    // Mostra loading
    const button = event.target;
    const originalText = button.innerHTML;
    button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verificando...';
    button.disabled = true;
    
    try {
        // Consulta status
        const apiUrl = window.location.origin + '/api/check-payment?transactionId=' + transactionId;
        const response = await fetch(apiUrl);
        
        if (response.ok) {
            const data = await response.json();
            console.log('Status verificado:', data);
            
            if (data.status === 'COMPLETED' || data.transactionStatus === 'COMPLETED') {
                // Pagamento confirmado!
                localStorage.setItem('pixPaymentStatus', 'PAID');
                onPaymentSuccess({ transactionId: transactionId });
            } else {
                // Ainda pendente
                alert('Pagamento ainda não foi confirmado. Aguarde alguns instantes e tente novamente.');
                button.innerHTML = originalText;
                button.disabled = false;
            }
        } else {
            throw new Error('Erro ao verificar pagamento');
        }
    } catch (error) {
        console.error('Erro ao verificar:', error);
        alert('Erro ao verificar pagamento. Tente novamente em alguns segundos.');
        button.innerHTML = originalText;
        button.disabled = false;
    }
};
