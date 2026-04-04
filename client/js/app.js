/* ========== DATA MODEL ========== */
let generatedOTP = null;
let loggedInAadhar = null;
let currentRole = null;
let selectedMembers = [];
let selectedVendor = null;
let selectedSlotData = null;
let selectedPayment = null;
let selectedRating = 0;
let currentBookingData = null;

const ICONS = { rice: '🍚', wheat: '🌾', sugar: '🍬', salt: '🧂', oil: '🫗' };

function generateSlots(baseLoad) {
    const slots = [];
    const today = new Date();
    const windows = ['9:00 - 10:00 AM', '10:00 - 11:30 AM', '12:00 - 1:30 PM', '2:00 - 3:30 PM', '4:00 - 5:30 PM'];
    for (let d = 0; d < 4; d++) {
        const date = new Date(today);
        date.setDate(today.getDate() + d);
        const dateStr = date.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
        windows.forEach((w, i) => {
            const load = Math.max(5, baseLoad + Math.floor(Math.random() * 30) - 10);
            let label, cls;
            if (load > 50) { label = 'Busy'; cls = 'busy'; }
            else if (load > 20) { label = 'Moderate'; cls = 'moderate'; }
            else { label = 'Free'; cls = 'free'; }
            slots.push({ id: `${d}-${i}`, date: dateStr, time: w, load, label, cls });
        });
    }
    return slots;
}

const mockRationCards = {
    '123456789012': {
        cardNo: 'KA-BNG-2024-88431',
        category: 'APL',
        monthlyQuota: { rice: '5 kg', wheat: '5 kg', sugar: '1 kg', salt: '1 kg', oil: '1 L' },
        members: [
            { id: 'm1', name: 'Rajesh Kumar', relation: 'Head', avatar: '👨' },
            { id: 'm2', name: 'Sunita Devi', relation: 'Spouse', avatar: '👩' },
            { id: 'm3', name: 'Amit Kumar', relation: 'Son', avatar: '👦' },
            { id: 'm4', name: 'Priya Kumar', relation: 'Daughter', avatar: '👧' },
            { id: 'm5', name: 'Ravi Kumar', relation: 'Son', avatar: '👦' },
            { id: 'm6', name: 'Neha Kumar', relation: 'Daughter', avatar: '👧' },
            { id: 'm7', name: 'Arun Kumar', relation: 'Son', avatar: '👦' },
            { id: 'm8', name: 'Kavita Kumar', relation: 'Daughter', avatar: '👧' },
            { id: 'm9', name: 'Suresh Kumar', relation: 'Son', avatar: '👦' }
        ]
    },
    '987654321098': {
        cardNo: 'MH-MUM-2024-56712',
        category: 'BPL',
        monthlyQuota: { rice: '10 kg', wheat: '5 kg', sugar: '2 kg', salt: '1 kg', oil: '2 L' },
        members: [
            { id: 'm1', name: 'Suresh Patil', relation: 'Head', avatar: '👨' },
            { id: 'm2', name: 'Asha Patil', relation: 'Spouse', avatar: '👩' },
            { id: 'm3', name: 'Ganesh Patil', relation: 'Son', avatar: '👦' }
        ]
    }
};

const mockVendors = [
    { id: 'v1', name: 'Sharma Fair Price Shop', address: '12, MG Road, Jayanagar', distance: '1.2 km', lat: 12.93, lng: 77.58,
      stock: { rice: '120 kg', wheat: '80 kg', sugar: '30 kg', salt: '50 kg', oil: '25 L' }, slots: generateSlots(25) },
    { id: 'v2', name: 'Gupta Ration Depot', address: '45, 5th Cross, Koramangala', distance: '2.5 km', lat: 12.94, lng: 77.62,
      stock: { rice: '60 kg', wheat: '40 kg', sugar: '15 kg', salt: '20 kg', oil: '10 L' }, slots: generateSlots(55) },
    { id: 'v3', name: 'Patel PDS Outlet', address: '78, 2nd Main, Indiranagar', distance: '3.8 km', lat: 12.97, lng: 77.64,
      stock: { rice: '200 kg', wheat: '150 kg', sugar: '50 kg', salt: '60 kg', oil: '40 L' }, slots: generateSlots(15) },
    { id: 'v4', name: 'Reddy Distribution Centre', address: '23, Ring Road, BTM Layout', distance: '4.1 km', lat: 12.91, lng: 77.60,
      stock: { rice: '90 kg', wheat: '70 kg', sugar: '20 kg', salt: '35 kg', oil: '18 L' }, slots: generateSlots(40) }
];

