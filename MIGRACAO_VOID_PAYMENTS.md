# Migração para Void Payments - Concluída ✅

## Resumo da Migração

A integração de pagamento PIX foi migrada com sucesso de **AvenPay** para **Void Payments**.

## Alterações Realizadas

### 1. **pix-payment.js** (Etapa 5)
- ✅ Endpoint atualizado: `https://dash.voidpayments.com/api/v1/gateway/pix/receive`
- ✅ Autenticação: Headers `x-public-key` e `x-secret-key`
- ✅ Payload ajustado para o formato da Void Payments:
  - `identifier` (ID único da transação)
  - `amount` em reais (não em centavos)
  - `client` com dados do cliente
  - `products` com array de produtos
  - `dueDate` (data de vencimento)
  - `metadata` e `callbackUrl`

### 2. **webhook-pushcut.js** (API)
- ✅ Adaptado para o formato de webhook da Void Payments
- ✅ Mapeamento de status atualizado:
  - `PENDING`, `OK` → Venda Pendente
  - `COMPLETED`, `PAID`, `APPROVED` → Venda Aprovada
  - `FAILED`, `REFUSED`, `REJECTED`, `CANCELED`, `CANCELLED` → Cancelado
  - `REFUNDED`, `CHARGED_BACK` → Estornado
  - `EXPIRED` → Expirado

### 3. Credenciais Configuradas
```javascript
Public Key: chzwhtkkk_9j6erai61tob5uvo
Secret Key: txdiplofbtvjf7j6lnkh9xms3kf1cnnrnbrrpxesj1o6bjc5x913aovhcejccppp
```

## Como Testar

### 1. Gerar PIX
Acesse a etapa 5 e o PIX será gerado automaticamente. Você verá:
- QR Code para escaneamento
- Código PIX (copia e cola)
- Informações de validade

### 2. Verificar Webhook
Quando um pagamento for confirmado, o webhook enviará notificações para:
- Pushcut (notificações mobile)
- Facebook Pixel (eventos Purchase)
- DataLayer (Google Analytics/GTM)

### 3. Testar Manualmente
Abra o console do navegador e execute:
```javascript
testarPagamentoAprovado()
```

## Diferenças Importantes

| Aspecto | AvenPay (Antiga) | Void Payments (Nova) |
|---------|------------------|----------------------|
| Valor | Em centavos (4870) | Em reais (48.70) |
| Headers | `Authorization: Bearer` | `x-public-key` e `x-secret-key` |
| ID Transação | `externalRef` | `identifier` |
| Resposta PIX | `data.copypaste` | `pix.code` |
| Verificação | Polling ativo | Webhook + localStorage |
| Expira QR | Não especificado | `pix.expiresAt` |

## Fluxo de Pagamento

1. **Usuário acessa Etapa 5** → Carrega `pix-payment.js`
2. **Script gera PIX** → POST para `/gateway/pix/receive`
3. **API retorna** → `transactionId`, `pix.code`, `pix.image`, `webhookToken`
4. **Exibe QR Code** → Usuário escaneia ou copia código
5. **Usuário paga** → Gateway processa
6. **Webhook é chamado** → `/api/webhook-pushcut`
7. **Notificação enviada** → Pushcut + Facebook Pixel
8. **Tela atualiza** → Pagamento confirmado

## Arquivos Modificados

```
c:\Users\chz\Desktop\cac void\
├── aprovado etapa 5\
│   └── js\
│       └── pix-payment.js       ✅ Migrado
├── api\
│   └── webhook-pushcut.js        ✅ Adaptado
└── MIGRACAO_VOID_PAYMENTS.md     📝 Este arquivo
```

## Próximos Passos

### Para Produção:
1. ✅ Código atualizado
2. ⚠️ **Configurar URL do webhook no painel da Void Payments:**
   - URL: `https://seu-dominio.com/api/webhook-pushcut`
   - Método: POST
   - Headers: Nenhum (público)

3. ⚠️ **Testar em ambiente real:**
   - Fazer um pagamento de teste
   - Verificar se webhook é chamado
   - Confirmar notificações no Pushcut

### Segurança:
- ✅ Chaves API configuradas
- ⚠️ Considerar validar `webhookToken` no webhook para garantir autenticidade
- ⚠️ Implementar rate limiting no endpoint do webhook

## Documentação da API

📖 Documentação oficial: https://dash.voidpayments.com/docs/api

## Contato

Em caso de dúvidas sobre a API Void Payments:
- Suporte: suporte@voidpayments.com
- Dashboard: https://dash.voidpayments.com

---

**Data da Migração:** 20/09/2026  
**Status:** ✅ Completa e pronta para teste
