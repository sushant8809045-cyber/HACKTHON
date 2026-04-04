/* ================================================================
   ANNADARPAN — VENDOR AGENT SYSTEM
   Full-stack vendor module: auth, queue, stock, AI, feedback
   ================================================================ */

/* ========== VENDOR DATA MODEL ========== */
const mockVendorAccounts = {
    'FPS-KA-001': { password: '123456', name: 'Ramesh Sharma', shopName: 'Sharma Fair Price Shop', location: '12, MG Road, Jayanagar', phone: '9876543210' },
    'FPS-KA-002': { password: 'vendor456', name: 'Sunil Gupta', shopName: 'Gupta Ration Depot', location: '45, 5th Cross, Koramangala', phone: '9876543211' },
    'FPS-KA-003': { password: 'vendor789', name: 'Dinesh Patel', shopName: 'Patel PDS Outlet', location: '78, 2nd Main, Indiranagar', phone: '9876543212' },
    'FPS-KA-004': { password: 'vendor321', name: 'Venkat Reddy', shopName: 'Reddy Distribution Centre', location: '23, Ring Road, BTM Layout', phone: '9876543213' }
};

// Per-member ration quota (kg/L)
const RATION_PER_MEMBER = { rice: 5, wheat: 5, sugar: 1, salt: 1, oil: 1, kerosene: 2 };

// Current vendor session state
let vendorState = {
    loggedIn: false,
    vendorId: null,
    vendor: null,
    activeTab: 'queue',
    simulationInterval: null,
    tokenCounter: 100
};

// Vendor stock — mutable during session
let vendorStock = {
    rice:     { received: 500, distributed: 0, unit: 'kg', icon: '🍚' },
    wheat:    { received: 400, distributed: 0, unit: 'kg', icon: '🌾' },
    sugar:    { received: 100, distributed: 0, unit: 'kg', icon: '🍬' },
    salt:     { received: 150, distributed: 0, unit: 'kg', icon: '🧂' },
    oil:      { received: 80,  distributed: 0, unit: 'L',  icon: '🫗' },
    kerosene: { received: 60,  distributed: 0, unit: 'L',  icon: '⛽' }
};

// Token queue (simulated citizen bookings)
let tokenQueue = [];
let servedTokens = [];

// Vendor feedback storage
let vendorFeedbacks = [];

// Fraud log
let fraudAlerts = [];

/* ========== VENDOR AUTHENTICATION ========== */
function sendVendorOtp() {
    const vid = document.getElementById('vendorIdInput').value.trim().toUpperCase();

    if (!vid) {
        showMessage('Vendor ID cannot be empty', 'error');
        return;
    }
    const acct = mockVendorAccounts[vid];
    if (!acct) {
        showMessage('Invalid Vendor ID', 'error');
        return;
    }
    
    vendorState.vendorId = vid;
    vendorState.vendor = acct;

    // Use the shared OTP generator (assumes generatedOTP is globally accessible from app.js)
    generatedOTP = Math.floor(100000 + Math.random() * 900000).toString();
    const otpSec = document.getElementById('otpSection');
    otpSec.classList.remove('hidden');
    const hint = document.getElementById('otpHint');
    hint.textContent = `Demo OTP: ${generatedOTP}`;
    setTimeout(() => { hint.textContent = 'OTP sent to your registered mobile number'; }, 5000);
    showMessage('OTP sent successfully!', 'success');
}

/* ========== DASHBOARD BOOT ========== */
function bootVendorDashboard() {
    const v = vendorState.vendor;
    const header = document.getElementById('vdShopNameHeader');
    if (header) {
        header.textContent = `${v.shopName} (${vendorState.vendorId})`;
    }

    // Reset state
    tokenQueue = [];
    servedTokens = [];
    fraudAlerts = [];
    resetStock();
    generateInitialTokens();
    switchVendorTab('queue');
    startRealTimeSimulation();
    renderAIPredictions();

    // Initialize vendor notifications
    if (typeof initVendorNotifications === 'function') initVendorNotifications();
}