/* ========== UTILITY FUNCTIONS ========== */
function isValidAadhar(value) { return /^\d{12}$/.test(value); }

function showMessage(text, type) {
    const el = document.getElementById('message');
    el.textContent = text;
    el.className = `message ${type}`;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 4000);
}

function showStep(stepId) {
    document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
    document.getElementById(stepId).classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ========== ROLE SELECTION ========== */
function hideAllViews() {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
}

function selectRole(role) {
    currentRole = role;
    hideAllViews();

    // Hide all forms first
    document.querySelectorAll('.login-fields').forEach(f => f.classList.add('hidden'));
    document.getElementById('otpSection').classList.add('hidden');
    document.getElementById('message').classList.add('hidden');

    if (role === 'citizen') {
        document.getElementById('loginRoleIcon').textContent = '👨‍👩‍👧‍👦';
        document.getElementById('loginRoleLabel').textContent = 'Citizen Login';
        document.getElementById('citizenLoginFields').classList.remove('hidden');
        document.getElementById('loginView').classList.add('active');
    } else if (role === 'vendor') {
        document.getElementById('loginRoleIcon').textContent = '🏪';
        document.getElementById('loginRoleLabel').textContent = 'Vendor Login';
        document.getElementById('vendorLoginFields').classList.remove('hidden');
        document.getElementById('loginView').classList.add('active');
    } else if (role === 'government') {
        document.getElementById('loginRoleIcon').textContent = '🏛️';
        document.getElementById('loginRoleLabel').textContent = 'Government Admin Login';
        document.getElementById('govtLoginFields').classList.remove('hidden');
        document.getElementById('loginView').classList.add('active');
    }
}

function backToRoles() {
    hideAllViews();
    document.getElementById('landingView').classList.add('active');
    // Clear citizen fields
    document.getElementById('aadharInput').value = '';
    document.getElementById('otpInput').value = '';
    // Clear vendor fields
    document.getElementById('vendorIdInput').value = '';
    // Clear govt fields
    document.getElementById('govtIdInput').value = '';
    document.getElementById('govtOtpInput').value = '';
    // Reset shared sections
    document.getElementById('otpSection').classList.add('hidden');
    document.getElementById('message').classList.add('hidden');
    currentRole = null;
}

/* ========== LOGIN FLOW ========== */
document.getElementById('sendOtpBtn').addEventListener('click', () => {
    const aadhar = document.getElementById('aadharInput').value.trim();
    if (!isValidAadhar(aadhar)) { showMessage('Please enter a valid 12-digit Aadhar number', 'error'); return; }
    generatedOTP = Math.floor(100000 + Math.random() * 900000).toString();
    const otpSec = document.getElementById('otpSection');
    otpSec.classList.remove('hidden');
    const hint = document.getElementById('otpHint');
    hint.textContent = `Demo OTP: ${generatedOTP}`;
    setTimeout(() => { hint.textContent = 'OTP sent to your registered mobile number'; }, 5000);
    showMessage('OTP sent successfully!', 'success');
});

document.getElementById('verifyOtpBtn').addEventListener('click', verifyOtp);

function verifyOtp() {
    const otp = document.getElementById('otpInput').value.trim();
    if (otp.length !== 6) { showMessage('Enter a valid 6-digit OTP', 'error'); return; }
    if (otp !== generatedOTP) { showMessage('Incorrect OTP. Please try again.', 'error'); return; }

    if (currentRole === 'vendor') {
        vendorState.loggedIn = true;
        hideAllViews();
        document.getElementById('vendorDashView').classList.add('active');
        if (typeof bootVendorDashboard === 'function') {
            bootVendorDashboard();
        }
    } else {
        loggedInAadhar = document.getElementById('aadharInput').value.trim();
        goToDashboard();
    }
}

/* ========== GOVT LOGIN & DASHBOARD ========== */
function validateGovtLogin() {
    const gid = document.getElementById('govtIdInput').value.trim();
    const pin = document.getElementById('govtOtpInput').value.trim();
    if (gid === 'admin' && pin === '1234') {
        hideAllViews();
        document.getElementById('govtDashView').classList.add('active');
        bootGovtDashboard();
    } else {
        showMessage('Invalid Admin ID or Pin (Try: admin / 1234)', 'error');
    }
}

function switchGovtTab(tab) {
    document.querySelectorAll('#govtDashView .vd-tab').forEach(t => t.classList.remove('active'));
    document.getElementById('gTab_' + tab).classList.add('active');
    document.querySelectorAll('#govtDashView .vd-nav-btn').forEach(b => b.classList.remove('active'));
    const btn = document.querySelector(`#govtDashView [data-gtab="${tab}"]`);
    if (btn) btn.classList.add('active');
}

function bootGovtDashboard() {
    // Populate PDS Systems Table
    const pdsData = [
        { dist: 'Amritsar', shops: 125, active: 118, inactive: 7, supply: '45,000', distStr: '41,200', rem: '3,800', stat: 'Healthy', statCls: 'status-done' },
        { dist: 'Ludhiana', shops: 180, active: 165, inactive: 15, supply: '68,000', distStr: '60,500', rem: '7,500', stat: 'Warning', statCls: 'status-pending' },
        { dist: 'Jalandhar', shops: 95, active: 94, inactive: 1, supply: '32,000', distStr: '30,100', rem: '1,900', stat: 'Healthy', statCls: 'status-done' },
        { dist: 'Patiala', shops: 110, active: 90, inactive: 20, supply: '40,000', distStr: '32,000', rem: '8,000', stat: 'Critical', statCls: 'status-pending' },
        { dist: 'Bathinda', shops: 85, active: 82, inactive: 3, supply: '28,000', distStr: '25,400', rem: '2,600', stat: 'Healthy', statCls: 'status-done' },
        { dist: 'Mohali', shops: 50, active: 50, inactive: 0, supply: '20,000', distStr: '19,500', rem: '500', stat: 'Healthy', statCls: 'status-done' }
    ];

    const table = document.getElementById('govtPdsTable');
    table.innerHTML = '<div class="log-row log-header" style="grid-template-columns:1.2fr 0.8fr 0.8fr 0.8fr 1fr 1fr 1fr 0.8fr;">' +
        '<span>District</span><span>Total Shops</span><span>Active</span><span>Inactive</span><span>Supply (kg)</span><span>Distributed</span><span>Remaining</span><span>Status</span></div>';
    
    pdsData.forEach(d => {
        const cls = d.stat === 'Critical' ? 'color:#ef4444' : (d.stat === 'Warning' ? 'color:#f59e0b' : 'color:#10b981');
        table.innerHTML += `<div class="log-row" style="grid-template-columns:1.2fr 0.8fr 0.8fr 0.8fr 1fr 1fr 1fr 0.8fr;">
            <span style="font-weight:600">${d.dist}</span><span>${d.shops}</span><span style="color:#10b981">${d.active}</span>
            <span style="color:#ef4444">${d.inactive}</span><span>${d.supply}</span><span>${d.distStr}</span>
            <span>${d.rem}</span><span style="${cls}; font-weight:600">${d.stat}</span></div>`;
    });

    // Populate Beneficiaries
    const benGrid = document.getElementById('govtBenCards');
    benGrid.innerHTML = '';
    pdsData.forEach(d => {
        benGrid.innerHTML += `<div class="analytics-card glass" style="text-align:center">
            <h4>${d.dist}</h4>
            <div style="font-size:2rem; font-family:'Outfit'; font-weight:700; color:var(--primary); margin:10px 0;">${Math.floor(d.shops * 850).toLocaleString()}</div>
            <div style="font-size:0.85rem; color:var(--text-dim)">Ration Cards</div>
        </div>`;
    });

    // Populate Alerts
    const alerts = document.getElementById('govtAlertsList');
    alerts.innerHTML = `
        <div class="glass" style="padding:16px; border-left:4px solid #ef4444;">
            <div style="font-weight:700; margin-bottom:4px;">🚨 Low Stock Critical Alert — Patiala</div>
            <div style="font-size:0.85rem; color:var(--text-dim);">12 Shops reported empty Rice stocks in last 24 hours. Immediate dispatch recommended.</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:6px;">2 minutes ago</div>
        </div>
        <div class="glass" style="padding:16px; border-left:4px solid #f59e0b;">
            <div style="font-weight:700; margin-bottom:4px;">⚠️ Vendor Delay Reported — Ludhiana</div>
            <div style="font-size:0.85rem; color:var(--text-dim);">FPS Gurnam Singh (FPS-PB-234) closed due to staff shortage. Citizens notified.</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:6px;">15 minutes ago</div>
        </div>
        <div class="glass" style="padding:16px; border-left:4px solid #10b981;">
            <div style="font-weight:700; margin-bottom:4px;">✅ Monthly Feedback Submitted — Amritsar</div>
            <div style="font-size:0.85rem; color:var(--text-dim);">24 Vendors submitted their end-of-month supply shortage reports.</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:6px;">1 hour ago</div>
        </div>
        <div class="glass" style="padding:16px; border-left:4px solid #6366f1;">
            <div style="font-weight:700; margin-bottom:4px;">🛡️ Fraud Alert — Token Speed Anomaly</div>
            <div style="font-size:0.85rem; color:var(--text-dim);">FPS-PB-112 in Bathinda marked 3 tokens in under 30 seconds. Under investigation.</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:6px;">3 hours ago</div>
        </div>
    `;

    // Analytics charts
    document.getElementById('govtSupplyBars').innerHTML = `
        <div class="bar-row"><span>Rice Distribution</span>
            <div class="bar-track"><div class="bar-fill" style="width:85%;background:var(--success)"></div></div><span>85%</span>
        </div>
        <div class="bar-row"><span>Wheat Distribution</span>
            <div class="bar-track"><div class="bar-fill" style="width:92%;background:var(--primary)"></div></div><span>92%</span>
        </div>
        <div class="bar-row"><span>Sugar Distribution</span>
            <div class="bar-track"><div class="bar-fill" style="width:65%;background:var(--warning)"></div></div><span>65%</span>
        </div>
        <div class="bar-row"><span>Oil Distribution</span>
            <div class="bar-track"><div class="bar-fill" style="width:78%;background:var(--accent-teal)"></div></div><span>78%</span>
        </div>
    `;

    document.getElementById('govtDistDonut').innerHTML = `
        <div class="stat-pill"><span class="stat-dot" style="background:#059669"></span>APL Users — 1,65,200</div>
        <div class="stat-pill"><span class="stat-dot" style="background:#0d9488"></span>BPL Users — 95,400</div>
        <div class="stat-pill"><span class="stat-dot" style="background:#f59e0b"></span>AAY Users — 32,100</div>
        <div class="stat-pill"><span class="stat-dot" style="background:#ef4444"></span>Others — 8,500</div>
    `;

    // Initialize government notifications
    if (typeof initGovtNotifications === 'function') initGovtNotifications();
}

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const otpSec = document.getElementById('otpSection');
    if (!otpSec.classList.contains('hidden')) { 
        verifyOtp(); 
    }
    else if (document.getElementById('loginView').classList.contains('active')) { 
        if (currentRole === 'citizen') {
            const btn = document.getElementById('sendOtpBtn');
            if (btn) btn.click();
        } else if (currentRole === 'vendor') {
            const btn = document.getElementById('sendVendorOtpBtn');
            if (btn) btn.click();
        } else if (currentRole === 'government') {
            const btn = document.getElementById('govtLoginBtn');
            if (btn) btn.click();
        }
    }
});

