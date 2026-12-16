/**
 * Integração com API AvenPay - PIX
 * Via proxy interno para ocultar credenciais
 */

console.log('=== PIX PAYMENT SCRIPT CARREGADO (AVENPAY) ===');
console.log('Timestamp:', new Date().toISOString());
console.log('URL atual:', window.location.href);

const AVENPAY_CONFIG = {
    // Usa a API proxy interna (não expõe credenciais)
    proxyURL: '/api/create-pix-avenpay',
    checkURL: '/api/check-payment-avenpay',
    
    // Valor da taxa CAC em reais (R$ 67,40)
    amount: 67.40,
    
    // Gera um ID único para a transação
    generateIdentifier() {
        return `cac_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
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
        
        const payload = {
            externalRef: identifier,
            amount: this.amount,
            description: 'Taxa de Registro CAC - Certificado de Registro',
            client: {
                name: userData.nome,
                email: userData.email,
                phone: telefoneFormatado,
                document: userData.cpf
            },
            trackingContext: {
                fbp: this.getFBP(),
                fbc: this.getFBC(),
                page_url: window.location.href,
                utms: this.getUTMs()
            }
        };
        
        try {
            console.log('=== Enviando payload para API AvenPay (via proxy) ===');
            console.log('URL:', this.proxyURL);
            console.log('Payload:', JSON.stringify(payload, null, 2));
            
            const response = await fetch(this.proxyURL, {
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
                data = { message: responseText };
            }
            
            if (!response.ok) {
                console.error('=== Erro da API ===');
                console.error('Error Data:', data);
                
                // Formata mensagem de erro amigável
                let errorMessage = 'Erro ao criar pagamento PIX';
                if (data.message) {
                    errorMessage = data.message;
                } else if (data.error) {
                    errorMessage = data.error;
                }
                
                throw new Error(errorMessage);
            }
            
            console.log('=== Pagamento criado com sucesso ===');
            console.log('Payment Data:', data);
            
            // Salva informações do pagamento no localStorage
            localStorage.setItem('pixTransactionId', data.transactionId);
            localStorage.setItem('pixPaymentData', JSON.stringify(data));
            
            return data;
            
        } catch (error) {
            console.error('Erro na API:', error);
            throw error;
        }
    },
    
    // Verifica status do pagamento
    async checkPaymentStatus(paymentId) {
        try {
            const response = await fetch(`${this.checkURL}?paymentId=${paymentId}`);
            const data = await response.json();
            console.log('Status do pagamento:', data);
            return data;
        } catch (error) {
            console.error('Erro ao verificar status:', error);
            return null;
        }
    },
    
    // Busca Facebook Pixel cookies
    getFBP() {
        const match = document.cookie.match(/_fbp=([^;]+)/);
        return match ? match[1] : null;
    },
    
    getFBC() {
        const match = document.cookie.match(/_fbc=([^;]+)/);
        return match ? match[1] : null;
    },
    
    // Busca UTMs do localStorage
    getUTMs() {
        return {
            utm_source: localStorage.getItem('utm_source'),
            utm_medium: localStorage.getItem('utm_medium'),
            utm_campaign: localStorage.getItem('utm_campaign'),
            utm_content: localStorage.getItem('utm_content'),
            utm_term: localStorage.getItem('utm_term'),
            src: localStorage.getItem('src'),
            sck: localStorage.getItem('sck')
        };
    }
};

// Função para exibir o PIX na tela
function showPixPayment(paymentData, userData = null) {
    console.log('=== showPixPayment chamada ===');
    console.log('Payment Data recebido:', paymentData);
    
    // Se não passou userData, tenta buscar do localStorage
    if (!userData) {
        userData = AVENPAY_CONFIG.getUserData();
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
    
    // Extrai código PIX da resposta da AvenPay
    let pixCode = null;
    let qrCodeData = null;
    
    // AvenPay retorna pixCode e qrCode diretamente no paymentData
    if (paymentData.pixCode) {
        pixCode = paymentData.pixCode;
        qrCodeData = paymentData.qrCode || paymentData.pixCode;
    }
    
    console.log('Código PIX encontrado:', pixCode);
    
    if (!pixCode) {
        console.error('Código PIX não encontrado na resposta:', paymentData);
        pixContainer.innerHTML = `
            <div class="bg-yellow-50 border-l-4 border-yellow-500 p-4 mb-4">
                <div class="flex items-start">
                    <i class="fas fa-exclamation-triangle text-yellow-500 mt-1 mr-3"></i>
                    <div>
                        <p class="font-semibold text-yellow-800 mb-1">Pagamento criado mas código PIX não encontrado</p>
                        <p class="text-sm text-yellow-700">A API retornou sucesso mas não enviou o código PIX.</p>
                        <details class="mt-2">
                            <summary class="cursor-pointer text-xs text-yellow-600">Ver resposta completa</summary>
                            <pre class="text-xs mt-2 overflow-auto">${JSON.stringify(paymentData, null, 2)}</pre>
                        </details>
                    </div>
                </div>
            </div>
        `;
        return;
    }
    
    // Formata o valor
    const valorFormatado = AVENPAY_CONFIG.amount.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
    
    // Data de expiração do QR Code
    let expiresAtFormatted = 'em breve';
    if (paymentData.expiresAt) {
        const expiresDate = new Date(paymentData.expiresAt);
        expiresAtFormatted = expiresDate.toLocaleString('pt-BR', { 
            dateStyle: 'short', 
            timeStyle: 'short' 
        });
    }
    
    // HTML do PIX - Layout padrão gov.br
    pixContainer.innerHTML = `
        <div class="bg-white border-2 border-green-700 rounded p-6 max-w-3xl mx-auto">
            <!-- Header -->
            <div class="border-b-2 border-gray-200 pb-4 mb-6">
                <div class="flex items-center justify-between">
                    <div>
                        <h2 class="text-xl font-bold text-green-800 mb-1">Pagamento via PIX</h2>
                        <p class="text-sm text-gray-600">Ministério da Defesa - Exército Brasileiro</p>
                    </div>
                    <div class="text-right">
                        <p class="text-2xl font-bold text-green-800">${valorFormatado}</p>
                        <p class="text-xs text-gray-500">Valor Total</p>
                    </div>
                </div>
            </div>

            <!-- QR Code Section -->
            <div class="mb-6">
                <div class="bg-gray-50 rounded p-6 text-center">
                    <div id="qrcode" class="flex justify-center items-center mb-4"></div>
                    <p class="text-sm font-medium text-gray-700 mb-1">Escaneie o QR Code com o app do seu banco</p>
                    <p class="text-xs text-gray-500">Ou copie o código PIX abaixo</p>
                </div>
            </div>

            <!-- Código PIX -->
            <div class="mb-6">
                <label class="block text-sm font-semibold text-gray-700 mb-2">Código PIX Copia e Cola:</label>
                <div class="flex gap-2">
                    <input 
                        type="text" 
                        id="pix-code" 
                        value="${pixCode}" 
                        readonly 
                        class="flex-1 px-3 py-2 border-2 border-gray-300 rounded text-xs font-mono bg-gray-50 focus:outline-none focus:border-green-600"
                    >
                    <button 
                        onclick="copyPixCode()" 
                        class="bg-green-700 hover:bg-green-800 text-white px-6 py-2 rounded font-semibold text-sm transition-colors"
                    >
                        <i class="fas fa-copy mr-2"></i>Copiar
                    </button>
                </div>
                <p id="copy-feedback" class="text-green-600 text-sm mt-2 font-medium hidden">
                    <i class="fas fa-check-circle mr-1"></i>Código copiado com sucesso!
                </p>
            </div>

            <!-- Status de Pagamento -->
            <div class="bg-blue-50 border-l-4 border-blue-600 p-4 mb-6">
                <div class="flex items-start">
                    <div class="flex-shrink-0">
                        <div class="spinner-small mr-3"></div>
                    </div>
                    <div>
                        <p class="text-sm font-semibold text-blue-900 mb-1">Aguardando confirmação do pagamento</p>
                        <p class="text-xs text-blue-800">Esta página será atualizada automaticamente após a confirmação do pagamento pelo sistema bancário.</p>
                    </div>
                </div>
            </div>

            <!-- Avisos Importantes -->
            <div class="space-y-4">
                <!-- Aviso Nome Recebedor -->
                <div class="bg-yellow-50 border-l-4 border-yellow-500 p-4">
                    <div class="flex items-start">
                        <i class="fas fa-info-circle text-yellow-600 text-lg mt-0.5 mr-3 flex-shrink-0"></i>
                        <div>
                            <p class="text-sm font-semibold text-yellow-900 mb-1">⚠️ Informação sobre o Recebedor</p>
                            <p class="text-xs text-yellow-800">O pagamento será processado em nome de <strong>NEVARI SERVIÇOS DIGITAIS</strong>, empresa credenciada responsável pelo processamento de pagamentos do Exército Brasileiro.</p>
                        </div>
                    </div>
                </div>

                <!-- Aviso Legal -->
                <div class="bg-red-50 border-l-4 border-red-600 p-4">
                    <div class="flex items-start">
                        <i class="fas fa-exclamation-triangle text-red-600 text-lg mt-0.5 mr-3 flex-shrink-0"></i>
                        <div>
                            <p class="text-sm font-semibold text-red-900 mb-2">Advertência Legal</p>
                            <div class="text-xs text-red-800 space-y-2">
                                <p>O não pagamento no prazo estabelecido acarretará:</p>
                                <ul class="list-disc list-inside ml-2 space-y-1">
                                    <li>Bloqueio do CPF <strong>${userData.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}</strong> no sistema CAC por 18 meses</li>
                                    <li>Registro nos órgãos de proteção ao crédito (SPC e SERASA)</li>
                                    <li>Inscrição em Dívida Ativa da União (Lei nº 6.830/1980)</li>
                                </ul>
                                <p class="text-[10px] text-red-700 mt-2 italic">Emitido em ${new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Footer Info -->
            <div class="mt-6 pt-4 border-t-2 border-gray-200">
                <div class="flex items-center justify-between text-xs text-gray-500">
                    <p>ID da Transação: <span class="font-mono">${paymentData.transactionId}</span></p>
                    <p><i class="fas fa-shield-alt mr-1"></i>Pagamento Seguro</p>
                </div>
            </div>
        </div>

        <style>
            .spinner-small {
                width: 20px;
                height: 20px;
                border: 3px solid #e2e8f0;
                border-top: 3px solid #2563eb;
                border-radius: 50%;
                animation: spin 1s linear infinite;
            }
            
            /* QR Code styling */
            #qrcode {
                display: flex;
                justify-content: center;
                align-items: center;
                padding: 20px;
                background: #f9fafb;
            }
            
            #qrcode img,
            #qrcode canvas,
            #qrcode > * {
                margin: 0 auto !important;
                display: block !important;
                padding: 16px !important;
                background: white !important;
                border-radius: 8px !important;
                box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06) !important;
            }
        </style>
    `;
    
    // Gera QR Code
    try {
        console.log('Gerando QR Code...');
        new QRCode(document.getElementById('qrcode'), {
            text: pixCode,
            width: 256,
            height: 256,
            colorDark: '#000000',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.L  // LOW para suportar códigos PIX maiores
        });
        console.log('QR Code gerado com sucesso');
    } catch (error) {
        console.error('Erro ao gerar QR Code:', error);
        // Fallback: mostra apenas o código para copiar se QR Code falhar
        console.warn('QR Code muito grande, mostrando apenas código copia-e-cola');
    }
    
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
    console.log('=== Iniciando monitoramento de localStorage ===');
    
    // Verifica a cada 3 segundos
    localStorageCheckInterval = setInterval(() => {
        const status = localStorage.getItem('pixPaymentStatus');
        
        if (status === 'PAID' || status === 'COMPLETED') {
            console.log('✅ Pagamento confirmado via localStorage!');
            clearInterval(localStorageCheckInterval);
            const transactionId = localStorage.getItem('pixTransactionId');
            onPaymentSuccess({ transactionId: transactionId });
        }
    }, 3000);
}

// Callback de sucesso
function onPaymentSuccess(paymentData) {
    const transactionId = paymentData.transactionId || `cac_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const userData = AVENPAY_CONFIG.getUserData();
    
    console.log(`✅ Purchase confirmado - Transaction ID: ${transactionId}`);
    
    const pixContainer = document.getElementById('pix-container');
    const pixLoading = document.getElementById('pix-loading');
    
    // Esconde loading
    if (pixLoading) {
        pixLoading.style.display = 'none';
    }
    
    if (pixContainer) {
        pixContainer.innerHTML = `
            <div class="bg-white border-2 border-green-700 rounded p-8 max-w-3xl mx-auto">
                <!-- Success Header -->
                <div class="text-center mb-6">
                    <div class="inline-flex items-center justify-center w-24 h-24 bg-green-100 rounded-full mb-4">
                        <i class="fas fa-check-circle text-green-700 text-5xl"></i>
                    </div>
                    <h2 class="text-3xl font-bold text-green-800 mb-2">Pagamento Confirmado!</h2>
                    <p class="text-sm text-gray-600">Ministério da Defesa - Exército Brasileiro</p>
                </div>

                <!-- Divider -->
                <div class="border-t-2 border-gray-200 my-6"></div>

                <!-- Success Message -->
                <div class="bg-green-50 border-l-4 border-green-600 p-6 mb-6">
                    <div class="flex items-start">
                        <i class="fas fa-info-circle text-green-600 text-xl mt-1 mr-4 flex-shrink-0"></i>
                        <div>
                            <p class="text-base text-green-900 font-semibold mb-3">
                                Seu pagamento foi processado com sucesso!
                            </p>
                            <p class="text-sm text-green-800 mb-2">
                                Seu <strong>Certificado de Registro CAC</strong> será processado e enviado para o endereço cadastrado.
                            </p>
                            <p class="text-sm text-green-800">
                                <strong>Prazo de entrega:</strong> Até 30 dias úteis
                            </p>
                        </div>
                    </div>
                </div>

                <!-- Dados do Pagamento -->
                <div class="bg-gray-50 rounded p-6 mb-6">
                    <h3 class="text-lg font-bold text-gray-800 mb-4 flex items-center">
                        <i class="fas fa-receipt text-green-700 mr-2"></i>
                        Comprovante de Pagamento
                    </h3>
                    <div class="space-y-3 text-sm">
                        <div class="flex justify-between items-center pb-2 border-b border-gray-200">
                            <span class="text-gray-600">Beneficiário:</span>
                            <span class="font-semibold text-gray-800">${userData.nome}</span>
                        </div>
                        <div class="flex justify-between items-center pb-2 border-b border-gray-200">
                            <span class="text-gray-600">CPF:</span>
                            <span class="font-mono text-gray-800">${userData.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}</span>
                        </div>
                        <div class="flex justify-between items-center pb-2 border-b border-gray-200">
                            <span class="text-gray-600">Valor Pago:</span>
                            <span class="font-bold text-green-700">R$ 67,40</span>
                        </div>
                        <div class="flex justify-between items-center pb-2 border-b border-gray-200">
                            <span class="text-gray-600">Forma de Pagamento:</span>
                            <span class="text-gray-800">PIX</span>
                        </div>
                        <div class="flex justify-between items-center pb-2 border-b border-gray-200">
                            <span class="text-gray-600">Data e Hora:</span>
                            <span class="text-gray-800">${new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                        </div>
                        <div class="flex justify-between items-start pt-2">
                            <span class="text-gray-600">ID da Transação:</span>
                            <span class="font-mono text-xs text-gray-800 text-right break-all max-w-xs">${transactionId}</span>
                        </div>
                    </div>
                </div>

                <!-- Próximos Passos -->
                <div class="bg-blue-50 border-l-4 border-blue-600 p-5 mb-6">
                    <h3 class="text-base font-bold text-blue-900 mb-3 flex items-center">
                        <i class="fas fa-clipboard-list text-blue-600 mr-2"></i>
                        Próximos Passos
                    </h3>
                    <ol class="list-decimal list-inside text-sm text-blue-800 space-y-2 ml-2">
                        <li>Aguarde o processamento do seu certificado (até 30 dias úteis)</li>
                        <li>Você receberá um e-mail de confirmação em breve</li>
                        <li>O certificado será enviado para o endereço cadastrado via Correios</li>
                        <li>Guarde este comprovante para consultas futuras</li>
                    </ol>
                </div>

                <!-- Botões de Ação -->
                <div class="flex flex-col sm:flex-row gap-3 justify-center mt-8">
                    <button 
                        onclick="window.print()" 
                        class="bg-gray-600 hover:bg-gray-700 text-white px-6 py-3 rounded font-semibold text-sm transition-colors flex items-center justify-center"
                    >
                        <i class="fas fa-print mr-2"></i>
                        Imprimir Comprovante
                    </button>
                    <button 
                        onclick="window.location.href='/'" 
                        class="bg-green-700 hover:bg-green-800 text-white px-6 py-3 rounded font-semibold text-sm transition-colors flex items-center justify-center"
                    >
                        <i class="fas fa-home mr-2"></i>
                        Voltar ao Início
                    </button>
                </div>

                <!-- Footer -->
                <div class="mt-8 pt-6 border-t-2 border-gray-200 text-center">
                    <p class="text-xs text-gray-500">
                        <i class="fas fa-shield-alt mr-1"></i>
                        Documento gerado automaticamente pelo sistema do Exército Brasileiro
                    </p>
                </div>
            </div>
        `;
    }
    
    // Salva status no localStorage
    localStorage.setItem('pixPaymentConfirmedAt', new Date().toISOString());
}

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
// DESABILITADO: init-pix.js controla quando chamar gerarPix()
/*
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== PIX: DOMContentLoaded disparado ===');
    console.log('Iniciando verificação e geração automática de PIX...');
    
    console.log('[Checkout] Página PIX carregada');
    
    // Verifica se já existe um pagamento pendente
    const savedPaymentData = localStorage.getItem('pixPaymentData');
    const savedPaymentStatus = localStorage.getItem('pixPaymentStatus');
    
    if (savedPaymentData && savedPaymentStatus !== 'PAID' && savedPaymentStatus !== 'COMPLETED') {
        try {
            const paymentData = JSON.parse(savedPaymentData);
            // Exibe o PIX salvo
            showPixPayment(paymentData);
        } catch (error) {
            console.error('Erro ao carregar pagamento salvo:', error);
            // Se der erro, gera um novo
            gerarPix();
        }
    } else if (savedPaymentStatus === 'PAID' || savedPaymentStatus === 'COMPLETED') {
        // Se já foi pago, mostra tela de sucesso
        const transactionId = localStorage.getItem('pixTransactionId');
        onPaymentSuccess({ transactionId: transactionId });
    } else {
        // Se não tem pagamento salvo, gera um novo automaticamente
        console.log('Gerando PIX automaticamente...');
        gerarPix();
    }
});
*/

