/**
 * invoice.js - Dynamic invoice display with URL parameters
 */

document.addEventListener("DOMContentLoaded", async function() {
    // ===== API CONFIG =====
    const API_BASE_URL = 'https://peterauto.naleng.co.tz/public/api';
    
    // ===== Get sale ID from URL =====
    const urlParams = new URLSearchParams(window.location.search);
    const saleId = urlParams.get('sale_id');
    
    // ===== Toast container =====
    let toastContainer = document.getElementById('toastContainer');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'toastContainer';
        toastContainer.style.cssText = 'position: fixed; top: 80px; right: 20px; z-index: 9999;';
        document.body.appendChild(toastContainer);
    }
    
    // ===== Show toast =====
    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        
        const bgColor = type === 'success' ? '#10b981' : type === 'warning' ? '#f59e0b' : '#ef4444';
        
        toast.style.cssText = `
            padding: 12px 16px;
            border-radius: 8px;
            font-size: 0.9rem;
            display: flex;
            align-items: center;
            gap: 10px;
            background: ${bgColor};
            color: white;
            max-width: 400px;
            animation: slideIn 0.3s ease-out;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            margin-bottom: 10px;
        `;
        
        const icon = type === 'success' ? 'fa-circle-check' : type === 'warning' ? 'fa-triangle-exclamation' : 'fa-circle-exclamation';
        
        toast.innerHTML = `
            <i class="fa-solid ${icon}"></i>
            <span>${message}</span>
        `;
        
        toastContainer.appendChild(toast);
        setTimeout(() => toast.remove(), 5000);
    }
    
    // ===== CHECK AUTHENTICATION & GET USER =====
    async function checkAuth() {
        const token = localStorage.getItem('auth_token');
        const userStr = localStorage.getItem('auth_user');
        
        if (!token || !userStr) {
            window.location.href = 'login.html';
            return null;
        }
        
        try {
            // Verify token with backend
            const response = await fetch(`${API_BASE_URL}/user`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Accept': 'application/json'
                }
            });
            
            if (!response.ok) {
                if (response.status === 401) {
                    localStorage.clear();
                    window.location.href = 'login.html';
                    return null;
                }
                throw new Error(`Auth failed: ${response.status}`);
            }
            
            const data = await response.json();
            const userData = data.user || data.data || data;
            
            // Update UI with user info
            updateUserUI(userData);
            
            return userData;
            
        } catch (error) {
            console.error('Auth check error:', error);
            // Try to use stored user data
            try {
                const userData = JSON.parse(userStr);
                updateUserUI(userData);
                return userData;
            } catch (e) {
                return null;
            }
        }
    }
    
    // ===== UPDATE USER UI =====
    function updateUserUI(user) {
        // Update username everywhere
        document.querySelectorAll('.user-name, #username, .username-display').forEach(el => {
            if (el) el.textContent = user.full_name || user.name || 'User';
        });
        
        // Update profile section if exists
        const pName = document.getElementById('pName');
        const pEmail = document.getElementById('pEmail');
        const pRole = document.getElementById('pRole');
        
        if (pName) pName.textContent = user.full_name || user.name || 'User';
        if (pEmail) pEmail.textContent = user.email || 'user@example.com';
        if (pRole) pRole.textContent = user.role?.name || 'Cashier';
        
        // Store updated user
        localStorage.setItem('auth_user', JSON.stringify(user));
    }
    
    // ===== LOGOUT FUNCTION =====
    async function logout() {
        const token = localStorage.getItem('auth_token');
        
        try {
            if (token) {
                await fetch(`${API_BASE_URL}/logout`, {
                    method: 'POST',
                    headers: { 
                        'Authorization': `Bearer ${token}`,
                        'Accept': 'application/json'
                    }
                });
            }
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            localStorage.clear();
            window.location.href = 'login.html';
        }
    }
    
    // ===== Load invoice data =====
    async function loadInvoiceData() {
        if (!saleId) {
            console.warn('No sale ID provided, using sample data');
            return getSampleData();
        }
        
        try {
            const token = localStorage.getItem('auth_token');
            if (!token) {
                window.location.href = 'login.html';
                return;
            }
            
            const response = await fetch(`${API_BASE_URL}/sales/${saleId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (!response.ok) {
                if (response.status === 401) {
                    localStorage.clear();
                    window.location.href = 'login.html';
                    return;
                }
                throw new Error('Failed to load sale data');
            }
            
            const data = await response.json();
            const sale = data.data || data;
            
            return transformSaleToInvoice(sale);
            
        } catch (error) {
            console.error('Error loading invoice:', error);
            showToast('Failed to load invoice data', 'error');
            return getSampleData();
        }
    }
    
    // ===== Transform sale data to invoice format =====
    function transformSaleToInvoice(sale) {
        const items = (sale.items || []).map((item, index) => ({
            name: item.product?.name || item.product_name || `Product ${index + 1}`,
            sku: item.product?.sku || 'N/A',
            qty: item.quantity || 0,
            price: item.unit_price || 0,
            total: item.total_price || (item.quantity * item.unit_price) || 0
        }));
        
        // If no items in array but we have product_name, create single item
        if (items.length === 0 && sale.product_name) {
            items.push({
                name: sale.product_name,
                sku: 'N/A',
                qty: sale.quantity_sold || 1,
                price: sale.unit_price || 0,
                total: sale.total_amount || 0
            });
        }
        
        return {
            number: sale.invoice_number || `INV-${sale.id}`,
            date: sale.created_at || new Date().toISOString(),
            customer: {
                name: sale.customer?.full_name || sale.customer_name || 'Walk-in Customer',
                phone: sale.customer?.phone || 'N/A',
                email: sale.customer?.email || 'N/A',
                address: 'Dar es Salaam, Tanzania'
            },
            items: items,
            subtotal: sale.subtotal || 0,
            discount: sale.discount_amount || 0,
            vat: sale.tax_amount || 0,
            total: sale.total_amount || 0,
            payment_method: sale.payment_method || 'Cash',
            cashier: sale.user?.full_name || 'Cashier',
            notes: sale.notes || 'No notes'
        };
    }
    
    // ===== Sample data (fallback) =====
    function getSampleData() {
        return {
            number: 'INV-2026-0001',
            date: '2026-03-06',
            customer: {
                name: 'John Doe',
                phone: '+255 712 345 678',
                email: 'john.doe@email.com',
                address: 'Dar es Salaam, Tanzania'
            },
            items: [
                { name: 'Brake Pad Set (Front)', sku: 'BRK-001', qty: 2, price: 45000, total: 90000 },
                { name: 'Brake Fluid 1L', sku: 'BRF-006', qty: 1, price: 15000, total: 15000 }
            ],
            subtotal: 105000,
            discount: 5000,
            vat: 18000,
            total: 118000,
            payment_method: 'Cash',
            cashier: 'Admin User',
            notes: 'Front brake pads replacement'
        };
    }

    // ===== Load and display invoice =====
    const invoice = await loadInvoiceData();

    // ===== Update invoice display =====
    function updateInvoiceDisplay() {
        // Invoice header
        const invNumber = document.getElementById('invoiceNumber');
        if (invNumber) invNumber.textContent = invoice.number;
        
        const invDate = document.getElementById('invoiceDate');
        if (invDate) {
            const date = new Date(invoice.date);
            invDate.textContent = date.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        }

        // Customer details
        const billToPreview = document.getElementById('billToPreview');
        if (billToPreview) {
            billToPreview.innerHTML = `
                <div><strong>${invoice.customer.name}</strong></div>
                <div>${invoice.customer.phone}</div>
                <div>${invoice.customer.email}</div>
                <div>${invoice.customer.address}</div>
            `;
        }

        // Invoice items
        const itemsBody = document.querySelector('.invoice-table tbody');
        if (itemsBody) {
            itemsBody.innerHTML = invoice.items.map((item, index) => `
                <tr>
                    <td>${index + 1}</td>
                    <td>
                        <div>${item.name}</div>
                        <small style="color: #6b7280;">SKU: ${item.sku}</small>
                    </td>
                    <td class="num">${item.qty}</td>
                    <td class="num">${formatMoney(item.price)}</td>
                    <td class="num">${formatMoney(item.total)}</td>
                </tr>
            `).join('');
        }

        // Summary
        const subtotalEl = document.getElementById('subTotal');
        if (subtotalEl) subtotalEl.textContent = formatMoney(invoice.subtotal);
        
        const discountEl = document.getElementById('discount');
        if (discountEl) discountEl.textContent = formatMoney(invoice.discount);
        
        const vatEl = document.getElementById('vat');
        if (vatEl) vatEl.textContent = formatMoney(invoice.vat);
        
        const grandTotalEl = document.getElementById('grandTotal');
        if (grandTotalEl) grandTotalEl.textContent = formatMoney(invoice.total) + ' TZS';

        // Notes
        const notesEl = document.getElementById('invoiceNotes');
        if (notesEl) notesEl.textContent = invoice.notes;

        // Cashier
        const cashierEl = document.getElementById('invoiceCashier');
        if (cashierEl) cashierEl.textContent = invoice.cashier;

        // Set payment method radio
        const payRadios = document.querySelectorAll('input[name="pay"]');
        payRadios.forEach(radio => {
            const radioValue = radio.value.toLowerCase();
            const invoiceMethod = invoice.payment_method.toLowerCase();
            
            if (radioValue === invoiceMethod || 
                (invoiceMethod.includes('cash') && radioValue === 'cash') ||
                (invoiceMethod.includes('card') && radioValue === 'bank') ||
                (invoiceMethod.includes('mobile') && radioValue === 'mobile') ||
                (invoiceMethod.includes('credit') && radioValue === 'credit')) {
                radio.checked = true;
                radio.dispatchEvent(new Event('change'));
            }
        });
    }

    // ===== Print function with professional styling =====
    function printInvoice() {
        // Create print window
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Invoice ${invoice.number}</title>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css">
                <style>
                    * { box-sizing: border-box; margin: 0; padding: 0; }
                    body { 
                        font-family: 'Arial', sans-serif; 
                        background: white; 
                        padding: 30px;
                        color: #333;
                    }
                    .invoice-print {
                        max-width: 800px;
                        margin: 0 auto;
                        background: white;
                        border: 1px solid #e5e7eb;
                        border-radius: 12px;
                        overflow: hidden;
                    }
                    .print-header {
                        background: #2563eb;
                        color: white;
                        padding: 30px;
                    }
                    .print-header h1 { font-size: 28px; margin-bottom: 5px; }
                    .print-header .sub { opacity: 0.9; font-size: 14px; }
                    .print-body { padding: 30px; }
                    .info-grid { 
                        display: grid; 
                        grid-template-columns: 1fr 1fr; 
                        gap: 30px;
                        margin-bottom: 30px;
                    }
                    .company-info p { margin: 5px 0; color: #4b5563; }
                    .invoice-meta {
                        background: #f3f4f6;
                        padding: 15px;
                        border-radius: 8px;
                    }
                    table { 
                        width: 100%; 
                        border-collapse: collapse;
                        margin: 20px 0;
                    }
                    th { 
                        background: #f3f4f6;
                        padding: 12px;
                        text-align: left;
                        font-size: 14px;
                    }
                    td { 
                        padding: 12px;
                        border-bottom: 1px solid #e5e7eb;
                    }
                    .num { text-align: right; }
                    .totals {
                        text-align: right;
                        margin-top: 20px;
                        padding-top: 20px;
                        border-top: 2px solid #e5e7eb;
                    }
                    .totals p { margin: 5px 0; }
                    .grand-total {
                        font-size: 20px;
                        font-weight: bold;
                        color: #2563eb;
                        margin-top: 10px;
                    }
                    .footer {
                        text-align: center;
                        margin-top: 30px;
                        padding-top: 20px;
                        border-top: 1px solid #e5e7eb;
                        color: #6b7280;
                    }
                    @media print {
                        body { padding: 0; }
                        .invoice-print { border: none; }
                    }
                </style>
            </head>
            <body>
                <div class="invoice-print">
                    <div class="print-header">
                        <h1>SAID AUTOMOBILES</h1>
                        <div class="sub">TAX INVOICE</div>
                    </div>
                    
                    <div class="print-body">
                        <div class="info-grid">
                            <div class="company-info">
                                <p><strong>Sudani Street, Temeke</strong></p>
                                <p>Dar es Salaam, Tanzania</p>
                                <p>Tel: +255 675 890 117</p>
                                <p>Email: info@saidautos.co.tz</p>
                                <p>TIN: 123-456-789</p>
                            </div>
                            <div class="invoice-meta">
                                <p><strong>Invoice No:</strong> ${invoice.number}</p>
                                <p><strong>Date:</strong> ${new Date(invoice.date).toLocaleDateString()}</p>
                                <p><strong>Cashier:</strong> ${invoice.cashier}</p>
                            </div>
                        </div>
                        
                        <div style="margin-bottom: 30px;">
                            <h3 style="margin-bottom: 10px;">Bill To:</h3>
                            <p><strong>${invoice.customer.name}</strong><br>
                            ${invoice.customer.phone}<br>
                            ${invoice.customer.email}<br>
                            ${invoice.customer.address}</p>
                        </div>
                        
                        <table>
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Product</th>
                                    <th>SKU</th>
                                    <th class="num">Qty</th>
                                    <th class="num">Price</th>
                                    <th class="num">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${invoice.items.map((item, index) => `
                                    <tr>
                                        <td>${index + 1}</td>
                                        <td>${item.name}</td>
                                        <td>${item.sku}</td>
                                        <td class="num">${item.qty}</td>
                                        <td class="num">${formatMoney(item.price)}</td>
                                        <td class="num">${formatMoney(item.total)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                        
                        <div class="totals">
                            <p><strong>Subtotal:</strong> ${formatMoney(invoice.subtotal)}</p>
                            <p><strong>Discount:</strong> ${formatMoney(invoice.discount)}</p>
                            <p><strong>VAT (18%):</strong> ${formatMoney(invoice.vat)}</p>
                            <p class="grand-total"><strong>Grand Total:</strong> ${formatMoney(invoice.total)} TZS</p>
                        </div>
                        
                        <div style="margin-top: 30px;">
                            <p><strong>Payment Method:</strong> ${invoice.payment_method}</p>
                            <p><strong>Notes:</strong> ${invoice.notes}</p>
                        </div>
                        
                        <div class="footer">
                            <p>Thank you for your business!</p>
                            <p>www.saidautos.co.tz</p>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
    }

    // ===== Format money =====
    function formatMoney(amount) {
        return 'TZS ' + Number(amount).toLocaleString('en-TZ', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        });
    }

    // ===== Payment toggle =====
    function initPaymentToggle() {
        const radios = document.querySelectorAll('input[name="pay"]');
        const payCash = document.getElementById('payCash');
        const payBank = document.getElementById('payBank');
        const payMobile = document.getElementById('payMobile');
        const payCredit = document.getElementById('payCredit');

        const paymentContents = {
            cash: `
                <b>Cash Payment</b><br>
                Received by: ${invoice.cashier}<br>
                Date: ${new Date().toLocaleDateString()}
            `,
            bank: `
                <b>Bank Transfer</b><br>
                Bank: CRDB Bank PLC<br>
                Account Name: Said Automobile<br>
                Account No: 015123456789<br>
                Branch: Temeke
            `,
            mobile: `
                <b>Mobile Money</b><br>
                M-Pesa: +255 675 890 117<br>
                TigoPesa: +255 675 890 117<br>
                AirtelMoney: +255 675 890 117
            `,
            credit: `
                <b>Credit Sale</b><br>
                Due Date: ${new Date(Date.now() + 30*24*60*60*1000).toLocaleDateString()}<br>
                Status: Pending Payment
            `
        };

        radios.forEach(radio => {
            radio.addEventListener("change", () => {
                // Hide all payment details
                if (payCash) payCash.style.display = 'none';
                if (payBank) payBank.style.display = 'none';
                if (payMobile) payMobile.style.display = 'none';
                if (payCredit) payCredit.style.display = 'none';
                
                // Show selected
                const value = radio.value;
                if (value === 'cash' && payCash) {
                    payCash.style.display = 'block';
                    payCash.innerHTML = paymentContents.cash;
                } else if (value === 'bank' && payBank) {
                    payBank.style.display = 'block';
                    payBank.innerHTML = paymentContents.bank;
                } else if (value === 'mobile' && payMobile) {
                    payMobile.style.display = 'block';
                    payMobile.innerHTML = paymentContents.mobile;
                } else if (value === 'credit' && payCredit) {
                    payCredit.style.display = 'block';
                    payCredit.innerHTML = paymentContents.credit;
                }
            });
        });

        // Set initial payment method
        if (invoice.payment_method) {
            const method = invoice.payment_method.toLowerCase();
            radios.forEach(radio => {
                if (method.includes(radio.value) || 
                    (method === 'card' && radio.value === 'bank') ||
                    (method.includes('mobile') && radio.value === 'mobile')) {
                    radio.checked = true;
                    radio.dispatchEvent(new Event('change'));
                }
            });
        }
    }

    // ===== Auto year in footer =====
    const yearEl = document.getElementById("year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    // ===== Create action buttons =====
    function createActionButtons() {
        // Check if buttons already exist
        if (document.getElementById('printInvoice')) return;
        
        const invoiceHero = document.querySelector('.invoice-hero');
        if (!invoiceHero) return;
        
        // Make hero position relative for absolute buttons
        invoiceHero.style.position = 'relative';
        
        // Create buttons container
        const btnContainer = document.createElement('div');
        btnContainer.style.cssText = `
            position: absolute;
            top: 20px;
            right: 20px;
            display: flex;
            gap: 10px;
            z-index: 100;
        `;
        
        btnContainer.innerHTML = `
            <button class="btn" id="printInvoice" style="padding: 8px 16px; background: #2563eb; color: white; border: none; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 5px;">
                <i class="fa-solid fa-print"></i> Print
            </button>
            <button class="btn ghost" id="downloadInvoice" style="padding: 8px 16px; background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 5px;">
                <i class="fa-solid fa-download"></i> PDF
            </button>
        `;
        
        invoiceHero.appendChild(btnContainer);
        
        // Create footer buttons
        const invoiceCard = document.querySelector('.invoice-card');
        if (invoiceCard) {
            const footerBtnContainer = document.createElement('div');
            footerBtnContainer.style.cssText = `
                display: flex;
                justify-content: space-between;
                margin-top: 30px;
                padding: 20px;
                border-top: 1px solid #e5e7eb;
            `;
            
            footerBtnContainer.innerHTML = `
                <div style="display: flex; gap: 10px;">
                    <button class="btn ghost" id="backToSales" style="padding: 8px 16px; background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 6px; cursor: pointer;">
                        <i class="fa-solid fa-arrow-left"></i> Back to Sales
                    </button>
                    <button class="btn ghost danger" id="cancelInvoice" style="padding: 8px 16px; background: #fee2e2; border: 1px solid #fecaca; border-radius: 6px; cursor: pointer; color: #dc2626;">
                        <i class="fa-solid fa-ban"></i> Cancel Invoice
                    </button>
                </div>
                <div>
                    <span style="color: #6b7280; font-size: 14px;">Invoice ready for printing</span>
                </div>
            `;
            
            invoiceCard.appendChild(footerBtnContainer);
        }
    }

    // ===== Initialize authentication first =====
    const user = await checkAuth();
    
    if (user) {
        // Create action buttons
        createActionButtons();
        
        // ===== Initialize invoice display =====
        updateInvoiceDisplay();
        initPaymentToggle();

        // ===== Print button =====
        const printBtn = document.getElementById('printInvoice');
        if (printBtn) {
            printBtn.addEventListener('click', printInvoice);
        }

        // ===== Download PDF button =====
        const downloadBtn = document.getElementById('downloadInvoice');
        if (downloadBtn) {
            downloadBtn.addEventListener('click', printInvoice);
        }

        // ===== Back button =====
        const backBtn = document.getElementById('backToSales');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                window.location.href = 'view-sold-products.html';
            });
        }

        // ===== Cancel button =====
        const cancelBtn = document.getElementById('cancelInvoice');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', async () => {
                if (confirm('Are you sure you want to cancel this invoice?')) {
                    showToast('Invoice cancelled', 'warning');
                    setTimeout(() => {
                        window.location.href = 'view-sold-products.html';
                    }, 1500);
                }
            });
        }

        // ===== Logout button =====
        const logoutBtn = document.getElementById('logoutBtn');
        const logoutConfirm = document.getElementById('logoutConfirm');
        
        if (logoutBtn) {
            logoutBtn.addEventListener('click', logout);
        }
        
        if (logoutConfirm) {
            logoutConfirm.addEventListener('click', logout);
        }

        // ===== User dropdown toggle =====
        const userMenuBtn = document.getElementById('userMenuBtn');
        const userDropdown = document.getElementById('userDropdown');
        
        if (userMenuBtn && userDropdown) {
            userMenuBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                userDropdown.classList.toggle('open');
            });

            document.addEventListener('click', (e) => {
                if (!userDropdown.contains(e.target) && !userMenuBtn.contains(e.target)) {
                    userDropdown.classList.remove('open');
                }
            });
        }
    }
});