/* ========== DASHBOARD ========== */
function goToDashboard() {
    hideAllViews();
    const dash = document.getElementById('dashboardView');
    dash.classList.add('active');
    document.getElementById('displayAadhar').textContent = `Aadhar: ${loggedInAadhar.replace(/(\d{4})/g, '$1 ').trim()}`;

    const card = mockRationCards[loggedInAadhar] || mockRationCards['123456789012'];
    document.getElementById('cardNumber').textContent = card.cardNo;
    document.getElementById('cardCategory').textContent = card.category;
    document.getElementById('cardHolder').textContent = card.members[0].name;
    document.getElementById('familySize').textContent = `${card.members.length} Members`;

    // Monthly Quota
    const qGrid = document.getElementById('monthlyQuotaGrid');
    qGrid.innerHTML = '';
    Object.entries(card.monthlyQuota).forEach(([item, qty]) => {
        qGrid.innerHTML += `
            <div class="quota-card">
                <div class="quota-icon">${ICONS[item] || '📦'}</div>
                <div class="quota-name">${item}</div>
                <div class="quota-amount">${qty}</div>
            </div>`;
    });

    // Members
    const mGrid = document.getElementById('membersGrid');
    mGrid.innerHTML = '';
    selectedMembers = [];
    card.members.forEach(m => {
        const div = document.createElement('div');
        div.className = 'member-card';
        div.innerHTML = `<div class="member-avatar">${m.avatar}</div><div class="member-name">${m.name}</div><div class="member-relation">${m.relation}</div>`;
        div.addEventListener('click', () => toggleMember(m.id, div));
        mGrid.appendChild(div);
    });

    showStep('step1');

    // Initialize citizen notifications
    if (typeof initCitizenNotifications === 'function') initCitizenNotifications();
}