// Função de teste para simular pagamento aprovado
function testarPagamentoAprovado() {
    const mockTransactionId = 'test_transaction_' + Date.now();
    
    // Simula atualização do localStorage (como o webhook faria)
    localStorage.setItem('pixPaymentStatus', 'PAID');
    localStorage.setItem('pixTransactionId', mockTransactionId);
    
    // Simula callback de sucesso
    onPaymentSuccess({ transactionId: mockTransactionId });
}

// Função principal para gerar PIX (chamada pelo botão ou automaticamente)
async function gerarPix() {
    console.log('=== Iniciando geração de PIX ===');
    
    // Mostra loading
    const loadingElement = document.getElementById('pix-loading');
    if (loadingElement) {
        loadingElement.classList.remove('hidden');
        loadingElement.style.display = 'block';
    }
    
    try {
        const paymentData = await AVENPAY_CONFIG.createPixPayment();
        console.log('Pagamento PIX criado com sucesso:', paymentData);
        
        console.log('✅ Informações de pagamento configuradas');
        
        // UTMIFY: Envia evento InitiateCheckout
        console.log('[Utmify] Enviando evento InitiateCheckout...');
        
        setTimeout(() => {
            try {
                // DataLayer (Google Tag Manager / Utmify)
                window.dataLayer = window.dataLayer || [];
                window.dataLayer.push({
                    'event': 'InitiateCheckout',
                    'ecommerce': {
                        'checkout': {
                            'actionField': {'step': 1},
                            'products': [{
                                'name': 'Taxa de Registro CAC',
                                'id': paymentData.transactionId,
                                'price': AVENPAY_CONFIG.amount.toFixed(2),
                                'brand': 'Exército Brasileiro',
                                'category': 'Registro/CAC',
                                'quantity': 1
                            }]
                        }
                    },
                    'value': AVENPAY_CONFIG.amount,
                    'currency': 'BRL',
                    'transaction_id': paymentData.transactionId
                });
                console.log('[Utmify] DataLayer InitiateCheckout pushed');
                
                // 3. Tenta chamar função global do Utmify (se existir)
                if (typeof window.utmify !== 'undefined' && typeof window.utmify.track === 'function') {
                    window.utmify.track('InitiateCheckout', {
                        value: AVENPAY_CONFIG.amount,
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
        const userData = AVENPAY_CONFIG.getUserData();
        showPixPayment(paymentData, userData);
    } catch (error) {
        console.error('Erro ao gerar PIX:', error);
        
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
