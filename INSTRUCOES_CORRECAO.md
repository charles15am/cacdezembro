# ⚠️ Correção Necessária - Etapa 5

## Problema
O arquivo `pix-payment.js` foi atualizado para a nova API Void Payments, mas não está sendo carregado no HTML.

## Solução Rápida

### Opção 1: Limpar Cache do Navegador
1. Abra a etapa 5 no navegador
2. Pressione `Ctrl + Shift + Delete` (Windows) ou `Cmd + Shift + Delete` (Mac)
3. Selecione "Imagens e arquivos em cache"
4. Clique em "Limpar dados"
5. Pressione `Ctrl + F5` para recarregar a página

### Opção 2: Usar a página de limpeza de cache
1. Abra o arquivo `fix-cache.html` no navegador
2. Aguarde 3 segundos
3. Será redirecionado automaticamente para a página principal

### Opção 3: Adicionar o script manualmente no HTML

Adicione estas linhas **ANTES da tag `</body>`** no arquivo `index.html` da etapa 5:

```html
<!-- Container PIX -->
<div id="pix-loading" style="display: none;">
    <div class="text-center">
        <div class="spinner mx-auto mb-4"></div>
        <p>Gerando código PIX...</p>
    </div>
</div>

<div id="pix-container"></div>

<!-- Script PIX Void Payments -->
<script src="js/pix-payment.js?v=2.0"></script>
```

## O que mudou?

A variável `AVEN_API` foi substituída por `VOID_API` em todo o código.

Se o console do browser estiver mostrando erro "AVEN_API is not defined", significa que o navegador ainda está usando o arquivo JavaScript antigo em cache.

## Teste

Depois de limpar o cache, teste abrindo o console do navegador (F12) e procure por:
```
=== PIX PAYMENT SCRIPT CARREGADO (VOID PAYMENTS) ===
```

Se aparecer essa mensagem, significa que o arquivo correto foi carregado!

## Suporte

Se o erro persistir:
1. Verifique se o arquivo `js/pix-payment.js` contém `VOID_API` (não `AVEN_API`)
2. Certifique-se de que o navegador não está em modo offline
3. Tente usar modo anônimo/privado do navegador