function toggleMember(memberId, card) {
    const idx = selectedMembers.indexOf(memberId);
    if (idx === -1) { selectedMembers.push(memberId); card.classList.add('selected'); }
    else { selectedMembers.splice(idx, 1); card.classList.remove('selected'); }
}

/* ========== VENDOR SELECTION ========== */
function proceedToVendors() {
    if (selectedMembers.length === 0) { alert('Please select at least one family member.'); return; }
    showStep('step2');
    const list = document.getElementById('vendorsList');
    list.innerHTML = '';
    mockVendors.forEach(v => {
        const avgLoad = v.slots.reduce((s, sl) => s + sl.load, 0) / v.slots.length;
        let crowdLabel, crowdCls;
        if (avgLoad > 50) { crowdLabel = 'Busy'; crowdCls = 'crowd-busy'; }
        else if (avgLoad > 20) { crowdLabel = 'Mod'; crowdCls = 'crowd-moderate'; }
        else { crowdLabel = 'Free'; crowdCls = 'crowd-free'; }

        // Find best (lowest load) slot for recommendation
        const bestSlot = [...v.slots].sort((a, b) => a.load - b.load)[0];
        const lowStockItems = Object.entries(v.stock).filter(([, qty]) => parseInt(qty) < 30);

        const div = document.createElement('div');
        div.className = 'vendor-card';
        div.innerHTML = `
            <div class="vendor-crowd ${crowdCls}">${crowdLabel}</div>
            <div class="vendor-info">
                <div class="vendor-name">${v.name}</div>
                <div class="vendor-address">${v.address}</div>
                <div class="vendor-distance">📍 ${v.distance}</div>
                ${bestSlot && bestSlot.load <= 20 ? `<div class="smart-rec">🔥 Best Time: ${bestSlot.time} (Low Crowd)</div>` : ''}
                ${lowStockItems.length > 0 ? `<div class="low-stock-tag">⚠️ Low: ${lowStockItems.map(([k]) => k).join(', ')}</div>` : ''}
            </div>`;
        div.addEventListener('click', () => selectVendor(v));
        list.appendChild(div);
    });
}