function resetStock() {
    vendorStock.rice =     { received: 500, distributed: 0, unit: 'kg', icon: '🍚' };
    vendorStock.wheat =    { received: 400, distributed: 0, unit: 'kg', icon: '🌾' };
    vendorStock.sugar =    { received: 100, distributed: 0, unit: 'kg', icon: '🍬' };
    vendorStock.salt =     { received: 150, distributed: 0, unit: 'kg', icon: '🧂' };
    vendorStock.oil =      { received: 80,  distributed: 0, unit: 'L',  icon: '🫗' };
    vendorStock.kerosene = { received: 60,  distributed: 0, unit: 'L',  icon: '⛽' };
}

/* ========== TAB SWITCHING ========== */
function switchVendorTab(tab) {
    vendorState.activeTab = tab;
    document.querySelectorAll('#vendorDashView .vd-tab').forEach(t => t.classList.remove('active'));
    document.getElementById('vdTab_' + tab).classList.add('active');
    document.querySelectorAll('#vendorDashView .vd-nav-btn').forEach(b => b.classList.remove('active'));
    const btn = document.querySelector(`#vendorDashView [data-vtab="${tab}"]`);
    if (btn) btn.classList.add('active');

    if (tab === 'queue') renderTokenQueue();
    else if (tab === 'stock') renderStockPanel();
    else if (tab === 'feedback') renderFeedbackPanel();
}

/* ========== TOKEN QUEUE SYSTEM ========== */

// Sample citizen names for demo
const DEMO_CITIZENS = [
    { name: 'Rajesh Kumar', members: ['Rajesh Kumar','Sunita Devi','Amit Kumar'], payment: 'Online' },
    { name: 'Suresh Patil', members: ['Suresh Patil','Asha Patil'], payment: 'Cash' },
    { name: 'Priya Singh', members: ['Priya Singh','Rahul Singh','Meera Singh','Arjun Singh'], payment: 'Free (BPL)' },
    { name: 'Anita Reddy', members: ['Anita Reddy','Vikram Reddy'], payment: 'Online' },
    { name: 'Mohammed Ismail', members: ['Mohammed Ismail','Fatima Begum','Yusuf'], payment: 'Cash' },
    { name: 'Lakshmi Devi', members: ['Lakshmi Devi'], payment: 'Free (BPL)' },
    { name: 'Ganesh Rao', members: ['Ganesh Rao','Savitri Rao','Kiran Rao'], payment: 'Online' },
    { name: 'Kavitha Nair', members: ['Kavitha Nair','Arun Nair'], payment: 'Cash' }
];

const TIME_SLOTS = ['9:00-10:00 AM','10:00-11:30 AM','12:00-1:30 PM','2:00-3:30 PM','4:00-5:30 PM'];

function generateTokenId() {
    vendorState.tokenCounter++;
    return 'TKN-' + String(vendorState.tokenCounter).padStart(4, '0');
}

function generateInitialTokens() {
    for (let i = 0; i < 6; i++) {
        const citizen = DEMO_CITIZENS[i % DEMO_CITIZENS.length];
        tokenQueue.push({
            id: generateTokenId(),
            citizen: citizen.name,
            members: [...citizen.members],
            memberCount: citizen.members.length,
            slot: TIME_SLOTS[Math.floor(Math.random() * TIME_SLOTS.length)],
            items: Object.keys(RATION_PER_MEMBER).filter(() => Math.random() > 0.3),
            payment: citizen.payment,
            status: 'pending',
            bookedAt: new Date(Date.now() - Math.random() * 3600000).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
            servedAt: null
        });
    }
}

