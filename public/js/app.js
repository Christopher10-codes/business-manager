class BusinessManager {
    constructor() {
        this.currentTab = 'dashboard';
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadDashboard();
        
        // Set default date to today in transaction form
        document.getElementById('transactionDate').value = new Date().toISOString().split('T')[0];
    }

    setupEventListeners() {
        // Tab navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tab = e.target.dataset.tab;
                this.showTab(tab);
            });
        });

        // Modal controls
        document.getElementById('addClientBtn').addEventListener('click', () => this.showClientModal());
        document.getElementById('newClientBtn').addEventListener('click', () => this.showClientModal());
        document.getElementById('addTransactionBtn').addEventListener('click', () => this.showTransactionModal());
        document.getElementById('newTransactionBtn').addEventListener('click', () => this.showTransactionModal());
        document.getElementById('testEmailBtn').addEventListener('click', () => this.testEmail());
        
        // Close buttons
        document.getElementById('cancelClientBtn').addEventListener('click', () => this.hideClientModal());
        document.getElementById('cancelClientBtn2').addEventListener('click', () => this.hideClientModal());
        document.getElementById('cancelTransactionBtn').addEventListener('click', () => this.hideTransactionModal());
        document.getElementById('cancelTransactionBtn2').addEventListener('click', () => this.hideTransactionModal());

        // Form submissions
        document.getElementById('clientForm').addEventListener('submit', (e) => this.handleClientSubmit(e));
        document.getElementById('transactionForm').addEventListener('submit', (e) => this.handleTransactionSubmit(e));

        // Filter controls
        document.getElementById('applyFilters').addEventListener('click', () => this.applyFilters());
        document.getElementById('clearFilters').addEventListener('click', () => this.clearFilters());

        // Close modals on outside click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.classList.remove('active');
                }
            });
        });
    }

    showTab(tabName) {
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.toggle('active', tab.id === tabName);
        });

        this.currentTab = tabName;

        switch(tabName) {
            case 'dashboard':
                this.loadDashboard();
                break;
            case 'clients':
                this.loadClients();
                break;
            case 'transactions':
                this.loadTransactions();
                break;
        }
    }

    async loadDashboard() {
        try {
            const response = await fetch('/api/dashboard');
            const data = await response.json();
            this.updateDashboardUI(data);
            this.renderCharts(data);
        } catch (error) {
            console.error('Error loading dashboard:', error);
            this.showError('Failed to load dashboard data');
        }
    }

    updateDashboardUI(data) {
        const { summary, recentTransactions } = data;
        
        // Update summary cards
        document.getElementById('monthlyIncome').textContent = this.formatCurrency(summary.monthlyIncome);
        document.getElementById('monthlyExpenses').textContent = this.formatCurrency(summary.monthlyExpenses);
        document.getElementById('netProfit').textContent = this.formatCurrency(summary.netProfit);
        document.getElementById('activeClients').textContent = summary.activeClients;
        document.getElementById('leadsCount').textContent = `${summary.leads} leads`;

        // Update recent transactions
        this.renderRecentTransactions(recentTransactions);
    }

    renderRecentTransactions(transactions) {
        const container = document.getElementById('recentTransactions');
        container.innerHTML = '';

        if (transactions.length === 0) {
            container.innerHTML = '<div class="no-data">No recent transactions</div>';
            return;
        }

        transactions.forEach(transaction => {
            const item = document.createElement('div');
            item.className = `recent-item ${transaction.type}`;
            
            item.innerHTML = `
                <div class="recent-info">
                    <div class="recent-client">${transaction.client || 'No client'}</div>
                    <div class="recent-service">${transaction.service || 'No service'} • ${this.formatDate(transaction.date)}</div>
                </div>
                <div class="recent-amount ${transaction.type === 'income' ? 'positive' : 'negative'}">
                    ${transaction.type === 'income' ? '+' : '-'} ${this.formatCurrency(transaction.amount)}
                </div>
            `;

            container.appendChild(item);
        });
    }

    formatCurrency(amount) {
        return new Intl.NumberFormat('en-ZA', {
            style: 'currency',
            currency: 'ZAR'
        }).format(amount);
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-ZA', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    }

    renderCharts(data) {
        this.renderIncomeChart(data.monthlyTrend);
        this.renderServiceChart(data.serviceData);
    }

    renderIncomeChart(monthlyData) {
        const ctx = document.getElementById('incomeChart').getContext('2d');
        
        if (this.incomeChart) {
            this.incomeChart.destroy();
        }

        this.incomeChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: monthlyData.map(d => d.month),
                datasets: [{
                    label: 'Monthly Income',
                    data: monthlyData.map(d => d.income),
                    backgroundColor: '#27ae60',
                    borderColor: '#27ae60',
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    title: {
                        display: false
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: (value) => this.formatCurrency(value)
                        }
                    }
                }
            }
        });
    }

    renderServiceChart(serviceData) {
        const ctx = document.getElementById('serviceChart').getContext('2d');
        
        if (this.serviceChart) {
            this.serviceChart.destroy();
        }

        const services = ['Web Design', 'Google Ads', 'Google My Business', 'Review Boost Pro', 'Other'];
        const colors = ['#3498db', '#e74c3c', '#9b59b6', '#f39c12', '#95a5a6'];
        
        const chartData = services.map(service => serviceData[service] || 0);
        const total = chartData.reduce((sum, val) => sum + val, 0);

        this.serviceChart = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: services.map(service => {
                    const amount = serviceData[service] || 0;
                    const percentage = total > 0 ? ((amount / total) * 100).toFixed(1) : 0;
                    return `${service} (${percentage}%)`;
                }),
                datasets: [{
                    data: chartData,
                    backgroundColor: colors,
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right'
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const value = context.raw;
                                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                                return `${context.label}: ${this.formatCurrency(value)} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    async testEmail() {
        try {
            const button = document.getElementById('testEmailBtn');
            const originalText = button.innerHTML;
            
            button.innerHTML = '📧 Sending Test...';
            button.disabled = true;
            
            const response = await fetch('/api/test-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.showSuccess('Test email sent! Check your inbox 📬');
            } else {
                this.showError('Failed to send test email: ' + result.message);
            }
            
        } catch (error) {
            this.showError('Error sending test email: ' + error.message);
        } finally {
            const button = document.getElementById('testEmailBtn');
            button.innerHTML = '📧 Test Email';
            button.disabled = false;
        }
    }

    showClientModal(client = null) {
        this.editingClient = client;
        const modal = document.getElementById('clientModal');
        const title = document.getElementById('clientModalTitle');
        
        if (client) {
            title.textContent = 'Edit Client';
            this.populateClientForm(client);
        } else {
            title.textContent = 'Add New Lead';
            document.getElementById('clientForm').reset();
        }
        
        modal.classList.add('active');
    }

    hideClientModal() {
        document.getElementById('clientModal').classList.remove('active');
        this.editingClient = null;
    }

    populateClientForm(client) {
        document.getElementById('clientName').value = client.name || '';
        document.getElementById('clientPhone').value = client.phone || '';
        document.getElementById('clientService').value = client.service || '';
    }

    async handleClientSubmit(e) {
        e.preventDefault();
        
        const formData = {
            name: document.getElementById('clientName').value.trim(),
            phone: document.getElementById('clientPhone').value.trim(),
            service: document.getElementById('clientService').value
        };

        // Basic validation
        if (!formData.name || !formData.phone || !formData.service) {
            this.showError('Please fill in all required fields');
            return;
        }

        try {
            const url = this.editingClient ? `/api/clients/${this.editingClient.id}` : '/api/clients';
            const method = this.editingClient ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            if (response.ok) {
                this.hideClientModal();
                this.loadClients();
                if (this.currentTab === 'dashboard') {
                    this.loadDashboard();
                }
                this.showSuccess('Client saved successfully!');
            } else {
                const error = await response.json();
                this.showError('Error saving client: ' + error.error);
            }
        } catch (error) {
            console.error('Error saving client:', error);
            this.showError('Error saving client');
        }
    }

    showTransactionModal(transaction = null) {
        this.editingTransaction = transaction;
        const modal = document.getElementById('transactionModal');
        const title = document.getElementById('transactionModalTitle');
        
        if (transaction) {
            title.textContent = 'Edit Transaction';
            this.populateTransactionForm(transaction);
        } else {
            title.textContent = 'Add Transaction';
            document.getElementById('transactionForm').reset();
            document.getElementById('transactionDate').value = new Date().toISOString().split('T')[0];
        }
        
        modal.classList.add('active');
    }

    hideTransactionModal() {
        document.getElementById('transactionModal').classList.remove('active');
        this.editingTransaction = null;
    }

    populateTransactionForm(transaction) {
        document.getElementById('transactionType').value = transaction.type || '';
        document.getElementById('transactionClient').value = transaction.client || '';
        document.getElementById('transactionService').value = transaction.service || '';
        document.getElementById('transactionAmount').value = transaction.amount || '';
        document.getElementById('transactionDescription').value = transaction.description || '';
        document.getElementById('transactionDate').value = transaction.date || new Date().toISOString().split('T')[0];
    }

    async handleTransactionSubmit(e) {
        e.preventDefault();
        
        const formData = {
            type: document.getElementById('transactionType').value,
            client: document.getElementById('transactionClient').value.trim(),
            service: document.getElementById('transactionService').value,
            amount: parseFloat(document.getElementById('transactionAmount').value),
            description: document.getElementById('transactionDescription').value.trim(),
            date: document.getElementById('transactionDate').value
        };

        // Basic validation
        if (!formData.type || !formData.client || !formData.amount) {
            this.showError('Please fill in all required fields');
            return;
        }

        if (formData.amount <= 0) {
            this.showError('Amount must be greater than 0');
            return;
        }

        try {
            const url = this.editingTransaction ? `/api/transactions/${this.editingTransaction.id}` : '/api/transactions';
            const method = this.editingTransaction ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            if (response.ok) {
                this.hideTransactionModal();
                this.loadTransactions();
                if (this.currentTab === 'dashboard') {
                    this.loadDashboard();
                }
                this.showSuccess('Transaction saved successfully!');
            } else {
                const error = await response.json();
                this.showError('Error saving transaction: ' + error.error);
            }
        } catch (error) {
            console.error('Error saving transaction:', error);
            this.showError('Error saving transaction');
        }
    }

    async loadClients() {
        try {
            const response = await fetch('/api/clients');
            const clients = await response.json();
            this.renderClients(clients);
        } catch (error) {
            console.error('Error loading clients:', error);
            this.showError('Failed to load clients');
        }
    }

    renderClients(clients) {
        const container = document.getElementById('clientsList');
        container.innerHTML = '';

        if (clients.length === 0) {
            container.innerHTML = '<div class="no-data">No clients found. Add your first lead!</div>';
            return;
        }

        clients.forEach(client => {
            const card = this.createClientCard(client);
            container.appendChild(card);
        });
    }

    createClientCard(client) {
        const card = document.createElement('div');
        card.className = `client-card ${client.status}`;
        
        const createdDate = this.formatDate(client.createdAt);

        card.innerHTML = `
            <div class="client-header">
                <div class="client-name">${client.name}</div>
                <div class="client-status status-${client.status}">${client.status}</div>
            </div>
            <div class="client-contact">
                <div>📞 ${client.phone}</div>
                <div>📅 Added: ${createdDate}</div>
            </div>
            <div class="client-service">${client.service}</div>
            <div class="client-actions">
                ${client.status === 'lead' ? 
                    `<button class="btn btn-success btn-sm" onclick="app.convertToActive('${client.id}')">Mark Active</button>` : ''}
                <button class="btn btn-outline btn-sm" onclick="app.showClientModal(${JSON.stringify(client).replace(/"/g, '&quot;')})">Edit</button>
                <button class="btn btn-danger btn-sm" onclick="app.deleteClient('${client.id}', '${client.name.replace(/'/g, "\\'")}')">Delete</button>
            </div>
        `;

        return card;
    }

    async convertToActive(clientId) {
        try {
            const response = await fetch(`/api/clients/${clientId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'active' })
            });
            
            if (response.ok) {
                this.loadClients();
                this.loadDashboard();
                this.showSuccess('Client converted to active!');
            } else {
                const error = await response.json();
                this.showError('Error converting client: ' + error.error);
            }
        } catch (error) {
            console.error('Error converting client:', error);
            this.showError('Error updating client');
        }
    }

    async deleteClient(clientId, clientName) {
        if (!confirm(`Are you sure you want to delete client "${clientName}"?`)) {
            return;
        }

        try {
            const response = await fetch(`/api/clients/${clientId}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                this.loadClients();
                if (this.currentTab === 'dashboard') {
                    this.loadDashboard();
                }
                this.showSuccess('Client deleted successfully!');
            } else {
                const error = await response.json();
                this.showError('Error deleting client: ' + error.error);
            }
        } catch (error) {
            console.error('Error deleting client:', error);
            this.showError('Error deleting client');
        }
    }

    async loadTransactions(filters = {}) {
        try {
            const queryParams = new URLSearchParams(filters).toString();
            const url = `/api/transactions${queryParams ? '?' + queryParams : ''}`;
            
            const response = await fetch(url);
            const transactions = await response.json();
            this.renderTransactions(transactions);
        } catch (error) {
            console.error('Error loading transactions:', error);
            this.showError('Failed to load transactions');
        }
    }

    applyFilters() {
        const filters = {
            type: document.getElementById('filterType').value,
            service: document.getElementById('filterService').value,
            dateFrom: document.getElementById('filterDateFrom').value,
            dateTo: document.getElementById('filterDateTo').value
        };

        // Remove empty filters
        Object.keys(filters).forEach(key => {
            if (!filters[key] || filters[key] === 'all') {
                delete filters[key];
            }
        });

        this.loadTransactions(filters);
    }

    clearFilters() {
        document.getElementById('filterType').value = 'all';
        document.getElementById('filterService').value = 'all';
        document.getElementById('filterDateFrom').value = '';
        document.getElementById('filterDateTo').value = '';
        this.loadTransactions();
    }

    renderTransactions(transactions) {
        const container = document.getElementById('transactionsList');
        container.innerHTML = '';

        if (transactions.length === 0) {
            container.innerHTML = '<tr><td colspan="6" class="no-data">No transactions found</td></tr>';
            return;
        }

        transactions.forEach(transaction => {
            const row = this.createTransactionRow(transaction);
            container.appendChild(row);
        });
    }

    createTransactionRow(transaction) {
        const row = document.createElement('tr');
        
        row.innerHTML = `
            <td>${this.formatDate(transaction.date)}</td>
            <td><span class="transaction-type ${transaction.type}">${transaction.type}</span></td>
            <td>
                <div><strong>${transaction.client}</strong></div>
                <div style="font-size: 0.8rem; color: #666;">${transaction.description || 'No description'}</div>
            </td>
            <td>${transaction.service || '-'}</td>
            <td class="amount ${transaction.type === 'income' ? 'positive' : 'negative'}">
                ${this.formatCurrency(transaction.amount)}
            </td>
            <td class="table-actions">
                <button class="btn btn-outline btn-sm" onclick="app.showTransactionModal(${JSON.stringify(transaction).replace(/"/g, '&quot;')})">Edit</button>
                <button class="btn btn-danger btn-sm" onclick="app.deleteTransaction('${transaction.id}', ${transaction.amount}, '${transaction.type.replace(/'/g, "\\'")}')">Delete</button>
            </td>
        `;

        return row;
    }

    async deleteTransaction(transactionId, amount, type) {
        const formattedAmount = this.formatCurrency(amount);
        if (!confirm(`Are you sure you want to delete this ${type} transaction of ${formattedAmount}?`)) {
            return;
        }

        try {
            const response = await fetch(`/api/transactions/${transactionId}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                this.loadTransactions();
                if (this.currentTab === 'dashboard') {
                    this.loadDashboard();
                }
                this.showSuccess('Transaction deleted successfully!');
            } else {
                const error = await response.json();
                this.showError('Error deleting transaction: ' + error.error);
            }
        } catch (error) {
            console.error('Error deleting transaction:', error);
            this.showError('Error deleting transaction');
        }
    }

    showSuccess(message) {
        this.showNotification(message, 'success');
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    showNotification(message, type = 'info') {
        // Remove existing notifications
        const existingNotification = document.querySelector('.notification');
        if (existingNotification) {
            existingNotification.remove();
        }

        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 1rem 1.5rem;
            border-radius: 8px;
            color: white;
            font-weight: 600;
            z-index: 10000;
            animation: slideIn 0.3s ease;
            ${type === 'success' ? 'background: #27ae60;' : ''}
            ${type === 'error' ? 'background: #e74c3c;' : ''}
            ${type === 'info' ? 'background: #3498db;' : ''}
        `;

        document.body.appendChild(notification);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 5000);
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    window.app = new BusinessManager();
});