function selectVendor(vendor) {
    selectedVendor = vendor;
    showStep('step3');
    document.getElementById('vendorDetailName').textContent = vendor.name;
    document.getElementById('vendorDetailAddress').textContent = vendor.address + ' • ' + vendor.distance;

    // Stock
    const sg = document.getElementById('stockGrid');
    sg.innerHTML = '';
    Object.entries(vendor.stock).forEach(([item, qty]) => {
        const num = parseInt(qty);
        const cls = num < 30 ? 'stock-low' : 'stock-avail';
        sg.innerHTML += `<div class="stock-card"><div class="stock-name">${ICONS[item] || ''} ${item}</div><div class="stock-qty ${cls}">${qty}</div>${num < 30 ? '<div class="low-stock-badge">⚠️ Low Stock</div>' : ''}</div>`;
    });

    // Slots
    const slg = document.getElementById('slotsGrid');
    slg.innerHTML = '';
    selectedSlotData = null;
    vendor.slots.forEach(slot => {
        const div = document.createElement('div');
        div.className = 'slot-card';
        div.innerHTML = `<div class="slot-date">${slot.date}</div><div class="slot-time">${slot.time}</div><div class="slot-crowd ${slot.cls}">${slot.label} (${slot.load})</div>`;
        div.addEventListener('click', () => selectSlot(slot, div));
        slg.appendChild(div);
    });
}