function renderTokenQueue() {
    // Now-serving banner
    const serving = tokenQueue.find(t => t.status === 'serving');
    const banner = document.getElementById('vdNowServing');
    if (serving) {
        banner.innerHTML = `<span class="ns-pulse"></span> Now Serving: <strong>${serving.id}</strong> — ${serving.citizen}`;
        banner.className = 'now-serving-banner active';
    } else {
        banner.innerHTML = '🟢 Ready — No token being served';
        banner.className = 'now-serving-banner idle';
    }

    // Stats
    const pending = tokenQueue.filter(t => t.status === 'pending').length;
    const servingCount = tokenQueue.filter(t => t.status === 'serving').length;
    const completed = servedTokens.length;
    document.getElementById('vdStatPending').textContent = pending;
    document.getElementById('vdStatServing').textContent = servingCount;
    document.getElementById('vdStatCompleted').textContent = completed;
    document.getElementById('vdStatTotal').textContent = pending + servingCount + completed;

    // Queue cards
    const container = document.getElementById('vdQueueList');
    container.innerHTML = '';

    if (tokenQueue.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📋</div>
                <div class="empty-state-title">No tokens in queue</div>
                <div class="empty-state-desc">Waiting for citizens to book slots. New tokens will appear here in real-time.</div>
            </div>`;
    } else {
        // Active (serving) tokens first
        tokenQueue.filter(t => t.status === 'serving').forEach(t => container.appendChild(createTokenCard(t)));
        // Pending tokens
        tokenQueue.filter(t => t.status === 'pending').forEach(t => container.appendChild(createTokenCard(t)));
    }

    // Served list (recent)
    const servedContainer = document.getElementById('vdServedList');
    servedContainer.innerHTML = '';
    if (servedTokens.length === 0) {
        servedContainer.innerHTML = `
            <div class="empty-state" style="padding: 24px;">
                <div class="empty-state-icon">✅</div>
                <div class="empty-state-title">No tokens served yet</div>
                <div class="empty-state-desc">Served tokens will appear here.</div>
            </div>`;
    } else {
        servedTokens.slice(-5).reverse().forEach(t => {
            servedContainer.innerHTML += `<div class="served-row"><span>${t.id}</span><span>${t.citizen}</span><span>${t.memberCount} members</span><span class="status-done">✅ ${t.servedAt}</span></div>`;
        });
    }
}

function createTokenCard(token) {
    const div = document.createElement('div');
    div.className = `token-card token-${token.status}`;
    div.id = 'token_' + token.id;
    const itemsList = token.items.map(i => `${vendorStock[i]?.icon || '📦'} ${i}`).join(', ');
    const membersList = token.members.join(', ');

    div.innerHTML = `
        <div class="tc-header">
            <span class="tc-id">${token.id}</span>
            <span class="tc-status tc-status-${token.status}">${token.status === 'serving' ? '🔴 SERVING' : '⏳ Pending'}</span>
        </div>
        <div class="tc-body">
            <div class="tc-row"><span class="tc-label">Citizen:</span><span class="tc-val">${token.citizen}</span></div>
            <div class="tc-row"><span class="tc-label">Members (${token.memberCount}):</span><span class="tc-val tc-members">${membersList}</span></div>
            <div class="tc-row"><span class="tc-label">Slot:</span><span class="tc-val">${token.slot}</span></div>
            <div class="tc-row"><span class="tc-label">Items:</span><span class="tc-val">${itemsList}</span></div>
            <div class="tc-row"><span class="tc-label">Payment:</span><span class="tc-val">${token.payment}</span></div>
            <div class="tc-row"><span class="tc-label">Booked:</span><span class="tc-val">${token.bookedAt}</span></div>
        </div>
        <div class="tc-actions">
            ${token.status === 'pending' ? `
                <button class="btn btn-success btn-sm" onclick="startServingToken('${token.id}')">▶ Start Serving</button>
                <button class="btn btn-outline btn-sm" onclick="skipToken('${token.id}')">⏭ Skip</button>
            ` : `
                <button class="btn btn-primary btn-sm" onclick="markTokenServed('${token.id}')">✅ Mark as Served</button>
                <button class="btn btn-outline btn-sm" onclick="skipToken('${token.id}')">⏭ Delay</button>
            `}
        </div>`;
    return div;
}

function startServingToken(tokenId) {
    // Fraud: check if already serving another
    const alreadyServing = tokenQueue.find(t => t.status === 'serving');
    if (alreadyServing) {
        alert('⚠️ Already serving ' + alreadyServing.id + '. Complete it first or skip.');
        return;
    }
    const token = tokenQueue.find(t => t.id === tokenId);
    if (!token) return;
    token.status = 'serving';
    token._servingStartTime = Date.now();
    renderTokenQueue();
    renderAIPredictions();
}

function markTokenServed(tokenId) {
    const token = tokenQueue.find(t => t.id === tokenId);
    if (!token) return;

    // Fraud check: too fast (< 10 seconds)
    if (token._servingStartTime && (Date.now() - token._servingStartTime) < 10000) {
        logFraud('SPEED', `Token ${tokenId} served in < 10 seconds — suspicious speed`);
    }

    // Auto deduct stock
    const deducted = autoDeductStock(token.items, token.memberCount);

    // Move to served
    token.status = 'completed';
    token.servedAt = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    servedTokens.push(token);
    tokenQueue = tokenQueue.filter(t => t.id !== tokenId);

    // Refresh all panels
    renderTokenQueue();
    renderStockPanel();
    renderAIPredictions();
    checkStockAlerts();

    // Citizen notification simulation
    showVendorToast(`✅ Token ${tokenId} served — ${token.citizen} notified`, 'success');

    // Fire notification to citizen
    if (typeof notifOnTokenServed === 'function') {
        notifOnTokenServed(tokenId, token.citizen);
    }
}

function skipToken(tokenId) {
    const token = tokenQueue.find(t => t.id === tokenId);
    if (!token) return;
    token.status = 'pending';
    // Move to end of queue
    tokenQueue = tokenQueue.filter(t => t.id !== tokenId);
    tokenQueue.push(token);
    renderTokenQueue();
    showVendorToast(`⏭ Token ${tokenId} moved to end of queue`, 'info');
}

/* ========== STOCK MANAGEMENT ========== */
function getRemaining(item) {
    const s = vendorStock[item];
    return s.received - s.distributed;
}

function getStockPercent(item) {
    const s = vendorStock[item];
    if (s.received === 0) return 0;
    return Math.round((getRemaining(item) / s.received) * 100);
}

function getStockColor(item) {
    const pct = getStockPercent(item);
    if (pct > 40) return 'stock-green';
    if (pct > 15) return 'stock-yellow';
    return 'stock-red';
}

function autoDeductStock(items, memberCount) {
    const deducted = {};
    items.forEach(item => {
        const qty = (RATION_PER_MEMBER[item] || 0) * memberCount;
        const remaining = getRemaining(item);
        const actual = Math.min(qty, remaining);
        vendorStock[item].distributed += actual;
        deducted[item] = actual;
    });
    return deducted;
}

function renderStockPanel() {
    const grid = document.getElementById('vdStockGrid');
    grid.innerHTML = '';

    Object.entries(vendorStock).forEach(([item, data]) => {
        const remaining = getRemaining(item);
        const pct = getStockPercent(item);
        const colorCls = getStockColor(item);
        grid.innerHTML += `
        <div class="stock-item-card glass">
            <div class="si-header">
                <span class="si-icon">${data.icon}</span>
                <span class="si-name">${item.charAt(0).toUpperCase() + item.slice(1)}</span>
            </div>
            <div class="si-bar-wrap">
                <div class="si-bar ${colorCls}" style="width:${pct}%"></div>
            </div>
            <div class="si-stats">
                <div><span class="si-label">Received</span><span class="si-val">${data.received} ${data.unit}</span></div>
                <div><span class="si-label">Distributed</span><span class="si-val">${data.distributed} ${data.unit}</span></div>
                <div><span class="si-label">Remaining</span><span class="si-val si-remaining ${colorCls}">${remaining} ${data.unit}</span></div>
            </div>
        </div>`;
    });

    // Stock alerts
    renderStockAlerts();
}

function addStockItem() {
    const item = document.getElementById('vdAddStockItem').value;
    const qty = parseInt(document.getElementById('vdAddStockQty').value);
    if (!item || isNaN(qty) || qty <= 0) { alert('Enter valid item and quantity'); return; }
    vendorStock[item].received += qty;
    document.getElementById('vdAddStockQty').value = '';
    renderStockPanel();
    renderAIPredictions();
    showVendorToast(`📦 Added ${qty} ${vendorStock[item].unit} of ${item}`, 'success');

    // Fire notification to citizen & government
    if (typeof notifOnStockUpdate === 'function') {
        notifOnStockUpdate(item, `${qty} ${vendorStock[item].unit}`, vendorState.vendor?.shopName || 'FPS');
    }
}

function checkStockAlerts() {
    Object.entries(vendorStock).forEach(([item, data]) => {
        const remaining = getRemaining(item);
        if (remaining <= 0) showVendorToast(`🚨 OUT OF STOCK: ${item}`, 'error');
        else if (getStockPercent(item) <= 15) showVendorToast(`⚠️ Low stock: ${item} (${remaining} ${data.unit})`, 'warning');
    });
}

function renderStockAlerts() {
    const container = document.getElementById('vdStockAlerts');
    container.innerHTML = '';
    Object.entries(vendorStock).forEach(([item, data]) => {
        const remaining = getRemaining(item);
        const pct = getStockPercent(item);
        if (pct <= 15) {
            const level = remaining <= 0 ? 'alert-critical' : 'alert-warning';
            const msg = remaining <= 0 ? `${item.toUpperCase()} — OUT OF STOCK` : `${item.toUpperCase()} — Low (${remaining} ${data.unit} left)`;
            container.innerHTML += `<div class="stock-alert ${level}">${remaining <= 0 ? '🚨' : '⚠️'} ${msg}</div>`;
        }
    });
    // AI high demand alert
    const prediction = getDemandPrediction();
    if (prediction.highDemand.length > 0) {
        container.innerHTML += `<div class="stock-alert alert-ai">🧠 AI: High demand expected for ${prediction.highDemand.join(', ')} — consider restocking</div>`;
    }
}

/* ========== AI PREDICTIONS ENGINE ========== */
function getDemandPrediction() {
    const predictions = {};
    const highDemand = [];
    Object.entries(vendorStock).forEach(([item, data]) => {
        const remaining = getRemaining(item);
        const dailyRate = data.distributed > 0 ? data.distributed / Math.max(1, servedTokens.length) * 8 : RATION_PER_MEMBER[item] * 3;
        const daysLeft = dailyRate > 0 ? Math.round(remaining / dailyRate * 10) / 10 : 99;
        predictions[item] = { remaining, dailyRate: Math.round(dailyRate * 10) / 10, daysLeft };
        if (daysLeft < 3 && remaining > 0) highDemand.push(item);
    });
    return { predictions, highDemand };
}

function getCrowdLevel() {
    const pending = tokenQueue.filter(t => t.status === 'pending').length;
    if (pending > 8) return { level: 'High', cls: 'crowd-high', icon: '🔴' };
    if (pending > 3) return { level: 'Medium', cls: 'crowd-med', icon: '🟡' };
    return { level: 'Low', cls: 'crowd-low', icon: '🟢' };
}

function renderAIPredictions() {
    const panel = document.getElementById('vdAIPanel');
    const { predictions, highDemand } = getDemandPrediction();
    const crowd = getCrowdLevel();

    let html = `<div class="ai-crowd"><span class="ai-crowd-dot ${crowd.cls}"></span> Crowd: <strong>${crowd.level}</strong></div>`;

    if (highDemand.length > 0) {
        html += `<div class="ai-alert">🧠 ${highDemand.map(i => `<strong>${i}</strong>`).join(', ')} likely to run out soon</div>`;
    }

    // Top suggestion
    let minDays = Infinity, minItem = '';
    Object.entries(predictions).forEach(([item, p]) => {
        if (p.daysLeft < minDays && p.remaining > 0) { minDays = p.daysLeft; minItem = item; }
    });
    if (minItem && minDays < 5) {
        html += `<div class="ai-suggestion">📊 ${minItem} will last ~${minDays} days at current rate</div>`;
    }

    html += `<div class="ai-suggestion">👥 ${tokenQueue.filter(t => t.status === 'pending').length} tokens in queue</div>`;
    panel.innerHTML = html;
}

/* ========== REAL-TIME SIMULATION ========== */
function startRealTimeSimulation() {
    if (vendorState.simulationInterval) clearInterval(vendorState.simulationInterval);
    vendorState.simulationInterval = setInterval(() => {
        if (Math.random() < 0.3 && tokenQueue.length < 15) {
            simulateNewToken();
        }
        renderAIPredictions();
    }, 8000);
}

function stopRealTimeSimulation() {
    if (vendorState.simulationInterval) { clearInterval(vendorState.simulationInterval); vendorState.simulationInterval = null; }
}

function simulateNewToken() {
    const citizen = DEMO_CITIZENS[Math.floor(Math.random() * DEMO_CITIZENS.length)];
    const token = {
        id: generateTokenId(),
        citizen: citizen.name,
        members: [...citizen.members],
        memberCount: citizen.members.length,
        slot: TIME_SLOTS[Math.floor(Math.random() * TIME_SLOTS.length)],
        items: Object.keys(RATION_PER_MEMBER).filter(() => Math.random() > 0.3),
        payment: citizen.payment,
        status: 'pending',
        bookedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        servedAt: null
    };
    tokenQueue.push(token);
    playTokenSound();
    if (vendorState.activeTab === 'queue') {
        renderTokenQueue();
        // Flash the new token card
        setTimeout(() => {
            const el = document.getElementById('token_' + token.id);
            if (el) el.classList.add('token-new');
        }, 50);
    }
    showVendorToast(`🔔 New token: ${token.id} — ${token.citizen}`, 'info');
}

function playTokenSound() {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
        osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.4);
    } catch (e) { /* silent fallback */ }
}

/* ========== FRAUD MONITORING ========== */
function logFraud(type, message) {
    const entry = { type, message, time: new Date().toLocaleTimeString('en-IN'), vendorId: vendorState.vendorId };
    fraudAlerts.push(entry);
    console.warn('🚨 FRAUD ALERT:', entry);
    showVendorToast(`🚨 Anomaly detected: ${message}`, 'error');
}

/* ========== VENDOR FEEDBACK & DELAYS ========== */
function renderFeedbackPanel() {
    // Daily summary
    const summary = document.getElementById('vdDailySummary');
    const totalServed = servedTokens.length;
    const totalMembers = servedTokens.reduce((s, t) => s + t.memberCount, 0);
    summary.innerHTML = `
        <div class="summary-row"><span>Tokens Served Today:</span><strong>${totalServed}</strong></div>
        <div class="summary-row"><span>Total Members Served:</span><strong>${totalMembers}</strong></div>
        <div class="summary-row"><span>Average Service Time:</span><strong>~${totalServed > 0 ? Math.floor(3 + Math.random() * 5) : 0} min</strong></div>
        <div class="summary-row"><span>Stock Utilization:</span><strong>${Math.round(Object.keys(vendorStock).reduce((s, k) => s + (vendorStock[k].distributed / Math.max(1, vendorStock[k].received)) * 100, 0) / Object.keys(vendorStock).length)}%</strong></div>`;
}

function reportDelay() {
    const duration = document.getElementById('vdDelayDuration').value;
    const reason = document.getElementById('vdDelayReason').value;
    const message = document.getElementById('vdDelayMessage').value;

    console.log('Reporting delay:', { vendorId: vendorState.vendorId, duration, reason, message });
    showVendorToast(`✅ Delay reported. All citizens in queue notified.`, 'success');

    // Fire notification to citizen & government
    if (typeof notifOnVendorDelay === 'function') {
        notifOnVendorDelay(vendorState.vendor?.shopName || 'FPS', duration, reason);
    }
    
    // Clear form
    document.getElementById('vdDelayMessage').value = '';
}


function submitVendorFeedback() {
    const month = document.getElementById('vdFbMonth').value;
    const status = document.getElementById('vdFbStatus').value;
    const comments = document.getElementById('vdFbComments').value.trim();
    const shortItems = [];
    document.querySelectorAll('.fb-checkbox:checked').forEach(cb => shortItems.push(cb.value));

    if (!month) { alert('Please select a month'); return; }
    if (comments.length < 5) { alert('Please add comments (min 5 chars)'); return; }

    const feedback = {
        vendorId: vendorState.vendorId,
        shopName: vendorState.vendor.shopName,
        month, stockStatus: status,
        shortageItems: shortItems, comments,
        timestamp: new Date().toISOString()
    };
    vendorFeedbacks.push(feedback);
    console.log('📝 Vendor Feedback Submitted:', feedback);
    showVendorToast('✅ Feedback submitted to Government Portal', 'success');
    document.getElementById('vdFbComments').value = '';
    document.querySelectorAll('.fb-checkbox').forEach(cb => cb.checked = false);
}

/* ========== TOAST NOTIFICATION ========== */
function showVendorToast(msg, type) {
    let container = document.getElementById('vdToastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'vdToastContainer';
        container.className = 'vd-toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `vd-toast vd-toast-${type}`;
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => { toast.classList.add('vd-toast-exit'); setTimeout(() => toast.remove(), 400); }, 4000);
}

/* ========== VENDOR LOGOUT ========== */
function vendorLogout() {
    stopRealTimeSimulation();
    vendorState.loggedIn = false;
    vendorState.vendorId = null;
    vendorState.vendor = null;
    hideAllViews();
    document.getElementById('landingView').classList.add('active');
}
