const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const cors = require('cors');
const nodemailer = require('nodemailer');

const app = express();
const PORT = 3002;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Data file paths
const DATA_DIR = path.join(__dirname, 'data');
const CLIENTS_FILE = path.join(DATA_DIR, 'clients.json');
const TRANSACTIONS_FILE = path.join(DATA_DIR, 'transactions.json');

// Email configuration for Zoho
const emailConfig = {
  host: 'smtp.zoho.com',
  port: 587,
  secure: false,
  auth: {
    user: 'admin@pulsedigitallab.co.za',
    pass: 'Chr1stopher10@zohomail'
  }
};

const transporter = nodemailer.createTransport(emailConfig);

// Test email configuration
transporter.verify(function(error, success) {
  if (error) {
    console.log('❌ Email configuration error:', error);
  } else {
    console.log('✅ Email server is ready to send messages');
    // Start scheduled emails
    scheduleEmails();
  }
});

// Ensure data directory exists
async function ensureDataFiles() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    
    const defaultFiles = {
      [CLIENTS_FILE]: [],
      [TRANSACTIONS_FILE]: []
    };

    for (const [file, defaultData] of Object.entries(defaultFiles)) {
      try {
        await fs.access(file);
      } catch {
        await fs.writeFile(file, JSON.stringify(defaultData, null, 2));
      }
    }
  } catch (error) {
    console.error('Error ensuring data files:', error);
  }
}

// Read data from JSON files
async function readData(file) {
  try {
    const data = await fs.readFile(file, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return [];
  }
}

// Write data to JSON files
async function writeData(file, data) {
  try {
    await fs.writeFile(file, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error(`Error writing ${file}:`, error);
    return false;
  }
}

// Format currency for ZAR
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR'
  }).format(amount);
}

// Send email function
async function sendEmail(subject, htmlContent) {
  try {
    await transporter.sendMail({
      from: 'admin@pulsedigitallab.co.za',
      to: 'admin@pulsedigitallab.co.za',
      subject: subject,
      html: htmlContent
    });
    console.log('✅ Email sent:', subject);
    return true;
  } catch (error) {
    console.error('❌ Error sending email:', error);
    return false;
  }
}