function selectSlot(slot, card) {
    document.querySelectorAll('.slot-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    selectedSlotData = slot;
}

/* ========== BOOKING ========== */
function bookSlot() {
    if (!selectedSlotData) { alert('Please select a time slot.'); return; }
    const card = mockRationCards[loggedInAadhar] || mockRationCards['123456789012'];
    const memberNames = card.members.filter(m => selectedMembers.includes(m.id)).map(m => m.name);
    const token = 'TKN-' + Date.now().toString(36).toUpperCase();
    const verCode = Math.random().toString(36).substring(2, 10).toUpperCase();

    const qrData = {
        TOKEN: token, AADHAR: loggedInAadhar, CARDHOLDER: card.members[0].name,
        RATION_CARD: card.cardNo, VENDOR: selectedVendor.name, VENDOR_ADDRESS: selectedVendor.address,
        SLOT_TIME: selectedSlotData.time, SLOT_DATE: selectedSlotData.date,
        MEMBERS: memberNames, MEMBER_COUNT: memberNames.length,
        QUOTA: card.monthlyQuota, BOOKING_TIME: new Date().toLocaleString('en-IN'),
        VERIFICATION_CODE: verCode
    };

    currentBookingData = qrData;

    document.getElementById('bookingToken').textContent = token;
    document.getElementById('bookingVendor').textContent = selectedVendor.name;
    document.getElementById('bookingDateTime').textContent = `${selectedSlotData.date}, ${selectedSlotData.time}`;
    document.getElementById('bookingMembers').textContent = memberNames.join(', ');
    document.getElementById('bookingItems').textContent = Object.entries(card.monthlyQuota).map(([k, v]) => `${k}: ${v}`).join(', ');

    showStep('step4');

    // QR Code
    const qrContainer = document.getElementById('qrCodeContainer');
    qrContainer.innerHTML = '';
    new QRCode(qrContainer, {
        text: JSON.stringify(qrData),
        width: 200, height: 200,
        colorDark: '#0a0e1a', colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.M
    });

    // Fire notification
    if (typeof notifOnBooking === 'function') {
        notifOnBooking(token, selectedVendor.name, selectedSlotData.time, selectedSlotData.date);
    }
}

/* ========== NAVIGATION ========== */
function backToStep1() { showStep('step1'); }
function backToVendors() { showStep('step2'); }

function newBooking() {
    selectedMembers = [];
    selectedVendor = null;
    selectedSlotData = null;
    selectedPayment = null;
    selectedRating = 0;
    currentBookingData = null;
    document.querySelectorAll('.member-card').forEach(c => c.classList.remove('selected'));
    document.querySelectorAll('.payment-card').forEach(c => c.classList.remove('selected'));
    document.querySelectorAll('.star').forEach(s => s.classList.remove('filled'));
    document.getElementById('feedbackText').value = '';
    showStep('step1');
}

function logout() {
    loggedInAadhar = null;
    currentRole = null;
    hideAllViews();
    document.getElementById('landingView').classList.add('active');
    document.getElementById('aadharInput').value = '';
    document.getElementById('otpInput').value = '';
    document.getElementById('otpSection').classList.add('hidden');
    document.getElementById('message').classList.add('hidden');
}

function logoutToRoles() {
    loggedInAadhar = null;
    currentRole = null;
    hideAllViews();
    document.getElementById('landingView').classList.add('active');
}

/* ========== PAYMENT ========== */
function selectPayment(element, method) {
    document.querySelectorAll('.payment-card').forEach(c => c.classList.remove('selected'));
    element.classList.add('selected');
    selectedPayment = method;
}

function processPayment() {
    if (!selectedPayment) { alert('Please select a payment method.'); return; }
    if (selectedPayment === 'online') { initiateRazorpayPayment(); }
    else if (selectedPayment === 'offline') {
        alert(`✅ Pay at Shop Confirmed!\n\nToken: ${currentBookingData.TOKEN}\nVendor: ${currentBookingData.VENDOR}\n\nPlease pay at the shop during your slot.`);
    } else {
        alert(`✅ BPL Category — No Payment Required!\n\nToken: ${currentBookingData.TOKEN}\nYour ration will be provided free of cost.`);
    }
}

function initiateRazorpayPayment() {
    const orderId = 'order_' + Date.now();
    const options = {
        key: 'rzp_test_1DP5MMOk06G0ag',
        amount: 0,
        currency: 'INR',
        name: 'Annadarpan PDS',
        description: 'Ration Distribution Payment',
        order_id: undefined,
        prefill: { name: currentBookingData.CARDHOLDER, contact: '9999999999' },
        notes: { token: currentBookingData.TOKEN, aadhar: currentBookingData.AADHAR },
        handler: function(response) { handlePaymentSuccess(response, { orderId }); },
        theme: { color: '#059669' }
    };
    try {
        const rzp = new Razorpay(options);
        rzp.open();
    } catch (e) {
        alert(`💳 Demo Payment Successful!\n\nOrder ID: ${orderId}\nToken: ${currentBookingData.TOKEN}\n\n(Razorpay test mode — no real charge)`);
    }
}

function handlePaymentSuccess(response, orderData) {
    const paymentDetails = {
        razorpay_payment_id: response.razorpay_payment_id,
        order_id: orderData.orderId,
        token: currentBookingData.TOKEN,
        timestamp: new Date().toISOString()
    };
    console.log('Payment Success:', paymentDetails);
    alert(`✅ Payment Successful!\n\nPayment ID: ${response.razorpay_payment_id}\nOrder: ${orderData.orderId}\nToken: ${currentBookingData.TOKEN}`);
}

/* ========== FEEDBACK ========== */
function setRating(stars) {
    selectedRating = stars;
    document.querySelectorAll('.star').forEach((s, i) => {
        s.classList.toggle('filled', i < stars);
    });
}

function submitFeedback() {
    if (selectedRating === 0) { alert('Please select a star rating.'); return; }
    const text = document.getElementById('feedbackText').value.trim();
    if (text.length < 10) { alert('Please enter at least 10 characters of feedback.'); return; }
    
    // Sentiment analysis
    const sentiment = analyzeSentiment(text);
    
    const feedbackData = {
        token: currentBookingData?.TOKEN,
        aadhar: loggedInAadhar,
        vendor: selectedVendor?.name,
        rating: selectedRating,
        feedback: text,
        sentiment: sentiment,
        timestamp: new Date().toISOString()
    };
    console.log('Feedback Submitted:', feedbackData);
    alert(`⭐ Thank you for your feedback!\n\nRating: ${'★'.repeat(selectedRating)}${'☆'.repeat(5 - selectedRating)}\nSentiment: ${sentiment.emoji} ${sentiment.label}\n\nYour feedback helps improve ration distribution services.`);

    // Fire notification to government
    if (typeof notifOnFeedback === 'function') {
        const name = mockRationCards[loggedInAadhar]?.members?.[0]?.name || 'Citizen';
        notifOnFeedback(name, selectedVendor?.name || 'FPS', selectedRating, sentiment);
    }
}

function analyzeSentiment(text) {
    const lower = text.toLowerCase();
    const positiveWords = ['good', 'great', 'excellent', 'amazing', 'happy', 'satisfied', 'perfect', 'wonderful', 'fast', 'quick', 'clean', 'helpful', 'nice', 'best', 'smooth', 'easy', 'love', 'brilliant', 'awesome', 'fantastic', 'efficient', 'polite', 'thanks', 'thank'];
    const negativeWords = ['bad', 'poor', 'terrible', 'horrible', 'slow', 'rude', 'dirty', 'worst', 'delay', 'waited', 'corrupt', 'cheat', 'fraud', 'complaints', 'missing', 'angry', 'hate', 'disgusting', 'unfair', 'broken', 'useless', 'expired', 'spoiled', 'wasted'];
    
    let posCount = 0, negCount = 0;
    positiveWords.forEach(w => { if (lower.includes(w)) posCount++; });
    negativeWords.forEach(w => { if (lower.includes(w)) negCount++; });
    
    if (posCount > negCount) return { label: 'Positive', emoji: '😊', score: 1, cls: 'sentiment-positive' };
    if (negCount > posCount) return { label: 'Negative', emoji: '😡', score: -1, cls: 'sentiment-negative' };
    return { label: 'Neutral', emoji: '😐', score: 0, cls: 'sentiment-neutral' };
}

/* ========== LIVE SENTIMENT PREVIEW ========== */
document.getElementById('feedbackText').addEventListener('input', function() {
    const preview = document.getElementById('sentimentPreview');
    if (!preview) return;
    const text = this.value.trim();
    if (text.length < 3) {
        preview.innerHTML = '';
        return;
    }
    const sentiment = analyzeSentiment(text);
    preview.innerHTML = `<span class="sentiment-tag ${sentiment.cls}">${sentiment.emoji} ${sentiment.label}</span>`;
});

/* ========== EMPTY STATE HELPER ========== */
function renderEmptyState(container, icon, title, desc) {
    container.innerHTML = `
        <div class="empty-state">
            <div class="empty-state-icon">${icon}</div>
            <div class="empty-state-title">${title}</div>
            <div class="empty-state-desc">${desc}</div>
        </div>`;
}

