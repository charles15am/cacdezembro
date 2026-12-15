# ✅ Solução CORS - Void Payments

## 🔴 Problema Identificado

A API da Void Payments **não permite** requisições diretas do navegador (frontend) devido a restrições CORS:

```
Access to fetch at 'https://dash.voidpayments.com/api/v1/gateway/pix/receive' 
from origin 'https://cacvoid.vercel.app' has been blocked by CORS policy
```

### Por que isso acontece?

- Headers customizados (`x-public-key`, `x-secret-key`) não são permitidos em requisições cross-origin
- É uma medida de segurança para evitar exposição de credenciais no frontend

## ✅ Solução Implementada

Criamos uma **API Proxy** usando Vercel Serverless Functions:

```
Frontend (navegador)
    ↓
/api/create-pix (seu servidor)
    ↓
Void Payments API
```

### Arquivos Criados/Modificados:

1. **`api/create-pix.js`** (NOVO)
   - Proxy serverless na Vercel
   - Recebe requisição do frontend
   - Adiciona credenciais da Void Payments
   - Faz a chamada para a API
   - Retorna resposta para o frontend

2. **`pix-payment.js`** (ATUALIZADO)
   - Agora chama `/api/create-pix` ao invés da API direta
   - Remove headers `x-public-key` e `x-secret-key` do frontend

3. **`vercel.json`** (NOVO)
   - Configuração do Vercel
   - Define rotas para as APIs
   - Configura headers CORS

## 🚀 Como Funciona

### Antes (com erro CORS):
```javascript
// Frontend tentava chamar diretamente
fetch('https://dash.voidpayments.com/api/v1/gateway/pix/receive', {
    headers: {
        'x-public-key': 'xxx',  // ❌ Bloqueado por CORS
        'x-secret-key': 'xxx'   // ❌ Bloqueado por CORS
    }
})
```

### Agora (funcionando):
```javascript
// Frontend chama o proxy
fetch('https://cacvoid.vercel.app/api/create-pix', {
    headers: {
        'Content-Type': 'application/json'  // ✅ Header padrão
    },
    body: JSON.stringify(payload)
})

// O proxy adiciona as credenciais no servidor
// e faz a chamada para a Void Payments
```

## 🔐 Benefícios de Segurança

1. **Credenciais protegidas**: Chaves API ficam no servidor, não no código do frontend
2. **Menos exposição**: Usuários não podem ver suas credenciais no código-fonte
3. **Melhor controle**: Pode adicionar validações e logs no proxy

## 📝 Deployment no Vercel

Quando você fizer push para o GitHub, o Vercel automaticamente:

1. ✅ Detecta o `vercel.json`
2. ✅ Cria as serverless functions em `/api/`
3. ✅ Configura as rotas
4. ✅ Faz o deploy

**Não precisa fazer nada extra!** O Vercel faz tudo automaticamente.

## 🧪 Como Testar

1. **Aguarde o deploy no Vercel terminar** (1-2 minutos)
2. **Limpe o cache** do navegador (Ctrl + Shift + Delete)
3. **Recarregue a página** (Ctrl + F5)
4. **Abra o Console** (F12)

### O que você deve ver:

```
✅ === PIX PAYMENT SCRIPT CARREGADO (VOID PAYMENTS) ===
✅ === Iniciando geração de PIX ===
✅ URL do proxy: https://cacvoid.vercel.app/api/create-pix
✅ === Resposta da API ===
✅ Status: 200
✅ === Pagamento criado com sucesso ===
```

### ❌ Se ainda der erro:

Verifique no console:
- URL do proxy está correta?
- Status da resposta é 200?
- Há algum erro de rede?

## 📊 Logs no Vercel

Para ver os logs do proxy:

1. Acesse: https://vercel.com/dashboard
2. Entre no projeto `cacvoid`
3. Vá em "Functions"
4. Veja os logs de `/api/create-pix`

---

**Data da correção:** 20/09/2026  
**Status:** ✅ Pronto para teste