// Monthly Report Generator
async function generateMonthlyReport() {
  const clients = await readData(CLIENTS_FILE);
  const transactions = await readData(TRANSACTIONS_FILE);
  
  const now = new Date();
  const currentMonth = now.toISOString().slice(0, 7);
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 7);
  
  // Monthly calculations
  const monthlyIncome = transactions
    .filter(t => t.type === 'income' && t.date.startsWith(lastMonth))
    .reduce((sum, t) => sum + (t.amount || 0), 0);
  
  const monthlyExpenses = transactions
    .filter(t => t.type === 'expense' && t.date.startsWith(lastMonth))
    .reduce((sum, t) => sum + (t.amount || 0), 0);
  
  const netProfit = monthlyIncome - monthlyExpenses;
  
  // Service breakdown
  const serviceIncome = {};
  transactions
    .filter(t => t.type === 'income' && t.date.startsWith(lastMonth))
    .forEach(t => {
      const service = t.service || 'Other';
      serviceIncome[service] = (serviceIncome[service] || 0) + t.amount;
    });
  
  // Client statistics
  const activeClients = clients.filter(c => c.status === 'active').length;
  const newLeads = clients.filter(c => c.status === 'lead').length;
  const clientsConverted = clients.filter(c => 
    c.status === 'active' && new Date(c.createdAt).toISOString().slice(0, 7) === lastMonth
  ).length;
  
  // Top performing service
  const topService = Object.entries(serviceIncome)
    .sort(([,a], [,b]) => b - a)[0] || ['None', 0];
  
  const subject = `📊 Monthly Business Report - ${formatMonth(lastMonth)}`;
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
        <style>
            body { font-family: 'Arial', sans-serif; color: #333; max-width: 600px; margin: 0 auto; }
            .header { background: linear-gradient(135deg, #667eea, #764ba2); color: white; padding: 30px; text-align: center; }
            .content { padding: 30px; background: #f8f9fa; }
            .stat-card { background: white; padding: 20px; margin: 15px 0; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .stat-number { font-size: 2em; font-weight: bold; color: #2c3e50; }
            .service-item { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
            .positive { color: #27ae60; }
            .negative { color: #e74c3c; }
            .highlight { background: #fff3cd; padding: 15px; border-radius: 8px; margin: 20px 0; }
        </style>
    </head>
    <body>
        <div class="header">
            <h1>🎉 Monthly Business Report</h1>
            <p>${formatMonth(lastMonth)} Performance Summary</p>
        </div>
        
        <div class="content">
            <div class="stat-card">
                <h3>💰 Financial Summary</h3>
                <div class="stat-number positive">${formatCurrency(monthlyIncome)}</div>
                <p>Total Income</p>
                <div class="stat-number ${netProfit >= 0 ? 'positive' : 'negative'}">${formatCurrency(netProfit)}</div>
                <p>Net Profit</p>
            </div>
            
            <div class="stat-card">
                <h3>👥 Client Overview</h3>
                <div class="stat-number">${activeClients}</div>
                <p>Active Clients</p>
                <div class="stat-number positive">+${clientsConverted}</div>
                <p>New Clients This Month</p>
            </div>
            
            <div class="stat-card">
                <h3>📈 Service Performance</h3>
                ${Object.entries(serviceIncome)
                  .sort(([,a], [,b]) => b - a)
                  .map(([service, amount]) => `
                    <div class="service-item">
                        <span>${service}</span>
                        <strong>${formatCurrency(amount)}</strong>
                    </div>
                  `).join('')}
            </div>
            
            <div class="highlight">
                <h3>🏆 Monthly Highlight</h3>
                <p>Your top performing service was <strong>${topService[0]}</strong> generating ${formatCurrency(topService[1])}!</p>
            </div>
            
            <p style="text-align: center; color: #7f8c8d; margin-top: 30px;">
                Keep up the amazing work! 🚀<br>
                - Your Business Manager System
            </p>
        </div>
    </body>
    </html>
  `;
  
  return { subject, html };
}

// Weekly Report Generator
async function generateWeeklyReport() {
  const clients = await readData(CLIENTS_FILE);
  const transactions = await readData(TRANSACTIONS_FILE);
  
  const now = new Date();
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  
  // Weekly calculations
  const weeklyIncome = transactions
    .filter(t => t.type === 'income' && new Date(t.date) >= oneWeekAgo)
    .reduce((sum, t) => sum + (t.amount || 0), 0);
  
  const incomeTransactions = transactions.filter(t => 
    t.type === 'income' && new Date(t.date) >= oneWeekAgo
  ).length;
  
  const newLeads = clients.filter(c => 
    new Date(c.createdAt) >= oneWeekAgo
  ).length;
  
  const clientsConverted = clients.filter(c => 
    c.status === 'active' && new Date(c.createdAt) >= oneWeekAgo
  ).length;
  
  // Recent achievements
  const recentTransactions = transactions
    .filter(t => new Date(t.date) >= oneWeekAgo)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 3);
  
  const subject = `📈 Weekly Pulse Check - ${formatDate(oneWeekAgo)} to ${formatDate(now)}`;
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
        <style>
            body { font-family: 'Arial', sans-serif; color: #333; max-width: 600px; margin: 0 auto; }
            .header { background: linear-gradient(135deg, #3498db, #2c3e50); color: white; padding: 25px; text-align: center; }
            .metric-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin: 20px 0; }
            .metric-card { background: white; padding: 15px; border-radius: 8px; text-align: center; box-shadow: 0 2px 5px rgba(0,0,0,0.1); }
            .metric-number { font-size: 1.5em; font-weight: bold; color: #2c3e50; }
            .transaction-item { background: white; padding: 10px; margin: 5px 0; border-radius: 5px; border-left: 4px solid #27ae60; }
        </style>
    </head>
    <body>
        <div class="header">
            <h1>🚀 Weekly Business Pulse</h1>
            <p>Your week in review</p>
        </div>
        
        <div style="padding: 25px; background: #f8f9fa;">
            <div class="metric-grid">
                <div class="metric-card">
                    <div class="metric-number">${formatCurrency(weeklyIncome)}</div>
                    <p>Weekly Income</p>
                </div>
                <div class="metric-card">
                    <div class="metric-number">${incomeTransactions}</div>
                    <p>Income Transactions</p>
                </div>
                <div class="metric-card">
                    <div class="metric-number">${newLeads}</div>
                    <p>New Leads</p>
                </div>
                <div class="metric-card">
                    <div class="metric-number">${clientsConverted}</div>
                    <p>Clients Converted</p>
                </div>
            </div>
            
            <div style="background: white; padding: 20px; border-radius: 10px; margin: 20px 0;">
                <h3>🎯 Recent Activity</h3>
                ${recentTransactions.map(t => `
                    <div class="transaction-item">
                        <strong>${t.client}</strong> - ${formatCurrency(t.amount)}<br>
                        <small>${t.service} • ${formatDate(new Date(t.date))}</small>
                    </div>
                `).join('')}
                ${recentTransactions.length === 0 ? '<p>No transactions this week yet.</p>' : ''}
            </div>
            
            <p style="text-align: center; color: #7f8c8d;">
                You're making great progress! 💪<br>
                - Pulse Digital Lab System
            </p>
        </div>
    </body>
    </html>
  `;
  
  return { subject, html };
}

// Surprise Analytics Email
async function generateSurpriseAnalytics() {
  const clients = await readData(CLIENTS_FILE);
  const transactions = await readData(TRANSACTIONS_FILE);
  
  const totalClients = clients.length;
  const totalIncome = transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  
  // Fun facts
  const oldestClient = clients.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))[0];
  const biggestTransaction = transactions
    .filter(t => t.type === 'income')
    .sort((a, b) => b.amount - a.amount)[0];
  
  const servicesCount = {};
  clients.forEach(c => {
    servicesCount[c.service] = (servicesCount[c.service] || 0) + 1;
  });
  
  const mostPopularService = Object.entries(servicesCount)
    .sort(([,a], [,b]) => b - a)[0] || ['None', 0];
  
  const surpriseTemplates = [
    {
      subject: "🌟 Wow! Look How Far You've Come!",
      getHtml: () => `
        <div style="text-align: center; padding: 30px; background: linear-gradient(135deg, #ff6b6b, #ee5a24); color: white;">
          <h1>🎊 Milestone Alert!</h1>
          <p style="font-size: 1.2em;">You've served <strong>${totalClients}</strong> amazing clients!</p>
        </div>
        <div style="padding: 25px; background: #f8f9fa;">
          <h3>📈 Your Business Snapshot</h3>
          <p>Total Revenue Generated: <strong>${formatCurrency(totalIncome)}</strong> 🎯</p>
          <p>Most Popular Service: <strong>${mostPopularService[0]}</strong> (${mostPopularService[1]} clients)</p>
          ${oldestClient ? `<p>Longest-standing client: <strong>${oldestClient.name}</strong> 🏆</p>` : ''}
          <div style="text-align: center; margin: 25px 0;">
            <div style="background: white; padding: 20px; border-radius: 10px; display: inline-block;">
              <h4>🎯 Quick Tip</h4>
              <p>Consider following up with clients who haven't purchased in a while!</p>
            </div>
          </div>
        </div>
      `
    },
    {
      subject: "🚀 Your Business is Growing!",
      getHtml: () => `
        <div style="text-align: center; padding: 30px; background: linear-gradient(135deg, #3498db, #2c3e50); color: white;">
          <h1>📊 Growth Spotlight</h1>
          <p style="font-size: 1.2em;">Your business is making waves! 🌊</p>
        </div>
        <div style="padding: 25px; background: #f8f9fa;">
          <h3>💼 Client Portfolio</h3>
          <p>Active Clients: <strong>${clients.filter(c => c.status === 'active').length}</strong> ✅</p>
          <p>Potential Leads: <strong>${clients.filter(c => c.status === 'lead').length}</strong> 🔥</p>
          
          ${biggestTransaction ? `
          <div style="background: #fff3cd; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <h4>🏆 Record Transaction</h4>
            <p>Your largest sale was <strong>${formatCurrency(biggestTransaction.amount)}</strong><br>
            from <strong>${biggestTransaction.client}</strong> for ${biggestTransaction.service}</p>
          </div>
          ` : ''}
          
          <div style="text-align: center; margin-top: 25px;">
            <p>Keep nurturing those relationships! 🤝</p>
          </div>
        </div>
      `
    }
  ];
  
  const randomTemplate = surpriseTemplates[Math.floor(Math.random() * surpriseTemplates.length)];
  
  return {
    subject: randomTemplate.subject,
    html: randomTemplate.getHtml()
  };
}

// Helper functions
function formatMonth(monthString) {
  const [year, month] = monthString.split('-');
  return new Date(year, month - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function formatDate(date) {
  return date.toLocaleDateString('en-ZA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

// Email scheduling
function scheduleEmails() {
  console.log('📧 Email scheduler started...');
  
  // Monthly report - last day of month at 9 AM
  scheduleMonthlyReport();
  
  // Weekly report - every Monday at 8 AM
  scheduleWeeklyReport();
  
  // Surprise analytics - random times
  scheduleSurpriseEmails();
}

function scheduleMonthlyReport() {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  lastDay.setHours(9, 0, 0, 0); // 9 AM
  
  let timeUntilLastDay = lastDay - now;
  
  if (timeUntilLastDay < 0) {
    // If we missed it this month, schedule for next month
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 2, 0);
    nextMonth.setHours(9, 0, 0, 0);
    timeUntilLastDay = nextMonth - now;
  }
  
  setTimeout(async () => {
    console.log('📊 Sending monthly report...');
    const report = await generateMonthlyReport();
    await sendEmail(report.subject, report.html);
    
    // Schedule next month
    setInterval(async () => {
      console.log('📊 Sending monthly report...');
      const report = await generateMonthlyReport();
      await sendEmail(report.subject, report.html);
    }, 30 * 24 * 60 * 60 * 1000); // ~30 days
  }, timeUntilLastDay);
}

function scheduleWeeklyReport() {
  const now = new Date();
  const nextMonday = new Date(now);
  nextMonday.setDate(now.getDate() + ((1 + 7 - now.getDay()) % 7 || 7));
  nextMonday.setHours(8, 0, 0, 0); // 8 AM Monday
  
  let timeUntilMonday = nextMonday - now;
  
  setTimeout(async () => {
    console.log('📈 Sending weekly report...');
    const report = await generateWeeklyReport();
    await sendEmail(report.subject, report.html);
    
    // Schedule every week
    setInterval(async () => {
      console.log('📈 Sending weekly report...');
      const report = await generateWeeklyReport();
      await sendEmail(report.subject, report.html);
    }, 7 * 24 * 60 * 60 * 1000); // 7 days
  }, timeUntilMonday);
}

function scheduleSurpriseEmails() {
  // Send first surprise email in 2 days
  setTimeout(sendSurpriseEmail, 2 * 24 * 60 * 60 * 1000);
  
  // Then send every 3-7 days randomly
  setInterval(sendSurpriseEmail, getRandomInt(3, 7) * 24 * 60 * 60 * 1000);
}

async function sendSurpriseEmail() {
  console.log('🎉 Sending surprise analytics...');
  const analytics = await generateSurpriseAnalytics();
  await sendEmail(analytics.subject, analytics.html);
}

function getRandomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// API Routes

// Get dashboard data
app.get('/api/dashboard', async (req, res) => {
  try {
    const clients = await readData(CLIENTS_FILE);
    const transactions = await readData(TRANSACTIONS_FILE);
    
    const now = new Date();
    const currentMonth = now.toISOString().slice(0, 7);
    const currentWeek = getWeekNumber(now);
    
    // Calculate metrics
    const monthlyIncome = transactions
      .filter(t => t.type === 'income' && t.date.startsWith(currentMonth))
      .reduce((sum, t) => sum + (t.amount || 0), 0);
    
    const monthlyExpenses = transactions
      .filter(t => t.type === 'expense' && t.date.startsWith(currentMonth))
      .reduce((sum, t) => sum + (t.amount || 0), 0);
    
    const weeklyIncome = transactions
      .filter(t => t.type === 'income' && getWeekNumber(new Date(t.date)) === currentWeek)
      .reduce((sum, t) => sum + (t.amount || 0), 0);
    
    const activeClients = clients.filter(c => c.status === 'active').length;
    const leads = clients.filter(c => c.status === 'lead').length;
    
    // Monthly trend data (last 6 months)
    const monthlyData = {};
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    
    transactions
      .filter(t => t.type === 'income' && new Date(t.date) >= sixMonthsAgo)
      .forEach(t => {
        const month = t.date.slice(0, 7);
        if (!monthlyData[month]) monthlyData[month] = 0;
        monthlyData[month] += t.amount;
      });
    
    const monthlyTrend = Object.entries(monthlyData)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, income]) => ({ 
        month: new Date(month + '-01').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        income 
      }));
    
    // Service breakdown for pie chart
    const serviceData = {};
    transactions
      .filter(t => t.type === 'income')
      .forEach(t => {
        const service = t.service || 'Other';
        serviceData[service] = (serviceData[service] || 0) + t.amount;
      });
    
    // Recent transactions
    const recentTransactions = transactions
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);
    
    res.json({
      summary: {
        monthlyIncome,
        monthlyExpenses,
        netProfit: monthlyIncome - monthlyExpenses,
        weeklyIncome,
        activeClients,
        leads
      },
      monthlyTrend,
      serviceData,
      recentTransactions
    });
  } catch (error) {
    console.error('Error loading dashboard:', error);
    res.status(500).json({ error: 'Failed to load dashboard data' });
  }
});

// Helper function to get week number
function getWeekNumber(date) {
  const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
  const pastDaysOfYear = (date - firstDayOfYear) / 86400000;
  return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
}

// Clients API
app.get('/api/clients', async (req, res) => {
  try {
    const clients = await readData(CLIENTS_FILE);
    res.json(clients);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load clients' });
  }
});

app.post('/api/clients', async (req, res) => {
  try {
    const clients = await readData(CLIENTS_FILE);
    const newClient = {
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      status: 'lead',
      ...req.body
    };
    
    clients.push(newClient);
    
    if (await writeData(CLIENTS_FILE, clients)) {
      res.json(newClient);
    } else {
      res.status(500).json({ error: 'Failed to save client' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.put('/api/clients/:id', async (req, res) => {
  try {
    const clients = await readData(CLIENTS_FILE);
    const index = clients.findIndex(c => c.id === req.params.id);
    
    if (index !== -1) {
      clients[index] = { ...clients[index], ...req.body };
      
      if (await writeData(CLIENTS_FILE, clients)) {
        res.json(clients[index]);
      } else {
        res.status(500).json({ error: 'Failed to update client' });
      }
    } else {
      res.status(404).json({ error: 'Client not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.delete('/api/clients/:id', async (req, res) => {
  try {
    const clients = await readData(CLIENTS_FILE);
    const index = clients.findIndex(c => c.id === req.params.id);
    
    if (index !== -1) {
      clients.splice(index, 1);
      
      if (await writeData(CLIENTS_FILE, clients)) {
        res.json({ message: 'Client deleted successfully' });
      } else {
        res.status(500).json({ error: 'Failed to delete client' });
      }
    } else {
      res.status(404).json({ error: 'Client not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Transactions API with filtering
app.get('/api/transactions', async (req, res) => {
  try {
    let transactions = await readData(TRANSACTIONS_FILE);
    const { type, service, dateFrom, dateTo } = req.query;
    
    // Apply filters
    if (type && type !== 'all') {
      transactions = transactions.filter(t => t.type === type);
    }
    
    if (service && service !== 'all') {
      transactions = transactions.filter(t => t.service === service);
    }
    
    if (dateFrom) {
      transactions = transactions.filter(t => t.date >= dateFrom);
    }
    
    if (dateTo) {
      transactions = transactions.filter(t => t.date <= dateTo);
    }
    
    // Sort by date (newest first)
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load transactions' });
  }
});

app.post('/api/transactions', async (req, res) => {
  try {
    const transactions = await readData(TRANSACTIONS_FILE);
    const newTransaction = {
      id: Date.now().toString(),
      date: new Date().toISOString().split('T')[0], // Store as YYYY-MM-DD
      ...req.body
    };
    
    transactions.push(newTransaction);
    
    if (await writeData(TRANSACTIONS_FILE, transactions)) {
      res.json(newTransaction);
    } else {
      res.status(500).json({ error: 'Failed to save transaction' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.put('/api/transactions/:id', async (req, res) => {
  try {
    const transactions = await readData(TRANSACTIONS_FILE);
    const index = transactions.findIndex(t => t.id === req.params.id);
    
    if (index !== -1) {
      transactions[index] = { ...transactions[index], ...req.body };
      
      if (await writeData(TRANSACTIONS_FILE, transactions)) {
        res.json(transactions[index]);
      } else {
        res.status(500).json({ error: 'Failed to update transaction' });
      }
    } else {
      res.status(404).json({ error: 'Transaction not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.delete('/api/transactions/:id', async (req, res) => {
  try {
    const transactions = await readData(TRANSACTIONS_FILE);
    const index = transactions.findIndex(t => t.id === req.params.id);
    
    if (index !== -1) {
      transactions.splice(index, 1);
      
      if (await writeData(TRANSACTIONS_FILE, transactions)) {
        res.json({ message: 'Transaction deleted successfully' });
      } else {
        res.status(500).json({ error: 'Failed to delete transaction' });
      }
    } else {
      res.status(404).json({ error: 'Transaction not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Test email endpoint
app.post('/api/test-email', async (req, res) => {
  try {
    const report = await generateWeeklyReport();
    const success = await sendEmail(report.subject, report.html);
    
    res.json({ 
      success, 
      message: success ? 'Test email sent successfully!' : 'Failed to send test email' 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error sending test email',
      error: error.message 
    });
  }
});

// Start server
async function startServer() {
  await ensureDataFiles();
  
  app.listen(PORT, () => {
    console.log(`🚀 Business Manager running at http://localhost:${PORT}`);
    console.log('💾 Data is stored locally in the data/ directory');
    console.log('📧 Email system initialized');
  });
}

startServer();